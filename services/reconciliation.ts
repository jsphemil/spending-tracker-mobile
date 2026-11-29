import { and, asc, count, desc, eq, gte, lt, or } from "drizzle-orm";

import type { Db } from "../db/client";
import { accounts, categories, reconciliations, transactions, type AccountType, type CategoryKind } from "../db/schema";
import { getAccountBalanceMinor } from "./balance";
import { ensureMaterialized } from "./recurrence";

// Balance reconciliation (spec.md §5.27). The user types an account's real
// balance at the end of a day; the gap to the app's balance is written as a
// normal income (real is higher) or expense (real is lower) under the
// "Adjusting" category, so every existing balance, report and widget picks
// it up with no change of its own. A check that matches writes no
// transaction but is still recorded.

export const ADJUSTING_CATEGORY = "Adjusting";
export const DEFAULT_ADJUSTMENT_NOTE = "Balance reconciliation";

export function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

export function nextDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);
}

// The app's balance at the end of `day` — every entry dated that day
// included, anything later not, which is what a bank shows for that day.
export function appBalanceAtEndOf(db: Db, accountId: number, day: Date): number {
  return getAccountBalanceMinor(db, accountId, nextDay(day));
}

// Entries dated after `day` but still in the same month (a bill due on the
// last day, say): shown as a note on the reconcile screen, never counted.
export function laterEntriesThisMonth(db: Db, accountId: number, day: Date): number {
  const from = nextDay(day);
  const monthEnd = new Date(day.getFullYear(), day.getMonth() + 1, 1);
  if (from >= monthEnd) return 0;
  const row = db
    .select({ n: count() })
    .from(transactions)
    .where(
      and(
        or(eq(transactions.accountId, accountId), eq(transactions.toAccountId, accountId)),
        gte(transactions.date, from),
        lt(transactions.date, monthEnd),
      ),
    )
    .get();
  return row?.n ?? 0;
}

// The first day a reconciliation can be dated: the account's creation or
// its earliest entry (the opening balance is dated at the opening date),
// whichever is first. Before that the account has no history to correct.
export function earliestReconcileDay(db: Db, account: { id: number; createdAt: Date }): Date {
  const first = db
    .select({ date: transactions.date })
    .from(transactions)
    .where(or(eq(transactions.accountId, account.id), eq(transactions.toAccountId, account.id)))
    .orderBy(asc(transactions.date))
    .get();
  const earliest = first && first.date < account.createdAt ? first.date : account.createdAt;
  return startOfDay(earliest);
}

// Credit cards are entered as the amount owed (a balance is negative when
// money is owed); "in credit" flips it. Everything else is the balance.
export function actualBalanceFromInput(type: AccountType, amountMinor: number, cardInCredit: boolean): number {
  if (type !== "credit_card") return amountMinor;
  return cardInCredit ? Math.abs(amountMinor) : -Math.abs(amountMinor);
}

export function adjustmentFor(differenceMinor: number): { type: CategoryKind; amountMinor: number } | null {
  if (differenceMinor === 0) return null;
  return { type: differenceMinor > 0 ? "income" : "expense", amountMinor: Math.abs(differenceMinor) };
}

type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

function findOrCreateAdjustingCategory(tx: Tx, kind: CategoryKind): number {
  const existing = tx
    .select({ id: categories.id })
    .from(categories)
    .where(and(eq(categories.name, ADJUSTING_CATEGORY), eq(categories.kind, kind)))
    .orderBy(asc(categories.id))
    .get();
  if (existing) return existing.id;
  const [row] = tx
    .insert(categories)
    .values({ name: ADJUSTING_CATEGORY, kind, icon: "calculator", color: "#6B7280" })
    .returning({ id: categories.id })
    .all();
  return row.id;
}

export interface ReconcileEntry {
  accountId: number;
  actualBalanceMinor: number;
}

export interface ReconcileResult {
  checks: number;
  adjustments: number;
  wroteExpense: boolean;
}

// Saves every entry together or none of them. App balances are re-read
// inside the transaction rather than trusted from the screen's preview, so
// an edit that landed while the screen was open can't skew the adjustment.
export function saveReconciliations(
  db: Db,
  { asOfDate, note, entries }: { asOfDate: Date; note?: string | null; entries: ReconcileEntry[] },
  now: Date = new Date(),
): ReconcileResult {
  const day = startOfDay(asOfDate);
  if (day > startOfDay(now)) throw new Error("A reconciliation can't be dated in the future.");
  if (entries.length === 0) throw new Error("Enter at least one actual balance.");

  // Recurring rows due by that day have to exist before the balance is read.
  ensureMaterialized(db, { through: nextDay(day) });

  const isToday = day.getTime() === startOfDay(now).getTime();
  // Today's adjustment is stamped now; a past day's at noon, well inside it.
  const adjustmentDate = isToday ? now : new Date(day.getFullYear(), day.getMonth(), day.getDate(), 12);
  const description = note?.trim() || DEFAULT_ADJUSTMENT_NOTE;

  return db.transaction((tx) => {
    let adjustments = 0;
    let wroteExpense = false;
    for (const entry of entries) {
      const account = tx.select().from(accounts).where(eq(accounts.id, entry.accountId)).get();
      if (!account) throw new Error("That account no longer exists.");
      if (day < earliestReconcileDay(tx as unknown as Db, account)) {
        throw new Error(`${account.name} didn't exist yet on that date.`);
      }
      const appBalanceMinor = appBalanceAtEndOf(tx as unknown as Db, account.id, day);
      const adjustment = adjustmentFor(entry.actualBalanceMinor - appBalanceMinor);

      let transactionId: number | null = null;
      if (adjustment) {
        const [row] = tx
          .insert(transactions)
          .values({
            type: adjustment.type,
            amountMinor: adjustment.amountMinor,
            date: adjustmentDate,
            accountId: account.id,
            categoryId: findOrCreateAdjustingCategory(tx, adjustment.type),
            description,
          })
          .returning({ id: transactions.id })
          .all();
        transactionId = row.id;
        adjustments++;
        if (adjustment.type === "expense") wroteExpense = true;
      }

      tx.insert(reconciliations)
        .values({
          accountId: account.id,
          asOfDate: day,
          actualBalanceMinor: entry.actualBalanceMinor,
          appBalanceMinor,
          transactionId,
          adjustmentType: adjustment?.type ?? null,
          adjustmentAmountMinor: adjustment?.amountMinor ?? null,
          adjustmentDate: adjustment ? adjustmentDate : null,
          createdAt: now,
        })
        .run();
    }
    return { checks: entries.length, adjustments, wroteExpense };
  });
}

export type AdjustmentState = "none" | "intact" | "edited" | "deleted";

export interface ReconciliationStatus {
  id: number;
  accountId: number;
  asOfDate: Date;
  actualBalanceMinor: number;
  appBalanceMinor: number;
  transactionId: number | null;
  createdAt: Date;
  adjustmentState: AdjustmentState;
  /** Today's balance at the end of that day minus the actual entered; null if unchanged or superseded. */
  changedSinceMinor: number | null;
}

type ReconciliationRow = typeof reconciliations.$inferSelect;

// Edited means a change that moves money: amount, type, account or date.
// A new note or category doesn't count.
function adjustmentState(db: Db, row: ReconciliationRow): AdjustmentState {
  if (row.adjustmentAmountMinor == null) return "none";
  if (row.transactionId == null) return "deleted";
  const t = db.select().from(transactions).where(eq(transactions.id, row.transactionId)).get();
  if (!t) return "deleted";
  const same =
    t.type === row.adjustmentType &&
    t.amountMinor === row.adjustmentAmountMinor &&
    t.accountId === row.accountId &&
    t.date.getTime() === row.adjustmentDate?.getTime();
  return same ? "intact" : "edited";
}

// Newest first. Only the newest check for each day can say "balance changed
// since": an earlier check that same day was corrected by the later one.
function historyQuery(db: Db, accountId: number) {
  return db
    .select()
    .from(reconciliations)
    .where(eq(reconciliations.accountId, accountId))
    .orderBy(desc(reconciliations.asOfDate), desc(reconciliations.createdAt), desc(reconciliations.id));
}

function statusOf(db: Db, row: ReconciliationRow, newestForDay: boolean): ReconciliationStatus {
  let changedSinceMinor: number | null = null;
  if (newestForDay) {
    const diff = appBalanceAtEndOf(db, row.accountId, row.asOfDate) - row.actualBalanceMinor;
    if (diff !== 0) changedSinceMinor = diff;
  }
  return {
    id: row.id,
    accountId: row.accountId,
    asOfDate: row.asOfDate,
    actualBalanceMinor: row.actualBalanceMinor,
    appBalanceMinor: row.appBalanceMinor,
    transactionId: row.transactionId,
    createdAt: row.createdAt,
    adjustmentState: adjustmentState(db, row),
    changedSinceMinor,
  };
}

export function reconciliationHistory(db: Db, accountId: number): ReconciliationStatus[] {
  const seenDays = new Set<number>();
  return historyQuery(db, accountId)
    .all()
    .map((row) => {
      const dayKey = row.asOfDate.getTime();
      const newestForDay = !seenDays.has(dayKey);
      seenDays.add(dayKey);
      return statusOf(db, row, newestForDay);
    });
}

// One row, not the whole history: the newest check is always the newest
// for its day, given the history's ordering.
export function lastReconciliation(db: Db, accountId: number): ReconciliationStatus | null {
  const row = historyQuery(db, accountId).limit(1).get();
  return row ? statusOf(db, row, true) : null;
}

// For the reminder's skip rule: every account has a check made on `day`.
export function allAccountsReconciledOn(db: Db, day: Date): boolean {
  const start = startOfDay(day);
  const allAccounts = db.select({ id: accounts.id }).from(accounts).all();
  if (allAccounts.length === 0) return false;
  const done = new Set(
    db
      .select({ accountId: reconciliations.accountId })
      .from(reconciliations)
      .where(and(gte(reconciliations.createdAt, start), lt(reconciliations.createdAt, nextDay(start))))
      .all()
      .map((r) => r.accountId),
  );
  return allAccounts.every((a) => done.has(a.id));
}

// The reminder's next `count` fire times: `daysBefore` days before each
// month's last day (0 = the last day, 1 = the second-last), at hour:minute.
// Times already past are dropped, and so is today's when `skipToday`.
export function reconcileReminderDates(
  now: Date,
  daysBefore: number,
  hour: number,
  minute: number,
  skipToday: boolean,
  count = 3,
): Date[] {
  const dates: Date[] = [];
  for (let m = 0; dates.length < count && m < count + 2; m++) {
    const lastDay = new Date(now.getFullYear(), now.getMonth() + m + 1, 0).getDate();
    const dayOfMonth = Math.max(1, lastDay - Math.max(0, daysBefore));
    const fireAt = new Date(now.getFullYear(), now.getMonth() + m, dayOfMonth, hour, minute, 0, 0);
    if (fireAt <= now) continue;
    if (skipToday && startOfDay(fireAt).getTime() === startOfDay(now).getTime()) continue;
    dates.push(fireAt);
  }
  return dates;
}
