import { eq } from "drizzle-orm";

import { accounts, categories, reconciliations, recurringRules, transactions } from "../db/schema";
import { getAccountBalanceMinor } from "../services/balance";
import {
  actualBalanceFromInput,
  allAccountsReconciledOn,
  appBalanceAtEndOf,
  earliestReconcileDay,
  laterEntriesThisMonth,
  lastReconciliation,
  reconcileReminderDates,
  reconciliationHistory,
  saveReconciliations,
} from "../services/reconciliation";
import { closeTestDb, createTestDb, insertAccount, type TestDb } from "./testDb";

let db: TestDb;

beforeEach(() => {
  db = createTestDb();
});

afterEach(() => {
  closeTestDb(db);
});

const NOW = new Date(2026, 10, 29, 18, 30); // 29 Nov 2026, 18:30 local
const EARLY = new Date(2026, 0, 1);

function account(overrides: Parameters<typeof insertAccount>[1] = {}) {
  const id = insertAccount(db, overrides);
  db.update(accounts).set({ createdAt: EARLY }).where(eq(accounts.id, id)).run();
  return id;
}

function addTx(values: Partial<typeof transactions.$inferInsert> & { accountId: number }) {
  db.insert(transactions)
    .values({ type: "income", amountMinor: 0, date: new Date(2026, 10, 1), ...values })
    .run();
}

const adjustments = () => db.select().from(transactions).where(eq(transactions.description, "Balance reconciliation")).all();

describe("saveReconciliations", () => {
  it("writes an expense when the real balance is lower, under an existing Adjusting category", () => {
    const id = account();
    addTx({ accountId: id, type: "income", amountMinor: 10000 });
    const [existing] = db
      .insert(categories)
      .values({ name: "Adjusting", kind: "expense", icon: "x", color: "#000" })
      .returning({ id: categories.id })
      .all();

    const result = saveReconciliations(db, { asOfDate: NOW, entries: [{ accountId: id, actualBalanceMinor: 9200 }] }, NOW);

    expect(result).toEqual({ checks: 1, adjustments: 1, wroteExpense: true });
    const [adj] = adjustments();
    expect(adj).toMatchObject({ type: "expense", amountMinor: 800, categoryId: existing.id, accountId: id });
    expect(adj.date.getTime()).toBe(NOW.getTime());
    expect(getAccountBalanceMinor(db, id)).toBe(9200);
    expect(db.select().from(categories).all()).toHaveLength(1);
  });

  it("writes income when the real balance is higher, creating Adjusting (income) if missing", () => {
    const id = account();
    addTx({ accountId: id, type: "income", amountMinor: 10000 });

    saveReconciliations(db, { asOfDate: NOW, entries: [{ accountId: id, actualBalanceMinor: 10500 }], note: "Interest" }, NOW);

    const [cat] = db.select().from(categories).all();
    expect(cat).toMatchObject({ name: "Adjusting", kind: "income" });
    const [adj] = db.select().from(transactions).where(eq(transactions.description, "Interest")).all();
    expect(adj).toMatchObject({ type: "income", amountMinor: 500, categoryId: cat.id });
  });

  it("records a matching check with no transaction", () => {
    const id = account();
    addTx({ accountId: id, type: "income", amountMinor: 10000 });

    const result = saveReconciliations(db, { asOfDate: NOW, entries: [{ accountId: id, actualBalanceMinor: 10000 }] }, NOW);

    expect(result.adjustments).toBe(0);
    expect(adjustments()).toHaveLength(0);
    const [rec] = db.select().from(reconciliations).all();
    expect(rec).toMatchObject({ transactionId: null, adjustmentAmountMinor: null, appBalanceMinor: 10000 });
    expect(lastReconciliation(db, id)?.adjustmentState).toBe("none");
  });

  it("compares with the end of the chosen day, ignoring later entries, and dates a past adjustment at noon", () => {
    const id = account();
    addTx({ accountId: id, type: "income", amountMinor: 10000, date: new Date(2026, 10, 1) });
    addTx({ accountId: id, type: "expense", amountMinor: 3000, date: new Date(2026, 10, 30, 9) });
    const day = new Date(2026, 10, 28);

    expect(appBalanceAtEndOf(db, id, day)).toBe(10000);
    expect(laterEntriesThisMonth(db, id, day)).toBe(1);
    expect(laterEntriesThisMonth(db, id, new Date(2026, 10, 30))).toBe(0);

    saveReconciliations(db, { asOfDate: day, entries: [{ accountId: id, actualBalanceMinor: 9000 }] }, NOW);

    const [adj] = adjustments();
    expect(adj.amountMinor).toBe(1000);
    expect(adj.date.getTime()).toBe(new Date(2026, 10, 28, 12).getTime());
    expect(appBalanceAtEndOf(db, id, day)).toBe(9000);
  });

  it("counts transfers on both legs in the app balance", () => {
    const a = account({ name: "A" });
    const b = account({ name: "B" });
    addTx({ accountId: a, type: "income", amountMinor: 10000 });
    addTx({ accountId: a, toAccountId: b, type: "transfer", amountMinor: 4000 });

    saveReconciliations(db, { asOfDate: NOW, entries: [{ accountId: b, actualBalanceMinor: 4000 }] }, NOW);

    expect(adjustments()).toHaveLength(0);
    expect(db.select().from(reconciliations).get()?.appBalanceMinor).toBe(4000);
  });

  it("treats a credit card entry as the amount owed", () => {
    const card = account({ type: "credit_card", creditLimitMinor: 100000 });
    addTx({ accountId: card, type: "expense", amountMinor: 20000 });

    expect(actualBalanceFromInput("credit_card", 25000, false)).toBe(-25000);
    expect(actualBalanceFromInput("credit_card", 500, true)).toBe(500);
    expect(actualBalanceFromInput("savings", -300, false)).toBe(-300);

    saveReconciliations(db, { asOfDate: NOW, entries: [{ accountId: card, actualBalanceMinor: -25000 }] }, NOW);
    expect(adjustments()[0]).toMatchObject({ type: "expense", amountMinor: 5000 });
    expect(getAccountBalanceMinor(db, card)).toBe(-25000);
  });

  it("saves a batch all-or-nothing", () => {
    const ok = account({ name: "Old" });
    const young = account({ name: "Young" });
    db.update(accounts).set({ createdAt: new Date(2026, 10, 20) }).where(eq(accounts.id, young)).run();

    expect(() =>
      saveReconciliations(
        db,
        {
          asOfDate: new Date(2026, 10, 10),
          entries: [
            { accountId: ok, actualBalanceMinor: 500 },
            { accountId: young, actualBalanceMinor: 500 },
          ],
        },
        NOW,
      ),
    ).toThrow("Young didn't exist yet");
    expect(db.select().from(reconciliations).all()).toHaveLength(0);
    expect(adjustments()).toHaveLength(0);
  });

  it("materializes recurring entries due by the day before reading the balance, and ignores later ones", () => {
    const id = account();
    addTx({ accountId: id, type: "income", amountMinor: 10000, date: new Date(2026, 10, 1) });
    // A rule nobody has materialized yet: due 15 Nov, then 15 Dec.
    db.insert(recurringRules)
      .values({
        type: "income",
        amountMinor: 5000,
        accountId: id,
        intervalCount: 1,
        intervalUnit: "month",
        startDate: new Date(2026, 10, 15),
      })
      .run();
    expect(db.select().from(transactions).all()).toHaveLength(1);

    const result = saveReconciliations(
      db,
      { asOfDate: new Date(2026, 10, 28), entries: [{ accountId: id, actualBalanceMinor: 15000 }] },
      NOW,
    );

    expect(result.adjustments).toBe(0);
    expect(db.select().from(reconciliations).get()?.appBalanceMinor).toBe(15000);
    const generated = db.select().from(transactions).where(eq(transactions.isRecurringGenerated, true)).all();
    expect(generated.map((t) => t.date.getTime())).toContain(new Date(2026, 10, 15).getTime());
  });

  it("reconciles the sending side of a transfer", () => {
    const a = account({ name: "A" });
    const b = account({ name: "B" });
    addTx({ accountId: a, type: "income", amountMinor: 10000 });
    addTx({ accountId: a, toAccountId: b, type: "transfer", amountMinor: 4000 });

    saveReconciliations(db, { asOfDate: NOW, entries: [{ accountId: a, actualBalanceMinor: 6000 }] }, NOW);
    expect(adjustments()).toHaveLength(0);
  });

  it("keeps an untouched adjustment intact when the clock has milliseconds", () => {
    const id = account();
    const now = new Date(2026, 10, 29, 18, 30, 12, 987);
    saveReconciliations(db, { asOfDate: now, entries: [{ accountId: id, actualBalanceMinor: 700 }] }, now);
    expect(lastReconciliation(db, id)?.adjustmentState).toBe("intact");
  });

  it("refuses a future date", () => {
    const id = account();
    expect(() =>
      saveReconciliations(db, { asOfDate: new Date(2026, 10, 30), entries: [{ accountId: id, actualBalanceMinor: 1 }] }, NOW),
    ).toThrow("future");
  });

  it("allows the earliest entry's day when it predates the account's creation", () => {
    const id = account();
    db.update(accounts).set({ createdAt: new Date(2026, 10, 20) }).where(eq(accounts.id, id)).run();
    addTx({ accountId: id, isOpeningBalance: true, amountMinor: 100, date: new Date(2026, 5, 3, 15) });
    expect(earliestReconcileDay(db, { id, createdAt: new Date(2026, 10, 20) })).toEqual(new Date(2026, 5, 3));

    saveReconciliations(db, { asOfDate: new Date(2026, 5, 3), entries: [{ accountId: id, actualBalanceMinor: 150 }] }, NOW);
    expect(adjustments()[0]).toMatchObject({ type: "income", amountMinor: 50 });
    expect(() =>
      saveReconciliations(db, { asOfDate: new Date(2026, 5, 2), entries: [{ accountId: id, actualBalanceMinor: 0 }] }, NOW),
    ).toThrow("didn't exist yet");
  });
});

describe("reconciliationHistory", () => {
  it("flags an edited adjustment, a deleted one, and a balance changed since", () => {
    const id = account();
    addTx({ accountId: id, type: "income", amountMinor: 10000 });
    saveReconciliations(db, { asOfDate: NOW, entries: [{ accountId: id, actualBalanceMinor: 9000 }] }, NOW);
    expect(lastReconciliation(db, id)).toMatchObject({ adjustmentState: "intact", changedSinceMinor: null });

    // A new note is not an edit.
    const [adj] = adjustments();
    db.update(transactions).set({ description: "Bank fee" }).where(eq(transactions.id, adj.id)).run();
    expect(lastReconciliation(db, id)?.adjustmentState).toBe("intact");

    db.update(transactions).set({ amountMinor: 900 }).where(eq(transactions.id, adj.id)).run();
    expect(lastReconciliation(db, id)).toMatchObject({ adjustmentState: "edited", changedSinceMinor: 100 });

    db.delete(transactions).where(eq(transactions.id, adj.id)).run();
    expect(lastReconciliation(db, id)).toMatchObject({ adjustmentState: "deleted", changedSinceMinor: 1000, transactionId: null });
  });

  it("flags a backdated entry, but only on the newest check for that day", () => {
    const id = account();
    addTx({ accountId: id, type: "income", amountMinor: 10000 });
    saveReconciliations(db, { asOfDate: NOW, entries: [{ accountId: id, actualBalanceMinor: 9000 }] }, new Date(2026, 10, 29, 10));
    saveReconciliations(db, { asOfDate: NOW, entries: [{ accountId: id, actualBalanceMinor: 8500 }] }, NOW);
    addTx({ accountId: id, type: "expense", amountMinor: 200, date: new Date(2026, 10, 15) });

    const [newest, older] = reconciliationHistory(db, id);
    expect(newest.actualBalanceMinor).toBe(8500);
    expect(newest.changedSinceMinor).toBe(-200);
    expect(older.changedSinceMinor).toBeNull();
  });

  it("survives the adjustment's deletion, then goes with the account (deleteAccount's own statements)", () => {
    const id = account();
    addTx({ accountId: id, isOpeningBalance: true, type: "income", amountMinor: 1000, date: new Date(2025, 11, 1) });
    saveReconciliations(db, { asOfDate: NOW, entries: [{ accountId: id, actualBalanceMinor: 800 }] }, NOW);
    const [adj] = adjustments();

    // Deleting the adjustment the normal way leaves the check, flagged.
    db.delete(transactions).where(eq(transactions.id, adj.id)).run();
    expect(lastReconciliation(db, id)).toMatchObject({ adjustmentState: "deleted", transactionId: null });

    // Same order as db/actions/accounts.ts deleteAccount, once only the opening balance is left.
    db.delete(recurringRules).where(eq(recurringRules.accountId, id)).run();
    db.delete(transactions).where(eq(transactions.accountId, id)).run();
    expect(() => db.delete(accounts).where(eq(accounts.id, id)).run()).not.toThrow();
    expect(db.select().from(reconciliations).all()).toHaveLength(0);
  });

  it("is deleted along with its account", () => {
    const id = account();
    saveReconciliations(db, { asOfDate: NOW, entries: [{ accountId: id, actualBalanceMinor: 0 }] }, NOW);
    db.delete(accounts).where(eq(accounts.id, id)).run();
    expect(db.select().from(reconciliations).all()).toHaveLength(0);
  });
});

describe("allAccountsReconciledOn", () => {
  it("is true only once every account has a check made that day", () => {
    const a = account({ name: "A" });
    const b = account({ name: "B" });
    expect(allAccountsReconciledOn(db, NOW)).toBe(false);
    saveReconciliations(db, { asOfDate: NOW, entries: [{ accountId: a, actualBalanceMinor: 0 }] }, NOW);
    expect(allAccountsReconciledOn(db, NOW)).toBe(false);
    saveReconciliations(db, { asOfDate: new Date(2026, 10, 2), entries: [{ accountId: b, actualBalanceMinor: 0 }] }, NOW);
    expect(allAccountsReconciledOn(db, NOW)).toBe(true);
  });
});

describe("reconcileReminderDates", () => {
  const d = (y: number, m: number, day: number, h = 20) => new Date(y, m, day, h, 0, 0, 0);

  it("lands on the second-last day across 30-, 31- and 28-day months", () => {
    expect(reconcileReminderDates(d(2026, 10, 1, 9), 1, 20, 0, false)).toEqual([
      d(2026, 10, 29),
      d(2026, 11, 30),
      d(2027, 0, 30),
    ]);
    expect(reconcileReminderDates(d(2027, 1, 1, 9), 1, 20, 0, false)[0]).toEqual(d(2027, 1, 27));
  });

  it("uses the last day for 0 and skips a time already past", () => {
    expect(reconcileReminderDates(d(2026, 10, 30, 21), 0, 20, 0, false)[0]).toEqual(d(2026, 11, 31));
    expect(reconcileReminderDates(d(2026, 10, 29, 21), 1, 20, 0, false)[0]).toEqual(d(2026, 11, 30));
  });

  it("skips today's reminder when everything is already reconciled", () => {
    expect(reconcileReminderDates(d(2026, 10, 29, 9), 1, 20, 0, true)[0]).toEqual(d(2026, 11, 30));
  });
});
