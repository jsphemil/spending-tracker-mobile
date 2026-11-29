import { useMemo } from "react";
import { useLiveQuery } from "drizzle-orm/expo-sqlite";
import { eq, or } from "drizzle-orm";

import { db } from "../client";
import { reconciliations, transactions } from "../schema";
import { lastReconciliation, reconciliationHistory } from "../../services/reconciliation";

// A history entry's flags read both tables, so both live queries are change
// signals and the history itself is recomputed synchronously from them.
function useReconciliationSignals(accountId: number) {
  const { data: recSignal } = useLiveQuery(
    db.select({ id: reconciliations.id }).from(reconciliations).where(eq(reconciliations.accountId, accountId)),
    [accountId],
  );
  const { data: txSignal } = useLiveQuery(
    db
      .select({ id: transactions.id })
      .from(transactions)
      .where(or(eq(transactions.accountId, accountId), eq(transactions.toAccountId, accountId))),
    [accountId],
  );
  return [recSignal, txSignal] as const;
}

export function useReconciliationHistory(accountId: number) {
  const [recSignal, txSignal] = useReconciliationSignals(accountId);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- signals are the change signals
  return useMemo(() => reconciliationHistory(db, accountId), [accountId, recSignal, txSignal]);
}

// Account Detail only needs the newest check.
export function useLastReconciliation(accountId: number) {
  const [recSignal, txSignal] = useReconciliationSignals(accountId);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- signals are the change signals
  return useMemo(() => lastReconciliation(db, accountId), [accountId, recSignal, txSignal]);
}
