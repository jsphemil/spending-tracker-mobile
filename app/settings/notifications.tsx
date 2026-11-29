import { useState } from "react";
import { ScreenScrollView } from "../../components/ui/ScreenScrollView";
import { Pressable, Switch, Text, View } from "react-native";
import DateTimePicker from "@react-native-community/datetimepicker";

import { db } from "../../db/client";
import { updateSettings } from "../../db/actions/settings";
import { useSettings } from "../../db/queries/settings";
import { parseReminderTime, rescheduleExpenseReminder, rescheduleReconcileReminder } from "../../services/notifications";
import { useThemeColors } from "../../theme/palette";

// Days before the month's last day the reconcile reminder fires on.
const RECONCILE_DAY_OPTIONS = [
  { value: 0, label: "Last day" },
  { value: 1, label: "2nd-last" },
  { value: 2, label: "3rd-last" },
  { value: 3, label: "4th-last" },
  { value: 4, label: "5th-last" },
];

function toHhmm(date: Date): string {
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

function formatTime(hhmm: string): string {
  const { hour, minute } = parseReminderTime(hhmm);
  const d = new Date(2000, 0, 1, hour, minute);
  return d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

// Expense reminders (spec.md §5.19 / master prompt §15) — extensible by
// convention (settings.expenseReminder* prefix) so commitment/goal
// reminders can reuse this same screen shape later without a redesign.
export default function NotificationsSettingsScreen() {
  const { settings } = useSettings();
  const colors = useThemeColors();
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [showReconcileTimePicker, setShowReconcileTimePicker] = useState(false);

  if (!settings) return null;

  const { hour, minute } = parseReminderTime(settings.expenseReminderTime);
  const reconcileTime = parseReminderTime(settings.reconcileReminderTime);

  async function updateReconcile(
    patch: Partial<{ reconcileReminderEnabled: boolean; reconcileReminderDaysBefore: number; reconcileReminderTime: string }>,
  ) {
    if (!settings) return;
    updateSettings(settings.id, patch);
    await rescheduleReconcileReminder(db, { ...settings, ...patch });
  }

  async function toggle(value: boolean) {
    if (!settings) return;
    updateSettings(settings.id, { expenseReminderEnabled: value });
    await rescheduleExpenseReminder(db, { ...settings, expenseReminderEnabled: value });
  }

  async function changeTime(date: Date) {
    if (!settings) return;
    const hhmm = toHhmm(date);
    updateSettings(settings.id, { expenseReminderTime: hhmm });
    await rescheduleExpenseReminder(db, { ...settings, expenseReminderTime: hhmm });
  }

  return (
    <ScreenScrollView contentContainerStyle={{ padding: 16, gap: 20 }}>
      <View className="flex-row items-center justify-between">
        <View className="flex-1 pr-4">
          <Text className="text-base text-fg">Expense Reminders</Text>
          <Text className="text-sm text-fg-muted">
            A daily nudge if you haven't recorded an expense yet today. Transfers, income, and
            opening balances never count.
          </Text>
        </View>
        <Switch
          value={settings.expenseReminderEnabled}
          onValueChange={toggle}
          trackColor={{ false: colors.glassFill, true: colors.accent }}
          thumbColor="#ffffff"
          ios_backgroundColor={colors.glassFill}
        />
      </View>

      {settings.expenseReminderEnabled && (
        <View className="gap-2">
          <Text className="text-sm font-medium text-fg-muted">Reminder Time</Text>
          <Pressable
            onPress={() => setShowTimePicker(true)}
            className="rounded-lg border border-glass-border bg-glass px-3 py-2"
          >
            <Text className="text-base text-fg">{formatTime(settings.expenseReminderTime)}</Text>
          </Pressable>
          {showTimePicker && (
            <DateTimePicker
              value={new Date(2000, 0, 1, hour, minute)}
              mode="time"
              onChange={(_event, date) => {
                setShowTimePicker(false);
                if (date) changeTime(date);
              }}
            />
          )}
        </View>
      )}

      {/* Reconcile reminder (spec.md §5.27). */}
      <View className="flex-row items-center justify-between">
        <View className="flex-1 pr-4">
          <Text className="text-base text-fg">Reconcile Reminder</Text>
          <Text className="text-sm text-fg-muted">
            Once a month, a nudge to check your balances against your bank. Skipped if every account was already
            reconciled that day.
          </Text>
        </View>
        <Switch
          value={settings.reconcileReminderEnabled}
          onValueChange={(v) => updateReconcile({ reconcileReminderEnabled: v })}
          accessibilityLabel="Reconcile reminder"
          trackColor={{ false: colors.glassFill, true: colors.accent }}
          thumbColor="#ffffff"
          ios_backgroundColor={colors.glassFill}
        />
      </View>

      {settings.reconcileReminderEnabled && (
        <View className="gap-4">
          <View className="gap-2">
            <Text className="text-sm font-medium text-fg-muted">Day of the month</Text>
            <View className="flex-row flex-wrap gap-2">
              {RECONCILE_DAY_OPTIONS.map((o) => {
                const selected = settings.reconcileReminderDaysBefore === o.value;
                return (
                  <Pressable
                    key={o.value}
                    onPress={() => updateReconcile({ reconcileReminderDaysBefore: o.value })}
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                    className={`min-h-11 justify-center rounded-full border px-4 ${selected ? "border-accent bg-accent-fill" : "border-glass-border bg-glass"}`}
                  >
                    <Text className={selected ? "font-semibold text-on-accent" : "text-fg"}>{o.label}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
          <View className="gap-2">
            <Text className="text-sm font-medium text-fg-muted">Reminder Time</Text>
            <Pressable
              onPress={() => setShowReconcileTimePicker(true)}
              className="rounded-lg border border-glass-border bg-glass px-3 py-2"
            >
              <Text className="text-base text-fg">{formatTime(settings.reconcileReminderTime)}</Text>
            </Pressable>
            {showReconcileTimePicker && (
              <DateTimePicker
                value={new Date(2000, 0, 1, reconcileTime.hour, reconcileTime.minute)}
                mode="time"
                onChange={(_event, date) => {
                  setShowReconcileTimePicker(false);
                  if (date) updateReconcile({ reconcileReminderTime: toHhmm(date) });
                }}
              />
            )}
          </View>
        </View>
      )}
    </ScreenScrollView>
  );
}
