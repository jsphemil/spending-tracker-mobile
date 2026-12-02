import { useState } from "react";
import { Alert, Switch, Text, View } from "react-native";

import { FormScrollView } from "../../components/ui/FormScrollView";

import { Input } from "../../components/ui/Input";
import { db } from "../../db/client";
import { updateSettings } from "../../db/actions/settings";
import { useSettings } from "../../db/queries/settings";
import { modeSwitchMessage, previewGlobalRecurringMode, setGlobalRecurringMode } from "../../services/recurrence";
import { useThemeColors } from "../../theme/palette";

export default function AccountDetailsScreen() {
  const { settings } = useSettings();
  const colors = useThemeColors();
  const [displayName, setDisplayName] = useState("");
  const [editedName, setEditedName] = useState(false);

  if (!settings) return null;

  // Recurring payments: Automatic (the app records each on its due date) or
  // "I confirm each one" (spec.md section 5.29). Switching can change data,
  // so say what happens first.
  const switchRecurringMode = (manual: boolean) => {
    const message = modeSwitchMessage(previewGlobalRecurringMode(db, manual), manual);
    if (!message) {
      setGlobalRecurringMode(db, manual);
      return;
    }
    Alert.alert(manual ? "Confirm each payment yourself?" : "Record payments automatically?", message, [
      { text: "Cancel", style: "cancel" },
      { text: "Switch", onPress: () => setGlobalRecurringMode(db, manual) },
    ]);
  };

  const nameValue = editedName ? displayName : (settings.displayName ?? "");

  return (
    <FormScrollView contentContainerStyle={{ padding: 16, gap: 24 }}>
      <View className="gap-2">
        <Text className="text-sm font-medium text-fg-muted">Display Name (optional)</Text>
        <Input
          value={nameValue}
          onChangeText={(text) => {
            setEditedName(true);
            setDisplayName(text);
          }}
          onBlur={() => updateSettings(settings.id, { displayName: nameValue.trim() || null })}
          placeholder="Your name"
          placeholderTextColor={colors.fgSubtle}
          className="rounded-lg border border-glass-border bg-glass px-3 py-2 text-base text-fg"
        />
        <Text className="text-xs text-fg-subtle">
          Optional — only used to personalize your Dashboard greeting, never sent anywhere.
        </Text>
      </View>

      <View className="flex-row items-center justify-between">
        <View className="flex-1 pr-4">
          <Text className="text-base text-fg">Budget Mode</Text>
          <Text className="text-sm text-fg-muted">
            Applies to every account unless overridden individually.
          </Text>
        </View>
        <Switch
          value={settings.budgetModeGlobal}
          onValueChange={(value) => updateSettings(settings.id, { budgetModeGlobal: value })}
          trackColor={{ false: colors.glassFill, true: colors.accent }}
          thumbColor="#ffffff"
          ios_backgroundColor={colors.glassFill}
        />
      </View>

      <View className="flex-row items-center justify-between">
        <View className="flex-1 pr-4">
          <Text className="text-base text-fg">Show Future Transactions</Text>
          <Text className="text-sm text-fg-muted">
            Applies to every account unless overridden individually.
          </Text>
        </View>
        <Switch
          value={settings.showFutureTxGlobal}
          onValueChange={(value) => updateSettings(settings.id, { showFutureTxGlobal: value })}
          trackColor={{ false: colors.glassFill, true: colors.accent }}
          thumbColor="#ffffff"
          ios_backgroundColor={colors.glassFill}
        />
      </View>

      <View className="flex-row items-center justify-between">
        <View className="flex-1 pr-4">
          <Text className="text-base text-fg">Confirm recurring payments</Text>
          <Text className="text-sm text-fg-muted">
            Off: each recurring payment is recorded automatically on its due date. On: each one waits
            for you to mark it paid, in Commitments. A commitment can override this.
          </Text>
        </View>
        <Switch
          value={settings.recurringManualGlobal}
          onValueChange={switchRecurringMode}
          trackColor={{ false: colors.glassFill, true: colors.accent }}
          thumbColor="#ffffff"
          ios_backgroundColor={colors.glassFill}
        />
      </View>
    </FormScrollView>
  );
}
