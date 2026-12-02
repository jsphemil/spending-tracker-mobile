import fs from "fs";
import path from "path";
import Database from "better-sqlite3";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/better-sqlite3";

import * as schema from "../db/schema";
import { recurringRules, recurringSkips, settings, tags, transactionTags, transactions } from "../db/schema";
import { toLocalDateString } from "../services/period";
import {
  createRecurringSeries,
  deleteSingleOccurrence,
  editFutureOccurrences,
  editSingleOccurrence,
  ensureMaterialized,
  loadPendingItems,
  markPaid,
  pendingOccurrences,
  previewGlobalRecurringMode,
  setGlobalRecurringMode,
  setRuleModeOverride,
  skipOccurrence,
} from "../services/recurrence";
import { closeTestDb, createTestDb, insertAccount, type TestDb } from "./testDb";

// Manual recording of recurring payments (spec.md section 5.29, 5.3.0).
let db: TestDb;
const TODAY = new Date(2026, 7, 12); // 2026-08-12

beforeEach(() => {
  jest.useFakeTimers().setSystemTime(TODAY);
  db = createTestDb();
});
afterEach(() => {
  closeTestDb(db);
  jest.useRealTimers();
});

const day = (y: number, m: number, d: number) => new Date(y, m - 1, d);
const MONTHLY = { intervalCount: 1, intervalUnit: "month" as const, endDate: null };

function input(accountId: number, over: Partial<Parameters<typeof createRecurringSeries>[1]> = {}) {
  return {
    type: "expense" as const,
    amountMinor: 50000,
    date: day(2026, 6, 1),
    accountId,
    toAccountId: null,
    categoryId: null,
    description: "Rent",
    tagIds: [] as number[],
    ...over,
  };
}

const setGlobal = (manual: boolean) => db.insert(settings).values({ recurringManualGlobal: manual }).run();
const rowDates = () =>
  db.select().from(transactions).orderBy(transactions.date).all().map((r) => toLocalDateString(r.date));
const pendingDates = () => loadPendingItems(db, TODAY).map((p) => toLocalDateString(p.date));

describe("defaults", () => {
  it("new columns default to Automatic and follow-global", () => {
    setGlobal(false);
    const accountId = insertAccount(db);
    const ruleId = createRecurringSeries(db, input(accountId), MONTHLY);
    expect(db.select().from(settings).get()!.recurringManualGlobal).toBe(false);
    expect(db.select().from(recurringRules).where(eq(recurringRules.id, ruleId)).get()!.manualOverride).toBeNull();
    // Automatic: materialized ahead as before, nothing pending.
    expect(rowDates()).toEqual(["2026-06-01", "2026-07-01", "2026-08-01", "2026-09-01", "2026-10-01", "2026-11-01"]);
    expect(pendingDates()).toEqual([]);
  });

  it("with no settings row at all, behaves as Automatic", () => {
    const accountId = insertAccount(db);
    createRecurringSeries(db, input(accountId), MONTHLY);
    expect(rowDates()).toContain("2026-11-01");
  });
});

describe("Manual mode", () => {
  it("records only the entered occurrence; the due ones become pending", () => {
    setGlobal(true);
    const accountId = insertAccount(db);
    createRecurringSeries(db, input(accountId), MONTHLY);
    expect(rowDates()).toEqual(["2026-06-01"]);
    ensureMaterialized(db);
    expect(rowDates()).toEqual(["2026-06-01"]); // nothing recorded by itself
    expect(pendingDates()).toEqual(["2026-07-01", "2026-08-01"]); // 09-01 isn't due yet
  });

  it("a per-rule Automatic override beats global Manual, and Manual beats global Automatic", () => {
    setGlobal(true);
    const accountId = insertAccount(db);
    createRecurringSeries(db, input(accountId, { description: "Auto" }), MONTHLY, false);
    expect(rowDates()).toContain("2026-11-01");
    expect(pendingDates()).toEqual([]);

    db.delete(transactions).run();
    db.delete(recurringRules).run();
    db.update(settings).set({ recurringManualGlobal: false }).run();
    createRecurringSeries(db, input(accountId, { description: "Man" }), MONTHLY, true);
    expect(rowDates()).toEqual(["2026-06-01"]);
    expect(pendingDates()).toEqual(["2026-07-01", "2026-08-01"]);
  });
});

describe("pendingOccurrences (pure)", () => {
  const rule = {
    id: 1,
    startDate: day(2026, 1, 1),
    endDate: null as Date | null,
    materializedThrough: null as Date | null,
    intervalCount: 1,
    intervalUnit: "month" as const,
  };
  const floor = day(2020, 1, 1);

  it("starts at the start date, never before it, and stops today", () => {
    const out = pendingOccurrences([rule], new Set(), day(2026, 3, 15), floor);
    expect(out.map((o) => toLocalDateString(o.date))).toEqual(["2026-01-01", "2026-02-01", "2026-03-01"]);
    expect(pendingOccurrences([{ ...rule, startDate: day(2026, 6, 1) }], new Set(), day(2026, 3, 15), floor)).toEqual([]);
  });

  it("stops at the end date, respects the watermark, handled keys and the lookback floor", () => {
    const ended = { ...rule, endDate: day(2026, 2, 15) };
    expect(pendingOccurrences([ended], new Set(), day(2026, 8, 1), floor).length).toBe(2);
    const wm = { ...rule, materializedThrough: day(2026, 2, 1) };
    expect(pendingOccurrences([wm], new Set(), day(2026, 4, 2), floor).map((o) => toLocalDateString(o.date))).toEqual([
      "2026-03-01",
      "2026-04-01",
    ]);
    const handled = new Set([`1:${day(2026, 3, 1).getTime()}`]);
    expect(pendingOccurrences([wm], handled, day(2026, 4, 2), floor).map((o) => toLocalDateString(o.date))).toEqual(["2026-04-01"]);
    expect(pendingOccurrences([rule], new Set(), day(2026, 8, 1), day(2026, 7, 1)).length).toBe(2); // Jul, Aug only
  });
});

describe("markPaid / skipOccurrence", () => {
  function manualRule(withTag = false) {
    setGlobal(true);
    const accountId = insertAccount(db);
    const tagIds = withTag ? [db.insert(tags).values({ name: "Home" }).returning({ id: tags.id }).all()[0].id] : [];
    const ruleId = createRecurringSeries(db, input(accountId, { tagIds }), MONTHLY);
    return { accountId, ruleId, tagIds };
  }

  it("records the occurrence like Automatic would (shape + tags), once", () => {
    const { ruleId, tagIds, accountId } = manualRule(true);
    const first = markPaid(db, ruleId, day(2026, 7, 1));
    const again = markPaid(db, ruleId, day(2026, 7, 1)); // double tap
    expect(first).not.toBeNull();
    expect(again).toBe(first);
    const row = db.select().from(transactions).where(eq(transactions.id, first!)).get()!;
    expect(row).toMatchObject({ amountMinor: 50000, accountId, recurringRuleId: ruleId, isRecurringGenerated: true, type: "expense" });
    expect(toLocalDateString(row.occurrenceDate!)).toBe("2026-07-01");
    expect(db.select().from(transactionTags).where(eq(transactionTags.transactionId, first!)).all().map((t) => t.tagId)).toEqual(tagIds);
    expect(pendingDates()).toEqual(["2026-08-01"]);
  });

  it("a recorded occurrence can be edited with the normal 'just this one' edit", () => {
    const { ruleId, accountId } = manualRule();
    const id = markPaid(db, ruleId, day(2026, 7, 1))!;
    editSingleOccurrence(db, { id, recurringRuleId: ruleId, occurrenceDate: day(2026, 7, 1) }, { ...input(accountId), amountMinor: 61000, date: day(2026, 7, 3) });
    const row = db.select().from(transactions).where(eq(transactions.id, id)).get()!;
    expect(row.amountMinor).toBe(61000);
    expect(row.isRecurringException).toBe(true);
    expect(pendingDates()).toEqual(["2026-08-01"]);
  });

  it("skip removes it from pending without creating a transaction, idempotently", () => {
    const { ruleId } = manualRule();
    skipOccurrence(db, ruleId, day(2026, 7, 1));
    skipOccurrence(db, ruleId, day(2026, 7, 1));
    expect(db.select().from(recurringSkips).all().length).toBe(1);
    expect(rowDates()).toEqual(["2026-06-01"]);
    expect(pendingDates()).toEqual(["2026-08-01"]);
  });

  it("marking a skipped occurrence paid lifts the skip", () => {
    const { ruleId } = manualRule();
    skipOccurrence(db, ruleId, day(2026, 7, 1));
    markPaid(db, ruleId, day(2026, 7, 1));
    expect(db.select().from(recurringSkips).all().length).toBe(0);
    expect(rowDates()).toEqual(["2026-06-01", "2026-07-01"]);
  });

  it("deleting a recorded occurrence does not bring it back as pending", () => {
    const { ruleId } = manualRule();
    const id = markPaid(db, ruleId, day(2026, 7, 1))!;
    deleteSingleOccurrence(db, id);
    expect(rowDates()).toEqual(["2026-06-01"]);
    expect(pendingDates()).toEqual(["2026-08-01"]);
  });

  it("markPaid on a missing rule returns null", () => {
    expect(markPaid(db, 999, day(2026, 7, 1))).toBeNull();
  });
});

describe("switching modes", () => {
  it("Manual to Automatic records the backlog on its due dates; paid and skipped are not touched", () => {
    setGlobal(true);
    const accountId = insertAccount(db);
    const rent = createRecurringSeries(db, input(accountId), MONTHLY); // 06-01 recorded
    markPaid(db, rent, day(2026, 8, 1));
    skipOccurrence(db, rent, day(2026, 7, 1));
    const gym = createRecurringSeries(db, input(accountId, { description: "Gym", date: day(2026, 6, 15) }), MONTHLY);
    expect(gym).toBeGreaterThan(rent);
    expect(pendingDates()).toEqual(["2026-07-15"]); // rent has none left; gym's 08-15 isn't due

    expect(previewGlobalRecurringMode(db, false)).toEqual({ removed: 0, recorded: 1 });
    expect(db.select().from(settings).get()!.recurringManualGlobal).toBe(true); // preview changed nothing
    expect(setGlobalRecurringMode(db, false)).toEqual({ removed: 0, recorded: 1 });
    expect(db.select().from(settings).get()!.recurringManualGlobal).toBe(false);

    expect(pendingDates()).toEqual([]);
    ensureMaterialized(db);
    const dates = db.select().from(transactions).orderBy(transactions.date).all().map((r) => `${r.description}:${toLocalDateString(r.date)}`);
    expect(dates).toContain("Gym:2026-07-15");
    expect(dates).not.toContain("Rent:2026-07-01"); // skipped stays skipped
    expect(dates.filter((d) => d === "Rent:2026-08-01").length).toBe(1); // no duplicate
    expect(dates).toContain("Rent:2026-11-01"); // automatic ahead again
  });

  it("Automatic to Manual keeps recorded rows, removes unedited future ones, then asks when due", () => {
    setGlobal(false);
    const accountId = insertAccount(db);
    const ruleId = createRecurringSeries(db, input(accountId), MONTHLY); // 06-01 .. 11-01
    // The owner edited the 10-01 payment: that row is theirs and must stay.
    const tenth = db.select().from(transactions).all().find((r) => toLocalDateString(r.date) === "2026-10-01")!;
    editSingleOccurrence(db, { id: tenth.id, recurringRuleId: ruleId, occurrenceDate: tenth.occurrenceDate! }, { ...input(accountId), amountMinor: 70000, date: day(2026, 10, 2) });

    expect(previewGlobalRecurringMode(db, true)).toEqual({ removed: 2, recorded: 0 }); // 09-01 and 11-01
    expect(setGlobalRecurringMode(db, true)).toEqual({ removed: 2, recorded: 0 });
    expect(rowDates()).toEqual(["2026-06-01", "2026-07-01", "2026-08-01", "2026-10-02"]);
    expect(pendingDates()).toEqual([]); // 08-01 already recorded; 09-01 not yet due

    jest.setSystemTime(day(2026, 9, 5));
    ensureMaterialized(db);
    expect(loadPendingItems(db, day(2026, 9, 5)).map((p) => toLocalDateString(p.date))).toEqual(["2026-09-01"]);
    expect(rowDates()).not.toContain("2026-09-01");
  });

  it("a per-rule switch changes only that rule and reports the same counts as it applies", () => {
    setGlobal(false);
    const accountId = insertAccount(db);
    const a = createRecurringSeries(db, input(accountId, { description: "A" }), MONTHLY);
    const b = createRecurringSeries(db, input(accountId, { description: "B" }), MONTHLY);
    const preview = previewGlobalRecurringMode(db, true);
    expect(setRuleModeOverride(db, a, true)).toEqual({ removed: 3, recorded: 0 }); // 09-01, 10-01, 11-01
    expect(preview.removed).toBe(6); // both rules follow global
    expect(db.select().from(recurringRules).where(eq(recurringRules.id, a)).get()!.manualOverride).toBe(true);
    expect(db.select().from(recurringRules).where(eq(recurringRules.id, b)).get()!.manualOverride).toBeNull();
    // B still has its automatic rows.
    expect(db.select().from(transactions).where(eq(transactions.recurringRuleId, b)).all().length).toBe(6);
  });

  it("a rule with its own override keeps it when the global setting flips", () => {
    setGlobal(false);
    const accountId = insertAccount(db);
    const pinned = createRecurringSeries(db, input(accountId, { description: "Pinned" }), MONTHLY, false);
    setGlobalRecurringMode(db, true);
    expect(db.select().from(transactions).where(eq(transactions.recurringRuleId, pinned)).all().length).toBe(6);
    expect(pendingDates()).toEqual([]);
  });
});

describe("editing a Manual rule", () => {
  it("'this and future' keeps the edited payment as a row, carries the override, leaves old pending alone", () => {
    setGlobal(false);
    const accountId = insertAccount(db);
    const ruleId = createRecurringSeries(db, input(accountId), MONTHLY, true); // 06-01 recorded; 07-01, 08-01 pending
    const first = db.select().from(transactions).get()!;
    const newId = editFutureOccurrences(
      db,
      { id: first.id, recurringRuleId: ruleId, occurrenceDate: first.occurrenceDate! },
      { ...input(accountId), amountMinor: 55000, date: day(2026, 8, 1) },
      null,
    );
    const newRule = db.select().from(recurringRules).where(eq(recurringRules.id, newId)).get()!;
    expect(newRule.manualOverride).toBe(true);
    // The edited payment is recorded, not pending; the old rule's earlier
    // occurrences (07-01 was before the split? no: split at 06-01) are gone with the rows >= split.
    expect(rowDates()).toEqual(["2026-08-01"]);
    expect(db.select().from(transactions).get()!.amountMinor).toBe(55000);
    expect(pendingDates()).toEqual([]); // new rule: 09-01 not due; old rule closed before 06-01
  });
});

describe("upgrading an existing install (migration 0024)", () => {
  it("rules and settings that existed before 0024 stay Automatic and keep materializing", () => {
    // A database exactly as 5.2.x left it: migrations through 0023 only,
    // holding a real account, a settings row and a recurring rule.
    const sqlite = new Database(":memory:");
    sqlite.pragma("foreign_keys = ON");
    const journal = JSON.parse(fs.readFileSync(path.join(__dirname, "../drizzle/meta/_journal.json"), "utf-8")) as {
      entries: { tag: string }[];
    };
    const run = (tag: string) => sqlite.exec(fs.readFileSync(path.join(__dirname, `../drizzle/${tag}.sql`), "utf-8"));
    for (const entry of journal.entries.filter((e) => e.tag < "0024")) run(entry.tag);
    sqlite.exec(`
      INSERT INTO accounts (name, type, color, icon, currency) VALUES ('Old', 'savings', '#000', 'wallet', 'INR');
      INSERT INTO settings (display_name) VALUES ('Old user');
      INSERT INTO recurring_rules (type, amount_minor, account_id, interval_count, interval_unit, start_date, is_active)
        VALUES ('expense', 50000, 1, 1, 'month', ${day(2026, 6, 1).getTime() / 1000}, 1);
    `);

    run("0024_manual_recurring");

    const upgraded = drizzle(sqlite, { schema }) as unknown as TestDb;
    expect(upgraded.select().from(settings).get()!.recurringManualGlobal).toBe(false);
    expect(upgraded.select().from(recurringRules).get()!.manualOverride).toBeNull();
    expect(upgraded.select().from(recurringSkips).all()).toEqual([]);
    ensureMaterialized(upgraded);
    expect(
      upgraded.select().from(transactions).orderBy(transactions.date).all().map((r) => toLocalDateString(r.date)),
    ).toEqual(["2026-06-01", "2026-07-01", "2026-08-01", "2026-09-01", "2026-10-01", "2026-11-01"]);
    sqlite.close();
  });
});

describe("ensureMaterialized and Manual / skipped occurrences", () => {
  it("never materializes a Manual rule, even through a far-future date", () => {
    setGlobal(true);
    const accountId = insertAccount(db);
    createRecurringSeries(db, input(accountId), MONTHLY);
    ensureMaterialized(db, { through: day(2028, 1, 1) });
    expect(rowDates()).toEqual(["2026-06-01"]);
  });

  it("does not re-insert a deleted occurrence even when the watermark is behind it", () => {
    setGlobal(false);
    const accountId = insertAccount(db);
    const ruleId = createRecurringSeries(db, input(accountId), MONTHLY);
    const july = db.select().from(transactions).all().find((r) => toLocalDateString(r.date) === "2026-07-01")!;
    deleteSingleOccurrence(db, july.id); // records a skip
    db.update(recurringRules).set({ materializedThrough: day(2026, 5, 1) }).where(eq(recurringRules.id, ruleId)).run();
    ensureMaterialized(db);
    expect(rowDates()).not.toContain("2026-07-01");
    expect(rowDates()).toContain("2026-08-01");
  });
});

describe("month-end schedules", () => {
  it("a rule on the 31st lists, records and clears pending items consistently", () => {
    setGlobal(true);
    const accountId = insertAccount(db);
    const ruleId = createRecurringSeries(db, input(accountId, { date: day(2026, 1, 31) }), MONTHLY);
    const before = loadPendingItems(db, TODAY);
    expect(before.length).toBeGreaterThan(3);
    const first = before[0];
    markPaid(db, ruleId, first.date);
    const after = loadPendingItems(db, TODAY);
    expect(after.length).toBe(before.length - 1);
    expect(after.map((p) => p.date.getTime())).not.toContain(first.date.getTime());
    // Recording every one clears the list.
    for (const item of after) markPaid(db, ruleId, item.date);
    expect(loadPendingItems(db, TODAY)).toEqual([]);
  });
});

describe("rules started with a time of day", () => {
  it("a payment recorded today (14:35) is not removed as 'not yet due' when switching to Manual", () => {
    jest.setSystemTime(new Date(2026, 7, 12, 14, 35));
    setGlobal(false);
    const accountId = insertAccount(db);
    createRecurringSeries(db, input(accountId, { date: new Date(2026, 7, 12, 14, 35) }), MONTHLY);
    expect(db.select().from(transactions).all().length).toBeGreaterThan(1); // today's row + ahead
    expect(setGlobalRecurringMode(db, true).removed).toBe(3); // 09-12, 10-12, 11-12 only
    expect(db.select().from(transactions).all().length).toBe(1); // today's payment stays
    expect(loadPendingItems(db, day(2026, 8, 12))).toEqual([]);
  });

  it("with no watermark, an occurrence that starts today at 14:35 is pending today", () => {
    jest.setSystemTime(new Date(2026, 7, 12, 9, 0));
    setGlobal(true);
    const accountId = insertAccount(db);
    const ruleId = createRecurringSeries(db, input(accountId, { date: day(2026, 7, 1) }), MONTHLY);
    db.update(recurringRules).set({ startDate: new Date(2026, 7, 12, 14, 35), materializedThrough: null }).where(eq(recurringRules.id, ruleId)).run();
    expect(loadPendingItems(db, day(2026, 8, 12)).length).toBe(1);
  });
});
