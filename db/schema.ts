import { sql } from "drizzle-orm";
import {
  type AnySQLiteColumn,
  index,
  integer,
  primaryKey,
  real,
  sqliteTable,
  text,
  unique,
} from "drizzle-orm/sqlite-core";

export const ACCOUNT_TYPES = [
  "savings",
  "investment",
  "deposit",
  "wallet",
  "credit_card",
] as const;
export type AccountType = (typeof ACCOUNT_TYPES)[number];

export const TRANSACTION_TYPES = ["income", "expense", "transfer"] as const;
export type TransactionType = (typeof TRANSACTION_TYPES)[number];

export const CATEGORY_KINDS = ["income", "expense"] as const;
export type CategoryKind = (typeof CATEGORY_KINDS)[number];

export const RECURRENCE_UNITS = ["day", "week", "month", "year"] as const;
export type RecurrenceUnit = (typeof RECURRENCE_UNITS)[number];

// "black" is AMOLED: the dark palette on true black (5.0.0). The column is
// plain text, so adding a value needs no migration.
export const THEME_PREFERENCES = ["light", "dark", "black", "system"] as const;
export type ThemePreference = (typeof THEME_PREFERENCES)[number];

// How the Tags overview is laid out (spec.md §5.3a, 2026-09-15).
export const TAGS_VIEWS = ["grid", "list"] as const;
export type TagsView = (typeof TAGS_VIEWS)[number];

export const FUND_STATUSES = ["active", "closed"] as const;
export type FundStatus = (typeof FUND_STATUSES)[number];

// All monetary amounts are stored as integers in the currency's smallest
// unit (e.g. paise for INR, cents for USD) to avoid floating-point rounding
// errors in balance/summary math.

export const accounts = sqliteTable("accounts", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  type: text("type", { enum: ACCOUNT_TYPES }).notNull(),
  color: text("color").notNull(),
  icon: text("icon").notNull(),
  currency: text("currency").notNull().default("INR"),
  creditLimitMinor: integer("credit_limit_minor"),
  // null = inherit the global setting, 0/1 = explicit per-account override.
  budgetModeEnabled: integer("budget_mode_enabled", { mode: "boolean" }),
  showFutureTxEnabled: integer("show_future_tx_enabled", { mode: "boolean" }),
  // Counts toward the combined Safe to Spend (Dashboard card + widget).
  // null = default by type (savings/wallet yes, others no) — see
  // services/safeToSpend.ts; a boolean is the user's explicit choice.
  safeToSpendEnabled: integer("safe_to_spend_enabled", { mode: "boolean" }),
  // Counts toward the Dashboard's Spendable balance (+ widget). null =
  // default by type (savings/wallet yes, deposit/investment no); credit
  // cards never count — see services/dashboardTotals.ts.
  spendableEnabled: integer("spendable_enabled", { mode: "boolean" }),
  budgetMonthlyMinor: integer("budget_monthly_minor"),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .default(sql`(unixepoch())`),
});

export const categories = sqliteTable("categories", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  kind: text("kind", { enum: CATEGORY_KINDS }).notNull(),
  icon: text("icon").notNull(),
  color: text("color").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
  // Only meaningful for expense categories, mirroring accounts.budgetMonthlyMinor's
  // "only meaningful for one type" pattern — always this-month, no month-nav
  // (matches the real app's categories/page.tsx design note).
  monthlyBudgetMinor: integer("monthly_budget_minor"),
  // What monthlyBudgetMinor covers (5.0.0): "month" (the calendar month) or
  // "year" (the financial year, starting at settings.fyStartMonth). The
  // column keeps its historical name; it is simply "the budget amount".
  budgetPeriod: text("budget_period", { enum: ["month", "year"] }).notNull().default("month"),
});

export const tags = sqliteTable("tags", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull().unique(),
  // Chosen per tag on the Edit Tag screen (spec.md §5.3a, 2026-09-15);
  // same icon-name vocabulary as funds and categories, colour a hex from
  // constants/colorPalette.ts. Migration 0018 spread the tags that
  // existed before across the palette rather than leaving them all on
  // the default, and findOrCreateTag does the same for new ones.
  icon: text("icon").notNull().default("tag-outline"),
  color: text("color").notNull().default("#6366F1"),
});

export const recurringRules = sqliteTable("recurring_rules", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  type: text("type", { enum: TRANSACTION_TYPES }).notNull(),
  amountMinor: integer("amount_minor").notNull(),
  accountId: integer("account_id")
    .notNull()
    .references(() => accounts.id, { onDelete: "restrict" }),
  toAccountId: integer("to_account_id").references(() => accounts.id, {
    onDelete: "restrict",
  }),
  categoryId: integer("category_id").references(() => categories.id, {
    onDelete: "set null",
  }),
  description: text("description"),
  intervalCount: integer("interval_count").notNull(),
  intervalUnit: text("interval_unit", { enum: RECURRENCE_UNITS }).notNull(),
  startDate: integer("start_date", { mode: "timestamp" }).notNull(),
  endDate: integer("end_date", { mode: "timestamp" }),
  // Last date up to which occurrences have been materialized into `transactions`.
  materializedThrough: integer("materialized_through", { mode: "timestamp" }),
  // false once an "edit/delete this and all future occurrences" split has
  // closed this rule off — ensureMaterialized skips inactive rules, so a
  // closed rule can never regenerate the occurrences that were deleted out
  // from under it.
  isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
  // Set on the *new* rule created by an "this and all future" edit,
  // pointing back at the rule it replaced — lineage only, not read by the
  // materialization engine itself.
  supersedesRuleId: integer("supersedes_rule_id").references(
    (): AnySQLiteColumn => recurringRules.id,
    { onDelete: "set null" },
  ),
  // The fund every occurrence of this rule spends from (spec.md §5.21).
  // Expenses only, forced null otherwise in services/recurrence.ts.
  //
  // Lives on the rule rather than only on each materialized row so a
  // pre-funded commitment — an EMI, say — keeps drawing down the fund as
  // future instalments materialize, instead of needing each one linked by
  // hand. Occurrences inherit it at materialization, and because fund
  // consumption respects the month cutoff, instalments dated ahead don't
  // eat the fund early: it falls month by month as they actually land.
  fundId: integer("fund_id").references((): AnySQLiteColumn => funds.id, {
    onDelete: "set null",
  }),
  // Manual recording (spec.md §5.29, 5.3.0). null = follow the global setting
  // (settings.recurringManualGlobal); false = always Automatic; true = always
  // Manual — due occurrences wait for "Mark paid" instead of being recorded.
  manualOverride: integer("manual_override", { mode: "boolean" }),
});

// Occurrences of a manual rule the owner chose to skip ("Skip this one"), or
// deleted after recording. Not transactions, so no balance ever moves for
// them; they only keep the occurrence out of the pending list and out of
// automatic materialization if the rule later goes back to Automatic.
export const recurringSkips = sqliteTable(
  "recurring_skips",
  {
    recurringRuleId: integer("recurring_rule_id")
      .notNull()
      .references(() => recurringRules.id, { onDelete: "cascade" }),
    occurrenceDate: integer("occurrence_date", { mode: "timestamp" }).notNull(),
  },
  (table) => [primaryKey({ columns: [table.recurringRuleId, table.occurrenceDate] })],
);

export const recurringRuleTags = sqliteTable(
  "recurring_rule_tags",
  {
    recurringRuleId: integer("recurring_rule_id")
      .notNull()
      .references(() => recurringRules.id, { onDelete: "cascade" }),
    tagId: integer("tag_id")
      .notNull()
      .references(() => tags.id, { onDelete: "cascade" }),
  },
  (table) => [
    primaryKey({ columns: [table.recurringRuleId, table.tagId] }),
  ],
);

// Funds (spec.md §5.21) — money you still own but have earmarked for a
// future purpose. A logical allocation layer *above* the accounting model:
// a fund holds no money of its own, is deliberately not tied to any
// account (the physical location of money and its intended purpose are
// separate concepts), and earmarking never moves a balance or changes net
// worth. Amounts are in the app's base currency, same as
// `goals.targetAmountMinor` and `categories.monthlyBudgetMinor`.
//
// There is deliberately no `funded` column and no "fully funded" flag —
// both are derived in services/funds.ts. See fundAllocations below for why.
export const funds = sqliteTable("funds", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  targetAmountMinor: integer("target_amount_minor").notNull(),
  // Optional and purely informational — it drives a "due soon and still
  // short" nudge, never a pace projection. Fund contributions are
  // intentionally irregular, so a trailing average would be meaningless.
  targetDate: integer("target_date", { mode: "timestamp" }),
  icon: text("icon").notNull(),
  color: text("color").notNull(),
  // Closing a fund writes a balancing release row rather than relying on
  // this, so `status` never participates in the balance math — it is purely
  // a UI grouping (Active / Closed).
  status: text("status", { enum: FUND_STATUSES }).notNull().default("active"),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .default(sql`(unixepoch())`),
  closedAt: integer("closed_at", { mode: "timestamp" }),
});

// The ledger of manual "add to fund" / "release from fund" events. A fund's
// balance is DERIVED from this plus its linked expenses, never stored:
//
//   funded = SUM(allocations) − min(SUM(allocations), SUM(linked expenses))
//
// Storing a running `funds.funded` instead would need write hooks on every
// transaction create/update/delete path — including the bulk
// `deleteFutureOccurrences` — and any future path that forgot one would
// silently corrupt it. Deriving means editing a fund-linked expense from
// 40000 to 35000 returns 5000 to the fund, and deleting it returns the
// whole 40000, with no reconciliation code at all. Same derive-don't-store
// rule as services/balance.ts; don't "optimize" this into a column.
//
// `amountMinor` is SIGNED (positive = added, negative = released),
// deliberately unlike `transactions.amountMinor`, which is always absolute
// with the sign carried by `type`. There are only two directions here and
// the sum is the whole point, so a CASE expression would add a forgettable
// branch for no benefit.
//
// `date` exists so Earmarked can be computed as of a cutoff, the same
// exclusive-upper-bound convention as getAccountBalanceMinor — without it,
// the Dashboard's month-nav would show a range.end net worth minus a
// today-anchored Earmarked, arithmetic that lies.
export const fundAllocations = sqliteTable(
  "fund_allocations",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    fundId: integer("fund_id")
      .notNull()
      .references(() => funds.id, { onDelete: "cascade" }),
    amountMinor: integer("amount_minor").notNull(),
    date: integer("date", { mode: "timestamp" }).notNull(),
    note: text("note"),
    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (table) => [
    index("fund_allocations_fund_id_idx").on(table.fundId),
    index("fund_allocations_date_idx").on(table.date),
  ],
);

export const transactions = sqliteTable(
  "transactions",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    type: text("type", { enum: TRANSACTION_TYPES }).notNull(),
    amountMinor: integer("amount_minor").notNull(),
    date: integer("date", { mode: "timestamp" }).notNull(),
    accountId: integer("account_id")
      .notNull()
      .references(() => accounts.id, { onDelete: "restrict" }),
    toAccountId: integer("to_account_id").references(() => accounts.id, {
      onDelete: "restrict",
    }),
    categoryId: integer("category_id").references(() => categories.id, {
      onDelete: "set null",
    }),
    description: text("description"),
    isOpeningBalance: integer("is_opening_balance", { mode: "boolean" })
      .notNull()
      .default(false),
    recurringRuleId: integer("recurring_rule_id").references(
      () => recurringRules.id,
      { onDelete: "set null" },
    ),
    // The schedule "slot" this row fills — stays fixed even if `date` is
    // edited via "just this one" (e.g. a salary normally on the 1st landing
    // on the 3rd one month keeps occurrenceDate on the 1st). Null for
    // non-recurring rows. Paired with recurringRuleId as the uniqueness key
    // that keeps materialization idempotent.
    occurrenceDate: integer("occurrence_date", { mode: "timestamp" }),
    isRecurringGenerated: integer("is_recurring_generated", { mode: "boolean" })
      .notNull()
      .default(false),
    isRecurringException: integer("is_recurring_exception", { mode: "boolean" })
      .notNull()
      .default(false),
    // Spending this expense against a fund (spec.md §5.21). Only ever set on
    // `type = 'expense'` rows — forced null otherwise in db/actions, and the
    // consumption sum in services/funds.ts filters on type as a backstop, so
    // a stray link can't corrupt the math. "set null" (matching categoryId)
    // means deleting a fund never destroys the expense itself.
    fundId: integer("fund_id").references(() => funds.id, {
      onDelete: "set null",
    }),
  },
  (table) => [
    // (account, date) pairs serve getAccountBalanceMinor's "account before a
    // cutoff" sums as range scans, run per account on the Dashboard, Accounts,
    // Analytics and every widget refresh. The to-account one replaced a full
    // table scan for incoming transfers (5.2.0, migration 0023). The composite
    // also covers plain account_id lookups, so the old single index went.
    index("transactions_account_date_idx").on(table.accountId, table.date),
    index("transactions_to_account_date_idx").on(table.toAccountId, table.date),
    index("transactions_date_idx").on(table.date),
    index("transactions_category_id_idx").on(table.categoryId),
    index("transactions_fund_id_idx").on(table.fundId),
    unique("transactions_recurring_occurrence_idx").on(
      table.recurringRuleId,
      table.occurrenceDate,
    ),
  ],
);

// Balance reconciliation (spec.md §5.27, 5.1.0): one row per check of an
// account against its real balance at the end of `asOfDate` (local
// midnight of the chosen day). The difference, if any, is a normal
// income/expense transaction under "Adjusting", linked by transactionId.
// "set null" means deleting that adjustment keeps the history row; the
// adjustment* snapshot is what lets the history say "adjustment edited" or
// "adjustment deleted" without any write hook on the transaction paths.
// Every other status ("balance changed since") is derived at read time.
export const reconciliations = sqliteTable(
  "reconciliations",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    accountId: integer("account_id")
      .notNull()
      .references(() => accounts.id, { onDelete: "cascade" }),
    asOfDate: integer("as_of_date", { mode: "timestamp" }).notNull(),
    actualBalanceMinor: integer("actual_balance_minor").notNull(),
    appBalanceMinor: integer("app_balance_minor").notNull(),
    transactionId: integer("transaction_id").references(() => transactions.id, {
      onDelete: "set null",
    }),
    // Null when the balances matched and no adjustment was written.
    adjustmentType: text("adjustment_type", { enum: ["income", "expense"] }),
    adjustmentAmountMinor: integer("adjustment_amount_minor"),
    adjustmentDate: integer("adjustment_date", { mode: "timestamp" }),
    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (table) => [index("reconciliations_account_id_idx").on(table.accountId)],
);

export const transactionTags = sqliteTable(
  "transaction_tags",
  {
    transactionId: integer("transaction_id")
      .notNull()
      .references(() => transactions.id, { onDelete: "cascade" }),
    tagId: integer("tag_id")
      .notNull()
      .references(() => tags.id, { onDelete: "cascade" }),
  },
  (table) => [primaryKey({ columns: [table.transactionId, table.tagId] })],
);

// `goals` lived here until 2026-09-10 (spec.md §5.17, dropped in migration
// 0015). It held net-worth targets scored against the whole portfolio, so
// every goal shared one number and none could hold money independently.
// §5.21's Funds replaces it with a primitive that actually allocates.

// Single-row table (id is always 1) holding global app preferences.
export const settings = sqliteTable("settings", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  budgetModeGlobal: integer("budget_mode_global", { mode: "boolean" })
    .notNull()
    .default(false),
  showFutureTxGlobal: integer("show_future_tx_global", { mode: "boolean" })
    .notNull()
    .default(true),
  displayName: text("display_name"),
  baseCurrency: text("base_currency").notNull().default("INR"),
  themePreference: text("theme_preference", { enum: THEME_PREFERENCES })
    .notNull()
    .default("system"),
  // First month of the user's financial year, 1–12 (5.0.0). April by
  // default (India). Drives Analytics' FY shortcut and yearly budgets.
  fyStartMonth: integer("fy_start_month").notNull().default(4),
  // Gates the first-run onboarding flow (spec.md §5.13). Migration 0005
  // backfills this to true for any row that already has accounts, so
  // existing installs with real data never get sent through onboarding.
  onboardingCompleted: integer("onboarding_completed", { mode: "boolean" })
    .notNull()
    .default(false),
  widgetAccountId: integer("widget_account_id").references(
    () => accounts.id,
    { onDelete: "set null" },
  ),
  // Dropbox backup (spec.md §3). Doubles as the "connected" signal —
  // non-null means connected — so there's no separate boolean column.
  // The actual OAuth access/refresh tokens are never stored here (this
  // table isn't encrypted); they live in expo-secure-store, see
  // services/dropbox.ts.
  dropboxAccountEmail: text("dropbox_account_email"),
  // "YYYY-MM-DD" of the last automatic backup — the check-on-app-open
  // gate that stands in for a true OS background schedule (unreliable
  // on mobile). Manual backups don't touch this field.
  lastAutoBackupDate: text("last_auto_backup_date"),
  // Expense reminder (spec.md §5.19 "Expense reminders") — an
  // extensible-by-convention prefix (`expenseReminder*`) so future reminder
  // kinds (commitment/goal) can each get their own enabled+time pair
  // without redesigning this table.
  expenseReminderEnabled: integer("expense_reminder_enabled", { mode: "boolean" })
    .notNull()
    .default(false),
  // "HH:MM", 24-hour, device-local time.
  expenseReminderTime: text("expense_reminder_time").notNull().default("20:00"),
  // Dashboard privacy toggle (spec.md §5.8) — masks the Net worth card's
  // figures behind an eye/eye-off icon since Dashboard is the first
  // screen shown on app open. Defaults to hidden (not visible) for the
  // same reason — first thing shown, so first-run privacy should be the
  // safe default rather than opt-in. Persisted so it survives restarts.
  // `net_worth_hidden` lived here until 2026-09-10; the privacy toggle it
  // backed was removed entirely in 4.3.0.
  //
  // ---- v3 (spec.md §5.22 / §5.23), all added in migration 0017 ----
  // Biometric app lock. Nothing secret is stored — the OS answers "is this
  // the device owner?" and the root layout gates on the answer.
  appLockEnabled: integer("app_lock_enabled", { mode: "boolean" })
    .notNull()
    .default(false),
  // versionName last acknowledged in "What's new". Null on an install that
  // has already completed onboarding is exactly the "just upgraded to 3.0"
  // case, so there is deliberately no backfill; onboarding's finish writes
  // the current version so fresh installs never see a what's-new sheet.
  lastSeenVersion: text("last_seen_version"),
  // JSON — see constants/dashboardCards.ts's parseDashboardLayout. One
  // value the Dashboard reads whole rather than a column per card, because
  // the card set will change again. Always read through the sanitiser.
  dashboardLayout: text("dashboard_layout"),
  // JSON array of HintId — see constants/hints.ts's parseHintsSeen. Grows
  // with every screen that gains a first-visit hint.
  hintsSeen: text("hints_seen"),
  // Tags overview layout, remembered across restarts (migration 0018).
  tagsView: text("tags_view", { enum: TAGS_VIEWS }).notNull().default("grid"),
  // Monthly reconcile reminder (spec.md §5.27, migration 0021). Fires
  // `daysBefore` days before the month's last day (1 = the second-last day).
  reconcileReminderEnabled: integer("reconcile_reminder_enabled", { mode: "boolean" })
    .notNull()
    .default(false),
  reconcileReminderDaysBefore: integer("reconcile_reminder_days_before").notNull().default(1),
  reconcileReminderTime: text("reconcile_reminder_time").notNull().default("20:00"),
  // Global default for how recurring payments are recorded (spec.md §5.29):
  // false = Automatic (the original behaviour), true = "I confirm each one".
  recurringManualGlobal: integer("recurring_manual_global", { mode: "boolean" })
    .notNull()
    .default(false),
});

// Home Screen Widget (spec.md §5.11) — which accounts the "Accounts &
// Quick Add" widget shows, one row per widget instance (a device can
// have multiple copies of the same widget, each configured separately).
// Read directly by the widget's headless JS task handler, not through
// the normal React Query/hook layer.
export const widgetAccountSelections = sqliteTable("widget_account_selections", {
  widgetId: integer("widget_id").primaryKey(),
  accountIdsJson: text("account_ids_json").notNull(),
  // Card background opacity, 0-100 — user-adjustable in the widget's
  // configuration screen so it can blend with any wallpaper.
  opacityPct: integer("opacity_pct").notNull().default(85),
});

export const exchangeRateCache = sqliteTable(
  "exchange_rate_cache",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    baseCurrency: text("base_currency").notNull(),
    targetCurrency: text("target_currency").notNull(),
    rate: real("rate").notNull(),
    fetchedAt: integer("fetched_at", { mode: "timestamp" }).notNull(),
  },
  (table) => [
    index("exchange_rate_pair_idx").on(
      table.baseCurrency,
      table.targetCurrency,
    ),
  ],
);
