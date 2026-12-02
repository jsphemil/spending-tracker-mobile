import { eq } from "drizzle-orm";

import { db } from "../client";
import { settings, type TagsView, type ThemePreference } from "../schema";
import { refreshAccountsWidget } from "../../widgets/refresh";

export function updateSettings(
  id: number,
  patch: Partial<{
    budgetModeGlobal: boolean;
    showFutureTxGlobal: boolean;
    displayName: string | null;
    baseCurrency: string;
    themePreference: ThemePreference;
    onboardingCompleted: boolean;
    dropboxAccountEmail: string | null;
    lastAutoBackupDate: string | null;
    expenseReminderEnabled: boolean;
    expenseReminderTime: string;
    // v3 (spec.md §5.22 / §5.23). The two JSON columns take the already
    // serialised string — callers go through the constants' serialisers.
    appLockEnabled: boolean;
    lastSeenVersion: string | null;
    dashboardLayout: string | null;
    hintsSeen: string | null;
    tagsView: TagsView;
    fyStartMonth: number;
    reconcileReminderEnabled: boolean;
    reconcileReminderDaysBefore: number;
    reconcileReminderTime: string;
  }>,
): void {
  db.update(settings).set(patch).where(eq(settings.id, id)).run();
  // The balance widgets show totals in the base currency, so changing it
  // changes what they should show.
  if (patch.baseCurrency !== undefined) refreshAccountsWidget();
}
