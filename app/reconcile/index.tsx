import { useMemo, useState } from "react";
import { Link, router, Stack, useLocalSearchParams } from "expo-router";
import { Alert, Pressable, Switch, Text, View } from "react-native";
import DateTimePicker from "@react-native-community/datetimepicker";

import { AmountOperatorRow } from "../../components/AmountOperatorRow";
import { Button } from "../../components/ui/Button";
import { FormScrollView } from "../../components/ui/FormScrollView";
import { Input } from "../../components/ui/Input";
import { ACCOUNT_TYPE_LABELS } from "../../constants/accountTypes";
import { db } from "../../db/client";
import { reconcileAccounts } from "../../db/actions/reconciliations";
import { useAccounts } from "../../db/queries/accounts";
import { evaluateExpression } from "../../services/calculator";
import { formatMoney, majorToMinor } from "../../services/format";
import {
  actualBalanceFromInput,
  adjustmentFor,
  appBalanceAtEndOf,
  earliestReconcileDay,
  laterEntriesThisMonth,
  lastReconciliation,
  startOfDay,
} from "../../services/reconciliation";
import { useThemeColors } from "../../theme/palette";

const shortDate = (d: Date) => d.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

// Reconcile (spec.md §5.27): type the real balance for one account (opened
// from that account, `?accountId=`) or any of them at once, for today or a
// past day. Each filled-in row's gap becomes an Adjusting income/expense;
// blank rows are skipped. Nothing is written until Save, and Save writes
// every row or none.
export default function ReconcileScreen() {
  const { accountId: accountIdParam } = useLocalSearchParams<{ accountId?: string }>();
  const singleId = accountIdParam ? Number(accountIdParam) : null;
  const colors = useThemeColors();
  const { data: allAccounts } = useAccounts();
  const shown = useMemo(
    () => (allAccounts ?? []).filter((a) => singleId === null || a.id === singleId),
    [allAccounts, singleId],
  );

  const [day, setDay] = useState(() => startOfDay(new Date()));
  const [showPicker, setShowPicker] = useState(false);
  const [texts, setTexts] = useState<Record<number, string>>({});
  const [inCredit, setInCredit] = useState<Record<number, boolean>>({});
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Synchronous reads for the preview; the save re-reads everything inside
  // its own transaction. No materialization needed here: the day is never
  // later than today, and every screen already materializes months ahead.
  const rows = useMemo(() => {
    return shown.map((account) => {
      const earliest = earliestReconcileDay(db, account);
      return {
        account,
        earliest,
        open: day >= earliest,
        appBalanceMinor: appBalanceAtEndOf(db, account.id, day),
        laterCount: laterEntriesThisMonth(db, account.id, day),
        last: lastReconciliation(db, account.id),
      };
    });
  }, [shown, day]);

  const minimumDate = rows.length > 0 ? new Date(Math.min(...rows.map((r) => r.earliest.getTime()))) : undefined;
  const isToday = day.getTime() === startOfDay(new Date()).getTime();

  function parsed(accountId: number, currency: string, type: (typeof shown)[number]["type"]) {
    const text = texts[accountId]?.trim();
    if (!text) return { state: "blank" as const };
    const major = evaluateExpression(text);
    if (major === null) return { state: "invalid" as const };
    const actual = actualBalanceFromInput(type, majorToMinor(major, currency), !!inCredit[accountId]);
    return { state: "ok" as const, actual };
  }

  function handleSave() {
    const entries: { accountId: number; actualBalanceMinor: number }[] = [];
    let adjustments = 0;
    for (const row of rows) {
      const p = parsed(row.account.id, row.account.currency, row.account.type);
      if (p.state === "blank") continue;
      if (p.state === "invalid") {
        setError(`${row.account.name}: enter a number`);
        return;
      }
      if (!row.open) {
        setError(`${row.account.name} didn't exist yet on that date`);
        return;
      }
      entries.push({ accountId: row.account.id, actualBalanceMinor: p.actual });
      if (p.actual !== row.appBalanceMinor) adjustments++;
    }
    if (entries.length === 0) {
      setError("Enter at least one actual balance");
      return;
    }
    setError(null);

    const checks = entries.length === 1 ? "this check" : `${entries.length} checks`;
    const detail =
      adjustments === 0
        ? "Everything matches, so no transaction is added."
        : `${adjustments === 1 ? "1 adjustment" : `${adjustments} adjustments`} will be added under Adjusting.`;
    Alert.alert(`Save ${checks} for ${shortDate(day)}?`, detail, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Save",
        onPress: () => {
          if (saving) return;
          setSaving(true);
          try {
            reconcileAccounts({ asOfDate: day, note, entries });
            router.back();
          } catch (e) {
            setError(e instanceof Error ? e.message : "Couldn't save the reconciliation");
            setSaving(false);
          }
        },
      },
    ]);
  }

  const title = singleId !== null && shown[0] ? `Reconcile ${shown[0].name}` : "Reconcile accounts";

  return (
    <View className="flex-1 bg-bg">
      <Stack.Screen options={{ title }} />
      <FormScrollView contentContainerStyle={{ padding: 16, gap: 20 }}>
        <Text className="text-sm text-fg-muted">
          Type what your bank or card shows. Any difference is added as an Adjusting income or expense, so the
          app matches from that day on.{singleId === null ? " Leave an account blank to skip it." : ""}
        </Text>

        <View className="gap-2">
          <Text className="text-sm font-medium text-fg-muted">Balance at the end of</Text>
          <View className="flex-row gap-2">
            <Pressable
              onPress={() => setShowPicker(true)}
              accessibilityRole="button"
              accessibilityLabel={`Date, ${shortDate(day)}. Change`}
              className="flex-1 rounded-lg border border-glass-border bg-glass px-3 py-3"
            >
              <Text className="text-fg">{isToday ? `Today, ${shortDate(day)}` : shortDate(day)}</Text>
            </Pressable>
            {!isToday && (
              <Pressable
                onPress={() => setDay(startOfDay(new Date()))}
                accessibilityRole="button"
                className="justify-center rounded-lg border border-glass-border bg-glass px-4"
              >
                <Text className="text-fg">Today</Text>
              </Pressable>
            )}
          </View>
          {showPicker && (
            <DateTimePicker
              value={day}
              mode="date"
              maximumDate={new Date()}
              minimumDate={minimumDate}
              onChange={(_, selected) => {
                setShowPicker(false);
                if (selected) setDay(startOfDay(selected));
              }}
            />
          )}
        </View>

        {rows.length === 0 && <Text className="text-sm text-fg-muted">No accounts to reconcile.</Text>}

        {rows.map(({ account, open, appBalanceMinor, laterCount, last }) => {
          const isCard = account.type === "credit_card";
          const p = parsed(account.id, account.currency, account.type);
          const adjustment = p.state === "ok" ? adjustmentFor(p.actual - appBalanceMinor) : null;
          const appFigure = isCard
            ? appBalanceMinor > 0
              ? `In credit ${formatMoney(appBalanceMinor, account.currency)}`
              : `Owed ${formatMoney(-appBalanceMinor, account.currency)}`
            : formatMoney(appBalanceMinor, account.currency);
          return (
            <View key={account.id} className="gap-3 rounded-2xl border border-glass-border bg-glass p-4">
              <View className="flex-row items-start justify-between gap-3">
                <View className="flex-1">
                  <Text className="text-base font-semibold text-fg" numberOfLines={1}>
                    {account.name}
                  </Text>
                  <Text className="text-xs text-fg-subtle">{ACCOUNT_TYPE_LABELS[account.type]}</Text>
                </View>
                <Link href={`/reconcile/history/${account.id}`} asChild>
                  <Pressable accessibilityRole="link" hitSlop={8}>
                    <Text className="text-sm font-medium text-accent">History</Text>
                  </Pressable>
                </Link>
              </View>

              {!open ? (
                <Text className="text-sm text-fg-muted">This account didn&rsquo;t exist yet on this date.</Text>
              ) : (
                <>
                  <View className="flex-row justify-between">
                    <Text className="text-sm text-fg-muted">In the app</Text>
                    <Text className="font-data text-sm tabular-nums text-fg">{appFigure}</Text>
                  </View>
                  {laterCount > 0 && (
                    <Text className="text-xs text-fg-muted">
                      {laterCount === 1 ? "1 entry" : `${laterCount} entries`} dated later this month{" "}
                      {laterCount === 1 ? "isn't" : "aren't"} included.
                    </Text>
                  )}
                  {last && (
                    <Text className="text-xs text-fg-subtle">Last reconciled {shortDate(last.asOfDate)}</Text>
                  )}

                  <View className="gap-2">
                    <Text className="text-sm font-medium text-fg-muted">
                      {isCard ? (inCredit[account.id] ? "Amount in credit" : "Amount owed") : "Actual balance"}
                    </Text>
                    <Input
                      value={texts[account.id] ?? ""}
                      onChangeText={(v) => setTexts((t) => ({ ...t, [account.id]: v }))}
                      keyboardType="numeric"
                      placeholder={isCard ? "As on your card statement or app" : "As your bank shows it"}
                      accessibilityLabel={`${account.name} ${isCard ? "amount owed" : "actual balance"}`}
                      className="rounded-lg border border-glass-border bg-glass px-3 py-2 text-base text-fg"
                    />
                    <AmountOperatorRow
                      value={texts[account.id] ?? ""}
                      onChange={(v) => setTexts((t) => ({ ...t, [account.id]: v }))}
                    />
                  </View>

                  {isCard && (
                    <View className="flex-row items-center gap-3">
                      <Text className="flex-1 text-sm text-fg">Card is in credit</Text>
                      <Switch
                        value={!!inCredit[account.id]}
                        onValueChange={(v) => setInCredit((c) => ({ ...c, [account.id]: v }))}
                        accessibilityLabel={`${account.name} is in credit`}
                        trackColor={{ false: colors.glassFill, true: colors.accent }}
                        thumbColor="#ffffff"
                        ios_backgroundColor={colors.glassFill}
                      />
                    </View>
                  )}

                  {p.state === "invalid" && <Text className="text-sm text-danger">Enter a number</Text>}
                  {p.state === "ok" &&
                    (adjustment ? (
                      <Text className="text-sm text-fg">
                        {adjustment.type === "income" ? "+" : "−"}
                        {formatMoney(adjustment.amountMinor, account.currency)}{" "}
                        <Text className="text-fg-muted">
                          added as {adjustment.type === "income" ? "income" : "an expense"} (Adjusting)
                        </Text>
                      </Text>
                    ) : (
                      <Text className="text-sm text-success">Matches. The check is recorded, nothing is added.</Text>
                    ))}
                </>
              )}
            </View>
          );
        })}

        <View className="gap-2">
          <Text className="text-sm font-medium text-fg-muted">Note (optional)</Text>
          <Input
            value={note}
            onChangeText={setNote}
            placeholder="Balance reconciliation"
            className="rounded-lg border border-glass-border bg-glass px-3 py-2 text-base text-fg"
          />
        </View>

        {error && <Text className="text-sm text-danger">{error}</Text>}

        <Button onPress={handleSave} disabled={saving || rows.length === 0}>
          Save
        </Button>
      </FormScrollView>
    </View>
  );
}
