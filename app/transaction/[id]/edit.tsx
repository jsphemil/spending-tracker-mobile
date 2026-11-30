import { useLiveQuery } from "drizzle-orm/expo-sqlite";
import { eq } from "drizzle-orm";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { Pressable, Text, View } from "react-native";

import { confirmDeleteTransaction } from "../../../components/confirmDeleteTransaction";
import { Icon } from "../../../components/ui/Icon";
import { TransactionForm } from "../../../components/TransactionForm";
import { db } from "../../../db/client";
import { updateTransaction } from "../../../db/actions/transactions";
import { useTransactionTagIds } from "../../../db/queries/tags";
import { recurringRules, transactions } from "../../../db/schema";
import { describeSchedule, editFutureOccurrences, editSingleOccurrence } from "../../../services/recurrence";
import { useThemeColors } from "../../../theme/palette";

export default function EditTransactionScreen() {
  const colors = useThemeColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const transactionId = Number(id);
  const { data } = useLiveQuery(
    db.select().from(transactions).where(eq(transactions.id, transactionId)),
    [transactionId],
  );
  const tagIds = useTransactionTagIds(transactionId);
  const transaction = data?.[0];

  const { data: ruleRows } = useLiveQuery(
    db
      .select()
      .from(recurringRules)
      .where(eq(recurringRules.id, transaction?.recurringRuleId ?? -1)),
    [transaction?.recurringRuleId],
  );
  const rule = ruleRows?.[0];

  if (!transaction) {
    return (
      <View className="flex-1 items-center justify-center bg-bg">
        <Text className="text-fg">Loading…</Text>
      </View>
    );
  }

  if (transaction.isOpeningBalance) {
    return (
      <View className="flex-1 items-center justify-center bg-bg p-6">
        <Text className="text-center text-fg-muted">
          This is the account's opening balance. Edit it from the account's
          settings instead.
        </Text>
      </View>
    );
  }

  const isRecurring = transaction.recurringRuleId != null;
  if (isRecurring && !rule) {
    return (
      <View className="flex-1 items-center justify-center bg-bg">
        <Text className="text-fg">Loading…</Text>
      </View>
    );
  }

  // Delete is a bin in the header (2026-11-30): pinned under the form it sat
  // outside the dark background as a white strip below the keypad, and
  // within thumb reach while typing.
  return (
    <View className="flex-1 bg-bg">
      <Stack.Screen
        options={{
          headerRight: () => (
            <Pressable
              onPress={() => confirmDeleteTransaction(db, transaction, () => router.back())}
              accessibilityRole="button"
              accessibilityLabel="Delete transaction"
              hitSlop={8}
              className="px-2"
            >
              <Icon name="trash-can-outline" size={22} color={colors.danger} />
            </Pressable>
          ),
        }}
      />
      <TransactionForm
        submitLabel="Save Changes"
        initialValues={{
          type: transaction.type,
          amountMinor: transaction.amountMinor,
          date: transaction.date,
          accountId: transaction.accountId,
          toAccountId: transaction.toAccountId,
          categoryId: transaction.categoryId,
          description: transaction.description ?? "",
          tagIds,
          fundId: transaction.fundId,
        }}
        recurringInfo={
          rule ? { scheduleLabel: describeSchedule(rule.intervalCount, rule.intervalUnit), endDate: rule.endDate } : null
        }
        onSubmit={(values) => {
          updateTransaction(transactionId, values);
          router.back();
        }}
        onEditScope={(scope, values, newEndDate) => {
          if (scope === "one") {
            editSingleOccurrence(
              db,
              { id: transactionId, recurringRuleId: transaction.recurringRuleId!, occurrenceDate: transaction.occurrenceDate! },
              values,
            );
          } else {
            editFutureOccurrences(
              db,
              { id: transactionId, recurringRuleId: transaction.recurringRuleId!, occurrenceDate: transaction.occurrenceDate! },
              values,
              newEndDate,
            );
          }
          router.back();
        }}
      />
    </View>
  );
}
