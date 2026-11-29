import { db } from "../client";
import { settings } from "../schema";
import { refreshAccountsWidget } from "../../widgets/refresh";
import { rescheduleExpenseReminder, rescheduleReconcileReminder } from "../../services/notifications";
import { saveReconciliations, type ReconcileEntry, type ReconcileResult } from "../../services/reconciliation";

// Same follow-ups as db/actions/transactions.ts's createTransaction: the
// widget shows balances, and an expense adjustment counts as today's
// expense for the daily reminder. A finished reconciliation can also cancel
// today's reconcile reminder.
export function reconcileAccounts(input: { asOfDate: Date; note?: string | null; entries: ReconcileEntry[] }): ReconcileResult {
  const result = saveReconciliations(db, input);
  if (result.adjustments > 0) refreshAccountsWidget();
  const row = db.select().from(settings).limit(1).get();
  if (row) {
    if (result.wroteExpense) rescheduleExpenseReminder(db, row).catch(() => {});
    rescheduleReconcileReminder(db, row).catch(() => {});
  }
  return result;
}
