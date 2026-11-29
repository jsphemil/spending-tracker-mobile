import { eq } from "drizzle-orm";

import { accounts } from "../db/schema";
import { canBeSpendable, countsAsSpendable, creditCardTotals, spendableTotals } from "../services/dashboardTotals";
import { createTestDb } from "./testDb";

type T = "savings" | "wallet" | "deposit" | "investment" | "credit_card";
const acct = (id: number, type: T, extra: { currency?: string; spendableEnabled?: boolean | null; creditLimitMinor?: number | null } = {}) => ({
  id,
  type,
  currency: extra.currency ?? "INR",
  spendableEnabled: extra.spendableEnabled ?? null,
  creditLimitMinor: extra.creditLimitMinor ?? null,
});
// 1 USD = 80 INR; EUR has no rate, so it counts as 0 (as useBaseConverter does).
const toBase = (m: number, c: string) => (c === "INR" ? m : c === "USD" ? m * 80 : 0);

describe("spendable balance", () => {
  it("defaults to savings and wallet, honours the tick, never counts a card", () => {
    expect(countsAsSpendable(acct(1, "savings"))).toBe(true);
    expect(countsAsSpendable(acct(1, "wallet"))).toBe(true);
    expect(countsAsSpendable(acct(1, "deposit"))).toBe(false);
    expect(countsAsSpendable(acct(1, "investment"))).toBe(false);
    expect(countsAsSpendable(acct(1, "investment", { spendableEnabled: true }))).toBe(true);
    expect(countsAsSpendable(acct(1, "savings", { spendableEnabled: false }))).toBe(false);
    expect(countsAsSpendable(acct(1, "credit_card", { spendableEnabled: true }))).toBe(false);
    expect(canBeSpendable({ type: "credit_card" })).toBe(false);
  });

  it("totals ticked accounts in base; negatives reduce it; no-rate currencies add nothing", () => {
    const list = [
      acct(1, "savings"),
      acct(2, "wallet"),
      acct(3, "deposit"),
      acct(4, "savings", { currency: "USD" }),
      acct(5, "wallet", { currency: "EUR" }),
      acct(6, "credit_card"),
    ];
    const balances = new Map([
      [1, 500000],
      [2, -20000],
      [3, 9900000],
      [4, 10000],
      [5, 70000],
      [6, -300000],
    ]);
    const { rows, totalBaseMinor } = spendableTotals(list, balances, toBase);
    expect(rows.map((r) => r.account.id)).toEqual([1, 2, 4, 5]);
    expect(rows.find((r) => r.account.id === 4)!.balanceMinor).toBe(10000); // own currency
    expect(totalBaseMinor).toBe(500000 - 20000 + 800000);
  });

  it("is zero with no accounts or no balance yet", () => {
    expect(spendableTotals([], new Map(), toBase).totalBaseMinor).toBe(0);
    expect(spendableTotals([acct(1, "savings")], new Map(), toBase)).toEqual({
      rows: [{ account: acct(1, "savings"), balanceMinor: 0 }],
      totalBaseMinor: 0,
    });
  });
});

describe("credit cards", () => {
  it("sums owed, limit and available; in-credit owes 0; no-limit counts in owed only", () => {
    const list = [
      acct(1, "credit_card", { creditLimitMinor: 10000000 }),
      acct(2, "credit_card", { creditLimitMinor: 5000000 }),
      acct(3, "credit_card"), // no limit
      acct(4, "savings"),
    ];
    const balances = new Map([
      [1, -2500000],
      [2, 120000], // in credit
      [3, -400000],
      [4, 999],
    ]);
    const t = creditCardTotals(list, balances, toBase);
    expect(t.rows.map((r) => [r.account.id, r.owedMinor, r.availableMinor, r.overLimit])).toEqual([
      [1, 2500000, 7500000, false],
      [2, 0, 5000000, false],
      [3, 400000, null, false],
    ]);
    expect(t.owedBaseMinor).toBe(2900000);
    expect(t.limitBaseMinor).toBe(15000000);
    expect(t.availableBaseMinor).toBe(12500000);
    // Only owed on limited cards counts toward usage: 25,000 / 1,50,000.
    expect(t.usagePercent).toBe(17);
  });

  it("flags an over-limit card, floors its available credit, and lets usage pass 100%", () => {
    const t = creditCardTotals([acct(1, "credit_card", { creditLimitMinor: 100000 })], new Map([[1, -130000]]), toBase);
    expect(t.rows[0]).toMatchObject({ owedMinor: 130000, availableMinor: 0, overLimit: true });
    expect(t.availableBaseMinor).toBe(0);
    expect(t.usagePercent).toBe(130);
  });

  it("converts foreign cards, and has no usage without a limit", () => {
    const t = creditCardTotals(
      [acct(1, "credit_card", { currency: "USD", creditLimitMinor: 100000 }), acct(2, "credit_card")],
      new Map([[1, -50000]]),
      toBase,
    );
    expect(t.owedBaseMinor).toBe(4000000);
    expect(t.limitBaseMinor).toBe(8000000);
    expect(t.usagePercent).toBe(50);
    expect(creditCardTotals([acct(2, "credit_card")], new Map([[2, -1]]), toBase).usagePercent).toBeNull();
    expect(creditCardTotals([], new Map(), toBase).rows).toEqual([]);
  });
});

describe("migration 0022", () => {
  it("adds spendable_enabled, null by default, so existing accounts follow their type", () => {
    const db = createTestDb();
    const id = db
      .insert(accounts)
      .values({ name: "HDFC", type: "savings", color: "#000", icon: "bank", currency: "INR" })
      .returning({ id: accounts.id })
      .get().id;
    const row = db.select().from(accounts).where(eq(accounts.id, id)).get()!;
    expect(row.spendableEnabled).toBeNull();
    expect(countsAsSpendable(row)).toBe(true);
  });
});
