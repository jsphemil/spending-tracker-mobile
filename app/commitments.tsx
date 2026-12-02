import { useState } from "react";
import { Link, type Href } from "expo-router";
import { Alert, Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Icon } from "../components/ui/Icon";

import { EmptyState } from "../components/ui/EmptyState";
import { ScreenHeader } from "../components/ScreenHeader";
import { FirstVisitHint } from "../components/FirstVisitHint";
import { db } from "../db/client";
import { useAccounts } from "../db/queries/accounts";
import { useCategories } from "../db/queries/categories";
import { useFunds } from "../db/queries/funds";
import { usePendingRecurring, useRecurringRules, useUpcomingRecurringTransactions } from "../db/queries/recurringRules";
import { useSettings } from "../db/queries/settings";
import { formatMoney } from "../services/format";
import {
  commitmentEntries,
  describeSchedule,
  markPaid,
  modeSwitchMessage,
  monthlyEquivalent,
  previewRuleMode,
  setRuleModeOverride,
  skipOccurrence,
} from "../services/recurrence";
import { resolveRecurringManual } from "../services/settings";
import { useThemeColors } from "../theme/palette";

const SECTION_DEFS = [
  { type: "expense" as const, title: "Recurring expenses", color: "text-fg" },
  { type: "transfer" as const, title: "Recurring transfers & investments", color: "text-transfer" },
  { type: "income" as const, title: "Recurring income (for reference)", color: "text-success" },
];

export default function CommitmentsScreen() {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const { settings } = useSettings();
  const baseCurrency = settings?.baseCurrency ?? "INR";
  const { data: rules } = useRecurringRules();
  const { data: accounts } = useAccounts();
  const { data: categories } = useCategories();
  const { data: funds } = useFunds();

  const accountName = (id: number | null) => accounts?.find((a) => a.id === id)?.name ?? "?";
  const categoryInfo = (id: number | null) => categories?.find((c) => c.id === id);
  const fundName = (id: number | null) =>
    id == null ? null : (funds?.find((f) => f.id === id)?.name ?? null);

  // Today at midnight, so an occurrence falling today still counts as next up.
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const { data: upcoming } = useUpcomingRecurringTransactions(today);

  // Manual mode (spec.md section 5.29): due payments waiting for the owner.
  const pending = usePendingRecurring(today);
  // Payments just marked paid, kept on screen with an Edit link until the
  // owner leaves (they vanish from the pending list the moment they're
  // recorded, so this is the only place the Edit link can live).
  const [justRecorded, setJustRecorded] = useState<{ key: string; label: string; txId: number }[]>([]);
  const globalManual = settings?.recurringManualGlobal ?? false;

  const ruleLabel = (rule: { type: string; accountId: number; toAccountId: number | null; categoryId: number | null; description: string | null }) =>
    rule.description ||
    (rule.type === "transfer"
      ? `${accountName(rule.accountId)} → ${accountName(rule.toAccountId)}`
      : `${categoryInfo(rule.categoryId)?.name ?? "Uncategorized"} · ${accountName(rule.accountId)}`);

  const modeLabel = (override: boolean | null) =>
    override === true
      ? "I confirm each one"
      : override === false
        ? "Automatic"
        : `Follow setting (${globalManual ? "I confirm each one" : "Automatic"})`;

  // Per-commitment override: Follow setting / Automatic / I confirm each one.
  // Switching can change data, so it explains first (same as the global one).
  const applyMode = (ruleId: number, override: boolean | null) => {
    const message = modeSwitchMessage(
      previewRuleMode(db, ruleId, override),
      resolveRecurringManual(override, globalManual),
    );
    if (!message) {
      setRuleModeOverride(db, ruleId, override);
      return;
    }
    Alert.alert("Change how this is recorded?", message, [
      { text: "Cancel", style: "cancel" },
      { text: "Change", onPress: () => setRuleModeOverride(db, ruleId, override) },
    ]);
  };
  const chooseMode = (ruleId: number) =>
    Alert.alert(
      "How should this be recorded?",
      "Tap outside to keep it as it is.",
      [
        { text: `Follow setting (${globalManual ? "confirm" : "auto"})`, onPress: () => applyMode(ruleId, null) },
        { text: "Automatic", onPress: () => applyMode(ruleId, false) },
        { text: "I confirm each one", onPress: () => applyMode(ruleId, true) },
      ],
      { cancelable: true },
    );

  const rows = commitmentEntries(rules ?? [], upcoming ?? [], today).map((entry) => ({
    ...entry,
    // A closed rule's last pending occurrence is shown but not totalled.
    monthly: entry.counts ? monthlyEquivalent(entry.rule.amountMinor, entry.rule.intervalCount, entry.rule.intervalUnit) : 0,
  }));

  // Soonest first, so the list reads as the order things will actually happen —
  // the Dashboard's "what needs my attention" links here after naming a due
  // date, and this is where that date has to be findable. Ended rules (no next
  // occurrence) sink to the bottom.
  const sections = SECTION_DEFS.map((def) => ({
    ...def,
    rows: rows
      .filter((r) => r.rule.type === def.type)
      .sort((a, b) => (a.next?.getTime() ?? Infinity) - (b.next?.getTime() ?? Infinity)),
  })).filter((section) => section.rows.length > 0);

  const totalExpenseMonthly = rows
    .filter((r) => r.rule.type === "expense")
    .reduce((sum, r) => sum + r.monthly, 0);
  const totalTransferMonthly = rows
    .filter((r) => r.rule.type === "transfer")
    .reduce((sum, r) => sum + r.monthly, 0);
  const totalCommitmentMonthly = totalExpenseMonthly + totalTransferMonthly;
  const totalIncomeMonthly = rows
    .filter((r) => r.rule.type === "income")
    .reduce((sum, r) => sum + r.monthly, 0);
  const percentOfIncome = totalIncomeMonthly > 0 ? (totalCommitmentMonthly / totalIncomeMonthly) * 100 : null;

  return (
    <View className="flex-1 bg-bg">
      <ScreenHeader title="Commitments" back />
      <ScrollView
        className="flex-1 bg-bg"
        contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 96, gap: 16 }}
      >
      <FirstVisitHint id="commitments" />
      <Text className="text-sm text-fg-muted">
        Everything you&rsquo;re locked into every month, normalized from each rule&rsquo;s own
        cadence — a yearly charge and a weekly one both roll into one monthly figure here.
      </Text>

      <View>
        <Text className="text-sm text-fg-muted">Total committed</Text>
        <Text className="font-data mt-1 text-3xl font-bold tabular-nums text-fg">
          {formatMoney(totalCommitmentMonthly, baseCurrency)}/mo
        </Text>
        {percentOfIncome !== null && (
          <Text className="mt-1 text-xs text-fg-muted">
            {percentOfIncome.toFixed(0)}% of your {formatMoney(totalIncomeMonthly, baseCurrency)}/mo
            recurring income
          </Text>
        )}
      </View>

      {(pending.length > 0 || justRecorded.length > 0) && (
        <View>
          <Text accessibilityRole="header" className="mb-1 text-base font-display text-fg">To confirm</Text>
          <Text className="mb-1 text-xs text-fg-muted">
            Payments that came due and are waiting for you. Mark paid records it at the planned amount
            and date.
          </Text>
          {justRecorded.map((r) => (
            <View key={r.key} className="flex-row items-center justify-between border-t border-border py-3">
              <Text className="flex-1 text-sm text-fg-muted">Recorded · {r.label}</Text>
              <Link href={`/transaction/${r.txId}/edit` as Href} asChild>
                <Pressable accessibilityRole="link" hitSlop={8}>
                  <Text className="text-sm font-medium text-accent">Edit</Text>
                </Pressable>
              </Link>
            </View>
          ))}
          {pending.map(({ rule, date }) => {
            const currency = accounts?.find((a) => a.id === rule.accountId)?.currency ?? baseCurrency;
            const key = `${rule.id}:${date.getTime()}`;
            return (
              <View key={key} className="border-t border-border py-3">
                <View className="flex-row items-center justify-between gap-2">
                  <Text className="flex-1 text-sm font-medium text-fg">{ruleLabel(rule)}</Text>
                  <Text className="font-data text-sm font-medium tabular-nums text-fg">
                    {formatMoney(rule.amountMinor, currency)}
                  </Text>
                </View>
                <Text className="mt-0.5 text-xs text-fg-muted">
                  Due {date.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}
                </Text>
                <View className="mt-2 flex-row gap-2">
                  <Pressable
                    onPress={() => {
                      const txId = markPaid(db, rule.id, date);
                      if (txId !== null) setJustRecorded((prev) => [{ key, label: ruleLabel(rule), txId }, ...prev]);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={`Mark ${ruleLabel(rule)} paid`}
                    className="min-h-10 flex-1 items-center justify-center rounded-lg bg-accent-fill"
                  >
                    <Text className="text-sm font-semibold text-on-accent">Mark paid</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => skipOccurrence(db, rule.id, date)}
                    accessibilityRole="button"
                    accessibilityLabel={`Skip ${ruleLabel(rule)} this time`}
                    className="min-h-10 flex-1 items-center justify-center rounded-lg border border-glass-border bg-glass"
                  >
                    <Text className="text-sm font-medium text-fg">Skip this one</Text>
                  </Pressable>
                </View>
              </View>
            );
          })}
        </View>
      )}

      {rows.length === 0 ? (
        <EmptyState message='No active recurring rules yet — mark a transaction "recurring" when you add it to start tracking commitments here.' />
      ) : (
        sections.map((section) => (
          <View key={section.title}>
            <Text accessibilityRole="header" className="mb-1 text-base font-display text-fg">{section.title}</Text>
            {section.rows.map(({ rule, monthly, next, nextAmountMinor, counts }, i) => (
              <View key={rule.id} className={`py-3 ${i > 0 ? "border-t border-border" : ""}`}>
                <View className="flex-row items-center justify-between gap-2">
                  <View className="flex-1 flex-row items-center gap-1.5">
                    {rule.type !== "transfer" &&
                      (categoryInfo(rule.categoryId) ? (
                        <Icon
                          name={categoryInfo(rule.categoryId)!.icon}
                          size={14}
                          color={colors.fgMuted}
                        />
                      ) : (
                        <Text className="text-sm">❓</Text>
                      ))}
                    <Text className="flex-1 text-sm font-medium text-fg">
                      {rule.type === "transfer"
                        ? `${accountName(rule.accountId)} → ${accountName(rule.toAccountId)}`
                        : `${categoryInfo(rule.categoryId)?.name ?? "Uncategorized"} · ${accountName(rule.accountId)}`}
                    </Text>
                  </View>
                  <Text className={`font-data text-sm font-medium tabular-nums ${section.color}`}>
                    {counts ? `${formatMoney(monthly, baseCurrency)}/mo` : formatMoney(nextAmountMinor, baseCurrency)}
                  </Text>
                </View>
                <Text className="mt-0.5 text-xs text-fg-subtle">
                  {formatMoney(rule.amountMinor, baseCurrency)} ·{" "}
                  {describeSchedule(rule.intervalCount, rule.intervalUnit)}
                  {rule.description ? ` · ${rule.description}` : ""}
                </Text>
                <Text className="mt-0.5 text-xs text-fg-muted">
                  {next
                    ? `Next ${next.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}` +
                      (nextAmountMinor !== rule.amountMinor ? ` · ${formatMoney(nextAmountMinor, baseCurrency)} this time` : "")
                    : "Ended"}
                </Text>
                {!counts && (
                  <Text className="mt-0.5 text-xs text-fg-subtle">Final occurrence of the earlier schedule — your later change takes over after it</Text>
                )}
                {counts && (
                  <Pressable
                    onPress={() => chooseMode(rule.id)}
                    accessibilityRole="button"
                    accessibilityLabel={`Recording: ${modeLabel(rule.manualOverride)}. Change`}
                    hitSlop={6}
                    className="mt-1 flex-row items-center gap-1"
                  >
                    <Text className="text-xs text-accent">Recording: {modeLabel(rule.manualOverride)}</Text>
                    <Icon name="chevron-right" size={12} color={colors.accent} />
                  </Pressable>
                )}
                {/* Commitments is where you look to see what a rule does, so
                    it's where "and it draws from this fund" belongs. */}
                {fundName(rule.fundId) && (
                  <Text className="mt-0.5 text-xs text-accent">
                    Draws from {fundName(rule.fundId)}
                  </Text>
                )}
              </View>
            ))}
          </View>
        ))
      )}
      </ScrollView>
    </View>
  );
}
