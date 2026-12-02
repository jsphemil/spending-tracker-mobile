import { eq } from "drizzle-orm";
import { useLiveQuery } from "drizzle-orm/expo-sqlite";
import { router, useLocalSearchParams } from "expo-router";
import { BackHandler, Text, ToastAndroid, View } from "react-native";

import { showSaved } from "../../components/SaveConfirmation";
import { TransactionForm } from "../../components/TransactionForm";
import { db } from "../../db/client";
import { createTransaction } from "../../db/actions/transactions";
import { useAccounts } from "../../db/queries/accounts";
import { formatMoney } from "../../services/format";
import { useTransactionTagIds } from "../../db/queries/tags";
import { transactions, type TransactionType } from "../../db/schema";
import { parseLocalDateString } from "../../services/period";
import { createRecurringSeries } from "../../services/recurrence";

export default function NewTransactionScreen() {
  const params = useLocalSearchParams<{
    accountId?: string;
    type?: string;
    date?: string;
    duplicateId?: string;
  }>();

  const duplicateId = params.duplicateId ? Number(params.duplicateId) : null;
  const { data: duplicateRows } = useLiveQuery(
    db.select().from(transactions).where(eq(transactions.id, duplicateId ?? -1)),
    [duplicateId],
  );
  // Opening-balance rows are excluded, same as their edit/delete guards —
  // duplicating one wouldn't make sense outside the account-edit flow.
  const duplicateSource = duplicateRows?.find((t) => !t.isOpeningBalance);
  const duplicateTagIds = useTransactionTagIds(duplicateSource?.id ?? -1);

  // The widget and launcher shortcuts deep-link straight here, so on a cold
  // start this screen is the whole stack and router.back() has nowhere to
  // go — the form stayed open after saving and a second tap saved the
  // transaction again. In that case the user came from their home screen,
  // so send them back there: exitApp finishes the activity (the JS work —
  // the save and the widget refresh — has already run).
  const close = () => (router.canGoBack() ? router.back() : BackHandler.exitApp());

  // Confirm the save (spec.md §5.24, user request 2026-10-07): an in-app
  // banner with shortcuts to the account and Transactions, or — when the
  // widget opened this screen and saving returns to the home screen — a
  // system toast, since there's no app left on screen to show a banner.
  const { data: accounts } = useAccounts();
  const confirm = (values: { type: TransactionType; amountMinor: number; accountId: number; toAccountId?: number | null }, recurring: boolean) => {
    const account = accounts?.find((a) => a.id === values.accountId);
    const to = accounts?.find((a) => a.id === values.toAccountId);
    const kind =
      values.type === "income"
        ? "Income"
        : values.type === "expense"
          ? values.amountMinor < 0
            ? "Refund"
            : "Expense"
          : "Transfer";
    const title = recurring ? `Recurring ${kind.toLowerCase()} set up` : `${kind} recorded`;
    const amount = formatMoney(Math.abs(values.amountMinor), account?.currency ?? "INR");
    const where = values.type === "transfer" ? `${account?.name ?? "?"} → ${to?.name ?? "?"}` : (account?.name ?? "");
    if (router.canGoBack()) showSaved({ title, detail: `${amount} · ${where}`, accountId: values.accountId });
    else ToastAndroid.show(`${title}: ${amount}`, ToastAndroid.SHORT);
  };

  // Still loading the source row — avoid rendering the form with stale
  // "new" defaults for a moment before the duplicate data arrives.
  if (duplicateId && duplicateRows === undefined) return null;

  return (
    <View className="flex-1 bg-bg">
      {duplicateSource && (
        <Text className="px-4 pt-4 text-sm text-fg-muted">
          Duplicated from a previous transaction — dated today.
        </Text>
      )}
      <TransactionForm
        // MainActivity is launchMode="singleTask" (standard for a
        // single-activity Expo app), so firing a second quick-add deep
        // link while this screen is already open reuses the same
        // mounted instance rather than creating a fresh one. Every
        // useState below that reads from initialValues only applies it
        // on first mount, so without a key forcing a remount here, a
        // second link (e.g. Income right after Transfer) would leave
        // the form showing the first link's type. Keying on the params
        // that actually distinguish "what am I creating" forces React
        // to tear down and recreate the form whenever they change.
        //
        // The trailing `!!duplicateSource` segment covers a narrower
        // case: useLiveQuery's very first emission for `duplicateRows`
        // is `[]`, one tick before the real row arrives, so this screen
        // briefly renders with `duplicateSource` still falsy even
        // though `duplicateRows !== undefined` already let it past the
        // loading guard below. Without this, TransactionForm mounted
        // once on that empty-array render — with no account/category —
        // and never updated, since its own state only reads
        // `initialValues` on first mount. Including it here forces the
        // one extra remount once the real row lands.
        key={`${duplicateId ?? ""}-${!!duplicateSource}-${params.type ?? ""}-${params.accountId ?? ""}-${params.date ?? ""}`}
        submitLabel="Add Transaction"
        allowRecurring
        initialValues={
          duplicateSource
            ? {
                type: duplicateSource.type,
                amountMinor: duplicateSource.amountMinor,
                date: new Date(),
                accountId: duplicateSource.accountId,
                toAccountId: duplicateSource.toAccountId,
                categoryId: duplicateSource.categoryId,
                description: duplicateSource.description ?? "",
                tagIds: duplicateTagIds,
                fundId: duplicateSource.fundId,
              }
            : {
                accountId: params.accountId ? Number(params.accountId) : undefined,
                type: (params.type as TransactionType) ?? "expense",
                date: params.date ? parseLocalDateString(params.date) : undefined,
              }
        }
        onSubmit={(values) => {
          createTransaction(values);
          confirm(values, false);
          close();
        }}
        onSubmitRecurring={(values, schedule) => {
          createRecurringSeries(db, values, schedule);
          confirm(values, true);
          close();
        }}
      />
    </View>
  );
}
