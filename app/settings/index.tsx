import { Text, View } from "react-native";

import { ScreenScrollView } from "../../components/ui/ScreenScrollView";
import { DropboxBackupCard } from "../../components/DropboxBackupCard";
import { SettingsRow, SettingsSection } from "../../components/ui/SettingsRow";
import { useSettings } from "../../db/queries/settings";

// Settings V2 (spec.md §5.19): grouped structure replacing the old flat
// Profile tab. Profile is reached from here, not the bottom tab bar.
export default function SettingsScreen() {
  const { settings } = useSettings();
  if (!settings) return null;

  return (
    <ScreenScrollView contentContainerStyle={{ padding: 16, gap: 20 }}>
      <SettingsSection title="Profile">
        <SettingsRow
          icon="account-circle-outline"
          label="Account Details"
          sublabel={settings.displayName ?? "Name, budget mode, future transactions"}
          href="/settings/account"
          last
        />
      </SettingsSection>

      {/* V4 (spec.md §5.24) retired the Dashboard's shortcut tiles; these
          screens are also reached in context (Dashboard Funds/Needs
          attention, Analytics categories, transaction tag chips), but this
          is the one place that always lists them. */}
      <SettingsSection title="Manage">
        <SettingsRow icon="piggy-bank" label="Funds" href="/fund" />
        <SettingsRow icon="calendar-sync-outline" label="Commitments" href="/commitments" />
        <SettingsRow icon="shape-outline" label="Categories" href="/categories" />
        <SettingsRow icon="tag-outline" label="Tags" href="/tag" />
        <SettingsRow icon="check-circle" label="Reconcile accounts" href="/reconcile" last />
      </SettingsSection>

      <SettingsSection title="Preferences">
        <SettingsRow
          icon="calculator"
          label="Default Currency"
          sublabel={settings.baseCurrency}
          href="/settings/currency"
        />
        <SettingsRow
          icon="calendar-range"
          label="Financial Year"
          sublabel={`Starts in ${new Date(2000, (settings.fyStartMonth ?? 4) - 1, 1).toLocaleDateString(undefined, { month: "long" })}`}
          href="/settings/financial-year"
        />
        <SettingsRow icon="information-outline" label="Notifications" href="/settings/notifications" />
        <SettingsRow icon="settings-outline" label="Appearance" href="/settings/appearance" />
        <SettingsRow
          icon="view-dashboard-outline"
          label="Customise Dashboard"
          sublabel="Which sections appear, and in what order"
          href="/settings/dashboard"
          last
        />
      </SettingsSection>

      <SettingsSection title="Security & Legal">
        <SettingsRow icon="shield" label="Privacy & Security" href="/settings/privacy" />
        <SettingsRow icon="book-open" label="Help & Support" href="/settings/support" />
        <SettingsRow icon="information-outline" label="About Erebor" href="/settings/about" />
        <SettingsRow icon="sparkles" label="What's New" href="/settings/whats-new" last />
      </SettingsSection>

      <View className="gap-2">
        <Text className="px-1 text-xs font-semibold uppercase tracking-wide text-fg-subtle">
          Backup & Restore
        </Text>
        <DropboxBackupCard
          settingsId={settings.id}
          dropboxAccountEmail={settings.dropboxAccountEmail}
          lastAutoBackupDate={settings.lastAutoBackupDate}
        />
      </View>

      <SettingsSection title="Your Data">
        <SettingsRow icon="receipt" label="Export & Statements"
          sublabel="PDF statement or CSV" href="/settings/export" last />
      </SettingsSection>
    </ScreenScrollView>
  );
}
