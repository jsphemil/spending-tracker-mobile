import "../global.css";

import { useEffect } from "react";
import { Text, useColorScheme, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { Stack } from "expo-router";
import { vars } from "nativewind";
import { useMigrations } from "drizzle-orm/expo-sqlite/migrator";
import { useFonts } from "expo-font";
import { PaperProvider } from "react-native-paper";
// One import per weight: the packages' root index requires all 25 .ttf files
// (Metro doesn't tree-shake), which put ~5 MB of unused fonts in the app.
import { Inter_400Regular } from "@expo-google-fonts/inter/400Regular";
import { Inter_500Medium } from "@expo-google-fonts/inter/500Medium";
import { Inter_600SemiBold } from "@expo-google-fonts/inter/600SemiBold";
import { Inter_700Bold } from "@expo-google-fonts/inter/700Bold";
import { Manrope_600SemiBold } from "@expo-google-fonts/manrope/600SemiBold";
import { Manrope_700Bold } from "@expo-google-fonts/manrope/700Bold";
import { Manrope_800ExtraBold } from "@expo-google-fonts/manrope/800ExtraBold";

import { LockScreen } from "../components/LockScreen";
import { SaveConfirmation } from "../components/SaveConfirmation";
import { OnboardingFlow } from "../components/OnboardingFlow";
import { db } from "../db/client";
import { SettingsProvider, useSettingsQuery } from "../db/queries/settings";
import { ensureSeeded } from "../db/seed";
import { useAppLock } from "../hooks/useAppLock";
import { runAutoBackupIfDue } from "../services/dropbox";
import { rescheduleExpenseReminder, rescheduleReconcileReminder } from "../services/notifications";
import { cssVars, palette, resolveTheme } from "../theme/palette";
import { paperTheme } from "../theme/paper";
import migrations from "../drizzle/migrations";

export default function RootLayout() {
  const { success, error } = useMigrations(db, migrations);
  // The one settings live query for the whole app, shared below via
  // SettingsProvider. This component sits above the provider, so it
  // resolves the theme from the row directly.
  const settings = useSettingsQuery();
  const scheme = resolveTheme(settings?.themePreference, useColorScheme());
  const colors = palette[scheme];
  // Biometric app lock (spec.md §5.23). Passed undefined until settings
  // load so a cold start stays locked rather than opening on a default.
  const { locked, unlock } = useAppLock(settings?.appLockEnabled);
  const [fontsLoaded] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    Manrope_600SemiBold,
    Manrope_700Bold,
    Manrope_800ExtraBold,
  });

  useEffect(() => {
    if (success) ensureSeeded(db);
  }, [success]);

  // "Automatic daily backup" (spec.md §3) — a true OS background task is
  // unreliable on mobile (opportunistic scheduling, no guaranteed daily
  // run, especially on iOS), so this app checks on every foreground
  // instead: if connected and no backup has run yet today, fire one off
  // silently. Fire-and-forget — never blocks render, never surfaces an
  // error the user didn't ask for (see runAutoBackupIfDue's own comment).
  useEffect(() => {
    if (settings?.dropboxAccountEmail) {
      runAutoBackupIfDue(settings.id, settings.lastAutoBackupDate);
    }
  }, [settings?.id, settings?.dropboxAccountEmail, settings?.lastAutoBackupDate]);

  // Same "check on app open" pattern as the Dropbox auto-backup above —
  // re-derives whether today's expense reminder is still pending and
  // reschedules it (spec.md §5.19 "Expense reminders").
  useEffect(() => {
    if (settings) {
      rescheduleExpenseReminder(db, settings).catch(() => {});
    }
    // Depends on the specific fields the reminder derives from, not the
    // whole settings object: the live query returns a fresh object on every
    // emission, so depending on it would reschedule constantly.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings?.id, settings?.expenseReminderEnabled, settings?.expenseReminderTime]);

  // Monthly reconcile reminder (spec.md §5.27), same check-on-open pattern.
  useEffect(() => {
    if (settings) {
      rescheduleReconcileReminder(db, settings).catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the fields the reminder derives from
  }, [settings?.id, settings?.reconcileReminderEnabled, settings?.reconcileReminderDaysBefore, settings?.reconcileReminderTime]);

  return (
    <SettingsProvider value={settings}>
    <GestureHandlerRootView style={{ flex: 1 }}>
      {/* Keyboard handling (spec.md §5.19): the app is edge-to-edge, so
          Android never resizes the window for the keyboard and forms have to
          make room themselves — see components/ui/FormScrollView.tsx. The
          translucent flags tell the library the bars are already ours
          (SafeAreaView handles them), and preserveEdgeToEdge keeps it from
          ever switching edge-to-edge off. */}
      <KeyboardProvider statusBarTranslucent navigationBarTranslucent preserveEdgeToEdge>
      {/* CSS variables driven directly from our own resolved theme state
          (settings.themePreference + OS scheme for "system"), not from
          NativeWind's colorScheme/Appearance.setColorScheme — that path is
          wired but never actually propagates on this Android build (see
          theme/palette.ts's cssVars comment for why). */}
      <View style={[{ flex: 1 }, vars(cssVars(scheme))]}>
      <SafeAreaProvider>
      <PaperProvider theme={paperTheme(scheme)}>
        <StatusBar style={scheme === "light" ? "dark" : "light"} />
        {error ? (
          <View className="flex-1 items-center justify-center bg-bg p-6">
            <Text className="text-center text-danger">
              Database migration failed: {error.message}
            </Text>
          </View>
        ) : !success || !settings || !fontsLoaded ? (
          <View className="flex-1 items-center justify-center bg-bg">
            <Text className="text-fg">Setting up database…</Text>
          </View>
        ) : !settings.onboardingCompleted ? (
          <OnboardingFlow settings={settings} />
        ) : locked ? (
          // Instead of the navigator, not over it: nothing underneath renders
          // or can be captured while locked. Deep links from the widget and
          // launcher shortcuts still resolve once unlocked, because the
          // Stack mounts with the pending URL intact.
          <LockScreen onUnlock={unlock} />
        ) : (
          <>
          <Stack
            screenOptions={{
              headerShown: false,
              headerStyle: { backgroundColor: colors.surface },
              headerTitleStyle: { color: colors.fg, fontFamily: "Manrope_700Bold" },
              headerTintColor: colors.fg,
            }}
          >
            <Stack.Screen name="(tabs)" />
            {/* V2 shortcut destinations (spec.md §5.19) — moved out of the
                tab bar, each renders its own ScreenHeader instead of an
                in-navigator header. They have no "+": that button is docked
                into the bottom navigation bar, which only the tabs have. */}
            <Stack.Screen name="commitments" />
            <Stack.Screen name="categories" />
            <Stack.Screen name="calendar" />
            <Stack.Screen name="net-worth" />
            {/* Settings owns its own Stack (app/settings/_layout.tsx) with
                normal in-navigator headers — no ScreenHeader/FAB there. */}
            <Stack.Screen name="settings" />
            <Stack.Screen
              name="account/new"
              options={{ presentation: "modal", headerShown: true, title: "New Account" }}
            />
            <Stack.Screen
              name="account/[id]/edit"
              options={{ presentation: "modal", headerShown: true, title: "Edit Account" }}
            />
            <Stack.Screen
              name="transaction/new"
              options={{ presentation: "modal", headerShown: true, title: "New Transaction" }}
            />
            <Stack.Screen
              name="transaction/[id]/edit"
              options={{ presentation: "modal", headerShown: true, title: "Edit Transaction" }}
            />
            <Stack.Screen
              name="category/new"
              options={{ presentation: "modal", headerShown: true, title: "New Category" }}
            />
            <Stack.Screen
              name="category/[id]/edit"
              options={{ presentation: "modal", headerShown: true, title: "Edit Category" }}
            />
            {/* Browse screens render their own ScreenHeader; only the
                create/edit forms are modals, same split as the entities
                above. */}
            <Stack.Screen name="fund/index" />
            <Stack.Screen name="fund/[id]/index" />
            <Stack.Screen
              name="fund/new"
              options={{ presentation: "modal", headerShown: true, title: "New Fund" }}
            />
            <Stack.Screen
              name="fund/[id]/edit"
              options={{ presentation: "modal", headerShown: true, title: "Edit Fund" }}
            />
            <Stack.Screen name="tag/index" />
            <Stack.Screen
              name="tag/[name]/index"
              options={{ headerShown: true, title: "Tag" }}
            />
            <Stack.Screen
              name="tag/[name]/edit"
              options={{ presentation: "modal", headerShown: true, title: "Edit Tag" }}
            />
            {/* Reconcile (spec.md §5.27): a form, so a modal; its history is a
                plain pushed screen reachable from the account too. */}
            <Stack.Screen
              name="reconcile/index"
              options={{ presentation: "modal", headerShown: true, title: "Reconcile accounts" }}
            />
            <Stack.Screen
              name="reconcile/history/[id]"
              options={{ headerShown: true, title: "Reconciliations" }}
            />
            <Stack.Screen
              name="backup/restore"
              options={{ presentation: "modal", headerShown: true, title: "Restore Backup" }}
            />
          </Stack>
          <SaveConfirmation />
          </>
        )}
      </PaperProvider>
      </SafeAreaProvider>
      </View>
      </KeyboardProvider>
    </GestureHandlerRootView>
    </SettingsProvider>
  );
}
