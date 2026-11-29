import { Link, Stack, useLocalSearchParams } from "expo-router";
import { FlatList, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { EmptyState } from "../../../components/ui/EmptyState";
import { Icon } from "../../../components/ui/Icon";
import { useAccount } from "../../../db/queries/accounts";
import { useReconciliationHistory } from "../../../db/queries/reconciliations";
import { formatMoney } from "../../../services/format";
import type { ReconciliationStatus } from "../../../services/reconciliation";
import { useThemeColors } from "../../../theme/palette";

const shortDate = (d: Date) => d.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

// Every check of one account, newest first (spec.md §5.27). The figures are
// what was entered and what the app showed at the time; the flags say what
// has changed since, worked out now rather than stored.
export default function ReconciliationHistoryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const accountId = Number(id);
  const insets = useSafeAreaInsets();
  const { account } = useAccount(accountId);
  const history = useReconciliationHistory(accountId);

  return (
    <View className="flex-1 bg-bg">
      <Stack.Screen options={{ title: account ? `${account.name} reconciliations` : "Reconciliations" }} />
      <FlatList
        data={history}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 24, gap: 8 }}
        ListHeaderComponent={
          account ? (
            <Link href={`/reconcile?accountId=${accountId}`} asChild>
              <Pressable accessibilityRole="button" className="mb-2 min-h-11 items-center justify-center rounded-full bg-accent-fill">
                <Text className="font-semibold text-on-accent">Reconcile now</Text>
              </Pressable>
            </Link>
          ) : null
        }
        ListEmptyComponent={<EmptyState message="No reconciliations yet." />}
        renderItem={({ item }) => <HistoryRow item={item} currency={account?.currency ?? "INR"} isCard={account?.type === "credit_card"} />}
      />
    </View>
  );
}

function HistoryRow({ item, currency, isCard }: { item: ReconciliationStatus; currency: string; isCard: boolean }) {
  const colors = useThemeColors();
  const money = (m: number) => formatMoney(m, currency);
  // Cards read as owed, the way they were entered.
  const figure = (balance: number) => (isCard ? (balance > 0 ? `in credit ${money(balance)}` : `owed ${money(-balance)}`) : money(balance));
  const diff = item.actualBalanceMinor - item.appBalanceMinor;

  const content = (
    <View className="gap-1 rounded-2xl border border-glass-border bg-glass p-4">
      <View className="flex-row items-center justify-between">
        <Text className="text-base font-semibold text-fg">{shortDate(item.asOfDate)}</Text>
        <Text className={`font-data text-sm tabular-nums ${diff === 0 ? "text-success" : "text-fg"}`}>
          {diff === 0 ? "Matched" : `${diff > 0 ? "+" : "−"}${money(Math.abs(diff))}`}
        </Text>
      </View>
      <Text className="text-xs text-fg-muted">
        Actual {figure(item.actualBalanceMinor)} · App {figure(item.appBalanceMinor)}
      </Text>
      {item.adjustmentState === "edited" && <Flag text="Adjustment edited since" />}
      {item.adjustmentState === "deleted" && <Flag text="Adjustment deleted" />}
      {item.changedSinceMinor !== null && (
        <Flag
          text={`Balance for that day changed since, by ${item.changedSinceMinor > 0 ? "+" : "−"}${money(Math.abs(item.changedSinceMinor))}`}
        />
      )}
      {item.transactionId !== null && (
        <View className="mt-1 flex-row items-center gap-1">
          <Text className="text-xs font-medium text-accent">Open adjustment</Text>
          <Icon name="chevron-right" size={12} color={colors.accent} />
        </View>
      )}
    </View>
  );

  return item.transactionId !== null ? (
    <Link href={`/transaction/${item.transactionId}/edit`} asChild>
      <Pressable accessibilityRole="button">{content}</Pressable>
    </Link>
  ) : (
    content
  );
}

function Flag({ text }: { text: string }) {
  return <Text className="text-xs font-medium text-warning">{text}</Text>;
}
