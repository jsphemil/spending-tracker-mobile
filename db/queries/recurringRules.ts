import { useMemo } from "react";
import { useLiveQuery } from "drizzle-orm/expo-sqlite";
import { and, asc, desc, gte, isNotNull } from "drizzle-orm";

import { occurrenceKey, pendingItems, type PendingItem } from "../../services/recurrence";
import { db } from "../client";
import { recurringRules, recurringSkips, transactions } from "../schema";
import { useSettings } from "./settings";

// All rules, active or closed. Commitments decides which to show: active
// rules, plus a closed rule (ended by an "edit this and future" split) while
// it still has an already-generated occurrence that hasn't happened yet.
export function useRecurringRules() {
  return useLiveQuery(db.select().from(recurringRules).orderBy(desc(recurringRules.amountMinor)));
}

// Generated occurrences dated today or later, soonest first — the real rows
// that will post, including "just this one" edits.
export function useUpcomingRecurringTransactions(today: Date) {
  return useLiveQuery(
    db
      .select({
        id: transactions.id,
        recurringRuleId: transactions.recurringRuleId,
        amountMinor: transactions.amountMinor,
        date: transactions.date,
      })
      .from(transactions)
      .where(and(isNotNull(transactions.recurringRuleId), gte(transactions.date, today)))
      .orderBy(asc(transactions.date), asc(transactions.id)),
    [today.getTime()],
  );
}

// Manual-mode payments waiting for the owner (spec.md section 5.29), soonest
// first: due occurrences of Manual rules that aren't recorded or skipped.
// asOf = today gives "to confirm"; a later date also lists what falls due
// before then. Derived from live queries, so Mark paid / Skip update every
// screen showing it at once.
export function usePendingRecurring(asOf: Date, today: Date = asOf): PendingItem[] {
  const { data: rules } = useRecurringRules();
  const { settings } = useSettings();
  const { data: rows } = useLiveQuery(
    db
      .select({ ruleId: transactions.recurringRuleId, date: transactions.occurrenceDate })
      .from(transactions)
      .where(isNotNull(transactions.recurringRuleId)),
  );
  const { data: skips } = useLiveQuery(
    db.select({ ruleId: recurringSkips.recurringRuleId, date: recurringSkips.occurrenceDate }).from(recurringSkips),
  );
  const globalManual = settings?.recurringManualGlobal ?? false;
  const asOfMs = asOf.getTime();
  const todayMs = today.getTime();
  return useMemo(() => {
    const handled = new Set<string>();
    for (const r of rows ?? []) if (r.ruleId != null && r.date) handled.add(occurrenceKey(r.ruleId, r.date));
    for (const r of skips ?? []) handled.add(occurrenceKey(r.ruleId, r.date));
    return pendingItems(rules ?? [], globalManual, handled, new Date(asOfMs), new Date(todayMs));
  }, [rules, rows, skips, globalManual, asOfMs, todayMs]);
}
