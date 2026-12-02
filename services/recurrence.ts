import { and, eq, gte, inArray, isNotNull } from "drizzle-orm";

import type { Db } from "../db/client";
import type { TransactionInput } from "../db/actions/transactions";
import {
  recurringRules,
  recurringRuleTags,
  recurringSkips,
  settings,
  transactionTags,
  transactions,
  type RecurrenceUnit,
} from "../db/schema";
import { refreshAccountsWidget } from "../widgets/refresh";
import { resolveRecurringManual } from "./settings";

type RecurringRule = typeof recurringRules.$inferSelect;
type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

// Real Transaction rows are materialized up to a rolling horizon rather than
// generated infinitely ahead (indefinite rules have no end date) or computed
// virtually at read time (occurrences need a stable id to be individually
// edited/deleted).
const HORIZON_MONTHS = 3;

// Local-calendar arithmetic (device timezone), matching services/period.ts's
// convention — this is a single-device local-first app, not a server with a
// separate client timezone to reconcile, so there's no UTC-normalization
// need the way the source web app has.
function addInterval(date: Date, count: number, unit: RecurrenceUnit): Date {
  const y = date.getFullYear();
  const m = date.getMonth();
  const d = date.getDate();
  switch (unit) {
    case "day":
      return new Date(y, m, d + count);
    case "week":
      return new Date(y, m, d + count * 7);
    case "month":
      return new Date(y, m + count, d);
    case "year":
      return new Date(y + count, m, d);
  }
}

function subDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() - 1);
}

function horizonDate(): Date {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return new Date(today.getFullYear(), today.getMonth() + HORIZON_MONTHS, today.getDate());
}

// The rolling today+3-month horizon is only a baseline — a screen browsing
// further out (e.g. the Dashboard/Account month nav pushed past it) must be
// able to pull materialization out further too, or an indefinite recurring
// rule would just stop appearing past that point despite having no end
// date. `through` extends the horizon to cover whichever date the caller
// actually needs, never shrinks it.
function effectiveHorizon(through?: Date): Date {
  const base = horizonDate();
  return through && through > base ? through : base;
}

function buildOccurrenceData(rule: RecurringRule, occurrenceDate: Date) {
  return {
    type: rule.type,
    amountMinor: rule.amountMinor,
    date: occurrenceDate,
    accountId: rule.accountId,
    toAccountId: rule.toAccountId,
    categoryId: rule.categoryId,
    description: rule.description,
    recurringRuleId: rule.id,
    occurrenceDate,
    isRecurringGenerated: true,
    // Inherited from the rule, so a pre-funded commitment keeps drawing
    // down its fund as later instalments materialize. Already-materialized
    // rows keep whatever fund they were created with — the "this and all
    // future" edit path is what changes a fund going forward, by opening a
    // new rule rather than rewriting existing rows.
    fundId: rule.fundId,
  };
}

// Inserts one occurrence (with the rule's tags) unless that (rule, date) row
// already exists; returns the new id, or undefined for the no-op case.
function insertOccurrence(tx: Tx, rule: RecurringRule, occurrenceDate: Date): number | undefined {
  const inserted = tx
    .insert(transactions)
    .values(buildOccurrenceData(rule, occurrenceDate))
    .onConflictDoNothing()
    .returning({ id: transactions.id })
    .all();
  const newId = inserted[0]?.id;
  if (newId === undefined) return undefined;
  const ruleTags = tx
    .select({ tagId: recurringRuleTags.tagId })
    .from(recurringRuleTags)
    .where(eq(recurringRuleTags.recurringRuleId, rule.id))
    .all();
  for (const { tagId } of ruleTags) {
    tx.insert(transactionTags).values({ transactionId: newId, tagId }).onConflictDoNothing().run();
  }
  return newId;
}

// The global "Automatic / I confirm each one" setting. No settings row (only
// in tests) means Automatic, the original behaviour.
function readGlobalManual(tx: Tx): boolean {
  return tx.select({ v: settings.recurringManualGlobal }).from(settings).limit(1).get()?.v ?? false;
}

// Idempotent and safe to call repeatedly: the (recurringRuleId,
// occurrenceDate) unique index + onConflictDoNothing means re-materializing
// an already-covered date is a no-op rather than a duplicate row. No
// separate "exception" table is needed to remember skipped/edited
// occurrences (unlike the source web app) — materializedThrough only ever
// moves forward, so an occurrence once passed is never revisited by this
// loop again, whether its row was later edited, deleted, or left alone.
// Returns whether it actually inserted any transaction rows, so the caller
// can tell a real materialization apart from the far more common no-op
// call — this runs on nearly every screen mount.
function materializeRule(tx: Tx, rule: RecurringRule, horizon: Date): boolean {
  const effectiveEnd = rule.endDate && rule.endDate < horizon ? rule.endDate : horizon;
  if (effectiveEnd < rule.startDate) return false;

  let cursor = rule.materializedThrough
    ? addInterval(rule.materializedThrough, rule.intervalCount, rule.intervalUnit)
    : rule.startDate;
  if (cursor > effectiveEnd) return false;

  const occurrences: Date[] = [];
  while (cursor <= effectiveEnd) {
    occurrences.push(cursor);
    cursor = addInterval(cursor, rule.intervalCount, rule.intervalUnit);
  }

  // Occurrences the owner skipped or deleted while the rule was Manual must
  // not come back if it later switches to Automatic (spec.md section 5.29).
  const skipped = new Set(
    tx
      .select({ date: recurringSkips.occurrenceDate })
      .from(recurringSkips)
      .where(eq(recurringSkips.recurringRuleId, rule.id))
      .all()
      .map((r) => r.date.getTime()),
  );

  let insertedAny = false;
  for (const occurrenceDate of occurrences) {
    if (skipped.has(occurrenceDate.getTime())) continue;
    if (insertOccurrence(tx, rule, occurrenceDate) !== undefined) insertedAny = true;
  }

  // The next call's cursor is derived from this value via addInterval(), so
  // it must be the last real occurrence date, not the horizon itself —
  // otherwise the interval math would jump from the horizon forward and
  // silently skip whatever occurrence should have landed between the last
  // materialized date and the horizon. (occurrences is never empty here:
  // the cursor > effectiveEnd guard above already returned early for that
  // case, so the while loop always pushes at least once.)
  tx.update(recurringRules)
    .set({ materializedThrough: occurrences[occurrences.length - 1] })
    .where(eq(recurringRules.id, rule.id))
    .run();

  return insertedAny;
}

// Primary materialization entry point — call at the top of any screen that
// reads transaction data, passing `through` when that screen is viewing a
// specific date range (e.g. the month currently being browsed) so an
// indefinite rule keeps materializing as far as the user actually
// navigates, not just today+3 months.
export function ensureMaterialized(db: Db, opts?: { through?: Date }): void {
  const horizon = effectiveHorizon(opts?.through);
  let insertedAny = false;
  db.transaction((tx) => {
    const globalManual = readGlobalManual(tx);
    const rules = tx
      .select()
      .from(recurringRules)
      .where(eq(recurringRules.isActive, true))
      .all()
      .filter((rule) => rule.startDate <= horizon)
      // Manual rules record nothing by themselves: their due occurrences are
      // pending until "Mark paid" (spec.md section 5.29).
      .filter((rule) => !resolveRecurringManual(rule.manualOverride, globalManual));
    for (const rule of rules) {
      if (materializeRule(tx, rule, horizon)) insertedAny = true;
    }
  });

  // Materializing a rule creates real transactions, so account balances just
  // moved — the same reason every write in db/actions refreshes the widget.
  // Without this the widget kept showing pre-salary/pre-rent balances until
  // its next 30-minute scheduled update. Guarded on an actual insert because
  // this function runs on nearly every screen mount and is otherwise a
  // no-op; firing the native bridge each time would be pure noise.
  if (insertedAny) refreshAccountsWidget();
}

export interface RecurringSchedule {
  intervalCount: number;
  intervalUnit: RecurrenceUnit;
  endDate: Date | null;
}

export function createRecurringSeries(
  db: Db,
  input: TransactionInput,
  schedule: RecurringSchedule,
  manualOverride: boolean | null = null,
): number {
  const ruleId = db.transaction((tx) => {
    const [rule] = tx
      .insert(recurringRules)
      .values({
        type: input.type,
        amountMinor: input.amountMinor,
        accountId: input.accountId,
        toAccountId: input.type === "transfer" ? input.toAccountId ?? null : null,
        categoryId: input.type === "transfer" ? null : input.categoryId ?? null,
        description: input.description ?? null,
        fundId: input.type === "expense" ? input.fundId ?? null : null,
        intervalCount: schedule.intervalCount,
        intervalUnit: schedule.intervalUnit,
        startDate: input.date,
        endDate: schedule.endDate,
        manualOverride,
      })
      .returning({ id: recurringRules.id })
      .all();

    for (const tagId of input.tagIds) {
      tx.insert(recurringRuleTags).values({ recurringRuleId: rule.id, tagId }).run();
    }

    const createdRule = tx.select().from(recurringRules).where(eq(recurringRules.id, rule.id)).get()!;
    startRule(tx, createdRule);

    return rule.id;
  });
  refreshAccountsWidget();
  return ruleId;
}

// A rule that was just created or just replaced by an "edit this and future":
// Automatic rules materialize ahead as usual; Manual ones record only the
// occurrence the owner just entered (so a freshly edited payment doesn't
// vanish and reappear as pending) and leave the rest to "Mark paid".
function startRule(tx: Tx, rule: RecurringRule): void {
  if (!resolveRecurringManual(rule.manualOverride, readGlobalManual(tx))) {
    materializeRule(tx, rule, horizonDate());
    return;
  }
  insertOccurrence(tx, rule, rule.startDate);
  tx.update(recurringRules).set({ materializedThrough: rule.startDate }).where(eq(recurringRules.id, rule.id)).run();
}

interface RecurringTransactionRef {
  id: number;
  recurringRuleId: number;
  occurrenceDate: Date;
}

// "Just this one" edit: `date` can diverge from `occurrenceDate` (the
// schedule's anchor for this slot never changes) — e.g. a salary that's
// normally on the 1st but landed on the 3rd this month. occurrenceDate
// stays put so materializeRule's idempotency key still lines up.
export function editSingleOccurrence(db: Db, existing: RecurringTransactionRef, input: TransactionInput): void {
  db.transaction((tx) => {
    tx.update(transactions)
      .set({
        type: input.type,
        amountMinor: input.amountMinor,
        date: input.date,
        accountId: input.accountId,
        toAccountId: input.type === "transfer" ? input.toAccountId ?? null : null,
        categoryId: input.type === "transfer" ? null : input.categoryId ?? null,
        description: input.description ?? null,
        // Changing the fund on a single occurrence affects only that row —
        // the rule keeps its own fund for every other instalment, which is
        // what "just this one" means everywhere else in this engine.
        fundId: input.type === "expense" ? input.fundId ?? null : null,
        isRecurringException: true,
      })
      .where(eq(transactions.id, existing.id))
      .run();

    tx.delete(transactionTags).where(eq(transactionTags.transactionId, existing.id)).run();
    for (const tagId of input.tagIds) {
      tx.insert(transactionTags).values({ transactionId: existing.id, tagId }).run();
    }
  });
  refreshAccountsWidget();
}

// "This and all future" edit: closes the old rule the day before this
// occurrence, deletes this and any later materialized rows under it
// (including any of their own individual "just this one" overrides — an
// explicit "change this and everything after" supersedes those), and opens
// a new rule anchored on the edited date carrying over the old interval —
// so moving the date here reschedules this and every future occurrence.
// All inside one db.transaction (unlike the source web app's sequential
// calls, which work around a pooled-Postgres-connection limitation that
// doesn't apply to this app's local SQLite — a real transaction is strictly
// safer here).
export function editFutureOccurrences(
  db: Db,
  existing: RecurringTransactionRef,
  input: TransactionInput,
  newEndDate: Date | null,
): number {
  const newRuleId = db.transaction((tx) => {
    const oldRule = tx
      .select()
      .from(recurringRules)
      .where(eq(recurringRules.id, existing.recurringRuleId))
      .get();
    if (!oldRule) throw new Error("Recurring rule not found");

    const splitDate = existing.occurrenceDate;
    const dayBefore = subDay(splitDate);

    const [newRule] = tx
      .insert(recurringRules)
      .values({
        type: input.type,
        amountMinor: input.amountMinor,
        accountId: input.accountId,
        toAccountId: input.type === "transfer" ? input.toAccountId ?? null : null,
        categoryId: input.type === "transfer" ? null : input.categoryId ?? null,
        description: input.description ?? null,
        // Carried onto the new rule, so editing "this and all future" on a
        // fund-linked commitment doesn't silently stop the remaining
        // instalments drawing from it. The form pre-fills the existing
        // fund, so the value arrives here even when the user only meant to
        // change the amount.
        fundId: input.type === "expense" ? input.fundId ?? null : null,
        intervalCount: oldRule.intervalCount,
        intervalUnit: oldRule.intervalUnit,
        startDate: input.date,
        endDate: newEndDate,
        isActive: true,
        supersedesRuleId: oldRule.id,
        manualOverride: oldRule.manualOverride,
      })
      .returning({ id: recurringRules.id })
      .all();

    for (const tagId of input.tagIds) {
      tx.insert(recurringRuleTags).values({ recurringRuleId: newRule.id, tagId }).run();
    }

    tx.update(recurringRules)
      .set({ endDate: dayBefore, isActive: false })
      .where(eq(recurringRules.id, oldRule.id))
      .run();

    tx.delete(transactions)
      .where(
        and(
          eq(transactions.recurringRuleId, oldRule.id),
          gte(transactions.occurrenceDate, splitDate),
        ),
      )
      .run();

    const createdRule = tx.select().from(recurringRules).where(eq(recurringRules.id, newRule.id)).get()!;
    startRule(tx, createdRule);

    return newRule.id;
  });
  refreshAccountsWidget();
  return newRuleId;
}

export function deleteSingleOccurrence(db: Db, transactionId: number): void {
  db.transaction((tx) => {
    const row = tx
      .select({ ruleId: transactions.recurringRuleId, occurrenceDate: transactions.occurrenceDate })
      .from(transactions)
      .where(eq(transactions.id, transactionId))
      .get();
    tx.delete(transactions).where(eq(transactions.id, transactionId)).run();
    // Remember the deletion, so a Manual rule doesn't list this payment as
    // pending again and an Automatic switch doesn't re-record it.
    if (row?.ruleId != null && row.occurrenceDate) {
      tx.insert(recurringSkips)
        .values({ recurringRuleId: row.ruleId, occurrenceDate: row.occurrenceDate })
        .onConflictDoNothing()
        .run();
    }
  });
  refreshAccountsWidget();
}

export function deleteFutureOccurrences(db: Db, existing: RecurringTransactionRef): void {
  db.transaction((tx) => {
    const dayBefore = subDay(existing.occurrenceDate);
    tx.update(recurringRules)
      .set({ endDate: dayBefore, isActive: false })
      .where(eq(recurringRules.id, existing.recurringRuleId))
      .run();

    tx.delete(transactions)
      .where(
        and(
          eq(transactions.recurringRuleId, existing.recurringRuleId),
          gte(transactions.occurrenceDate, existing.occurrenceDate),
        ),
      )
      .run();
  });
  refreshAccountsWidget();
}

// ---- Manual recording (spec.md section 5.29, 5.3.0) ----------------------
//
// A Manual rule's due occurrences are not transactions. They are *pending*:
// walked from the rule's materializedThrough watermark (which Manual mode
// never advances) up to today, minus anything already recorded or skipped.

const LOOKBACK_MONTHS = 12;

export const occurrenceKey = (ruleId: number, date: Date): string => `${ruleId}:${date.getTime()}`;

type PendingRule = Pick<
  RecurringRule,
  "id" | "startDate" | "endDate" | "materializedThrough" | "intervalCount" | "intervalUnit"
>;

// Start of the day after `day`. A rule started today carries the form's time
// of day (its first occurrence is e.g. today 14:35), so "due by today" must
// compare against the end of the day, not its midnight.
function nextDayStart(day: Date): Date {
  return new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1);
}

function todayStart(): Date {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

// Older unactioned occurrences drop out of the pending list rather than
// piling up forever (a daily rule would otherwise list years of them).
function lookbackFloor(asOf: Date): Date {
  return new Date(asOf.getFullYear(), asOf.getMonth() - LOOKBACK_MONTHS, asOf.getDate());
}

// Pure. `handled` holds occurrenceKey()s of occurrences already recorded as
// transactions or skipped. Closed rules are included: the occurrences they
// still owe before an "edit this and future" split stay pending.
export function pendingOccurrences(
  rules: PendingRule[],
  handled: Set<string>,
  asOf: Date,
  floor: Date = lookbackFloor(asOf),
): { ruleId: number; date: Date }[] {
  const out: { ruleId: number; date: Date }[] = [];
  const limit = nextDayStart(asOf);
  for (const rule of rules) {
    let cursor = rule.materializedThrough
      ? addInterval(rule.materializedThrough, rule.intervalCount, rule.intervalUnit)
      : rule.startDate;
    while (cursor < limit && (!rule.endDate || cursor <= rule.endDate)) {
      if (cursor >= floor && !handled.has(occurrenceKey(rule.id, cursor))) out.push({ ruleId: rule.id, date: cursor });
      cursor = addInterval(cursor, rule.intervalCount, rule.intervalUnit);
    }
  }
  return out.sort((a, b) => a.date.getTime() - b.date.getTime());
}

export interface PendingItem {
  rule: RecurringRule;
  date: Date;
}

// Resolves each rule's mode, then lists the pending occurrences of the
// Manual ones, soonest first. asOf = today for "to confirm"; a later date
// also lists what falls due before then (the Dashboard's "due this week").
export function pendingItems(
  rules: RecurringRule[],
  globalManual: boolean,
  handled: Set<string>,
  asOf: Date,
  today: Date = asOf,
): PendingItem[] {
  const manual = rules.filter((r) => resolveRecurringManual(r.manualOverride, globalManual));
  const byId = new Map(manual.map((r) => [r.id, r]));
  // The lookback is measured from today, so a screen that looks further
  // ahead (the Dashboard's week) still agrees with Commitments.
  return pendingOccurrences(manual, handled, asOf, lookbackFloor(today)).map((o) => ({
    rule: byId.get(o.ruleId)!,
    date: o.date,
  }));
}

function handledKeys(tx: Tx, ruleIds?: number[]): Set<string> {
  const rowFilter = ruleIds ? inArray(transactions.recurringRuleId, ruleIds) : isNotNull(transactions.recurringRuleId);
  const rows = tx
    .select({ ruleId: transactions.recurringRuleId, date: transactions.occurrenceDate })
    .from(transactions)
    .where(rowFilter)
    .all();
  const skipFilter = ruleIds ? inArray(recurringSkips.recurringRuleId, ruleIds) : undefined;
  const skips = tx
    .select({ ruleId: recurringSkips.recurringRuleId, date: recurringSkips.occurrenceDate })
    .from(recurringSkips)
    .where(skipFilter)
    .all();
  const keys = new Set<string>();
  for (const r of rows) if (r.ruleId != null && r.date) keys.add(occurrenceKey(r.ruleId, r.date));
  for (const r of skips) keys.add(occurrenceKey(r.ruleId, r.date));
  return keys;
}

// The pending list as stored (used by tests and one-off reads; the screens
// derive it from live queries with pendingItems()).
export function loadPendingItems(db: Db, asOf: Date = todayStart()): PendingItem[] {
  return db.transaction((tx) => {
    const rules = tx.select().from(recurringRules).all();
    return pendingItems(rules, readGlobalManual(tx), handledKeys(tx), asOf);
  });
}

// "Mark paid": records the occurrence exactly as Automatic mode would have.
// Idempotent (unique rule + date), so a double tap returns the same row.
// Returns the transaction id for the "Edit" link, or null if the rule is gone.
export function markPaid(db: Db, ruleId: number, occurrenceDate: Date): number | null {
  const id = db.transaction((tx) => {
    const rule = tx.select().from(recurringRules).where(eq(recurringRules.id, ruleId)).get();
    if (!rule) return null;
    tx.delete(recurringSkips)
      .where(and(eq(recurringSkips.recurringRuleId, ruleId), eq(recurringSkips.occurrenceDate, occurrenceDate)))
      .run();
    const newId = insertOccurrence(tx, rule, occurrenceDate);
    if (newId !== undefined) return newId;
    return (
      tx
        .select({ id: transactions.id })
        .from(transactions)
        .where(and(eq(transactions.recurringRuleId, ruleId), eq(transactions.occurrenceDate, occurrenceDate)))
        .get()?.id ?? null
    );
  });
  if (id !== null) refreshAccountsWidget();
  return id;
}

// "Skip this one": no transaction, so no balance moves and no widget refresh.
export function skipOccurrence(db: Db, ruleId: number, occurrenceDate: Date): void {
  db.insert(recurringSkips).values({ recurringRuleId: ruleId, occurrenceDate }).onConflictDoNothing().run();
}

function lastOccurrenceOnOrBefore(rule: PendingRule, day: Date): Date | null {
  const limit = nextDayStart(day);
  let last: Date | null = null;
  let cursor = rule.startDate;
  while (cursor < limit && (!rule.endDate || cursor <= rule.endDate)) {
    last = cursor;
    cursor = addInterval(cursor, rule.intervalCount, rule.intervalUnit);
  }
  return last;
}

export interface ModeSwitchImpact {
  /** Not-yet-due rows the app generated, removed when switching to Manual. */
  removed: number;
  /** Pending payments recorded when switching to Automatic. */
  recorded: number;
}

// Switching Manual -> Automatic records what is still pending (on its due
// dates; skipped stay skipped) and moves the watermark up to today, so the
// automatic engine never resurrects anything older than the lookback.
// Switching Automatic -> Manual removes future-dated rows the app generated
// (never edited ones) and rewinds the watermark, so each next payment waits
// for confirmation. Recorded and edited rows stay. `apply` false only counts.
function switchRules(tx: Tx, rules: RecurringRule[], toManual: boolean, today: Date, apply: boolean): ModeSwitchImpact {
  let removed = 0;
  let recorded = 0;
  for (const rule of rules) {
    const last = lastOccurrenceOnOrBefore(rule, today);
    if (toManual) {
      const future = tx
        .select({ id: transactions.id })
        .from(transactions)
        .where(
          and(
            eq(transactions.recurringRuleId, rule.id),
            gte(transactions.occurrenceDate, nextDayStart(today)),
            eq(transactions.isRecurringException, false),
          ),
        )
        .all();
      removed += future.length;
      if (!apply) continue;
      if (future.length > 0) {
        tx.delete(transactions)
          .where(inArray(transactions.id, future.map((f) => f.id)))
          .run();
      }
      // Rewind only: never move the watermark forward past occurrences that
      // were not yet generated.
      const mt = rule.materializedThrough;
      if (mt) {
        const next = last === null ? null : mt < last ? mt : last;
        tx.update(recurringRules).set({ materializedThrough: next }).where(eq(recurringRules.id, rule.id)).run();
      }
    } else {
      const items = pendingOccurrences([rule], handledKeys(tx, [rule.id]), today);
      recorded += items.length;
      if (!apply) continue;
      for (const item of items) insertOccurrence(tx, rule, item.date);
      const mt = rule.materializedThrough;
      if (last && (!mt || mt < last)) {
        tx.update(recurringRules).set({ materializedThrough: last }).where(eq(recurringRules.id, rule.id)).run();
      }
    }
  }
  return { removed, recorded };
}

function globalModeSwitch(db: Db, manual: boolean, apply: boolean): ModeSwitchImpact {
  const impact = db.transaction((tx) => {
    if (readGlobalManual(tx) === manual) return { removed: 0, recorded: 0 };
    // Rules with their own override keep it, so only the ones following the
    // global setting change.
    const following = tx.select().from(recurringRules).all().filter((r) => r.manualOverride === null);
    const result = switchRules(tx, following, manual, todayStart(), apply);
    if (apply) tx.update(settings).set({ recurringManualGlobal: manual }).run();
    return result;
  });
  if (apply && (impact.removed > 0 || impact.recorded > 0)) refreshAccountsWidget();
  return impact;
}

export const previewGlobalRecurringMode = (db: Db, manual: boolean) => globalModeSwitch(db, manual, false);
export const setGlobalRecurringMode = (db: Db, manual: boolean) => globalModeSwitch(db, manual, true);

function ruleModeSwitch(db: Db, ruleId: number, override: boolean | null, apply: boolean): ModeSwitchImpact {
  const impact = db.transaction((tx) => {
    const rule = tx.select().from(recurringRules).where(eq(recurringRules.id, ruleId)).get();
    if (!rule) return { removed: 0, recorded: 0 };
    const globalManual = readGlobalManual(tx);
    const before = resolveRecurringManual(rule.manualOverride, globalManual);
    const after = resolveRecurringManual(override, globalManual);
    const result = before === after ? { removed: 0, recorded: 0 } : switchRules(tx, [rule], after, todayStart(), apply);
    if (apply) tx.update(recurringRules).set({ manualOverride: override }).where(eq(recurringRules.id, ruleId)).run();
    return result;
  });
  if (apply && (impact.removed > 0 || impact.recorded > 0)) refreshAccountsWidget();
  return impact;
}

export const previewRuleMode = (db: Db, ruleId: number, override: boolean | null) => ruleModeSwitch(db, ruleId, override, false);
export const setRuleModeOverride = (db: Db, ruleId: number, override: boolean | null) => ruleModeSwitch(db, ruleId, override, true);

// The warning shown before a mode switch that changes data, or null when the
// switch changes nothing yet (so no confirmation is needed).
export function modeSwitchMessage(impact: ModeSwitchImpact, toManual: boolean): string | null {
  const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
  if (toManual && impact.removed > 0) {
    return `${plural(impact.removed, "upcoming payment", "upcoming payments")} the app scheduled automatically will be removed. Each payment will then ask you when it's due. Payments already recorded stay.`;
  }
  if (!toManual && impact.recorded > 0) {
    return `${plural(impact.recorded, "pending payment", "pending payments")} will be recorded now, on their due dates. Skipped ones stay skipped.`;
  }
  return null;
}

const UNIT_LABELS: Record<RecurrenceUnit, string> = {
  day: "day",
  week: "week",
  month: "month",
  year: "year",
};

// The next occurrence at or after `from`, by walking the rule's own cadence
// from its start date — the same arithmetic materializeRule uses, so the date
// shown on Commitments is the date that will actually be generated. Null once
// the rule has ended. Rules are deterministic, so this needs no DB read.
export function nextOccurrence(
  rule: Pick<RecurringRule, "startDate" | "endDate" | "intervalCount" | "intervalUnit">,
  from: Date,
): Date | null {
  let cursor = rule.startDate;
  while (cursor < from) {
    cursor = addInterval(cursor, rule.intervalCount, rule.intervalUnit);
  }
  if (rule.endDate && cursor > rule.endDate) return null;
  return cursor;
}

// What Commitments lists for each rule: the next *real* generated row when
// there is one (so a "just this one" edit shows its own amount and date),
// falling back to the rule's cadence. A closed rule is only listed while it
// still has such a pending row — the last occurrence(s) before an "edit this
// and future" split took over — and it doesn't count toward monthly totals,
// since the rule that replaced it does.
export function commitmentEntries<R extends Pick<RecurringRule, "id" | "isActive" | "amountMinor" | "startDate" | "endDate" | "intervalCount" | "intervalUnit">>(
  rules: R[],
  upcoming: { recurringRuleId: number | null; amountMinor: number; date: Date }[],
  today: Date,
): { rule: R; next: Date | null; nextAmountMinor: number; counts: boolean }[] {
  const firstPending = new Map<number, { amountMinor: number; date: Date }>();
  for (const row of [...upcoming].sort((a, b) => a.date.getTime() - b.date.getTime())) {
    if (row.recurringRuleId != null && !firstPending.has(row.recurringRuleId)) firstPending.set(row.recurringRuleId, row);
  }
  return rules
    .filter((rule) => rule.isActive || firstPending.has(rule.id))
    .map((rule) => {
      const pending = firstPending.get(rule.id);
      return {
        rule,
        next: pending?.date ?? (rule.isActive ? nextOccurrence(rule, today) : null),
        nextAmountMinor: pending?.amountMinor ?? rule.amountMinor,
        counts: rule.isActive,
      };
    });
}

export function describeSchedule(intervalCount: number, intervalUnit: RecurrenceUnit): string {
  const unit = UNIT_LABELS[intervalUnit];
  return intervalCount === 1 ? `Repeats every ${unit}` : `Repeats every ${intervalCount} ${unit}s`;
}

// Normalizes any cadence to a monthly figure so a weekly ₹500 charge and a
// yearly ₹6,000 one can be summed into one meaningful "commitments per
// month" total. Average month/week length (365.25/12 days), not a fixed 30
// — keeps a weekly rule's monthly-equivalent stable regardless of which
// month you'd otherwise divide by.
const AVG_DAYS_PER_MONTH = 365.25 / 12;
const AVG_WEEKS_PER_MONTH = AVG_DAYS_PER_MONTH / 7;

export function monthlyEquivalent(
  amountMinor: number,
  intervalCount: number,
  intervalUnit: RecurrenceUnit,
): number {
  switch (intervalUnit) {
    case "day":
      return (amountMinor * AVG_DAYS_PER_MONTH) / intervalCount;
    case "week":
      return (amountMinor * AVG_WEEKS_PER_MONTH) / intervalCount;
    case "month":
      return amountMinor / intervalCount;
    case "year":
      return amountMinor / (12 * intervalCount);
  }
}
