import type { accounts } from "../db/schema";

type Account = typeof accounts.$inferSelect;
type ToBase = (amountMinor: number, currency: string) => number;

// Spendable balance and Credit cards (spec.md §5.28). Both take the
// month-end balances the Dashboard already has (useMonthPosition's
// accountBalanceAsOf, the same figure the account screens show) and only
// add them up. Per-account figures stay in the account's currency; totals
// are in base, where a foreign currency with no cached rate counts as 0
// and the screen flags it (useBaseConverter).
// Mirrored in WidgetSqliteReader.kt — keep the two in step.

export const SPENDABLE_TYPES = ["savings", "wallet", "deposit", "investment"] as const;

export function canBeSpendable(account: Pick<Account, "type">): boolean {
  return (SPENDABLE_TYPES as readonly string[]).includes(account.type);
}

// Savings and wallet count by default; the account's own tick wins.
// Credit cards never count, whatever is stored.
export function countsAsSpendable(account: Pick<Account, "type" | "spendableEnabled">): boolean {
  if (!canBeSpendable(account)) return false;
  return account.spendableEnabled ?? (account.type === "savings" || account.type === "wallet");
}

export function spendableTotals<A extends Pick<Account, "id" | "type" | "currency" | "spendableEnabled">>(
  list: readonly A[],
  balances: ReadonlyMap<number, number>,
  toBaseMinor: ToBase,
) {
  const rows = list
    .filter(countsAsSpendable)
    .map((account) => ({ account, balanceMinor: balances.get(account.id) ?? 0 }));
  // Negative balances (an overdrawn account) reduce the total: it's money
  // you don't have.
  const totalBaseMinor = rows.reduce((sum, r) => sum + toBaseMinor(r.balanceMinor, r.account.currency), 0);
  return { rows, totalBaseMinor };
}

export function creditCardTotals<A extends Pick<Account, "id" | "type" | "currency" | "creditLimitMinor">>(
  list: readonly A[],
  balances: ReadonlyMap<number, number>,
  toBaseMinor: ToBase,
) {
  const rows = list
    .filter((a) => a.type === "credit_card")
    .map((account) => {
      // A card in credit owes nothing (same as Net worth's debt figure).
      const owedMinor = Math.max(0, -(balances.get(account.id) ?? 0));
      const limitMinor = account.creditLimitMinor;
      return {
        account,
        owedMinor,
        limitMinor,
        // Floored at zero; overLimit says when the card is past it.
        availableMinor: limitMinor == null ? null : Math.max(0, limitMinor - owedMinor),
        overLimit: limitMinor != null && owedMinor > limitMinor,
      };
    });

  let owedBaseMinor = 0;
  let limitBaseMinor = 0;
  let availableBaseMinor = 0;
  // Owed on cards that have a limit — what the usage % is measured against,
  // so a card with no limit can't push usage past what the limits cover.
  let owedOnLimitedBaseMinor = 0;
  for (const r of rows) {
    const owed = toBaseMinor(r.owedMinor, r.account.currency);
    owedBaseMinor += owed;
    if (r.limitMinor != null) {
      limitBaseMinor += toBaseMinor(r.limitMinor, r.account.currency);
      availableBaseMinor += toBaseMinor(r.availableMinor ?? 0, r.account.currency);
      owedOnLimitedBaseMinor += owed;
    }
  }
  const usagePercent = limitBaseMinor > 0 ? Math.round((owedOnLimitedBaseMinor / limitBaseMinor) * 100) : null;

  return { rows, owedBaseMinor, limitBaseMinor, availableBaseMinor, usagePercent };
}
