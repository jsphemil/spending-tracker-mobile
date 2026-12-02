import { Fragment, useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, useFocusEffect, type Href } from "expo-router";
import { AppState, Pressable, ScrollView, Text, View } from "react-native";

import { CreditCardsSection, SafeToSpendSection, SpendableSection } from "../../components/DashboardTotals";
import { FundRow } from "../../components/FundRow";
import { HeaderAction, ScreenHeader } from "../../components/ScreenHeader";
import { FirstVisitHint } from "../../components/FirstVisitHint";
import { UnconvertedCurrenciesNote } from "../../components/UnconvertedCurrenciesNote";
import { WhatsNewSheet } from "../../components/WhatsNewSheet";
import { Icon } from "../../components/ui/Icon";
import { SNOW_COLOR, SnowFall } from "../../components/ui/SnowFall";
import { isChristmasSeason } from "../../services/season";
import { shouldShowWhatsNew } from "../../constants/changelog";
import { parseDashboardLayout, TILES, type CardId } from "../../constants/dashboardCards";
import { updateSettings } from "../../db/actions/settings";
import { db } from "../../db/client";
import { accounts as accountsTable } from "../../db/schema";
import { useCategories } from "../../db/queries/categories";
import { useFunds } from "../../db/queries/funds";
import { useSettings } from "../../db/queries/settings";
import { usePendingRecurring } from "../../db/queries/recurringRules";
import { useFilteredTransactions } from "../../db/queries/transactions";
import { useMonthPosition } from "../../hooks/useMonthPosition";
import { appVersionLabel } from "../../services/feedbackLink";
import { formatMoney } from "../../services/format";
import { computeFundProgress, emptyFundBalance } from "../../services/funds";
import { currentMonthPeriod, daysRemainingInMonth, monthRange, shiftMonth, type MonthPeriod } from "../../services/period";
import { budgetRange, spendByCategory } from "../../services/categoryBudget";
import { countsTowardSafeToSpend, leftToSpendMinor, safeToSpendPerDayMinor } from "../../services/safeToSpend";
import { ensureMaterialized } from "../../services/recurrence";
import { useThemeColors, type ThemeColors } from "../../theme/palette";
import { TAB_BAR_CLEARANCE } from "../../theme/tabBar";

const COMMITMENT_LOOKAHEAD_DAYS = 7;
// The most fund-relevant window: near enough to act on, far enough to
// still be able to. Anything further out isn't "attention" yet.
const FUND_DUE_SOON_DAYS = 30;
const DASHBOARD_FUND_LIMIT = 3;

function greeting(now: Date): string {
  const hour = now.getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

function monthName({ year, month }: MonthPeriod): string {
  return new Date(year, month, 1).toLocaleDateString(undefined, { month: "long" });
}

function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

// Dashboard V4 (spec.md §5.24): "at a glance first, details when I ask".
// Four questions, one section each — where do I stand (net worth and how
// it moved), how is this month going, what am I saving for, and what needs
// attention. Everything deeper is one tap away: net worth → its detail
// screen, the month → Analytics. Always the current month (no month
// arrows); the figures come from useMonthPosition, unchanged from V2.
export default function DashboardScreen() {
  const colors = useThemeColors();
  const { settings } = useSettings();
  const baseCurrency = settings?.baseCurrency ?? "INR";
  const { data: categories } = useCategories();
  const { data: funds } = useFunds();

  // The tab stays mounted, so "today" is re-read whenever the Dashboard is
  // focused or the app returns to the foreground — otherwise an app left in
  // memory across midnight (or a month end) kept showing yesterday's month,
  // and V4 has no month arrows to move on with.
  const [dayKey, setDayKey] = useState(() => new Date().toDateString());
  // The Safe to Spend and Spendable widgets' Customise screens write the
  // per-account flags natively, which live queries can't see, so re-read
  // them on focus too.
  const [focusTick, setFocusTick] = useState(0);
  const refreshDay = useCallback(() => {
    setDayKey(new Date().toDateString());
    setFocusTick((t) => t + 1);
  }, []);
  useFocusEffect(refreshDay);
  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => s === "active" && refreshDay());
    return () => sub.remove();
  }, [refreshDay]);

  // eslint-disable-next-line react-hooks/exhaustive-deps -- dayKey is the refresh signal
  const period = useMemo(() => currentMonthPeriod(), [dayKey]);
  const {
    accounts,
    accountBalanceAsOf,
    toBaseMinor,
    unconvertedCurrencies,
    netWorthMinor,
    netWorthChangeMinor,
    fundBalances,
    earmarkedMinor,
    incomeMinor,
    expenseMinor,
    comparisonDays,
    expenseToDateMinor,
    lastMonthSameDaysExpenseMinor,
  } = useMonthPosition(period);

  // ---- SAFE TO SPEND TODAY ----
  // Each counted account's Left to spend spread over the rest of the month,
  // in its own currency, then totalled in base. A foreign account with no
  // cached rate converts to 0 and is flagged below rather than guessed.
  const safeDays = daysRemainingInMonth(period) ?? 1;
  const liveAccounts = useMemo(() => {
    const flags = new Map(
      db
        .select({ id: accountsTable.id, safe: accountsTable.safeToSpendEnabled, spendable: accountsTable.spendableEnabled })
        .from(accountsTable)
        .all()
        .map((r) => [r.id, r]),
    );
    return (accounts ?? []).map((a) => {
      const f = flags.get(a.id);
      return f ? { ...a, safeToSpendEnabled: f.safe, spendableEnabled: f.spendable } : a;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- focusTick is the refresh signal
  }, [accounts, focusTick]);
  const safeAccounts = liveAccounts
    .filter(countsTowardSafeToSpend)
    .map((a) => ({
      account: a,
      perDayMinor: safeToSpendPerDayMinor(leftToSpendMinor(a, accountBalanceAsOf?.get(a.id) ?? 0), safeDays),
    }));
  const safeTotalMinor = safeAccounts.reduce((sum, s) => sum + toBaseMinor(s.perDayMinor, s.account.currency), 0);
  const safeUnconverted = unconvertedCurrencies.filter((c) => safeAccounts.some((s) => s.account.currency === c));

  const activeFunds = (funds ?? []).filter((f) => f.status === "active");
  const dashboardFunds = activeFunds.slice(0, DASHBOARD_FUND_LIMIT);

  // ---- ATTENTION (always "right now") ----
  const currentRange = useMemo(() => monthRange(period), [period]);
  const { data: currentMonthTx } = useFilteredTransactions({ range: currentRange });

  // Yearly category budgets (5.0.0) are checked against the financial year.
  const fyStartMonth = settings?.fyStartMonth ?? 4;
  // eslint-disable-next-line react-hooks/exhaustive-deps -- dayKey is the refresh signal
  const fyRange = useMemo(() => budgetRange("year", fyStartMonth), [fyStartMonth, dayKey]);
  const { data: fyTx } = useFilteredTransactions({ range: fyRange });
  const currencyOf = (id: number) => accounts?.find((a) => a.id === id)?.currency ?? baseCurrency;
  const monthSpend = spendByCategory(currentMonthTx ?? [], currencyOf, toBaseMinor);
  const fySpend = spendByCategory(fyTx ?? [], currencyOf, toBaseMinor);
  const overBudgetCategories = (categories ?? [])
    .filter((c) => c.kind === "expense" && c.monthlyBudgetMinor != null)
    .map((c) => ({ ...c, spentMinor: (c.budgetPeriod === "year" ? fySpend : monthSpend).get(c.id) ?? 0 }))
    .filter((c) => c.spentMinor > c.monthlyBudgetMinor!);

  const today = useMemo(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
    // eslint-disable-next-line react-hooks/exhaustive-deps -- dayKey is the refresh signal
  }, [dayKey]);
  const lookaheadEnd = useMemo(
    () => new Date(today.getFullYear(), today.getMonth(), today.getDate() + COMMITMENT_LOOKAHEAD_DAYS),
    [today],
  );
  useEffect(() => {
    ensureMaterialized(db, { through: lookaheadEnd });
  }, [lookaheadEnd]);
  const { data: upcomingTx } = useFilteredTransactions({ range: { start: today, end: lookaheadEnd } });
  // Manual-mode payments (spec.md section 5.29): the ones already due wait
  // for "Mark paid" (own attention row); the ones due within the week have no
  // generated row to find above, so they join "due this week" here.
  const pendingManual = usePendingRecurring(lookaheadEnd, today);
  const toConfirm = useMemo(() => pendingManual.filter((p) => p.date <= today), [pendingManual, today]);
  const upcomingCommitments = useMemo(() => {
    const seen = new Set<number>();
    const rows: { id: number; label: string; amount: string; date: Date }[] = [];
    for (const t of (upcomingTx ?? []).slice().sort((a, b) => a.date.getTime() - b.date.getTime())) {
      if (t.recurringRuleId == null || seen.has(t.recurringRuleId)) continue;
      if (t.type !== "expense" && t.type !== "transfer") continue;
      seen.add(t.recurringRuleId);
      const account = accounts?.find((a) => a.id === t.accountId);
      const category = categories?.find((c) => c.id === t.categoryId);
      rows.push({
        id: t.id,
        // A note ("Netflix") identifies a charge better than its category
        // ("Subscriptions"), so it wins when there is one.
        label:
          t.description ||
          (t.type === "transfer" ? `Transfer from ${account?.name ?? "?"}` : (category?.name ?? "Uncategorized")),
        amount: formatMoney(t.amountMinor, account?.currency ?? baseCurrency),
        date: t.date,
      });
    }
    for (const { rule, date } of pendingManual) {
      if (date <= today || seen.has(rule.id)) continue;
      if (rule.type !== "expense" && rule.type !== "transfer") continue;
      seen.add(rule.id);
      const account = accounts?.find((a) => a.id === rule.accountId);
      const category = categories?.find((c) => c.id === rule.categoryId);
      rows.push({
        id: -rule.id,
        label:
          rule.description ||
          (rule.type === "transfer" ? `Transfer from ${account?.name ?? "?"}` : (category?.name ?? "Uncategorized")),
        amount: formatMoney(rule.amountMinor, account?.currency ?? baseCurrency),
        date,
      });
    }
    return rows.sort((a, b) => a.date.getTime() - b.date.getTime());
  }, [upcomingTx, pendingManual, today, accounts, categories, baseCurrency]);

  // Both fund alerts are real, actionable and derived from real data —
  // §5.19 forbids invented alerts, and a "you haven't contributed this
  // month" nag would cut against Funds' deliberately non-judgemental
  // design (contributions are irregular on purpose).
  const fundsDueSoon = useMemo(() => {
    const cutoff = new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate() + FUND_DUE_SOON_DAYS,
    );
    return activeFunds
      .filter((fund) => fund.targetDate != null && fund.targetDate <= cutoff)
      .map((fund) => ({
        fund,
        progress: computeFundProgress(
          fund.targetAmountMinor,
          fundBalances.get(fund.id) ?? emptyFundBalance(fund.id),
        ),
      }))
      .filter(({ progress }) => !progress.isFullyFunded);
    // activeFunds is derived from `funds` each render; funds is its source.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [funds, fundBalances, today]);

  const overEarmarked = earmarkedMinor > netWorthMinor;

  const shortDate = (d: Date) => d.toLocaleDateString(undefined, { month: "short", day: "numeric" });

  // One summary row per kind, not one row per item (§5.24 "Needs
  // attention"): the count says how much, the second line names the most
  // pressing one, and the destination screen has the rest.
  const attentionRows: AttentionRowProps[] = [];
  if (toConfirm.length > 0) {
    const { rule, date } = toConfirm[0];
    const account = accounts?.find((a) => a.id === rule.accountId);
    const category = categories?.find((c) => c.id === rule.categoryId);
    const label =
      rule.description ||
      (rule.type === "transfer" ? `Transfer from ${account?.name ?? "?"}` : (category?.name ?? "Uncategorized"));
    attentionRows.push({
      icon: "calendar-sync-outline",
      tone: "warning",
      text: `${plural(toConfirm.length, "payment", "payments")} to confirm`,
      detail: `Next: ${label}, ${formatMoney(rule.amountMinor, account?.currency ?? baseCurrency)} due ${shortDate(date)}`,
      href: "/commitments",
    });
  }
  if (overBudgetCategories.length > 0) {
    attentionRows.push({
      icon: "shape-outline",
      tone: "danger",
      text: `${plural(overBudgetCategories.length, "category", "categories")} over budget`,
      detail: overBudgetCategories.map((c) => c.name).join(", "),
      href: "/categories",
    });
  }
  if (upcomingCommitments.length > 0) {
    const next = upcomingCommitments[0];
    attentionRows.push({
      icon: "calendar-sync-outline",
      tone: "warning",
      text: `${plural(upcomingCommitments.length, "commitment", "commitments")} due this week`,
      detail: `Next: ${next.label}, ${next.amount} on ${shortDate(next.date)}`,
      href: "/commitments",
    });
  }
  if (fundsDueSoon.length > 0) {
    const { fund, progress } = fundsDueSoon[0];
    attentionRows.push({
      icon: "piggy-bank",
      tone: "warning",
      text: `${plural(fundsDueSoon.length, "fund needs", "funds need")} money soon`,
      detail: `${fund.name} is ${formatMoney(progress.remainingMinor, baseCurrency)} short, needed by ${shortDate(fund.targetDate!)}`,
      href: "/fund",
    });
  }
  if (overEarmarked) {
    attentionRows.push({
      icon: "piggy-bank",
      tone: "danger",
      text: "You've earmarked more than your net worth",
      href: "/fund",
    });
  }

  const displayName = settings?.displayName?.trim();

  const { appVersion } = appVersionLabel();
  const layout = parseDashboardLayout(settings?.dashboardLayout);
  const shownTiles = TILES.filter((t) => !layout.hiddenTiles.includes(t.id));
  const whatsNewVisible = settings ? shouldShowWhatsNew(settings, appVersion) : false;

  const lastMonthName = monthName(shiftMonth(period, -1));
  // Like-for-like: the first N days of this month against the same N days
  // of last month (see useMonthPosition), not a part month against a whole one.
  const spendChangePercent =
    lastMonthSameDaysExpenseMinor > 0
      ? Math.round(((expenseToDateMinor - lastMonthSameDaysExpenseMinor) / lastMonthSameDaysExpenseMinor) * 100)
      : null;
  const comparisonLabel =
    comparisonDays === 1 ? `1 ${lastMonthName}` : `1–${comparisonDays} ${lastMonthName}`;
  // comparisonDays is already capped at last month's length (31 Oct vs 1–30 Sep).

  // Dashboard customisation (spec.md §5.22): each section is a value in
  // this map and the saved layout decides order and visibility.
  const sections: Record<CardId, ReactNode> = {
    netWorth: (
      <Link href="/net-worth" asChild>
        <Pressable accessibilityRole="button" accessibilityHint="Opens net worth details">
          <View className="flex-row items-center gap-1 py-1">
            <Text className="text-sm text-fg-muted">Net worth</Text>
            <Icon name="chevron-right" size={14} color={colors.fgSubtle} />
          </View>
          <Text className="font-data text-4xl font-bold tabular-nums text-fg">
            {formatMoney(netWorthMinor, baseCurrency)}
          </Text>
          <NetWorthChange changeMinor={netWorthChangeMinor} currency={baseCurrency} />
          {netWorthMinor < 0 && (
            <Text className="mt-1 text-xs font-medium text-danger">
              Overdrawn by {formatMoney(Math.abs(netWorthMinor), baseCurrency)}
            </Text>
          )}
          <UnconvertedCurrenciesNote currencies={unconvertedCurrencies} subject="Net worth" />
        </Pressable>
      </Link>
    ),
    spendable: (
      <SpendableSection
        accounts={liveAccounts}
        balances={accountBalanceAsOf}
        toBaseMinor={toBaseMinor}
        unconvertedCurrencies={unconvertedCurrencies}
        baseCurrency={baseCurrency}
      />
    ),
    creditCards: (
      <CreditCardsSection
        accounts={liveAccounts}
        balances={accountBalanceAsOf}
        toBaseMinor={toBaseMinor}
        unconvertedCurrencies={unconvertedCurrencies}
        baseCurrency={baseCurrency}
      />
    ),
    safeToSpend: (
      <SafeToSpendSection
        accounts={liveAccounts}
        rows={safeAccounts}
        totalBaseMinor={safeTotalMinor}
        days={safeDays}
        baseCurrency={baseCurrency}
        unconverted={safeUnconverted}
      />
    ),
    month: (
      <Link href="/analytics" asChild>
        <Pressable accessibilityRole="button" accessibilityHint="Opens Analytics">
          <SectionTitle title={monthName(period)} />
          <View className="flex-row gap-4">
            <View className="flex-1">
              <Text className="text-sm text-fg-muted">Income</Text>
              <Text className="font-data mt-0.5 text-xl font-semibold tabular-nums text-fg">
                {formatMoney(incomeMinor, baseCurrency)}
              </Text>
            </View>
            <View className="flex-1">
              <Text className="text-sm text-fg-muted">Spending</Text>
              <Text className="font-data mt-0.5 text-xl font-semibold tabular-nums text-fg">
                {formatMoney(expenseMinor, baseCurrency)}
              </Text>
              {spendChangePercent !== null && (
                <Text className="mt-0.5 text-xs text-fg-muted">
                  {spendChangePercent === 0
                    ? `So far, same as ${comparisonLabel}`
                    : `So far ${spendChangePercent > 0 ? "↑" : "↓"} ${Math.abs(spendChangePercent)}% vs ${comparisonLabel}`}
                </Text>
              )}
            </View>
          </View>
        </Pressable>
      </Link>
    ),
    funds: (
      <View>
        <SectionTitle title="Funds" link={(funds ?? []).length > 0 ? { label: "See all", href: "/fund" } : undefined} />
        {activeFunds.length === 0 ? (
          <View className="gap-2">
            <Text className="text-sm text-fg-muted">
              Set money aside for something specific — a laptop, a trip, next year&rsquo;s insurance — without
              moving it out of your accounts.
            </Text>
            <Link href="/fund/new" asChild>
              <Pressable accessibilityRole="button" hitSlop={8} className="self-start py-2">
                <Text className="text-sm font-semibold text-accent">Create a fund</Text>
              </Pressable>
            </Link>
          </View>
        ) : (
          <View className="gap-5">
            {dashboardFunds.map((fund) => (
              <FundRow
                key={fund.id}
                fund={fund}
                balance={fundBalances.get(fund.id) ?? emptyFundBalance(fund.id)}
                progress={computeFundProgress(
                  fund.targetAmountMinor,
                  fundBalances.get(fund.id) ?? emptyFundBalance(fund.id),
                )}
                baseCurrency={baseCurrency}
              />
            ))}
          </View>
        )}
      </View>
    ),
    attention: (
      <View>
        <SectionTitle title="Needs attention" />
        {attentionRows.length === 0 ? (
          <Text className="text-sm text-fg-muted">Nothing right now — you&rsquo;re all caught up.</Text>
        ) : (
          <View className="gap-2">
            {attentionRows.map((row) => (
              <AttentionRow key={row.text} {...row} />
            ))}
          </View>
        )}
      </View>
    ),
    quickLinks: (
      <View>
        <SectionTitle title="Shortcuts" />
        <View className="flex-row flex-wrap gap-2">
          {shownTiles.map((t) => (
            <Link key={t.id} href={t.href} asChild>
              <Pressable
                accessibilityRole="button"
                className="min-w-[30%] flex-1 items-center gap-1.5 rounded-card border border-glass-border bg-glass px-1 py-3"
              >
                <Icon name={t.icon} size={20} color={colors.accent} />
                <Text className="text-center text-xs font-medium text-fg" numberOfLines={2}>
                  {t.label}
                </Text>
              </Pressable>
            </Link>
          ))}
        </View>
      </View>
    ),
  };

  // Shortcuts with every tile turned off would be an empty heading.
  const visibleSections = layout.order.filter(
    (id) => !layout.hidden.includes(id) && (id !== "quickLinks" || shownTiles.length > 0),
  );

  return (
    <View className="flex-1 bg-bg">
      <ScreenHeader title="Erebor" brand>
        <HeaderAction icon="settings-outline" label="Settings" href="/settings" />
      </ScreenHeader>
      {settings && (
        <WhatsNewSheet
          version={appVersion}
          visible={whatsNewVisible}
          onClose={() => updateSettings(settings.id, { lastSeenVersion: appVersion })}
        />
      )}
      <ScrollView className="flex-1 bg-bg" contentContainerStyle={{ padding: 20, paddingBottom: TAB_BAR_CLEARANCE }}>
        <FirstVisitHint id="dashboard" className="mb-5" />
        <Text className="mb-5 text-lg font-display text-fg">
          {displayName ? `${greeting(new Date())}, ${displayName}` : greeting(new Date())}
        </Text>
        {visibleSections.map((id, i) => (
          <Fragment key={id}>
            {i > 0 && <View className="my-6 h-px bg-border" />}
            {sections[id]}
          </Fragment>
        ))}
      </ScrollView>
      {isChristmasSeason() && <SnowFall />}
    </View>
  );
}

function SectionTitle({ title, link }: { title: string; link?: { label: string; href: Href } }) {
  return (
    <View className="mb-3 flex-row items-center justify-between">
      <View className="flex-1 flex-row items-center gap-1.5">
        {isChristmasSeason() && <Icon name="snowflake" size={14} color={SNOW_COLOR} />}
        <Text accessibilityRole="header" className="font-display text-base text-fg">
          {title}
        </Text>
      </View>
      {link && (
        <Link href={link.href} asChild>
          <Pressable accessibilityRole="link" hitSlop={12}>
            <Text className="text-sm font-medium text-accent">{link.label}</Text>
          </Pressable>
        </Link>
      )}
    </View>
  );
}

// Direction is carried by the arrow and the words, not colour alone.
function NetWorthChange({ changeMinor, currency }: { changeMinor: number; currency: string }) {
  if (changeMinor === 0) {
    return <Text className="mt-1 text-sm text-fg-muted">No change this month</Text>;
  }
  const up = changeMinor > 0;
  return (
    <Text className={`mt-1 text-sm font-medium ${up ? "text-success" : "text-danger"}`}>
      {up ? "↑" : "↓"} {formatMoney(Math.abs(changeMinor), currency)} this month
    </Text>
  );
}

interface AttentionRowProps {
  icon: string;
  tone: keyof Pick<ThemeColors, "danger" | "warning">;
  text: string;
  detail?: string;
  href: Href;
}

function AttentionRow({ icon, tone, text, detail, href }: AttentionRowProps) {
  const colors = useThemeColors();
  return (
    <Link href={href} asChild>
      <Pressable
        accessibilityRole="button"
        className={`min-h-14 flex-row items-center gap-3 rounded-2xl px-3 py-3 ${tone === "danger" ? "bg-danger-soft" : "bg-warning-soft"}`}
      >
        <Icon name={icon} size={18} color={colors[tone]} />
        <View className="flex-1">
          <Text className="text-sm font-medium text-fg">{text}</Text>
          {detail && (
            <Text className="mt-0.5 text-xs text-fg-muted" numberOfLines={2}>
              {detail}
            </Text>
          )}
        </View>
        <Icon name="chevron-right" size={16} color={colors.fgSubtle} />
      </Pressable>
    </Link>
  );
}
