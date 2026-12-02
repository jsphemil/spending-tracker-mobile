import { useState, type ReactNode } from "react";
import { Link } from "expo-router";
import { Pressable, ScrollView, Switch, Text, View } from "react-native";

import { ACCOUNT_TYPE_LABELS } from "../constants/accountTypes";
import { setSafeToSpendAccounts, setSpendableAccounts } from "../db/actions/accounts";
import type { accounts as accountsTable } from "../db/schema";
import {
  canBeSpendable,
  countsAsSpendable,
  creditCardTotals,
  spendableTotals,
} from "../services/dashboardTotals";
import { formatMoney } from "../services/format";
import { countsTowardSafeToSpend } from "../services/safeToSpend";
import { useThemeColors } from "../theme/palette";
import { UnconvertedCurrenciesNote } from "./UnconvertedCurrenciesNote";
import { BottomSheet } from "./ui/BottomSheet";
import { Button } from "./ui/Button";
import { Icon } from "./ui/Icon";

type Account = typeof accountsTable.$inferSelect;

interface TotalsProps {
  accounts: Account[];
  // Month-end balances, in each account's currency (useMonthPosition).
  balances: ReadonlyMap<number, number>;
  toBaseMinor: (amountMinor: number, currency: string) => number;
  unconvertedCurrencies: string[];
  baseCurrency: string;
}

const plural = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`;

// Dashboard "Spendable balance" (spec.md §5.28): the month-end balances of
// the accounts you tick, as one total; tap the total for the accounts.
export function SpendableSection({
  accounts,
  balances,
  toBaseMinor,
  unconvertedCurrencies,
  baseCurrency,
}: TotalsProps) {
  const [expanded, setExpanded] = useState(false);
  const [choosing, setChoosing] = useState(false);
  const { rows, totalBaseMinor } = spendableTotals(
    accounts,
    balances,
    toBaseMinor,
  );
  const unconverted = unconvertedCurrencies.filter((c) =>
    rows.some((r) => r.account.currency === c),
  );

  return (
    <View>
      <Header
        title="Spendable balance"
        action={{ label: "Choose accounts", onPress: () => setChoosing(true) }}
      />
      {rows.length === 0 ? (
        <Text className="text-sm text-fg-muted">
          No accounts chosen. Tap &ldquo;Choose accounts&rdquo; to pick some.
        </Text>
      ) : (
        <>
          <Expander
            expanded={expanded}
            onToggle={() => setExpanded((e) => !e)}
            label="Spendable balance"
          >
            <Text className="font-data text-3xl font-bold tabular-nums text-fg">
              {formatMoney(totalBaseMinor, baseCurrency)}
            </Text>
            <Text className="mt-0.5 text-xs text-fg-muted">
              Across {plural(rows.length, "account", "accounts")}, at the end of
              this month
            </Text>
          </Expander>
          <UnconvertedCurrenciesNote
            currencies={unconverted}
            subject="Spendable balance"
          />
          {expanded && (
            <View className="mt-3">
              {rows.map(({ account, balanceMinor }) => (
                <AccountRow key={account.id} account={account}>
                  <Text
                    className={`font-data text-sm tabular-nums ${balanceMinor < 0 ? "text-danger" : "text-fg"}`}
                  >
                    {formatMoney(balanceMinor, account.currency)}
                  </Text>
                </AccountRow>
              ))}
            </View>
          )}
        </>
      )}
      {choosing && (
        <ChooseSpendableSheet
          accounts={accounts}
          onClose={() => setChoosing(false)}
        />
      )}
    </View>
  );
}

// Dashboard "Safe to spend today": the per-day total, collapsed by default
// like the other sections (tap for the accounts), with a Choose accounts
// sheet (spec.md section 5.29). The figures are computed by the Dashboard
// (they need the per-account left-to-spend); this owns the layout.
export function SafeToSpendSection({
  accounts,
  rows,
  totalBaseMinor,
  days,
  baseCurrency,
  unconverted,
}: {
  accounts: Account[];
  rows: { account: Account; perDayMinor: number }[];
  totalBaseMinor: number;
  days: number;
  baseCurrency: string;
  unconverted: string[];
}) {
  const [expanded, setExpanded] = useState(false);
  const [choosing, setChoosing] = useState(false);
  return (
    <View>
      <Header
        title="Safe to spend today"
        action={{ label: "Choose accounts", onPress: () => setChoosing(true) }}
      />
      {rows.length === 0 ? (
        <Text className="text-sm text-fg-muted">
          No accounts are counted. Tap &ldquo;Choose accounts&rdquo; to pick some.
        </Text>
      ) : (
        <>
          <Expander
            expanded={expanded}
            onToggle={() => setExpanded((e) => !e)}
            label="Safe to spend"
          >
            <Text className="font-data text-3xl font-bold tabular-nums text-fg">
              {formatMoney(totalBaseMinor, baseCurrency)}
            </Text>
            <Text className="mt-0.5 text-xs text-fg-muted">
              Per day for the next {plural(days, "day", "days")}, across{" "}
              {plural(rows.length, "account", "accounts")}
            </Text>
          </Expander>
          <UnconvertedCurrenciesNote currencies={unconverted} subject="Safe to spend" />
          {expanded && (
            <View className="mt-3">
              {rows.map(({ account, perDayMinor }) => (
                <AccountRow key={account.id} account={account}>
                  <Text className="font-data text-sm tabular-nums text-fg">
                    {perDayMinor > 0 ? formatMoney(perDayMinor, account.currency) : "\u2014"}
                  </Text>
                </AccountRow>
              ))}
            </View>
          )}
        </>
      )}
      {choosing && <ChooseSafeToSpendSheet accounts={accounts} onClose={() => setChoosing(false)} />}
    </View>
  );
}

// Dashboard "Credit cards" (spec.md §5.28): every card, owed as the
// headline, then limit, available credit and how much of it is used.
export function CreditCardsSection({
  accounts,
  balances,
  toBaseMinor,
  unconvertedCurrencies,
  baseCurrency,
}: TotalsProps) {
  const colors = useThemeColors();
  const [expanded, setExpanded] = useState(false);
  const {
    rows,
    owedBaseMinor,
    limitBaseMinor,
    availableBaseMinor,
    usagePercent,
  } = creditCardTotals(accounts, balances, toBaseMinor);
  const unconverted = unconvertedCurrencies.filter((c) =>
    rows.some((r) => r.account.currency === c),
  );
  const money = (m: number) => formatMoney(m, baseCurrency);

  return (
    <View>
      <Header title="Credit cards" />
      {rows.length === 0 ? (
        <Text className="text-sm text-fg-muted">
          No credit cards yet. Add one from the Accounts tab.
        </Text>
      ) : (
        <>
          <Expander
            expanded={expanded}
            onToggle={() => setExpanded((e) => !e)}
            label="Credit cards"
          >
            <Text className="text-sm text-fg-muted">Owed</Text>
            <Text className="font-data text-3xl font-bold tabular-nums text-fg">
              {money(owedBaseMinor)}
            </Text>
            {limitBaseMinor > 0 && (
              <Text className="mt-0.5 text-xs text-fg-muted">
                {money(availableBaseMinor)} available of {money(limitBaseMinor)}{" "}
                limit
              </Text>
            )}
          </Expander>
          {usagePercent !== null && (
            <View className="mt-2 gap-1">
              <View className="h-2 overflow-hidden rounded-full bg-glass">
                <View
                  className="h-2 rounded-full"
                  style={{
                    width: `${Math.min(100, usagePercent)}%`,
                    backgroundColor:
                      usagePercent >= 100 ? colors.danger : colors.accent,
                  }}
                />
              </View>
              <Text className="text-xs text-fg-muted">
                {usagePercent}% of your limits used
              </Text>
            </View>
          )}
          <UnconvertedCurrenciesNote
            currencies={unconverted}
            subject="Credit card totals"
          />
          {expanded && (
            <View className="mt-3">
              {rows.map(({ account, owedMinor, limitMinor, overLimit }) => (
                <AccountRow key={account.id} account={account}>
                  <View className="items-end">
                    <Text className="font-data text-sm tabular-nums text-fg">
                      {owedMinor === 0
                        ? "Nothing owed"
                        : `${formatMoney(owedMinor, account.currency)} owed`}
                    </Text>
                    {limitMinor != null && (
                      <Text
                        className={`text-xs ${overLimit ? "font-medium text-danger" : "text-fg-muted"}`}
                      >
                        {overLimit ? "Over limit · " : ""}of{" "}
                        {formatMoney(limitMinor, account.currency)}
                      </Text>
                    )}
                  </View>
                </AccountRow>
              ))}
            </View>
          )}
        </>
      )}
    </View>
  );
}

// Ticks write each account's own setting straight away, the same one the
// Spendable widget's Customise screen writes.
function ChooseSpendableSheet({
  accounts,
  onClose,
}: {
  accounts: Account[];
  onClose: () => void;
}) {
  const colors = useThemeColors();
  const eligible = accounts.filter(canBeSpendable);
  // Shown at once; the live query catches up after the write, so a
  // controlled Switch would otherwise flick back for a frame.
  const [pending, setPending] = useState<Record<number, boolean>>({});
  return (
    <BottomSheet title="Spendable accounts" onClose={onClose}>
      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: 20,
          paddingBottom: 16,
          gap: 4,
        }}
      >
        <Text className="mb-2 text-sm text-fg-muted">
          Their month-end balances are added up. Credit cards have their own
          section.
        </Text>
        {eligible.length === 0 && (
          <Text className="text-sm text-fg-muted">
            No savings, wallet, deposit or investment accounts yet.
          </Text>
        )}
        {eligible.map((account) => {
          const on = pending[account.id] ?? countsAsSpendable(account);
          return (
            <View
              key={account.id}
              className="min-h-12 flex-row items-center gap-3"
            >
              <View
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: account.color }}
              />
              <View className="flex-1">
                <Text className="text-base text-fg" numberOfLines={1}>
                  {account.name}
                </Text>
                <Text className="text-xs text-fg-muted">
                  {ACCOUNT_TYPE_LABELS[account.type]}
                </Text>
              </View>
              <Switch
                value={on}
                onValueChange={(v) => {
                  setPending((p) => ({ ...p, [account.id]: v }));
                  setSpendableAccounts([{ id: account.id, counts: v }]);
                }}
                accessibilityLabel={`Count ${account.name} as spendable`}
                trackColor={{ false: colors.glassFill, true: colors.accent }}
                thumbColor="#ffffff"
                ios_backgroundColor={colors.glassFill}
              />
            </View>
          );
        })}
        <View className="mt-3">
          <Button onPress={onClose}>Done</Button>
        </View>
      </ScrollView>
    </BottomSheet>
  );
}

// Every account can count toward Safe to Spend (a credit card counts by its
// available credit); each switch writes the account's own setting, the same
// one the account screen and the widget use.
function ChooseSafeToSpendSheet({
  accounts,
  onClose,
}: {
  accounts: Account[];
  onClose: () => void;
}) {
  const colors = useThemeColors();
  const [pending, setPending] = useState<Record<number, boolean>>({});
  return (
    <BottomSheet title="Safe to spend accounts" onClose={onClose}>
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 16, gap: 4 }}
      >
        <Text className="mb-2 text-sm text-fg-muted">
          Accounts that count toward your safe-to-spend figure. A credit card counts by its available credit.
        </Text>
        {accounts.length === 0 && (
          <Text className="text-sm text-fg-muted">No accounts yet.</Text>
        )}
        {accounts.map((account) => {
          const on = pending[account.id] ?? countsTowardSafeToSpend(account);
          return (
            <View key={account.id} className="min-h-12 flex-row items-center gap-3">
              <View
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: account.color }}
              />
              <View className="flex-1">
                <Text className="text-base text-fg" numberOfLines={1}>
                  {account.name}
                </Text>
                <Text className="text-xs text-fg-muted">
                  {ACCOUNT_TYPE_LABELS[account.type]}
                </Text>
              </View>
              <Switch
                value={on}
                onValueChange={(v) => {
                  setPending((p) => ({ ...p, [account.id]: v }));
                  setSafeToSpendAccounts([{ id: account.id, counts: v }]);
                }}
                accessibilityLabel={`Count ${account.name} toward Safe to Spend`}
                trackColor={{ false: colors.glassFill, true: colors.accent }}
                thumbColor="#ffffff"
                ios_backgroundColor={colors.glassFill}
              />
            </View>
          );
        })}
        <View className="mt-3">
          <Button onPress={onClose}>Done</Button>
        </View>
      </ScrollView>
    </BottomSheet>
  );
}

function Header({
  title,
  action,
}: {
  title: string;
  action?: { label: string; onPress: () => void };
}) {
  return (
    <View className="mb-3 flex-row items-center justify-between">
      <Text
        accessibilityRole="header"
        className="font-display text-base text-fg"
      >
        {title}
      </Text>
      {action && (
        <Pressable
          accessibilityRole="button"
          hitSlop={12}
          onPress={action.onPress}
        >
          <Text className="text-sm font-medium text-accent">
            {action.label}
          </Text>
        </Pressable>
      )}
    </View>
  );
}

function Expander({
  expanded,
  onToggle,
  label,
  children,
}: {
  expanded: boolean;
  onToggle: () => void;
  label: string;
  children: ReactNode;
}) {
  const colors = useThemeColors();
  return (
    <Pressable
      onPress={onToggle}
      accessibilityRole="button"
      accessibilityState={{ expanded }}
      accessibilityHint={`${expanded ? "Hides" : "Shows"} the accounts in ${label}`}
      className="flex-row items-end gap-2"
    >
      <View className="flex-1">{children}</View>
      <Icon
        name={expanded ? "chevron-up" : "chevron-down"}
        size={18}
        color={colors.fgSubtle}
      />
    </Pressable>
  );
}

function AccountRow({
  account,
  children,
}: {
  account: Account;
  children: ReactNode;
}) {
  return (
    <Link href={`/accounts/${account.id}`} asChild>
      <Pressable
        accessibilityRole="button"
        className="min-h-11 flex-row items-center gap-3 border-t border-border py-2.5"
      >
        <View
          className="h-2.5 w-2.5 rounded-full"
          style={{ backgroundColor: account.color }}
        />
        <Text className="flex-1 text-sm text-fg" numberOfLines={1}>
          {account.name}
        </Text>
        {children}
      </Pressable>
    </Link>
  );
}
