# Spending Tracker Mobile — Draft Spec (v1)

> **This is a separate, new product** — forked from the spec for the
> original web app (which stays as-is, for personal use, hosted on
> Supabase). This spec drops the "must also work as a website" goal and
> is built mobile-only, local-first, from scratch, carrying over the
> feature decisions, business logic, and lessons learned from that
> project. Edit freely before we start building.

## Status Dashboard

_Kept current per CLAUDE.md's Idea Backlog Protocol — updated the
moment a status genuinely changes, not batched. Last updated: 2026-11-29._

**Legend:** ✅ Built & Verified (built *and* confirmed working on a
real device/build) · 🚧 In Progress (code exists, not yet verified, or
partially built) · 📋 Planned (not started) · ⏸️ Deferred (intentionally
pushed to a later phase) · ❌ Dropped (cut from scope).

| Section | Feature | Status | Notes |
|---|---|---|---|
| §5.1 | Accounts | ✅ Built & Verified | Account switcher in the Account Detail header (2026-09-16). Phase 10 parity pass + UAT round 1 (2026-08-20, 3 bugs fixed: credit limit required for credit_card accounts, delete-account navigation, Breakdown icon rendering) + the 2-round recurring-rule FK delete fix (2026-08-20). Confirmed on-device via `backlog.md`'s UAT checklist §2: create-each-type, opening balance ≠0/=0, currency validation, header pencil→edit+delete, delete-blocked-with-transactions, Breakdown totals, Accounts-list month-nav+per-account figures all pass. **Two items never got a specific on-device check and are worth a final look**: Safe-to-spend/day, and the credit-card debt payoff projection line — both are code-complete, just unconfirmed live. |
| §5.2 | Transactions | ✅ Built & Verified | Recurring transactions (Phase 5, 13 tests) + Phase 10 (SummaryBand, Duplicate+Edit+Delete icons, inline "+ New category") + the 2026-08-21 Recurring/Transfers type filter. UAT checklist §3 confirms create-all-3-types, category-required, amount-positive+expression-eval, tag inline add/select, edit/delete icons, opening-balance-row lockout, inward-transfer-leg visibility, signed transfer display, This month/Custom range/All time filter, and SummaryBand — all pass. One item stays intentionally as-is: the Duplicate icon doesn't prefill account/category (user explicitly withdrew the fix request 2026-08-21, "leave it"). |
| §5.3 | Categories | ✅ Built & Verified | Full CRUD + starter seed + UAT round 3 fixes (no-budget category showing no total, Income tab totals hardcoded to ₹0). UAT checklist §4 confirms create/edit/delete and the spend-vs-budget bar — pass. |
| §5.3a | Tags | ✅ Built & Verified | Per-tag icon and colour, editable; grid/list overview with count + net (2026-09-16). Inline creation + per-tag summary + the 2026-08-20 Dashboard Tags card/`/tag` list screen addition. UAT checklist §5 confirms tag summary + transaction list — pass. |
| §5.4 | Spending Summary | ✅ Built & Verified | Month nav, net worth, Indian formatting, Carry Forward, asset allocation donut all confirmed via the Dashboard/Account UAT items. The "literal pie chart" from the original description was a deliberate substitution, not a gap — matches §5.12's own gauge/donut-over-pie design decision (Categories' spend-vs-budget bars + the asset allocation donut + Account Detail's Breakdown list cover composition/budget-comparison needs). |
| §5.5 | Budget Mode | ✅ Built & Verified | Account-level toggle + category-level budgets, both confirmed via UAT checklist §4 ("Account-level Budget Mode toggle... passed") and §13 (Profile global switches). |
| §5.6 | Show/Hide Future Transactions | ✅ Built & Verified | Toggle + schema built; filtering applied across all 4 screens (Account Detail, Dashboard, Transactions, Calendar). User confirmed on-device 2026-08-20: all 4 screens pass. |
| §5.7 | Smart Features (Claude) | ❌ Dropped | User confirmed 2026-08-20 this isn't getting built — inert FAB placeholder removed same day |
| §5.8 | Dashboard (V1 shape, superseded) | ✅ Built & Verified | V1 build (net worth gauge, trend chart, asset allocation donut, over-budget banner, embedded calendar, Accounts/Goals/Recent Transactions/Tags cards) was ✅ Built & Verified — UAT checklist §9 all pass. **Superseded 2026-09-02 by §5.19's Position/Performance/Action rebuild, which itself shipped and was verified on-device 2026-09-02 (versionCode 12, 2.0.0).** Kept here for history. |
| §5.9 | Navigation (V1 shape, superseded) | ✅ Built & Verified | V1 (6 tabs: Dashboard, Accounts, Transactions, Commitments, Categories, Profile) was ✅ Built & Verified — UAT checklist §14. **Superseded 2026-09-02 by §5.19's 4-tab shell, shipped and verified on-device the same day (versionCode 12, 2.0.0).** Kept here for history. |
| §5.10 | Profile Page (V1 shape, superseded) | ✅ Built & Verified | V1 was ✅ Built & Verified — display name, global switches, Base Currency, Dropbox section all confirmed via UAT checklist §13. **Superseded 2026-09-02 by §5.19's grouped Settings screen, shipped and verified on-device the same day.** The Light/Dark/System theme toggle removed 2026-08-28 (§5.18's dark-only decision) was **reinstated** as part of V2 and confirmed working — see §5.19's Theme V2. |
| §5.11 | Home Screen Widget | ✅ Built & Verified | Two separate selectable widgets, Android-only, matching the iOS-deferred decision. **Widget 1 (Accounts & Quick Add) built & verified 2026-08-29** — rewritten natively as Kotlin + Jetpack Glance (`modules/widget-bridge/`), replacing an earlier `react-native-android-widget` JS-library implementation entirely (that library turned out to be a classic bitmap-swap `AppWidgetProvider`, not real Glance). Selected accounts' balances + Income/Expense/Transfer quick-add pills, matching the app's real dark palette and semantic success/danger/transfer colors. A refresh-timing bug (shipped as versionCode 9) and a balance-cutoff bug — the widget showed a "now"-only balance instead of the same "Balance available" figure the Account Detail screen shows — were found and fixed 2026-09-01/02, both verified on-device (versionCode 10). Widget-picker preview image fixed and shipped 2026-09-09 (versionCode 14). **Rebuilt 2026-09-10 as a single-account zooming card, which resolved both deferred resize bugs** — it now shows one account at a time (icon, name, type, balance with the `≈` base-currency equivalent, and this month's Income/Expense/Transfers), tapping the account name flips the widget in place into a picker list, and resizing scales the whole card rather than reflowing it. See §5.11's body for why the earlier fixed-height attempts couldn't reach "no empty space". **Widget 2 (Portfolio Rings & Allocation) — ❌ Dropped 2026-09-09** — its successor, §5.20's Widget C (Net Worth & Financial Composition), was never started and the user has now decided not to build it. |
| §5.12 | Visual Design System (superseded) | ✅ Built & Verified | The dark-first token theme / monospace-tabular / gauge-over-pie system described here shipped and was verified (Phases 1-3, UAT checklist §15). **Superseded 2026-08-28 by §5.18** — the token *values*, glass-card ask from UAT §15 ("a glass effect would be nice"), and the whole visual language were replaced wholesale by the Erebor redesign. Kept here for history; §5.18 is now the authoritative visual-design status. |
| §5.13 | First-Run Onboarding & Base Currency | ✅ Built & Verified | Onboarding flow + gate, live per-install base currency (not hardcoded INR), searchable ~170-currency picker. UAT checklist §1 confirms every step, the currency-picker search, and base-currency-change recalculation across the whole app — all pass (including the 2026-08-21 SafeAreaView fix for the onboarding-flush-to-top bug). |
| §5.14 | CSV Export | ✅ Built & Verified | Matches the web app's account/date-filtered CSV export; required a native rebuild for `expo-file-system`/`expo-sharing` — verified on-device 2026-08-12, and re-confirmed working after all the base-currency changes (UAT checklist §12). |
| §5.15 | In-App Info/Tips | ✅ Built & Verified | Deferred 2026-08-12; **built 2026-09-11 as §5.22's Help & Support FAQ** — ten folded sections plus Send feedback and Replay the intro — and verified on-device the same day. |
| §5.16 | Commitments | ✅ Built & Verified | Next-due dates + chronological order (2026-10-04). New tab, monthly-normalized recurring rules, % of recurring income committed. UAT checklist §7 confirms the sections and monthly-equivalent math (verified correct, not a bug — average-month normalization). Complex recurrence patterns (nth-weekday-of-month etc.) were requested then **withdrawn by the user 2026-08-21** ("it can be ignored") — not building. The "% of recurring income" line was explained to the user but never independently re-confirmed against their own live data — low-stakes, worth a glance next time it's relevant. |
| §5.17 | Goals | ❌ Dropped | Built and verified 2026-08 (goal CRUD, trailing-6-month pace projection, behind-pace flag, Dashboard card; UAT checklist §8 all pass). **Removed entirely 2026-09-10** (shipped as versionCode 15) once §5.21's Funds was verified on-device, replacing it with a primitive that actually allocates money. Every goal was scored against the *same* portfolio-wide net-worth number, so N goals were just N thresholds on one figure and none could hold money independently. Table dropped in migration `0015`; no data migration — a goal's target is a net-worth threshold and a fund's is a purchase cost, so converting would have produced misleading nonsense. |
| §5.18 | Design Refresh — "Erebor" | ✅ Built & Verified | **New, 2026-08-28.** Complete visual redesign sourced from a separate Claude Design project the user built ("Erebor Wealth App Design System," dark glassy-neon fintech language), applied as a presentational-only pass on the `design-refresh` branch and merged to `master` the same day. See the full write-up below (§5.18) for what shipped, what was explicitly decided, and the one behavior change (AccountForm's icon became user-selectable, at the user's explicit request). Verified via multiple rounds of on-device testing on the user's Pixel 10, including native rebuilds for the new `expo-linear-gradient`/`expo-font` dependencies. |
| §3 | Dropbox Backup/Restore | ✅ Built & Verified | **Built and fully verified on-device 2026-08-28.** PKCE OAuth connect flow (`services/dropbox.ts`, `expo-auth-session`+`expo-web-browser`, App-folder-scoped access), tokens in `expo-secure-store` (never the unencrypted `settings` table), `VACUUM INTO`-based consistent snapshot backup (not a raw file copy or JSON export), check-on-app-open "automatic daily" backup (a true OS background task is unreliable on mobile — see the feature's own write-up below), manual backup, and a restore picker (`app/backup/restore.tsx`) that replaces the local DB file and prompts a manual app restart. Connect, manual backup, and restore-then-restart all confirmed working on the user's phone. |
| §5.19 | Erebor V2 Redesign | ✅ Built & Verified | **Shipped 2026-09-02.** Product/nav/UX redesign (4-tab nav, new onboarding, new Dashboard, new Settings, real Light/Dark/System theme, expense reminders, Analytics tab) reusing the existing financial engine, currency system, and Dropbox backup as-is. On-device pass covered all 8 test sections and passed; merged `redesign/erebor-v2` → `master` (22 commits) and shipped as versionCode 12, versionName 2.0.0 — closed-testing update 2 of 3. **Dashboard net worth privacy toggle added and shipped 2026-09-09 (versionCode 14)** — see §5.19 body for detail. See §5.19 for full scope and what it supersedes. |
| — | R8/ProGuard (release build shrinking) | ✅ Built & Verified | **Shipped 2026-09-05**, versionCode 13, versionName 2.0.1 — closed-testing update 3 of 3, the last required update for the 14-day window. Isolated on `r8-test`, verified on-device against the three reflection-exposed surfaces (Dropbox connect/backup/restore, home screen widget, notifications) before merging to `master`. No ProGuard keep rules needed. See §9 for the local build-environment fix this needed (an outdated bundled `ninja` broke `assembleRelease` on Windows, unrelated to R8 itself). |
| §5.20 | New Home Screen Widgets (Quick Add / Cash Flow / Net Worth) | ✅ Built & Verified | **Started 2026-09-05.** Widget A (Quick Add Transaction) + launcher shortcuts ✅ Built & Verified 2026-09-06, shipped 2026-09-09 as versionCode 14, release `Erebor_WM14(2.1.0)`. **Widget B (Monthly Cash Flow) ❌ Dropped 2026-09-09** — removed from the codebase entirely after its "Today" row bug went unresolved through 3 fix attempts; never shipped. **Widget C (Net Worth & Financial Composition) ❌ Dropped 2026-09-09** — scope was agreed but the user decided against building it before any code was written. See §5.20 for full scope and Widget B's debugging trail. |
| §5.21 | Funds | ✅ Built & Verified | **New, built 2026-09-09, verified on-device 2026-09-10** across 7 test groups (cold open, live refresh, earmarking leaving net worth untouched, spend/edit/delete, overspend and overfunding, close/reopen, and a full regression sweep), plus a Dropbox backup→restore round trip. **Shipped as versionCode 15, versionName 2.2.0** — closed-testing update 5. A new financial primitive: money you still own but have earmarked for a future purpose, sitting as a logical allocation layer *above* the accounting model. Account balances and net worth are completely unchanged; the app additionally reports **Earmarked** and **Unallocated** (net worth − earmarked). Not a budget, not an account, and deliberately not a renamed Goal — **§5.17 Goals is being removed and replaced by this**. Fund balances are **derived, never stored**, so editing or deleting a fund-linked expense reverses correctly with zero write hooks. Full plan and phasing in the §5.21 body below. |
| §5.22 | Version 3 — Testers Community round | ✅ Built & Verified | **Built and verified on-device 2026-09-11**, shipped as **3.0.0** (closed-testing update 7). Six enhancement suggestions from a paid tester pass that found no bugs: FAQ + Send feedback (closes §5.15), What's new, first-visit hints + replayable intro, Dashboard customisation, three Analytics chart changes. Two suggestions (Google/email sign-in) declined as contrary to §3/§4. One migration (`0017`), shared with §5.23. |
| §5.23 | Biometric App Lock | ✅ Built & Verified | **Built and verified on-device 2026-09-11**, shipped in 3.0.0. `expo-local-authentication` (the release's only native change), device PIN/pattern fallback allowed, 30 s background grace, lock screen rendered instead of the navigator so nothing underneath can be captured. Nothing stored by the app. |
| §5.24 | Erebor V4 — Calm UI/UX Redesign | ✅ Built & Verified | **Live in Production 2026-10-07 as 4.0.0, versionCode 24** (Internal testing first, then promoted; merged to master). Started 2026-10-05. Presentation-only: Octet blue palette for Light and Dark, progressive-disclosure Dashboard/Analytics, Transactions filter sheet + search, grouped Accounts, rethemed widgets. Financial logic and schema untouched. Phases 1–7 verified on-device 2026-10-05; performance pass done; version 4.0.0. **4.1.0 (vc25), live 2026-10-08:** Analytics custom date range + Wallet icon fix. |
| §5.25 | Safe to Spend + 4.3.0 usage fixes | ✅ Built & Verified | **Built 2026-11-12 as 4.3.0, vc27 (Internal testing only); shipped to Production inside 5.0.0 (§5.26).** Widget follow-ups (customise, picker preview, logo, + button) logged in the Obsidian usage note. From the Obsidian usage observations: (1) Safe to Spend — per-account `safe_to_spend_enabled` (migration `0019`, null = savings/wallet by default), Dashboard card `safeToSpend`, and a new Glance widget (`SafeToSpendGlanceWidget.kt`) sharing the rule in `services/safeToSpend.ts`; (2) Budget Mode card shows the cap remaining and labels it a limit, not the balance (§5.5); (3) Commitments lists a pending occurrence whose rule was closed by a later "this and all future" split (`commitmentEntries`, §5.16); (4) net worth privacy toggle removed (§5.19). App changes verified on the Pixel_10 emulator; widget verified on the Pixel. |
| §5.26 | 5.0.0 — refunds, statements, FY, AMOLED, widget polish | ✅ Built & Verified | **Promoted to Production 2026-11-12 after the owner verified it on the Pixel from Internal testing (widget included).** Built 2026-11-12 as vc28 (EAS `ab104621`), replaces 4.3.0 (vc27, Internal testing only).** (1) Refunds: an expense with a negative amount (Refund toggle on Expense; never recurring), so every expense sum, budget, balance and the Kotlin widget SQL nets it unchanged; (2) PDF statement via `expo-print` (`services/pdfReport.ts`, shares the CSV's `loadExportRows`); (3) `settings.fyStartMonth` + Financial Year screen, Analytics This FY / Last FY shortcuts, `categories.budgetPeriod` month/year budgets (migration `0020`); (4) Black (AMOLED) theme; (5) Safe to Spend widget: logo, "+" opens a new expense, picker preview (`previewLayout`), long-press Customise (opacity per widget + the shared per-account toggle, written natively). Verified on the Pixel_10 emulator; widget changes verified on the Pixel. Code-reviewed (sonnet); all 6 findings fixed. |
| §5.27 | Balance reconciliation | ✅ Built & Verified | **Built 2026-11-29 as 5.1.0 (vc33); verified on the Pixel_10 emulator; released to Internal testing 2026-11-29; in Production 2026-11-30 as part of 5.2.0 (vc38).** Type an account's real balance (a card's amount owed) for today or a past day; the gap becomes an Adjusting income/expense. One account or all at once; full history with edited/deleted/changed-since flags; optional monthly reminder. Migration `0021`. See §5.27. |
| §5.29 | Manual recurring payments, Safe to Spend controls, widget refresh and keypad fixes | 🚧 In Progress | **Built 2026-12-02 as 5.3.0 (migration `0024`); verified on the Pixel_10 emulator (Settings switch, Dashboard row, To confirm with Mark paid/Skip/Edit, mode chooser and switch warning, keypad); EAS vc40 uploaded to Internal testing 2026-12-03; awaiting the owner's Pixel check.** Manual mode for recurring payments (global setting + per-commitment override, pending list with Mark paid / Skip), Safe to Spend card collapse + Choose accounts, widget refresh after recurring edits/deletes, keypad cold-start glitch fix. See §5.29. |
| §5.28 | Dashboard totals, shortcuts and two widgets | ✅ Built & Verified | **Promoted to Production 2026-11-30 as 5.2.0, versionCode 38, after the owner's Pixel check via Internal testing (vc34–37 superseded). Built 2026-11-29–30; verified on the Pixel_10 emulator.** Spendable balance (accounts you tick, month-end, total + rows), Credit cards (owed, limit, available, usage), Shortcuts tiles back on the Dashboard, and two widgets (Spendable balance, Credit Owed); the three balance widgets share one swipeable layout; speed index (migration `0023`) and ~5 MB smaller. Migrations `0022`–`0023`. Native change, so Internal testing first. See §5.28. |
| §5.2a | New Transaction Quick-Entry Redesign | ✅ Built & Verified | **Live in Production 2026-11-03 as 4.2.0, versionCode 26.** Resumed 2026-11-02 from a handoff delivered 2026-10-28. Implemented and verified on-device the same day (Nothing Phone 1, over Metro/USB). `tsc`/`lint`/`jest` (155/155) clean. See §5.2a body below for what was confirmed on-device and the remaining known gaps. No schema change. |

**Remaining known gaps** (everything else above is fully verified,
carried forward unchanged from the last audit — none of these have
been re-tested since, they're just re-confirmed as still open):
Safe-to-spend/day and the debt-payoff-projection line (§5.1) never got
an explicit on-device check; the over-budget banner (§5.8, now the
Dashboard's "over budget" attention line) only got a partial re-check, and it's still unclear whether the user's original
"categories are not shown at all" report was fully explained by the
icon-slug-as-text bug or might be a second, separate bug in the
`overBudgetCategories` filter itself; offline currency-conversion
fallback (mentioned under §5.13) couldn't be tested in the user's
current environment (no way to go offline to test it). None of these
are known-broken — they're code-complete and either passed indirectly
or simply weren't individually re-confirmed. **Worth a dedicated
verification pass now that the app is stable and shipping regularly**,
rather than staying open indefinitely. See `backlog.md`'s UAT
checklist for the exact unchecked items.

**Also still open, not a UAT gap:** iOS (§2) has no work started.

## 1. What this app is

A personal finance app for tracking money across multiple accounts
(bank accounts, credit cards, cash, savings, investments) — the same
core idea as the original web app, rebuilt as a standalone, sellable,
**mobile-only** product for the App Store / Play Store.

## 2. Platform

- **Mobile only** — iOS and Android, distributed through the App Store
  and Play Store. No web/browser version of this product (that's what
  the original web app already covers, kept separately for personal use).
- **Launch sequencing decided 2026-08-28: Android first, iOS deferred.**
  All current publishing work (developer account, closed testing, store
  assets) targets Play Store only. No iOS-specific work has started —
  no Apple Developer account, no App Store Connect, no iOS build ever
  tested. iOS is a follow-up phase once Android ships, not dropped from
  v1 scope entirely, just not simultaneous.
- **Recommended tech stack: Expo (React Native) + TypeScript.**
  Reasoning: same language as the web app, so existing TypeScript
  knowledge carries over directly; purpose-built for native mobile
  (unlike the original Next.js stack, which assumes a server — a
  mismatch now that there's no server-hosted data model); excellent
  local SQLite support via `expo-sqlite`; EAS (Expo's build service)
  handles App Store/Play Store builds and submission without needing
  to touch Xcode/Android Studio directly for most of the work.
- **Architecture: local-first, not developer-hosted.** Each device
  stores its own copy of the data (SQLite via `expo-sqlite`) as the
  real source of truth. There is **no shared cloud database that the
  developer hosts or has access to** — this is a deliberate choice so
  that the developer never becomes responsible for hosting or securing
  other people's financial data, and hosting costs don't scale with the
  number of people who install the app. (Written when the app was
  planned as a one-time purchase; it shipped free in 2026-10 — see §9
  Monetization — which makes the no-hosting-cost argument stronger
  still, not weaker.)

## 3. Where data lives

- **Local-first:** all data lives on the device itself, in the app's
  local SQLite database. The app works fully offline — nothing requires
  an internet connection to log a transaction, view balances, etc.
- **Cross-device continuity via the user's own cloud storage, not a
  developer-hosted database.** This mirrors how the previous app (the
  one this project is inspired by) already works with Dropbox:
  - **Automatic daily backup** to a cloud storage folder that belongs to
    the *user* (starting with Dropbox, since that's what people are
    already used to from the old app; other providers like Google Drive
    or iCloud could be added later)
  - **Manual "back up now"** option, always available
  - **Restoring on a new device:** connect the same cloud account, and
    a picker shows every available backup — auto and manual ones
    clearly labeled separately — so the user chooses which one to
    restore, exactly like the current app's flow
  - This is **backup-and-restore, not real-time sync** — editing the
    app on one device won't instantly appear on another. Restoring a
    backup on a second device is how continuity across devices works.
    This is an intentional trade-off: it avoids the developer needing
    to host any live sync service, at the cost of not being
    instantaneous across devices
- **The developer never has access to, or hosts, any user's financial
  data** — cloud backups go directly from the user's device to the
  user's own Dropbox (or similar) account
- **Possible future option (not v1):** an advanced/optional mode where a
  technically comfortable user connects their *own* free database
  project (e.g. their own Supabase project) for closer-to-real-time
  sync across their devices — still not hosted or paid for by the
  developer, since it would be the user's own project
**Dropbox backup implementation, built and fully verified on-device
2026-08-28** (✅ Built & Verified in the Status Dashboard):
- **OAuth: PKCE flow via `expo-auth-session`/`expo-web-browser`**, App-
  folder-scoped access (Dropbox's least-privilege option — the app can
  only see its own sandboxed folder in the user's Dropbox, never the
  rest of it), requesting `token_access_type: offline` to get a refresh
  token so daily automatic backups never need the user to re-auth.
- **Tokens live in `expo-secure-store`, never in this app's own SQLite
  `settings` table** (which isn't encrypted) — only non-sensitive
  metadata (the connected account's email, doubling as the "connected"
  signal; the last automatic-backup date) is a `settings` column.
- **Backup format: a consistent snapshot via SQLite's own `VACUUM
  INTO`**, not a raw file copy (which could miss data still sitting in
  a `-wal` journal file) and not a JSON export — restoring is just
  swapping the live database file for the downloaded one.
- **"Automatic daily backup" is a check-on-app-open, not a true OS
  background task.** Real background execution on mobile is
  opportunistic (the OS decides if/when it actually runs, with no
  reliable daily guarantee, especially on iOS) — decided 2026-08-28
  that for an app the user opens regularly anyway, silently backing up
  once per day on foreground is the honest, reliable version of
  "automatic," not worth a new background-task dependency for a
  guarantee mobile OSes don't actually provide.
- **Restore replaces the local database file, then prompts a manual
  app restart** — deliberately not attempting to hot-swap the live
  `expo-sqlite` connection in place, and not pulling in `expo-updates`
  just for an automatic reload. Safer, at the cost of one manual
  restart step for the user.
- **No backup retention/pruning in v1** — backups accumulate in the
  user's own Dropbox indefinitely; explicitly scoped out as their own
  storage to manage, not silently forgotten.
- Filenames distinguish auto vs. manual for the restore picker per the
  design above: `backup-auto-YYYY-MM-DD.db` /
  `backup-manual-YYYY-MM-DDTHHmmss.db`.
- **Dropbox App Console app created, App Key provisioned into
  `app.json`'s `extra.dropboxAppKey`, native rebuild done** — the real
  Dropbox login → OAuth consent → connect flow is confirmed working on
  the user's phone as of 2026-08-28. Two bugs found and fixed during
  that first on-device pass: (1) the OAuth redirect
  (`spendingtracker://dropbox-auth`) was separately caught by
  expo-router's own deep-link matching and briefly showed an
  "Unmatched Route" screen — fixed with a no-op `app/dropbox-auth.tsx`
  bounce screen that just routes back to Profile; (2) the post-connect
  account-info request was sending a JSON `Content-Type` header with no
  body, which Dropbox's API rejects with a 400 — fixed by dropping that
  header on the no-argument `users/get_current_account` call. Manual
  backup upload and a restore-then-restart were both confirmed working
  on-device immediately after. The Dropbox app itself starts capped at
  50 linked accounts
  until Dropbox approves it for Production — worth starting that
  approval in parallel with other publishing prep, same lead-time
  lesson as §9's Play Store closed testing.
- Files: `services/dropbox.ts` (OAuth/API/backup/restore),
  `services/dropboxBackupNaming.ts` (pure filename generation/parsing,
  split out so it's unit-testable without pulling in native-only
  imports — 8 tests), `components/DropboxBackupCard.tsx` (Profile's
  card, replacing the old static placeholder), `app/backup/restore.tsx`
  (the restore picker, registered as a modal in `app/_layout.tsx`), a
  new `settings.dropboxAccountEmail`/`settings.lastAutoBackupDate`
  migration (`drizzle/0006_overconfident_shriek.sql`).

## 4. Logging in

**Decided: no login at all.** With local-first storage (section 3), there's
no shared server to authenticate against, so the app just works on the
device — open it and your data is there, no account, no email, no
password. Identity is simply tied to the device itself.

- A PIN/passcode lock (already planned as a later feature, section 6)
  can still protect the app locally without needing any account system
  — **built as the biometric app lock in 3.0, see §5.23** (2026-09-11)
- Dropbox connection (for backup) has its own separate login/OAuth step
  when the user chooses to set it up — that's Dropbox's login, not the
  app's, and stays completely independent of this decision

## 5. Core features for Version 1

Everything below is the "must-have" list. Anything not listed here
(see section 6) is intentionally left out of v1 and can be added later.

### 5.1 Accounts ✅ Built & Verified
- Create, edit, delete accounts (e.g. "Cash", "HDFC Salary", "Credit Card")
- Each account has: a name, a type, a color or icon, and a running balance
- Supported account types: Savings, Investment, Deposit (FD/RD-style),
  Wallet/Cash, Credit Card — this list is final for v1
- **Credit Card accounts:** balance is naturally negative (expenses are
  logged first, the bill payment is the "income" that brings it back
  toward zero). Credit Card accounts require a **Credit Limit** field
  (corrected 2026-08-20 — previously documented as optional, but a credit
  card account with no limit makes the usage ring/available-credit figures
  meaningless; `AccountForm` now rejects saving a credit_card account with
  the field left blank, not just an explicitly-entered 0/negative value),
  which enables:
  - showing "available credit" (limit − amount owed)
  - a **visual usage bar** — fills up as expenses reduce the available
    credit, so utilization is visible at a glance rather than just as a
    number
  - this can later power a warning as you approach the limit
  - **Credit Card accounts use an entirely different ring, not the
    regular income-vs-expense one** — the fill shows % of the credit
    limit used (not % of income spent), and the center figure is the
    net amount currently owed (expenses minus any bill payments already
    made), not the period's raw expense total. Going over the credit
    limit triggers the same second warning lap as overspending does
    elsewhere
- When creating an account, you enter an **opening balance** as of the
  creation date — this becomes the starting point the account builds from
- Accounts can be in a **currency other than the user's base currency**
  (e.g. a Dirham cash account for someone whose base is INR — or, for a
  customer outside India, any other pairing entirely; see §5.13, base
  currency is picked at first launch, not hardcoded). The app converts the
  balance to the base currency using a live/real-time exchange rate for
  any total that mixes currencies
  - **Recommended source: the Frankfurter API** (`api.frankfurter.dev`) —
    free, open-source, no API key or signup required, no usage limits.
    Use the newer v2 endpoint specifically (sources from 84 central
    banks, 201 currencies, includes AED) rather than the older v1/ECB-only
    version, which only covers ~30 major currencies and would miss AED
- View a list of all accounts with their current balances
- **Tapping into an account** opens that account's own detail page, using
  the same balance-ring summary view as the Dashboard, scoped to just
  that account's income and expenses for the period (plus its own
  transaction list and the credit-limit line, if applicable)
- Every account view has 3 clear buttons: **Income**, **Expense**, **Transfer**
- **UAT round 1 fixes, 2026-08-20**: deleting an account now lands on the
  Accounts list directly (`router.dismissTo`) instead of leaving a stale
  screen for the just-deleted account; the Breakdown section's category
  rows now render the category's icon as an actual icon glyph instead of
  its internal name slug as literal text (e.g. "cash Salary" → 🪙 Salary) —
  see backlog.md for full detail.
- **Account switcher, added 2026-09-16**: on Account Detail the header
  title is the account's name with a small chevron; tapping it opens a
  bottom sheet listing every active account (archived ones excluded)
  with its balance as of the viewed month's end, the current one
  highlighted. Picking another account swaps the header, ring, stats and
  transaction list in place — `router.setParams({ id })`, so the screen
  stays mounted, the selected month is kept, and Back still returns to
  the Accounts list in one step rather than through each account
  visited. Tapping the current account just closes the sheet. The
  header pencil always edits the account currently shown. Verified
  on-device 2026-09-16.

### 5.2 Transactions ✅ Built & Verified

**Every transaction captures:** amount, date, category, account, and an
optional description.

**Three types of transactions:**
- **Income** — money coming in
- **Expense** — money going out
- **Transfer** — money moving between two of your own accounts
  - Has a "from account" and a "to account"
  - Shows up in the "from" account's ledger as an outgoing amount (negative)
  - Shows up in the "to" account's ledger as an incoming amount (positive)
  - Example: transferring ₹100 from Account A to Account B shows as
    −₹100 in A and +₹100 in B

**Recurring transactions:**
- Any transaction (income, expense, or transfer) can be set to repeat on a
  custom schedule
- **The "make recurring" option is visible right on the transaction entry
  screen itself** — a toggle alongside amount, category, account, date,
  etc. — not a separate setup step. It's available for all three types:
  Income, Expense, and Transfer entries
- **Schedule format:** "repeat every [N] [day / week / month / year]" —
  a number plus a unit dropdown, so it covers everything from "every 3
  days" to "every 2 years" without needing separate preset options
- **Optional end date:** a recurring transaction can be given an end date
  (when it should stop repeating). This is optional — left blank, it
  repeats indefinitely until manually stopped or deleted
- Recurring transactions automatically appear in the ledger for every
  period they occur in, not just the day they were created

**Editing & deleting:**
- Editing or deleting any transaction — normal, transfer, or recurring —
  must correctly update every place it appears (the account balance, the
  ledger/transaction list, and the monthly summary)
- **Editing a recurring transaction always asks**: "just this one" or
  "this and all future occurrences" — every time, not a fixed default

**Viewing transactions:**
- View all transactions in a list, newest first
- Filter transactions by account, category, date range, or type (All
  Types / Recurring / Transfers — added 2026-08-21)
- **Summary band:** a two-color bar pinned above the list — green showing
  total income, red/pink showing total expenses — for whatever is
  currently being viewed (all accounts or one account, for the selected
  month). Updates instantly as the filter changes
- **Calendar view:** a calendar where you can add a transaction on a
  specific day, and each day shows that day's total expenses at a glance

### 5.2a New Transaction Quick-Entry Redesign ✅ Built & Verified

**Resumed 2026-11-02**, from a design handoff delivered 2026-10-28
(`erebor-new-transaction-handoff.md` + `new-transaction.html`, a
clickable mockup — visual/behavioural reference, not code to port).

**Problem:** `TransactionForm.tsx` renders every account, category,
fund and tag as wrapping chip lists — on a real phone the Save button
sits two screens down. **Success criterion:** on a ~6.1–6.7" Android
phone, a common expense (amount → category → save) needs no
scrolling and at most 3 taps after typing the amount.

**Scope — presentation/behaviour only, no schema change:**
- Compact segmented Expense/Income/Transfer control, keeping existing
  `TYPE_STYLES` colours.
- **Amount card** with a custom calculator keypad replacing the system
  keyboard — expression entry (`evaluateExpression()` from
  `services/calculator.ts`, no new parser), live `= ₹X` preview,
  quick-amount chips. Decimal cap from `minorUnitsFor(currency)`, not
  hardcoded.
- **Account + Date chips** side by side, each opening a bottom sheet
  (same bare-`Modal` pattern as `AccountSwitcherSheet`). Transfer mode
  swaps in a To-account chip.
- **Category grid:** 4×2 icon tiles, top 7 by usage + a "More" sheet
  (new category creation moves there). Hidden in Transfer mode.
- **Fund / Tags / Repeat** collapsed into small outline buttons that
  open sheets and fill in once set.
- **Sticky Save button** outside the scroll view, showing the running
  total, disabled until valid.
- **Keypad and Save revised 2026-11-30 (5.2.0, owner's Pixel feedback:
  "lot of friction").** The keypad drew over the form, hiding Description
  and the extras until dismissed, and "Save · ₹1,54,168.00" wrapped in the
  act key. Now: the keypad sits in the layout and slides up/down
  (Reanimated `SlideInDown`/`SlideOutDown`) like the system keyboard, so
  the form shrinks above it and stays scrollable; tapping Description
  swaps it for the system keyboard. Act key is just "Save" ("Next" when
  something's missing, "=" mid-sum); the keypad's top line shows the live
  amount ("₹1,54,168.00", or "450 + 120 = ₹570.00"), the hint only while
  empty. The footer button ("Add Transaction"/"Save Changes", no amount)
  shows only while the keypad is closed; errors show above the keypad
  when open. Edit Transaction: Delete is a bin icon in the header (same
  confirm); the pinned button below the form sat outside its background
  as a white strip in dark mode. Description stays below Category
  (owner's choice).
- **New read-only queries** (90-day window, excluding opening
  balances): category usage order, last-used account per category,
  frequent amounts per category — drive the grid order, auto-selected
  account, and quick-amount chips.
- `AmountOperatorRow` stays as-is for `FundForm`/`AccountForm`/
  `FundAllocationSheet` — only `TransactionForm` moves off it.

**Must not regress:** `dispatchOnce` double-tap guard, amount
validation (`amount <= 0`), closed-fund hiding (with existing links to
a closed fund preserved), the `key=` remount + deep-link params in
`app/transaction/new.tsx` (widget/shortcuts `type`/`accountId`/`date`/
`duplicateId`), the cold-start `BackHandler.exitApp()` path, the edit
screen (`app/transaction/[id]/edit.tsx`) rendering/saving via the same
form including recurring occurrences, account-currency-driven
prefix/chips/conversion, light/dark tokens (no new hex values), and
accessibility (keypad `accessibilityLabel`s, chip/tile roles+state,
44dp hit targets).

**Open questions for Emil** (ask, don't assume — carried from the
handoff): Health vs Healthcare category merge; whether "Adjusting"
belongs in the category grid or should be excluded from usage
ranking; whether the edit screen gets the same redesign (default
assumption: yes, same component).

**Status:** implemented and verified on-device 2026-11-02
(`tsc`/`lint`/`jest` 155/155 clean). Plan-mode scope decisions
(2026-11-02, all "Recommended"): built for `TransactionForm` only —
`AccountForm`'s wrapping Type/Color/Currency chip rows + inline date
picker are a real but lower-priority future candidate, flagged in
backlog.md, not built now; `CategoryForm`/`FundForm`/`TagForm` are
already compact and not candidates. A shared `BottomSheet` wrapper
(`components/ui/BottomSheet.tsx`) was factored for the 5 new sheets
rather than hand-rolling a 6th-10th copy of the existing bare-Modal
recipe — the 5 existing hand-rolled sheets (`AccountSwitcherSheet`,
`AddTransactionSheet`, `FundAllocationSheet`, `TransactionFilterSheet`,
`WhatsNewSheet`) are untouched. "Adjusting" is excluded from the
category usage-ranking query (still reachable via "More"). The edit
screen automatically gets the same layout since it shares the same
`TransactionForm` component.

**On-device verification (Nothing Phone 1, Metro over USB), same day:**
a real bug was found and fixed before anything else — the calculator
keypad's bottom row and the sticky Save button's safe-area padding
were missing, so both sat partly behind the 3-button Android nav bar;
fixed with `useSafeAreaInsets()` in both `CalculatorKeypad.tsx` and
`TransactionForm.tsx`'s sticky footer. After the fix, confirmed
working: full expense golden path (keypad entry, a quick-amount chip,
an expression with the `=` collapse, category grid selection, the
account auto-picking to "Last used here" and the quick-amount chips
switching to "Frequent for Shopping" with real historical amounts —
both smart-default queries live), the transaction saving correctly
and the Dashboard's Spending figure updating; the Edit screen opening
with every field correctly prefilled, the keypad starting closed and
opening on tap, "Save Changes · ₹X" showing the right running total,
and no Repeat button on a non-recurring edit; Transfer mode's segmented
control, transfer-specific quick amounts, and the To-account chip +
sheet (correctly excluding the From account once one is picked);
recurring create via the Repeat sheet (toggle, interval, unit) and the
materialized rule appearing correctly in the transaction list; the
"just this one / this and all future occurrences" edit-scope alert
firing and `editSingleOccurrence` applying correctly; the Repeat
sheet's "Part of a recurring series" info block on a recurring edit.

**Second bug found and fixed via on-device testing — Duplicate lost
account/category.** Duplicating a transaction (long-press → Duplicate)
correctly prefilled amount/type/date but silently left Account and
Category blank. Root cause: `useLiveQuery`'s first emission for the
duplicated row is `[]`, one tick before the real row arrives, so
`app/transaction/new.tsx` rendered `TransactionForm` once with no
`duplicateSource` before data loaded; since `TransactionForm`'s state
only reads `initialValues` on first mount, it never picked up the
correct values once the real row landed on the next render. Fixed by
including whether `duplicateSource` has resolved in the screen's
existing `key=` remount mechanism — the same trick that file already
used for the deep-link case, just extended to cover this one too.
Re-verified on-device after the fix: Duplicate now prefills amount,
type, date, account, and category correctly.

**Closed-fund hidden-but-preserved, and light theme — both confirmed
on-device 2026-11-03.** An expense was linked to a fund, the fund was
then closed (via the Funds screen's own "Close fund" action, which
explicitly keeps past spending linked), and the transaction was
reopened for edit: the Fund extras button still showed the closed
fund's name (link preserved), while its sheet's picker correctly
listed only the still-active funds — the closed one never appears as
a selectable option, matching the handoff's "hidden but preserved"
spec exactly. Light theme (Settings → Appearance → Light) was checked
across the full form, the calculator keypad, and the Account sheet —
all legible with correct contrast, no hardcoded-dark-color leaks.
Theme was switched back to Dark afterward.

**Remaining known gap**: the widget/launcher-shortcut cold-start close
path (`BackHandler.exitApp()` when there's no back stack). Not
practically testable through the Expo dev client — its own
dev-launcher intercepts a direct `spendingtracker://` deep link before
expo-router ever sees it, and wrapping it through the dev-client's own
`url=` bundler link breaks that link's manifest parsing (`DevLauncherManifestParser`
failure) since it only accepts a bare bundler origin, not an app path.
Production-build-only to verify properly. Risk is still believed low:
the `close()` callback this depends on lives entirely in
`app/transaction/new.tsx`, is unchanged by this redesign, and
`TransactionForm` has no awareness of navigation-stack depth at all.

**Third bug found and fixed (2026-11-03) — Delete Transaction button
hidden behind the nav bar on the edit screen.** `app/transaction/[id]/edit.tsx`
renders its "Delete Transaction" `Pressable` as a sibling below
`TransactionForm`, with a plain `mb-6` and no safe-area awareness — on
the 3-button nav bar it sat mostly behind it, same class of bug as the
keypad/footer one above. Fixed with `useSafeAreaInsets()`, adding
`insets.bottom` to its bottom margin. Confirmed on-device: the button
is now fully visible and tappable above the nav bar. Shipped in
**4.2.0** alongside this feature — live in Production 2026-11-03.

### 5.3 Categories ✅ Built & Verified
- Separate lists for Expense categories and Income categories
- Create, edit, delete categories
- Each category has a name, an icon, **and a color** (chosen when the
  category is created — used for icons, chart segments, etc.)
- A starter set of common categories will be created automatically for
  new users (e.g. Shopping, Eating Out, Travel, Rent, Salary), which they
  can change

### 5.3a Tags ✅ Built & Verified
- A **separate, optional label** that can be added to any transaction
  (income, expense, or transfer) at entry time — alongside account,
  category, date, etc. A transaction keeps its normal account and
  category; the tag is additional, not a replacement for either
- **Purpose:** grouping transactions that span multiple accounts and
  multiple categories around a single occasion — the clearest example is
  a trip. A hotel booked on a credit card, a meal paid from one bank
  account, a cab paid from another, and money received back from friends
  splitting costs can all carry the same tag (e.g. "Dubai Trip 2026"),
  even though each transaction has its own separate account and category
- **Tags apply to income too** — money received (e.g. a friend paying
  back their share) can carry the same tag as the expenses it's offsetting
- **A tag has its own summary view**, same shape as an account or
  category summary: total tagged income, total tagged expense, and the
  net figure (e.g. "Net cost of trip: ₹8,850.00") — plus the full list of
  transactions carrying that tag, regardless of which account or
  category each one actually belongs to
  - **One transaction row everywhere (2026-09-15).** The tag summary
    used to draw its own row — `description || accountName` as the
    title, so a transaction with no description showed its account name
    in the description's place, and no category, sign, actions or chips
    at all — while the Transactions tab and Account Detail used
    `TransactionListItem` without ever showing the account. Now all
    three render the shared row with one layout: category title (`From
    → To` for transfers), description only when present, then
    `account · date · 🔁`, signed amount, copy/edit/delete, fund and tag
    chips. Two refinements the same day, both verified on-device: the
    account is left off the meta line when the list is already scoped
    to that account (Account Detail, or Transactions filtered to one
    account — a transfer *into* the viewed account still names its
    source), and the tag summary hides its own tag's chip since every
    row there carries it by definition.
- Tags are free-form (create a new one anytime while adding a
  transaction) and reusable beyond trips — the same mechanism works for
  things like "Wedding costs" or "Office reimbursements" without needing
  a separate feature for each
- **Why tags instead of a category-per-trip:** categories describe *what
  kind* of spending something is (Food, Travel, Shopping); a trip is an
  *occasion*, not a kind of spending. Using categories for trips would
  either lose the real category on each transaction or clutter the
  category list (and skew the category pie chart) with a new entry per
  trip. Tags keep these as two separate, independent dimensions
- **Browsing tags, added 2026-08-20**: a tag's own summary page
  (`/tag/[name]`) was previously only reachable by tapping a tag chip on
  a transaction that already had it — no way to see or reach a tag you
  weren't currently looking at. Per the user's request: the Dashboard
  gets a **Tags card** showing the most recently-used tags (up to 8, most
  recent first, deduped) as tappable chips, each opening straight into
  that tag's summary; a **"More" link** opens a new standalone **Tags
  list screen** (`/tag`, alphabetical, every tag that exists) for
  anything not recent enough to show on the Dashboard card.
- **Tag appearance and overview, redone 2026-09-16** (migration 0018):
  every tag now has an **icon and colour chosen by the user** (same icon
  vocabulary and 12-swatch palette as funds and categories; defaults
  `tag-outline` and a palette colour spread by `id % 12`, applied by the
  migration to existing tags and by `findOrCreateTag` to new ones, so a
  tag is never grey-by-accident). The Tags screen is a **grid of cards**
  by default — coloured icon circle, name, `N transactions`, and the net
  amount in base currency (green/red by sign, `—` at zero; transfers
  excluded, matching the tag page's own totals) — with a **grid/list
  toggle** in its header whose choice is remembered in
  `settings.tagsView`. An odd count pads the last grid row with an
  invisible filler so the lone card keeps half width. The tag page
  (`/tag/[name]`) shows the coloured icon beside the name and gains a
  header pencil → **Edit Tag** (`/tag/[name]/edit`, modal): name, colour
  swatches, icon picker, Save, and Delete with a confirm that states the
  N transactions keep their data and only lose the label. Renaming to
  another tag's name is rejected; after a rename the overview reopens
  on the renamed page since the route is keyed by name. Tags are still
  *created* only inline from a transaction. Tag chips on transaction
  rows and in the transaction form's picker show the icon in the tag's
  colour, so a tag looks the same everywhere. Verified on-device
  2026-09-16.

### 5.4 Spending Summary ✅ Built & Verified
- Pick a month (or "all accounts" vs. a single account) and see:
  - Total income for the period
  - Total expenses for the period, broken down by category (largest first)
  - **Carry Forward** — the balance rolled in from the end of the previous
    period, shown as its own labeled line (not silently merged into income)
  - Ending balance for the period
- Switch between months using next/previous controls
- **Monthly pie chart:** one pie chart for income by category and one for
  expenses by category, for the selected month
- The **"All Accounts" total** always displays in INR, converting any
  foreign-currency accounts using the current exchange rate
- The **"All Accounts" total is a true net worth figure** — credit card
  balances (which are negative) are included and pull the total down,
  the same way a real net worth calculation would. Credit card debt is
  also broken out and shown as its own separate line, so it's visible
  at a glance rather than just buried in the total
- **Income/Expense shown as numbers, not just the ring:** every balance-ring
  view (Dashboard's all-accounts view, and each individual account's page)
  also shows the period's total Income and total Expense as plain figures
  alongside it — the ring gives the at-a-glance read, the numbers give
  the precise one
- **Foreign currency accounts** show both figures wherever an amount
  appears (balance, income, expense) — the native currency amount and
  its INR equivalent, e.g. "AED 500.00 · ≈ ₹11,310.00"
- **Number format:** Indian numbering system throughout (e.g. ₹1,53,168.00,
  not ₹153,168.00)

### 5.5 Budget Mode ✅ Built & Verified
- A toggle in **Settings**, available both **globally** (whole app) and
  **per account**
- **Budget limits can be set at both the account level and the category
  level** — the earlier "per account, not per category" claim here was
  wrong (confirmed against the real web app's Prisma schema, which has
  budget fields on both `Account` and `Category`; corrected 2026-08-12).
  When Budget Mode is turned on for an account, it asks for that
  account's **monthly budget amount**
- Once set, the app can compare actual spending on that account against
  its budget (e.g. in the account's own ring/summary view)
- **Category-level budgets** (independent of the account-level toggle
  above): any **expense** category can optionally have a monthly budget,
  entered in the app's base currency (INR) since a category spans
  transactions across accounts/currencies. Always compares against the
  **current calendar month only** — no month navigation, matching the
  real app's categories page. Shown as a spend-vs-budget bar on each
  category's row in the Categories list, red when spending exceeds the
  budget. Built 2026-08-12, on-device verification pending.

### 5.6 Show/Hide Future Transactions ✅ Built & Verified
- A toggle that controls whether transactions dated in the future show
  up in lists/summaries
- Can be set **globally** or **per account**, same pattern as Budget Mode

### 5.7 Smart Features (powered by Claude) ❌ Dropped
- **Add transactions by typing plain English**, e.g. "spent 200 on lunch
  today from HDFC card" — the app reads this, figures out the amount,
  category, account, and date, shows you what it understood, and only
  adds it to the ledger after you confirm it's correct
- **Ask questions about your spending** in plain English, e.g. "how much
  did I spend on eating out last month?" or "which account has the
  highest expenses this year?" — the app answers using your real
  transaction data
- **Entry point (removed):** was going to be a floating round icon,
  always visible in the bottom corner of the screen (the familiar "chat
  bubble" pattern used by website chat widgets), opening a chat-style
  panel for either logging a transaction or asking a question.
- **Dropped 2026-08-20**: the user confirmed during UAT this isn't
  getting built ("it can actually be removed, i am not going to build
  this feature") — the inert placeholder FAB (`app/(tabs)/_layout.tsx`)
  was removed the same day, along with the bottom-left/right FAB-
  collision-avoidance logic it existed for.

### 5.8 Dashboard (Landing Page) ✅ Built & Verified
- The first screen you land on; a persistent month-nav pill at the top
  scopes every figure below to the viewed month (not just "always today")
- **Rebuilt 2026-08-12 to match the real app exactly**, superseding the
  original simpler description below:
  - Over-budget banner (only shown when any expense category is over its
    monthly budget this month) — one line per category with a link to
    Categories to review
  - **Net worth** card: a capacity gauge (`GaugeRing`), not an income-
    vs-expense ratio — ring capacity is Carry Forward + Income, Used is
    Expense, center shows the month + net worth figure + "X% of
    available used"; "Overdrawn by X" below if negative
  - **Net worth trend** card: a line chart over up to 12 months, capped
    to the account's actual transaction history (a new profile shows
    just the 1 real point it has, not 11 months of misleading padding)
  - 4-up stat row: Carry forward / Income / Expense / Credit card debt
  - **Asset allocation** card: a donut over Liquid/Deposits/Invested
    balances (credit card debt excluded, shown as its own line instead)
  - **Goals** card: top 3 goals with progress bars, "View all"/"Set a
    goal" link to the full Goals list (§5.17)
  - Embedded **calendar** (the month grid, with +Income/+Expense/
    +Transfer quick-add buttons above it — same component the dedicated
    Calendar screen uses)
  - **Accounts** card: every account listed with its balance, "View all"
    link to the Accounts tab
  - **Recent transactions** card: the 5 most recent transactions (across
    all accounts, up to the viewed month's end), with inline Edit/Delete
    icon buttons per row instead of tap-to-edit — Delete on a recurring
    row prompts "just this one" vs "this and all future"
  - **Tags** card, added 2026-08-20 (see §5.3a): up to 8 most-recently-used
    tags as tappable chips, "More" link to the full Tags list (`/tag`)
- Acts as the "home base" you can always return to

### 5.9 Navigation ✅ Built & Verified
- A persistent bottom tab bar to move between the main sections —
  **6 tabs**: Dashboard, Accounts, Transactions, Commitments (§5.16),
  Categories, Profile, each with its own icon (added 2026-08-20 — UAT
  found the tabs had never had `tabBarIcon` set, showing a broken/missing-
  icon placeholder instead)
- ~~The floating Claude assistant icon (section 5.7) stays visible and
  accessible no matter which page you're on~~ — removed 2026-08-20, §5.7
  dropped
- Goals (§5.17) is deliberately not a tab, matching the real app — it's
  reached via the Dashboard's Goals card

### 5.10 Profile Page ✅ Built & Verified
- No account/login (see section 4), so no email, password, or sign-out —
  this page becomes local app preferences instead: a local display name
  (optional, cosmetic only), Dropbox connection status/management,
  currency/date-format preferences

### 5.12 Visual Design System (superseded by §5.18) ✅ Built & Verified

**Decided 2026-08-11: full port of the source web app's design language**,
per `knowledge-transfer.md` §4 — supersedes the earlier "dark mode /
theme customization is out of scope for v1" call in §6 below, which is
now stale and kept only for history.

- **Token-based semantic theming, never a hardcoded color in a
  component.** A small named palette (`bg`, `surface`/`surface-2`/
  `surface-3`, `border`/`border-strong`, `fg`/`fg-muted`/`fg-subtle`,
  `accent`/`accent-soft`/`accent-strong`, `success`/`success-soft`,
  `danger`/`danger-soft`, and a third neutral-but-distinct `transfer`
  color) defined for both a dark and a light theme with equal care —
  components consume token names only, never a raw hex value. On this
  stack (NativeWind/Tailwind v3 + React Native), the mechanism is a
  theme object through context/provider (or NativeWind's dark: variant
  driven by that same context), not CSS custom properties.
- **Fintech-terminal numeric styling:** every money figure in a
  monospace/tabular-numeral font, using the Indian locale grouping
  already in place (`₹1,53,168.00`).
- **Gauges over flow-ratio pies for capacity questions** (already
  matches — `BalanceRing`/`CreditUsageRing` use this pattern); ratio
  pies or plain lists-with-subtotals for composition questions
  (relevant once Phase 2's category breakdown / monthly pie charts are
  built — reconsider list vs. pie per the source project's own
  lesson before defaulting to a pie).
- **One repeated card primitive** for every discrete content block,
  reused everywhere rather than bespoke per-screen containers.
- **Compact icon actions** (not repeated text links) for per-row
  actions, with a truncating content column and a non-shrinking action
  column.
- **FAB placement is planned, not defaulted** — audit every screen for
  existing bottom-right occupants (month-nav arrows) before adding
  another one there; measure actual stacking gaps rather than
  eyeballing them. (The Claude assistant placeholder FAB this
  originally had to dodge is gone — §5.7 dropped 2026-08-20.)
- **Explicit loading/empty/error states** for every list and async
  boundary — no bare blank areas, no silent freezes.
- Full reference palette (dark theme values) and the rest of the
  detail live in `knowledge-transfer.md` §4 and Appendix B — treat the
  hex values there as a starting point, not a mandate; light-theme
  values need their own tuning pass, not a mechanical inversion.
- **Status correction, 2026-08-19**: this section had been left marked
  📋 Planned since it was first written, but the actual work landed
  across Phases 1-3 (`theme/palette.ts`, `tailwind.config.js`,
  `global.css` — independently tuned light AND dark values, not a
  mechanical inversion) and was never updated to say so — the dashboard
  had drifted. Corrected to 🚧 In Progress, matching everything else
  pending a full on-device pass. Confirmed built: token-based theming
  (Phase 13's codebase-wide hardcoded-hex grep found only legitimate
  exceptions — palette source, color-picker swatches — plus 2 real bugs,
  both fixed, see backlog.md), monospace tabular money figures, gauge
  rings for capacity questions, one shared card primitive, compact icon
  row-actions, explicit loading/empty/error states everywhere. FAB
  placement was audited (`app/(tabs)/_layout.tsx`'s comment documents the
  bottom-left/bottom-right split to avoid the Claude-placeholder FAB
  colliding with each tab's own "+" FAB). One real gap found during this
  correction and fixed same day: all 5 month-nav arrow pairs (Dashboard,
  Accounts list, Account Detail, Transactions list, Calendar) were plain
  Unicode "‹"/"›" text glyphs — legible but visually thin regardless of
  font size, which is why enlarging their tap target earlier didn't
  address the user's "still look small" feedback. Replaced with
  `MaterialCommunityIcons` `chevron-left`/`chevron-right` at 28px,
  consistent with every other icon in the app.

### 5.11 Mobile Home Screen Widget ✅ Built & Verified

**Accounts widget rebuilt 2026-09-10 as a single-account zooming card.**
It shows one account at a time in the shape of a row from the Accounts
screen — coloured type icon, name, type label, balance with the `≈`
base-currency equivalent, and this month's Income / Expense / Transfers —
with the Erebor mark and month above and the quick-add pills below.
Tapping the account name flips the widget **in place** into a picker
list; tapping a row returns to that account, tapping the header backs out
unchanged. The pills now pass `accountId`, so the add screen opens with
the shown account already selected.

This retired **both resize bugs deferred on 2026-09-09**, and how it got
there is worth recording, because the first two attempts failed:

- The bugs came from a `defaultWeight()`-stretched `LazyColumn` absorbing
  whatever height the launcher allocated. Showing one account removes the
  list, so neither bug has a mechanism any more.
- A **fixed height** was tried twice and failed in both directions.
  `targetCellHeight="3"` gave ~150dp against ~190dp of content, clipping
  the flow row's values away behind the pills; raising it opened a large
  void above them instead. A fixed-size layout inside a variable-size box
  cannot reach "no empty space" in either direction.
- **Breakpoints** that dropped the flow row and pills at small sizes still
  left slack between whatever remained.
- What works is **zooming**: the card is drawn at a 300×184dp design size
  and every dimension — fonts, icons, padding, pills — is multiplied by
  one factor derived from the allocated size. 184 is the exact sum of the
  content at scale 1, so the content fills the card at every size and
  there is no slack anywhere. The card is centred, so leftover cell space
  is transparent rather than a dark panel with a hole in it.

Two constraints found the hard way and worth not rediscovering: **grid
snapping cannot be removed** (`AppWidgetHost` places widgets in whole
cells, ~60dp on the test device, and no app-side setting changes it); and
**a resize range narrower than one cell silently disables the handles** —
a 200–230dp bracket left them inert because no legal intermediate size
exists.

Icons are five bundled vector drawables chosen by `accounts.type`, since
the app's Lucide icons have no Android equivalent; an account with a
custom icon shows its type's icon in the widget.

**Scope expanded 2026-08-28 to two separate, independently-selectable
widgets** — full original build plan lived in `homescreen-widget-guide.md`;
that guide is now partially superseded by the native rewrite below.

1. **Accounts & Quick Add** ✅ Built & Verified 2026-08-29 — any number
   of selected accounts' current balances, plus Income/Expense/Transfer
   quick-add pill buttons that deep-link into the existing transaction
   form pre-filled with the right type.
2. **Portfolio Rings & Allocation** ❌ Dropped 2026-09-09 — would have
   been a miniature net worth gauge + asset allocation donut. Its
   successor, §5.20's Widget C, was dropped the same day.

Both are **Android-only for now**, matching the iOS-deferred decision (§2).

**Rewritten natively 2026-08-29** (superseding the original
`react-native-android-widget` JS-library implementation): Widget 1 is
now real **Kotlin + Jetpack Glance** code living in `modules/widget-bridge/`
(a local Expo module), not the JS library — the library turned out to be
a classic `AppWidgetProvider`/bitmap-swap wrapper rather than an actual
Glance implementation, so it was replaced entirely rather than papered
over. `react-native-android-widget` and `@react-native-community/slider`
were uninstalled; the JS-side widget files (`AccountsWidget.tsx`,
`AccountsWidgetConfigScreen.tsx`, `widget-task-handler.tsx`, `data.ts`,
`theme.ts`, `db/actions/widgetConfig.ts`) were deleted. `widgets/refresh.ts`
now calls the new module's `refreshAccountsWidget()` bridge function
(→ `AccountsGlanceWidget().updateAll(context)`) instead of the old
library's `requestWidgetUpdate`; the 6 call sites in
`db/actions/{accounts,transactions}.ts` are unchanged. The
`widget_account_selections` table is unchanged in shape but is now
natively owned — Kotlin reads/writes it directly via `SQLiteDatabase`
against `${context.filesDir}/SQLite/spending-tracker.db` (confirmed
read-only-safe alongside the app's own live `expo-sqlite` connection).

Verified on-device: widget add + configure (account multi-select +
0-100% opacity slider, both Compose UI, matching the app's real dark
palette and `components/ui/Button.tsx`'s brand-gradient primary button
style — not the widget's own accent colors); correct balances for
multiple accounts; dark-only theming (the widget always renders the
app's dark palette regardless of system light/dark, matching
`useResolvedTheme()` always resolving `"dark"` — adapting to system
theme was tried first and rejected, since it produced a light card the
app itself never has); Income/Expense/Transfer pills colored to match
the real app's semantic `bg-success`/`bg-danger`/`bg-transfer` (not the
brand gradient); deep links opening the transaction form pre-filled;
resize behavior (`fillMaxSize` + a weighted middle section keeps the
header pinned to the top and the pills pinned to the bottom at any
allocated height, instead of leaving dead space or clipping the pills).
Not independently re-verified after this rewrite: the instant-refresh-
after-transaction path (`refreshAccountsWidget()` → `updateAll()`) —
the hook points in `db/actions/*.ts` are untouched, but a live
add-transaction-and-watch check wasn't completed on-device (blocked by
unrelated Metro/ADB flakiness, not a code change) and would be worth a
real click-through.

**Widget-picker preview images ✅ Built & Verified (2026-09-09).**
Android's widget picker (long-press home screen → Widgets → app) was
showing a blank generic shape for both this widget and the new Quick
Add widget (§5.20) — neither `*_widget_info.xml` declared
`android:previewImage`, and no preview drawable existed at all. Fixed
by adding `res/drawable-nodpi/preview_accounts.png` and
`preview_quick_add.png` (rendered from the widgets' own real
colors/layout — Quick Add's petals reuse the exact bezier path data
from `QuickAddTriangleShape.kt` for pixel-accurate geometry, not an
approximation) and wiring `android:previewImage` into both
`accounts_widget_info.xml` and `quick_add_widget_info.xml`. Jetpack
Glance has no built-in preview-generation API — this is purely an
`AppWidgetProviderInfo`/resource concern. Confirmed on-device via the
real widget picker screen.

**Resize bugs — found and investigated 2026-09-09, fix deferred.**
Reported with screenshots: (1) with fewer accounts selected than the
widget's default grid height, a blank gap opens between the last
account row and the action buttons; (2) manually shrinking the widget
clips a row's middle instead of showing only whole rows. Root-caused
to the account list's `defaultWeight()`-stretched `LazyColumn` — extra
allocated height shows as a gap, and native list scrolling clips at
whatever pixel boundary the resize lands on, independent of row
height. The planned fix (auto-request an ideal size via
`AppWidgetManager.updateAppWidgetSize()` on config-save, plus render
only whole rows with a "+N more" hint) turned out to rely on an API
that **does not exist on Android** — checked directly against the real
SDK stubs (`android-36/android.jar`'s `AppWidgetManager` class) after
a compile failure, corrected rather than shipped as broken code. The
only real options going forward are best-effort
(`updateAppWidgetProviderInfo`, unreliable across launchers, not
guaranteed to resize an already-placed widget) or shrinking the card
to wrap-content (reintroduces the "resize handles trail past the
card" problem `fillMaxSize()` was originally written to avoid).
Deferred at the user's request; the attempted change was fully
reverted, nothing shipped.

**Refresh bug — found 2026-08-31, root-caused and fixed 2026-09-01.**
Surfaced by the real Play Store closed testing install (versionCode 4),
the first genuine on-device test of this rewrite: after selecting
accounts and saving, the widget stayed on "Tap to choose accounts" and
only showed the selection minutes later.

Three releases (versionCodes 5, 6, 7) failed to fix it because all of
them treated it as a problem of *delivering the update signal*
(`getGlanceIdBy`+`update` → `updateAll` → polling `getGlanceIds` before
updating). The real defect was that the data was unreachable by any
signal.

**Actual root cause**, established from the Glance 1.1.1 bytecode
rather than inferred: `GlanceAppWidgetKt.provideContent` is declared
`Continuation<?>` — an erased Kotlin `Nothing`, i.e. it never returns.
`provideGlance()` therefore runs exactly **once per session** and then
parks inside it, so anything read into a local before that call is
captured immutably for the whole session. `AppWidgetSession` exposes
`provideGlance()` and `updateGlance()` as separate operations, and
`update()` routes through `getOrCreateAppWidgetSession`: with a session
already alive it only recomposes the *already-captured* content lambda.
The widget bound at add-time (nothing selected yet), captured an empty
account list, and parked; saving wrote SQLite correctly but no
`update()` could ever surface it, because SQLite is not observable
Compose state. Only when the session eventually ended did a new one
re-run `provideGlance` and re-read the database.

Proven on-device, old build vs new, 2026-09-01 (see
`closed-testing-guide.md` for the full test matrix). The decisive log
line is from the *polling* build, which found the id on the first try
and still failed:
```
21:35:53.589  attempt=0 knownGlanceIds=[AppWidgetId(appWidgetId=86)]
21:35:53.589  calling updateAll() after 0 attempt(s)
21:35:53.596  updateAll() returned          <- 7ms, no second provideGlance
```

**Fix:** per-widget configuration moved out of the app's SQLite table
and into Glance's own per-widget state store, read in the composition
via `currentState()`. `AppWidgetSession` holds that state in a Compose
`MutableState` (`glanceState$delegate`) and re-reads it from its
`ConfigManager` on update, so a state write is *guaranteed* to
invalidate the composition — a Compose-level guarantee, not a timing
window. Account balances stay in SQLite as their single source of
truth, re-read via `produceState` keyed on the observable selection
plus a data-version counter; that counter is what lets a balance-only
change (same account ids, new transactions) invalidate, which the
`refreshAccountsWidget()` path silently could not do before either.
Also fixed alongside: widget ids now resolve from `AppWidgetManager`
rather than the receiver-DataStore-backed `getGlanceIds()`; the
provider XML had **no `android:initialLayout`** at all (confirmed on
device as `initialLayout=#0`), so the host had nothing to draw while a
session composed; and Loading / NotConfigured / Unavailable / Ready are
now distinct, so a failed database read can no longer render as "no
accounts selected".

Verified on-device 2026-09-01 against a local debug build, upgrading
in place from the pre-fix build: migration of existing widgets, fresh
configuration, reconfiguration, zero-accounts, and balance refresh
after a transaction all pass, with 0 crashes / 0 composition errors /
0 ANRs across 24,398 log lines and independent state per widget
instance. Shipped as versionCode 9.

**Layout issue found and fixed 2026-08-31**, from the same on-device
session: the account rows lived in a plain `Column` with
`verticalAlignment = CenterVertically` inside the header/footer's
`defaultWeight()` middle section, so any extra height the launcher
allocated beyond what the selected accounts needed showed up as
padding split above *and* below the list — and a widget resized taller
than its content, or with more accounts than fit the allocated height,
had no way to reach the rest. Fixed by switching that section to
Glance's `LazyColumn` (`androidx.glance.appwidget.lazy`): content
renders top-down so leftover space collects in one gap below the last
row instead of being split, and the list scrolls once it overflows the
allocated height instead of clipping. The empty-state placeholder keeps
its own centered `Column`. Compiles clean; **on-device verification
pending**, bundled into the same versionCode 5 build as the refresh fix
above.

**Balance-cutoff bug found and fixed 2026-09-02.** Reported by the
user after the versionCode 9 update: the widget's balance for "HDFC
Salary" showed 50318, but the Account Detail screen's own "Balance
available" for the same account showed 17261.39 — a 33057 gap that
matched exactly the sum of that account's remaining transactions dated
later in the month (3rd-30th Sept). Root cause: `WidgetSqliteReader.kt`'s
`getAccountBalanceMinor` summed transactions up to "now"
(`System.currentTimeMillis()`), deliberately excluding anything dated
later this month — but the Account Detail screen's "Balance available"
(`services/balance.ts`'s `getAccountBalanceMinor`) uses the *exclusive
end of the current calendar month* as its cutoff, which does include
already-recorded transactions (including materialized recurring ones)
dated later in the same month. The widget and the app disagreed by
design, not by accident. Fixed by replacing the "now" cutoff with a
native equivalent of `monthRange(currentMonthPeriod()).end` (first
local-midnight moment of next month, via `Calendar` rather than
`java.time` since this project's minSdk 24 predates it without core
library desugaring) in both `getAccountsForWidget` (the widget itself)
and `getAllAccountsForConfig` (the config screen's balance preview), so
both now agree with the app's own "Balance available" figure. Verified
on-device: backed up real data via Dropbox, uninstalled the Play Store
build (required — Play App Signing re-signs the app, so a local debug
build can never install directly over it even with a matching
`versionCode`), installed a debug build with the fix, restored the
backup, and confirmed the widget balance for HDFC Salary now matches
Balance available. Shipped as versionCode 10 (release name
`Erebor_WM10(1.0.0)`).

Widget 2 (Portfolio Rings & Allocation) was later dropped (2026-09-09,
see above).

### 5.13 First-Run Onboarding & Base Currency ✅ Built & Verified
- **Decided 2026-08-12.** The real web app hardcodes `INR` as the base
  currency everywhere (`BASE_CURRENCY = "INR"` in its Dashboard,
  Transactions, Categories, and `CurrencyAmount` — it's a single-market,
  India-first product). This mobile app is being built for **global
  customers**, so that assumption doesn't carry over: base currency
  becomes a real per-install user setting (`settings.baseCurrency`),
  not a fixed constant.
- **First-run onboarding**, shown once before the main tabs are reachable
  at all:
  1. Pick a default/base currency
  2. Enter a name
  3. Add at least one account (can't finish onboarding with zero accounts)
  4. A lightweight one-time "here's what this app does" screen introducing
     the key features
- Every place that currently assumes/hardcodes INR needs to read
  `settings.baseCurrency` instead once this ships: `services/currency.ts`
  (`getRatesToINR` generalizes to a base-currency parameter, not a fixed
  target), the Dashboard's net worth/income/expense aggregation, the
  Transactions summary band's "All Accounts" conversion, the Categories
  budget spend calculation, and `CurrencyAmount`'s "≈ {base}" equivalent
  line. Profile's existing Base Currency field becomes real instead of
  inert.
- **Base currency is a live setting, not a one-time onboarding choice**
  (clarified 2026-08-12): the user must be able to change it anytime from
  Profile, same field used at onboarding. Every conversion in the app
  always calibrates to whichever base currency is *current*, not
  whichever was picked at first launch — e.g. pick USD at onboarding, add
  an AED account (converts against USD); later switch base currency to
  EUR in Profile, and that same AED account's conversion immediately
  re-references EUR, no stale USD figures left anywhere. Concretely:
  `getRatesToINR` → `getRatesToBase(db, currencies, baseCurrency)`, with
  the Frankfurter query's `base=` param and the `exchangeRateCache` read
  (`eq(exchangeRateCache.targetCurrency, baseCurrency)`) both driven by
  the live setting — the cache schema already keys rows by an arbitrary
  `targetCurrency`, so switching base currency naturally starts a fresh
  set of cache rows rather than needing an explicit cache-clear step.
- **Not the same as §5.15** (In-App Info/Tips) — the first-run feature
  intro is a short, one-time thing shown at install; the Info/Tips page is
  a fuller, always-available reference living in Profile, built later.
- **Currency picker is a full searchable dropdown, not a handful of pills**
  (requested 2026-08-13, after seeing Profile's field only offered ~6
  quick picks): new `services/currency.ts`'s `getSupportedCurrencies()`
  fetches Frankfurter's `/v2/currencies` (all ~170 supported currencies,
  code+name+symbol), cached in-memory for the app session; new
  `components/CurrencyPicker.tsx` — a modal with a search box over that
  list — used for base-currency selection (onboarding step 1 + Profile).
  Account-level currency (`AccountForm`) keeps its existing pill+free-text
  field for now, unaffected.
- Code-complete 2026-08-13: `settings.onboardingCompleted` column
  (migration 0005, backfilled to `true` for any row that already has
  accounts so existing installs with real data never see onboarding),
  `components/OnboardingFlow.tsx` (4 steps: currency → name → first
  account via `AccountForm` inline → feature intro), gated in
  `app/_layout.tsx` by rendering it in place of the normal `<Stack>`
  rather than as a routed screen. `services/currency.ts`'s
  `getRatesToINR`/`getExchangeRate` generalized to
  `getRatesToBase(db, currencies, baseCurrency)` — `getExchangeRate` got
  simpler in the process (a direct single-hop Frankfurter call using
  `target` as the pivot, instead of the old always-through-INR two-hop),
  9 tests including a non-INR-base case. Swept every hardcoded
  `BASE_CURRENCY = "INR"` module constant (8 files: Dashboard,
  Transactions, Categories, Commitments, Calendar, Goals, Tag summary,
  `CurrencyAmount`) to read `settings.baseCurrency` live via `useSettings()`
  instead. On-device verification pending — this is the largest
  cross-cutting change since the useLiveQuery fix, worth checking
  broadly (onboarding flow itself, plus every foreign-currency figure
  after changing base currency in Profile).
- **Sequencing decided 2026-08-12: Phase 12**, after Phases 5-10
  (Recurring, Commitments, Goals, net worth series, Dashboard rebuild,
  Accounts/Transactions parity) and before the final audit — the
  currency-conversion code already built in Phases 3-4 today will get
  touched a second time when this lands, a deliberate tradeoff to keep
  momentum on the page-by-page parity work first.

### 5.14 CSV Export ✅ Built & Verified
- **Decided 2026-08-12, Phase 11.** Matches the web app's Profile-page
  export: pick zero or more accounts (unchecked = every account), a
  From/To date range, then export. Columns: Date, Type, Account,
  Category, Description, Amount, Currency, Tags, Recurring (Yes/No).
- Web app implementation is a server route generating a CSV response;
  mobile has no server, so this needs `expo-file-system` (write the CSV
  string to a file) + `expo-sharing` (hand it to the OS share sheet) —
  the CSV's actual row/column shape stays identical, only the delivery
  mechanism differs.
- Code-complete 2026-08-12: `services/csv.ts` (`toCsv`/`csvField`, ported
  verbatim from the real app's RFC-4180 escaping + UTF-8 BOM),
  `services/export.ts`'s `buildTransactionsCsv` (account + inclusive
  date-range filter, matching either leg of a transfer, tag names joined
  with "; ", Opening Balance/Uncategorized category fallback — 5 tests),
  `components/ExportTransactionsForm.tsx` on the Profile page (account
  toggle pills, From/To pickers defaulting to Jan 1 this year → today,
  writes via the new `expo-file-system` `File`/`Paths` API, hands off to
  `expo-sharing`). One deliberate divergence from the web app: a
  transfer's Currency column uses the source account's own currency
  instead of a hardcoded "INR" — the web app is INR-only, mobile already
  supports per-account currencies. Required a native rebuild
  (`expo run:android`) since `expo-file-system`/`expo-sharing` are new
  native modules, not just JS. Verified on-device 2026-08-12: exported,
  opened the CSV, and confirmed a transfer row, an opening-balance row,
  and a tagged transaction all matched the expected column values.

### 5.15 In-App Info/Tips ✅ Built & Verified
- **Decided 2026-08-12, explicitly deferred by the user** ("later we
  will build") — a reference page in Profile explaining the app's
  features in more depth than the one-time onboarding intro (§5.13) does.
  No phase assigned yet.

### 5.16 Commitments ✅ Built & Verified
- **New, discovered during the 2026-08-12 repo comparison** — not in the
  original spec, since the earlier knowledge-transfer summary this app
  started from missed it entirely.
- A dedicated **Commitments** tab (6th tab, between Transactions and
  Categories) showing every active recurring rule, normalized to a single
  "per month" figure regardless of its actual cadence (a yearly charge and
  a weekly one both roll into one monthly number) via `monthlyEquivalent`
  (services/recurrence.ts, built in Phase 5).
- **Total committed** card: sum of every recurring expense + transfer's
  monthly-equivalent, plus "X% of your recurring income" when there's any
  recurring income to compare against.
- Three sections (only shown if non-empty): **Recurring expenses**,
  **Recurring transfers & investments**, **Recurring income (for
  reference)** — each row shows the monthly-equivalent amount plus the
  rule's real amount/cadence/note underneath (e.g. "₹6,737.00 · Repeats
  every month · TRIUMPH SPEED 400").
- Built 2026-08-12: `app/(tabs)/commitments.tsx`,
  `db/queries/recurringRules.ts`. On-device verification pending.
- **Next-due dates and chronological order, 2026-10-04.** The screen
  showed amount and cadence but no dates, so the Dashboard's "what needs
  my attention" could say "Rent due 5 Nov" and link here, where that
  date appeared nowhere. Each row now carries **Next &lt;date&gt;** (or
  "Ended"), and the sections are ordered **soonest first** instead of by
  monthly amount, so the list reads in the order things will actually
  happen; rules past their end date sink to the bottom. The date comes
  from `nextOccurrence(rule, from)` in `services/recurrence.ts` — it
  walks the rule's own cadence from its start date with the same
  `addInterval` arithmetic `materializeRule` uses, so the date shown is
  the date that will be generated, with no DB read. Unit-tested
  (not-yet-started rule, an occurrence falling today, walking past
  today, and an ended rule).

### 5.17 Goals ❌ Dropped

> **Removed 2026-09-10, replaced by §5.21 Funds.** Everything below
> describes the feature as it shipped, kept for history. The `goals`
> table was dropped in migration `0015`, and its screens, form, service,
> actions, queries and tests were deleted. Nothing was migrated: a goal's
> target was a *net-worth threshold*, a fund's is a *purchase cost*, so
> converting "reach ₹50L net worth" into a ₹50L fund at ₹0 funded would
> have been actively misleading. The core limitation that made it worth
> replacing: every goal was scored against the same portfolio-wide net
> worth, so multiple goals were just multiple thresholds on one number
> and none could hold money independently.

- **New, discovered during the 2026-08-12 repo comparison** — not in the
  original spec, same as Commitments.
- A net-worth target (name, target amount in the base currency, optional
  target date) tracked against the whole portfolio, not any one account.
- **Progress bar** = current net worth ÷ target, clamped 0-100%, turns
  green and shows "🎉 Goal reached" once hit.
- **Pace projection**: `services/balance.ts`'s new `getNetWorthSeries`
  computes net worth today and 6 months ago; the trailing monthly growth
  rate projects a date the goal will be hit at the current pace ("At
  current pace, projected around April 2030"), or "Not currently trending
  toward this goal" if net worth isn't growing. If a target date is set
  and the projection lands after it, a "Behind pace for your target date"
  warning shows.
- **Not a tab** — matches the real app, which reaches Goals via a card on
  the Dashboard, not the bottom nav. Reached for now via a temporary
  "Goals →" link on the current Dashboard; Phase 9's Dashboard rebuild
  replaces it with the real top-3-goals card (progress bars, same
  treatment as the full list).
- Built 2026-08-12: `getNetWorthSeries` (unit-tested, `__tests__/balance.test.ts`),
  `db/actions/goals.ts`, `db/queries/goals.ts`, `components/GoalForm.tsx`,
  `app/goal/index.tsx` + `new.tsx` + `[id]/edit.tsx`. On-device verification
  pending.
- **Fixed 2026-08-19**: `goal/new` and `goal/[id]/edit` were never registered
  as screens in `app/_layout.tsx`'s root Stack — every other entity's
  new/edit screens (account, transaction, category) get
  `presentation: "modal", headerShown: true`, but Goals' were missing
  entirely, so they fell back to the Stack's default `headerShown: false`
  with no modal treatment. Reported by the user as "the 'goals' heading is
  too close to the top border — should be a pop-up like adding a
  transaction." Added the same two `Stack.Screen` entries used for the
  other three entities. On-device verification pending.

### 5.18 Design Refresh — "Erebor" ✅ Built & Verified

- **New, 2026-08-28.** The user built a separate Claude Design project
  ("Erebor Wealth App Design System," a dark glassy-neon fintech visual
  language — frosted-glass panels, neon gradient accents, Manrope
  display / Inter body typography, pill shapes, colored glow shadows)
  and asked for it applied to this app as a **presentational-only
  pass**: styling, theme tokens, and markup structure change; state
  management, calculations, API calls, navigation logic, and data
  persistence do not.
- Done on a `design-refresh` branch, merged into `master` the same day
  after full on-device verification on the user's Pixel 10.
- **Scope decisions confirmed with the user before implementation:**
  - **Dark-only.** Erebor has no light theme in its source. The
    Light/Dark/System toggle was removed from Profile (§5.10);
    `settings.themePreference`'s schema/storage/`updateSettings` logic
    is untouched, just no longer exposed in the UI — `theme/palette.ts`'s
    `useResolvedTheme()` now always resolves `"dark"`.
  - **Glass = translucent solid fills, no real blur.** React Native has
    no `backdrop-filter` equivalent; `expo-blur` was deliberately not
    added (avoids a new native dependency and Android blur performance
    cost) — frosted panels are approximated with semi-transparent fills
    + hairline borders + drop shadows instead.
  - **Full icon-library swap**, `@expo/vector-icons`'
    MaterialCommunityIcons → `lucide-react-native`, via a lookup layer
    (`theme/icons.ts`) so every already-persisted category/account icon
    slug keeps resolving without a data migration.
- **The one place this touched more than pure styling, done at the
  user's explicit request mid-implementation:** categories *and*
  accounts now get full icon freedom via a new searchable ~70-icon
  picker (`constants/iconLibrary.ts`, `components/ui/IconPicker.tsx`),
  replacing the old fixed 19-option category grid. Accounts previously
  had **no icon choice at all** — the icon was silently auto-derived
  from account type (`ACCOUNT_TYPE_ICONS[type]`) on every save.
  `AccountForm` now defaults to the type's icon but lets the user
  override it, and the Accounts list renders the chosen icon (previously
  just a bare color circle).
- **What shipped:** theme/palette rewrite to Erebor's token values,
  gradient + glow-shadow helpers, Manrope/Inter font loading, the full
  icon swap above, a glass-surface sweep across ~22 files (solid
  card/pill/input backgrounds → translucent glass tokens), a pill-shaped
  `ui/Button` (gradient-filled primary via `expo-linear-gradient`,
  tinted-glass success/danger/transfer, transparent-to-glass ghost) wired
  into every form that previously hand-rolled its own submit button, a
  glass `ui/Card`, a floating glass-pill bottom tab bar (with a
  `theme/tabBar.ts` constant so every screen's scroll content and FAB
  correctly clear it — this needed its own follow-up fix after the first
  on-device test found labels clipping and screen content hidden
  underneath the floating bar), a focus-glow `ui/Input` used everywhere
  a `TextInput` existed, and two-tier typography (money → Inter via the
  `font-data` Tailwind key, headline figures/section titles → Manrope
  via `font-display`/`font-display-xbold`).
- **Explicitly not built:** no new in-app Toast/Dialog component system
  — the app's only transient/confirmation UI is native `Alert.alert` in
  4 places, which can't be restyled from React Native and had nothing
  existing to "re-skin," so introducing one would have been new
  interaction plumbing, not a presentational pass.
- **Native-rebuild detour:** `expo-linear-gradient` and `expo-font` are
  real native modules, not JS-only — installing them required a full
  `expo prebuild --clean` + `expo run:android` (not just a Metro
  reload) to get them properly linked into the dev-client build on the
  user's phone, plus resolving a stray-Metro-process port collision
  along the way. See [[project_android_native_build_env]] memory for
  the exact failure signatures if this recurs.

### 5.19 Erebor V2 — Product, Navigation & UX Redesign ✅ Built & Verified

- **Started 2026-09-02**, on branch `redesign/erebor-v2`, driven by the
  "EREBOR V2 — MASTER DEVELOPMENT PROMPT". This is a **product/UX/nav
  redesign, not a rewrite** — every financial calculation, the
  transaction/transfer data model, currency conversion, and Dropbox
  backup/restore are reused as-is unless a rule below explicitly says
  otherwise. Target release: **v2.0.0**.
- **This section supersedes, rather than duplicates, the following**
  wherever they conflict: §5.9 (Navigation), §5.10 (Profile Page),
  §5.8 (Dashboard), §5.13 (Onboarding flow *shape* — the base-currency
  mechanics and existing-user-skip logic described there are unchanged
  and still apply). Those sections are kept for history; this one is
  authoritative on nav/onboarding/dashboard/settings shape going
  forward.

**Global country-neutral requirement.** All product copy becomes
currency/country-neutral — no hardcoded ₹/INR assumption in UI text,
onboarding, or examples. `services/format.ts`'s `formatMoney` stops
hardcoding the `"en-IN"` Intl locale (Indian digit grouping) for every
currency; `services/period.ts`'s month labels stop hardcoding
`"en-IN"` too — both move to the device's own locale
(`Intl.NumberFormat`/`toLocaleDateString` with no explicit locale
argument, or a locale read from `expo-localization` if device locale
resolution proves unreliable on Android). This is a **formatting**
change, not a financial-calculation change — `minorToMajor`/
`majorToMinor`/the underlying amounts are untouched. `INR` remains the
hardcoded schema default for new accounts/base-currency (harmless —
just the seed default, changed at onboarding) and the fallback in a
handful of `?? "INR"` display-only guards; this is not new
India-specific product behavior, it's an old fallback pattern that
predates the currency-neutral requirement and is left in place where
it's genuinely unreachable (guarded by a real value existing first).

**Navigation V2.** Bottom tabs become exactly four: **Dashboard,
Accounts, Transactions, Analytics** (new). Commitments, Categories,
Goals, Tags, Calendar, and Settings (formerly "Profile") move out of
the tab bar entirely and become reachable only via Dashboard shortcut
cards and/or the global header. Profile is folded into Settings, not
its own destination.

**Global app shell.** Every non-Settings screen gets a persistent
compact top bar (logo/name, currency selector, calendar icon, info
icon, settings icon) and a persistent transaction-creation FAB, both
reusing the existing transaction-create flow/screen
(`app/transaction/new.tsx`) and existing Calendar screen — no second
implementation of either. Settings and its child screens hide both the
top bar and the FAB.

**Navigation-bar clearance (added 2026-10-04).** The same edge-to-edge
property that broke keyboard handling also means Android paints the
**system navigation bar over the window**. With gesture navigation that
bar is ~16dp and most screens' own padding happened to cover it; with
**3-button navigation** it is ~48dp, and it sat on top of the Add
Transaction button (reported with a screenshot). The inset is applied
once per container rather than per screen: `FormScrollView` adds
`insets.bottom` for all six forms, a new
`components/ui/ScreenScrollView.tsx` does the same for the ten plain
settings/backup screens that had each repeated the identical
`ScrollView`, and `backup/restore.tsx` (a `FlatList`), the "Replay the
intro" screen (which used a bare `View` where the first-run
`OnboardingFlow` had always used `SafeAreaView edges={["top","bottom"]}`)
and the currency picker's full-screen list take it directly. Tab screens
never needed it — `components/BottomNavBar.tsx` applies the inset itself
and screens clear the docked "+" via `TAB_BAR_CLEARANCE`; the bottom
sheets were already correct with `SafeAreaView edges={["bottom"]}`.

**Keyboard handling (added 2026-09-15).** The app is edge-to-edge
(mandatory on SDK 57 / Android 15+), so Android no longer resizes the
window for the keyboard and `adjustResize` does nothing — every form
was a plain `ScrollView`, and the keyboard painted over whatever field
sat near the bottom (Description and Tags on New Transaction, most
visibly). Fixed with `react-native-keyboard-controller` (1.21.9, the
Expo-documented answer for SDK 57 and the one native module this
change adds): `KeyboardProvider` at the root with
`statusBarTranslucent`/`navigationBarTranslucent`/`preserveEdgeToEdge`
since the bars are already ours, and one shared container,
`components/ui/FormScrollView.tsx` (a `KeyboardAwareScrollView` with
`bottomOffset` 24, `keyboardShouldPersistTaps="handled"` so a chip or
Save acts on the first tap, `keyboardDismissMode="on-drag"`), used by
TransactionForm, AccountForm, CategoryForm, FundForm and Settings →
Account Details. The one non-scrolling input surface, the Add money /
Release bottom-sheet `Modal`, lifts itself instead via the library's
`KeyboardAvoidingView` — which does see the keyboard from inside an
Android `Modal` window, so the sheet did not need converting to a
routed screen. React Native's own `KeyboardAvoidingView` was rejected
because it only pads: Android scrolls a focused input into view at
focus time, before the keyboard exists, so padding added afterwards
leaves the field where it was. Verified on-device 2026-09-15 on every
surface listed; the user chose the library over the JS-only route
with the native-dependency risk stated.

**Onboarding V2.** `components/OnboardingFlow.tsx`'s 4-step
name+forced-account-creation flow is replaced by a 4-screen
welcome/features/how-to-use/base-currency flow that never blocks on
name or account creation — the user lands on an empty Dashboard and
adds accounts later from Accounts. `settings.onboardingCompleted`
continues to gate this exactly as before (§5.13), so existing installs
are unaffected and never see the new onboarding.

**Dashboard V2.** Rebuilt around Position → Performance → Action:
net worth (dominant) / assets / debt at the top (reusing
`getNetWorthSeries`/`getAccountBalanceMinor`, no new net-worth
formula), a wealth-history chart that is completely absent from layout
when its toggle is off (not just visually hidden), this month's actual
income/spending (reusing `getPeriodTotals`, which already excludes
transfers), and a dynamic "what needs attention" list built from
existing category-budget, commitment, and goal-pace data — falling
back to "You're all caught up." rather than ever showing an invented
alert. Dashboard shortcuts are Commitments/Categories/Goals/Tags/
Calendar/Settings only.

**Attention rows carry the transaction's details (2026-10-04).** An
upcoming-commitment row used to be a single line — "Rent due 5 Nov" —
which named the charge without saying how big it was or where it came
from, and tapping it landed on Commitments, which (until the same day's
§5.16 change) showed no dates at all. Each row now has a second, muted
line with the **amount, the account** (or `from → to` for a transfer)
**and the note**, so an upcoming charge is recognisable without opening
it, and the screen it links to lists the same commitments in due-date
order.

**Net worth privacy toggle ✅ Built & Verified (2026-09-08/09).** An
eye/eye-off icon on the Net worth card masks Net worth, Assets, and
Debt behind `••••••`/`••••` placeholders (and hides the "Overdrawn by"
warning and any unconverted-currencies note while masked) — Dashboard
is the first screen shown on app open, so this guards against prying
eyes glancing over a shoulder.

**Changed 2026-09-10 to session-scoped, at the user's request.** It
originally persisted via a `settings.netWorthHidden` column (migrations
`0010`/`0011`) that remembered the last choice. In practice that defeated
the point: reveal once and the app opens revealed forever after, which is
exactly the state someone glancing at a freshly-opened phone would see.
It now **always opens hidden**, and a reveal lasts only until the app is
closed. A reveal still survives moving between tabs.

Deliberately module state (`hooks/useNetWorthHidden.ts`) rather than a
reset-on-startup write, for two reasons. Module scope resets exactly when
the JS context is torn down, which *is* "app closed and reopened", for
free. And persisting it would reintroduce the flash the feature exists to
prevent — settings load asynchronously, so the Dashboard would paint one
frame with the previous session's revealed figures before any reset could
apply. Starting hidden makes that unrepresentable. The now-dead column is
dropped in migration `0014`. Verified on-device: opens masked even when
the previous session ended revealed, and the toggle still works. Shipped
as versionCode 15.

**Settings V2.** Grouped screen (Profile/Account, Preferences,
Security & Legal, Backup & Restore) replacing the flat Profile tab;
Dropbox backup/restore UI is carried over unchanged.

**Theme V2.** §5.18's dark-only decision is reversed: `useResolvedTheme()`
goes back to actually resolving `settings.themePreference` (`light` /
`dark` / `system`, the latter following the OS via React Native's
`useColorScheme()`), instead of the hardcoded `"dark"` return added in
the design-refresh pass. The already-defined `light` token set in
`theme/palette.ts` (previously dead code) becomes reachable. Settings
exposes the three-way choice again.

**Expense reminders (new).** A local (on-device, `expo-notifications`)
daily reminder, configurable on/off + time in Settings, that fires only
when no real `type: "expense"` transaction has been recorded that
calendar day — transfers, income, opening-balance, and recurring-
generated rows other than actual expenses never suppress or trigger it.
Built as a small, extensible scheduling layer so commitment/goal
reminders can be added later without redesign.

**Analytics (new tab).** Deeper, exploratory reuse of the same
breakdown/period/chart services the old Dashboard and Account Detail
already used (`services/breakdown.ts`, `services/period.ts`,
`components/charts/*`) — trends, category composition, income, and
asset allocation over longer windows. No new domain calculations.

**Explicitly unchanged in V2** (per the master prompt's preservation
rule — see each section's own status row above): all of §5.1-§5.7,
§5.11, §5.13's currency/skip-existing-user mechanics, §5.14-§5.17, §3
(Dropbox), and the underlying visual language of §5.18 (glass panels,
gradient accents, Manrope/Inter type) — V2 restructures *where* things
live and *how the Dashboard/onboarding/settings communicate*, not the
financial engine or the base visual identity.

**Shipped 2026-09-02.** Every checklist item in the master prompt's
definition of done is implemented — 4-tab nav, global header/FAB,
onboarding V2, Dashboard V2, Settings V2, real Light/Dark/System theme,
expense reminders, Analytics tab, migration 0009 — and `tsc`/`jest`
(62/62, including 9 new regression tests added before any UI work:
transfer semantics, debt-payoff projection, and goal pace/behind-target
math) were clean on the `redesign/erebor-v2` branch. The on-device pass
(8 test sections) then confirmed all of it working on the user's
Pixel 10, `redesign/erebor-v2` was merged into `master` (22 commits,
fast-forward), and it shipped the same day as versionCode 12,
versionName 2.0.0 — closed-testing update 2 of 3.

### 5.20 New Home Screen Widgets — Quick Add, Monthly Cash Flow, Net Worth ✅ Built & Verified

- **Started 2026-09-05**, direct master-prompt request (not an Inbox
  idea) — same handling as §5.19's Erebor V2 prompt. Adds **three new,
  independently-selectable** Android home-screen widgets alongside the
  existing **Accounts & Quick Add** widget (§5.11), which this work
  explicitly does **not** modify, redesign, replace, or refactor — it
  must keep its exact current look, behavior, data, refresh, config,
  resize behavior, and deep links, and must remain addable/usable for
  anyone who already has it placed. Building one widget at a time on a
  dedicated branch, each locally built and on-device tested before
  starting the next; merges to `master` only once all three are ready
  to ship together, per the now-standing local-build-first workflow
  (see [[feedback_verify_before_shipping_fixes]]).
- **New Widget A — Quick Add Transaction ✅ Built & Verified
  (2026-09-06).** Action-only, no financial data shown. Visual design
  is an exact transcription of the user's finalized Figma export (a
  smooth-cornered triangular composition of three gradient-filled
  petals, not a rectangular card) with three independently-tappable
  regions — Expense / Income / Transfer — around a central hub that
  shows the app's own live icon. Each tap opens the existing
  `app/transaction/new.tsx` flow via the same
  `spendingtracker://transaction/new?type=...` deep link the existing
  widget's own quick-add pills already use — no second transaction-entry
  implementation. Content is inscribed in a centered square
  (`min(width, height)`) regardless of the launcher's allocated box, so
  it never distorts into a non-square shape.
  - Android launcher shortcuts (Expense/Income/Transfer, same deep
    link) shipped alongside it via a new local config plugin
    (`plugins/withAppShortcuts.js`), since `android/` is regenerated by
    `expo prebuild` and can't be hand-edited.
  - **Three real bugs found and fixed during on-device testing**: (1)
    the hub icon never rendered — root-caused to combining
    `.padding()` with `.size()` on the same Glance modifier chain
    (the one element that didn't use the same fillMax/height/
    defaultWeight pattern as everything else); fixed by positioning it
    via sibling spacer boxes instead, confirmed via before/after
    device screenshots. (2) Tapping a second quick-add action right
    after another (e.g. Income right after Transfer) sometimes
    reopened the previous type — root cause: `MainActivity` is
    `launchMode="singleTask"`, so a rapid second deep link reuses the
    already-mounted `TransactionForm` instead of a fresh one, and its
    `useState(initialValues?.type ?? "expense")` only applies
    `initialValues` on first mount. Fixed with a `key` on
    `<TransactionForm>` derived from the params that identify "what am
    I creating," forcing a clean remount whenever they change. (3) A
    shortcut sometimes appearing to "add an icon" to the home screen
    instead of opening the app directly is not a bug — dragging a
    shortcut out of the long-press popup (instead of tapping it) is
    standard Android shortcut-pinning behavior, not something app code
    controls.
- **New Widget B — Monthly Cash Flow. ❌ Dropped (2026-09-09).**
  Current month's total inflow (positive carry-forward + income) vs.
  outflow (|negative carry-forward| + expenses), a single proportional
  bar showing outflow as a % of inflow, remaining, and today's
  inflow/outflow. Whole-portfolio, base-currency, no config screen.
  - **Built through the transfer-double-count fix** (transfers were
    wrongly inflating both inflow and outflow — fixed and confirmed
    on-device), but the "Today" (daily income/expense) row never
    rendered — three fix attempts (raise `minHeight`/responsive
    spacing; `.fillMaxWidth()` on the bottom spacer; remove the
    flexible/weighted spacer entirely) were all falsified by on-device
    testing, most tellingly on a second physical device with the
    widget manually resized well past the compact-mode threshold,
    which still showed a large empty gap with no divider and no Today
    row. Root cause never found — no exception surfaced in the app's
    own logcat around the widget's bind/update calls, so the failure
    was either swallowed inside Glance's RemoteViews conversion or
    happening in the launcher's own process.
  - **Removed from the codebase 2026-09-09** at the user's explicit
    request ("remove the cash flow widget from the app") rather than
    shipped half-working — deleted `WidgetPortfolioReader.kt`,
    `CashFlowBarShape.kt`, `CashFlowGlanceWidget.kt`,
    `CashFlowGlanceWidgetReceiver.kt`, `cash_flow_widget_info.xml`;
    unregistered its receiver from `AndroidManifest.xml`; removed the
    native `refreshPortfolioWidgets()` bridge function and its JS call
    site in `widgets/refresh.ts`. Confirmed gone from
    `dumpsys appwidget` and the app still builds/runs cleanly. The
    debugging trail above is kept here in case this is picked back up
    from scratch later — the Glance rendering bug was never actually
    explained, only worked around unsuccessfully.
- **New Widget C — Net Worth & Financial Composition. ❌ Dropped
  (2026-09-09).** Paused alongside Widget B on 2026-09-08, then
  explicitly dropped by the user on 2026-09-09 — not building it.
  Scope had been agreed but no code was ever written. Net worth in
  the center of a **single** ring (not separate asset/liability rings)
  whose segments are proportional to actual absolute values. Reuses
  the app's real, already-built asset-allocation buckets —
  `analytics.tsx`'s `ASSET_BUCKETS`: **Liquid (Savings/Wallet)**,
  **Deposits (FD/RD)**, **Invested** — plus a **Liabilities** segment
  for credit card debt, in the same ring. This deliberately does *not*
  use the original request's own example categories ("Property",
  "Loans") since neither exists as an account type in this app
  (confirmed against `db/schema.ts`'s account-type enum: savings,
  investment, deposit, wallet, credit_card) — inventing them would
  violate the request's own "don't invent categories that don't exist"
  rule. **This also fulfills the previously-planned, never-started
  backlog item "Widget 2 (Portfolio Rings & Allocation)"** (§5.11) —
  same feature (net worth gauge + asset allocation donut, miniaturized
  for a widget), so it supersedes that item rather than being built
  twice. Whole-portfolio, base-currency, no config screen, same as
  Widget B.
- **Android launcher shortcuts.** Long-pressing the app icon offers
  Expense / Income / Transfer as static shortcuts
  (`ShortcutManager`/`shortcuts.xml`), using the same deep-link scheme
  as the widgets above — an additional entry point, not a widget.
- **Responsive sizing is a hard requirement for all three new
  widgets** — content must reflow (not just scale) across the
  launcher's actual allocated width/height, using Glance's
  `LocalSize.current` inside `provideContent`, the same
  size-responsiveness pattern already proven fixing the existing
  widget's account-list layout (§5.11's `LazyColumn` fix). The
  triangular Widget A's shape itself is generated as a size-aware
  drawn bitmap (rounded-path `Canvas`/`Paint`), not a static image
  asset, so it resizes correctly too.
- **Implementation status:** see `backlog.md`'s In Progress section for
  the live build order and per-widget verification notes.

### 5.21 Funds ✅ Built & Verified

**New, started 2026-09-09. Replaces §5.17 Goals.**

A **Fund** is money you still own but have decided not to spend on
anything else, because it's earmarked for a specific future purpose —
a new laptop, a vacation, an annual insurance premium, a car down
payment, an emergency reserve. It's the flexible digital equivalent of
a recurring deposit, without the rigidity: contribute any amount, at
any time, or not at all.

The mental model is deliberately narrow: *"This is still my money. I
just don't want to spend it on anything else."*

**Funds are not accounts, and not budgets.** They sit as a logical
allocation layer *above* the existing accounting model. Earmarking
money creates no transfer, moves no balance, and changes no net worth:

```
HDFC Savings  ₹80,000        Net worth     ₹1,00,000   (unchanged)
SBI Savings   ₹20,000        Earmarked        ₹10,000
                             Unallocated      ₹90,000
```

A Fund also never restricts spending. If a ₹40,000 fund meets a
₹50,000 purchase, the expense is still recorded at the full ₹50,000 —
the fund contributes ₹40,000 and the rest visibly comes from
unallocated wealth.

**Why "Unallocated" and not "Available".** The word *available* already
carries three distinct meanings in this app — "₹X available this month"
on the Dashboard, "Balance available" on the account ring, and
"Available funds"/"Safe to spend" on Account Detail. A fourth would be
a real confusion risk. *Unallocated* pairs precisely with *Earmarked*
so the arithmetic reads itself. Note it is **unallocated net worth**,
not spendable cash — it still includes locked deposits and illiquid
investments, the same pre-existing liquidity blindness net worth
already has.

**Data model — derived, never stored.** This is the load-bearing
decision. A fund's balance comes from two sums:

```
allocated  = SUM(fund_allocations.amount_minor)      -- signed: + add, − release
spent      = SUM(linked expense transactions)        -- via transactions.fund_id
consumed   = min(allocated, spent)                   -- can't consume more than was there
funded     = allocated − consumed                    -- therefore never negative
overspent  = max(0, spent − allocated)               -- came from unallocated wealth
```

Storing a `funded` column instead would need write hooks on every
transaction create/update/delete path — including the bulk
`deleteFutureOccurrences` — and any future path that forgot one would
silently corrupt the figure. Deriving it means editing a fund-linked
expense from ₹40,000 to ₹35,000 returns ₹5,000 to the fund, and
deleting it returns the whole ₹40,000, **with no reconciliation code at
all**. This matches how every balance in this app already works
(`services/balance.ts`), and avoids the two-copies-of-the-truth class of
bug that has already bitten this codebase twice.

Both sums take an **`asOfDate` exclusive upper bound**, the same
convention as `getAccountBalanceMinor` — without it, paging the
Dashboard's month-nav would show a `range.end` net worth minus a
today-anchored Earmarked, arithmetic that lies.

**Tables:** `funds` (name, target amount, optional target date, icon,
colour, status, timestamps) and `fund_allocations` (signed amount, date,
optional note, cascade-deleted with its fund), plus a nullable
`transactions.fund_id` (`ON DELETE SET NULL`, only meaningful on
expenses). No `account_id` on a fund — the physical location of money
and its intended purpose are separate concepts. No stored `funded`, and
no "fully funded" flag: both are derived.

**Currency.** Fund amounts are **base-currency-only** integers, matching
`goals.targetAmountMinor` and `categories.monthlyBudgetMinor`. Earmarked
therefore needs no conversion, so a missing exchange rate can never
overstate Unallocated. A fund-linked expense in a foreign account does
convert, and a missing rate there understates spending — the
conservative direction — disclosed via `UnconvertedCurrenciesNote`.
*Known limitation, inherited not introduced:* changing base currency
re-labels stored base-currency integers without converting them, which
already affects goals and category budgets.

**Behaviours that need no implementation at all**, and are evidence the
model is right: transfers between accounts leave funds untouched
(net-worth-neutral, and a transfer can never carry a `fund_id`);
investment gains and losses move net worth and Unallocated but never a
fund's balance; income raises Unallocated and nothing auto-enters a
fund.

**Lifecycle.** Fully funded (`funded >= target`) is a badge, never an
auto-close. Overfunding is allowed and shown honestly. Lowering a target
below the funded amount releases nothing automatically — it just reads
as overfunded. Closing a fund writes an explicit balancing release, so
it reads ₹0 going forward, keeps its correct historical value when you
page back, and its linked expenses keep their links. Deletion is only
permitted for a fund with no allocations and no linked transactions,
mirroring `deleteAccount`'s existing guard, so historical reporting
never becomes inconsistent.

**Fund history** is a merged, date-sorted view of allocation rows and
linked transactions — **no duplicated financial records**; the
allocation table holds only entries that have no other home.

**Dashboard integration:** Earmarked and Unallocated join Assets/Debt in
the Position card (masked by the same net worth privacy toggle); a
dedicated **Funds card** shows the top 3 funds with progress bars and a
"View all" link, mirroring the old §5.8 Goals card's shape; and the
`/goal` shortcut tile becomes `/fund`.

**Explicitly deferred out of V1** at the user's request, to be taken up
one at a time in later phases: fund links on recurring expenses (so an
annual insurance premium can auto-link), refund/income linking, optional
contribution plans, and a dedicated move-between-funds action
(Release-then-Add already covers it). Also not building: automatic
allocation from income, splitting one expense across multiple funds,
pace projections or contribution streaks, per-fund currencies, funds on
the home-screen widget, and target-date notifications. Pace metrics in
particular are a deliberate omission — contributions are *intentionally*
irregular, so a trailing average would be meaningless, and nagging cuts
against the non-judgemental philosophy.

- **Implementation status:** see `backlog.md`'s In Progress section for
  the live build order and per-phase verification notes.

### 5.22 Version 3 — the Testers Community round ✅ Built & Verified

- **Origin (2026-09-11):** a paid Testers Community pass on the Play
  closed-testing build found **no crashes and no bugs** — every function
  worked as intended across their devices. The report
  (`project-docs/product/erebor_feedback (1).pdf`) is eight enhancement
  suggestions. Two — Google Sign-in and email/password accounts with
  sync — were **declined** the same day: they cut against §3/§4's
  local-first, no-server decision, which the Dropbox whole-file backup
  already serves for cross-device continuity. The other six are this
  section, planned together as **3.0.0** on branch `v3/tester-feedback`,
  with the user's own addition, §5.23's biometric lock, going in first
  because it is the only native change.
- **Decisions taken up front, with the user:** the walkthrough is
  first-visit hint cards on each main screen plus "Replay the intro" in
  Settings — no spotlight/coach-marks overlay; feedback is a `mailto:`
  to the address the privacy policy already publishes, with version and
  device prefilled and never any financial data; the chart work is a
  smoothed net-worth trend, an earmarked-funds marker on the asset
  allocation ring and a new cumulative-spend chart (this month vs last)
  — not an income-vs-spending bar chart; Dashboard customisation is
  hide/show + reorder with Net worth pinned, plus choosing which
  shortcuts appear.
- **Data:** four columns on `settings` in one migration, `0017` —
  `app_lock_enabled`, `last_seen_version`, and two JSON text columns,
  `dashboard_layout` and `hints_seen`, each read only through a
  sanitiser that tolerates null, garbage and unknown ids. No backfill:
  a null `last_seen_version` on an install that has already completed
  onboarding is exactly the "just upgraded to 3.0" case.
- **What already existed and is extended rather than duplicated:** the
  4-step first-run intro and the header's ⓘ replay of its how-to copy
  (§5.13/§5.19), the three-question Help & Support page, Analytics'
  hand-drawn SVG charts, and the Dashboard's five fixed cards.
- **Features, in build order after §5.23:**
  1. **Help & Support → FAQ + Send feedback** — closes §5.15.
  2. **What's new** — a bundled changelog, a Settings screen, and a
     one-time sheet on the first launch after an update.
  3. **Walkthrough** — first-visit hint cards on seven screens, a replay
     route that also re-arms the hints, and the header's duplicated
     how-to copy retired in favour of the shared module.
  4. **Dashboard customisation** — a Settings screen with per-card
     eye toggles and ▲/▼ ordering; the Dashboard renders cards from the
     saved order with every calculation left where it is.
  5. **Analytics** — monotone-cubic smoothing (not Catmull-Rom, which
     would invent dips between months), the earmarked inner arc with a
     legend row that agrees with the Dashboard for the same month, and
     the cumulative-spend chart with a today marker.
- **Verified on-device 2026-09-11**, all six features, on the user's
  phone against the rebuilt binary: the What's new sheet fired once on
  the upgrade path and stayed dismissed after a restart; every hint
  card showed once and *Replay the intro* brought them all back; the
  Dashboard honoured hide/reorder/shortcut choices across a restart
  with Net worth immovable; the earmarked arc read 6% of assets
  (₹72,000 of ₹12.4L) matching the Dashboard; the cumulative-spend
  line stopped at day 11 with last month dashed behind it; Send
  feedback opened Gmail with only version and device in the body. The
  trend line has two months of data so far, so the smoothing has
  nothing to bend yet — the unit test is what proves it. **Shipped as
  3.0.0** — closed-testing update 7; see `closed-testing-guide.md`.
- **Adding a release now has one extra step:** an entry in
  `constants/changelog.ts` whose `version` matches `app.json`, or the
  What's new sheet won't fire for it.

### 5.23 Biometric App Lock ✅ Built & Verified

- **Added by the user 2026-09-11** alongside §5.22. This is the
  "PIN/passcode lock" §4 always anticipated — a device lock on local
  data, **not a login**, so it doesn't reintroduce the account model
  the testers suggested and the user declined.
- **Dependency:** `expo-local-authentication` (`~57.0.2`), the only new
  native module in 3.0 — hence a native rebuild, and hence it goes in
  first so every later phase tests on a binary that already has it.
  Its config plugin adds `USE_BIOMETRIC`/`USE_FINGERPRINT`.
- **Model:** nothing is stored by the app — no secret, no hash. The OS
  `BiometricPrompt` answers "is this the device owner?" and the root
  layout gates on the answer. `disableDeviceFallback` is left false so
  the device PIN/pattern is accepted when biometrics fail (a wet finger
  must not lock someone out of their finances) — on Android the module
  then requests `BIOMETRIC_WEAK | DEVICE_CREDENTIAL`, which is also why
  no custom cancel label is passed: the prompt ignores it whenever
  device credentials are allowed (verified in the module's Kotlin, not
  just the docs, which list the option as iOS-only).
- **Where it lives:** Settings → Privacy & Security → "Unlock with
  biometrics". Turning it on runs one prompt first and only persists on
  success, so it can never be enabled into a lock-out; with nothing
  enrolled the toggle is disabled with a "set up fingerprint or face
  unlock in your phone's settings first" line.
- **The gate** (`hooks/useAppLock.ts`, `components/LockScreen.tsx`,
  `app/_layout.tsx`): locked on cold start whenever enabled, re-locked
  when the app returns from the background after a fixed **30-second
  grace** (switching to the mail app to send feedback and back must not
  re-prompt). The lock screen renders *instead of* the navigator, not
  over it, so nothing underneath renders or can be captured; widget
  Quick Add and launcher shortcuts deep-link through the root layout,
  so they open after the unlock. `locked` starts true — "locked until
  proven otherwise" — because settings load asynchronously and an
  effect would paint one unlocked frame first; the undefined→true
  transition on a cold start keeps it locked, while false→true (the
  user just switched it on, so they are demonstrably inside the app)
  does not.
- **Decided:** the Accounts home-screen widget keeps showing balances
  while the app is locked — the home screen is already behind the
  phone's own lock — and the FAQ says so. No app-defined PIN, no
  per-screen locks, no timeout setting.
- **Tests:** the re-lock decision is a pure function (`shouldRelock`)
  with five cases; the native prompt itself is verified on-device.
- **Verified on-device 2026-09-11**: enabling prompts first and
  persists only on success; cold start locks and a fingerprint unlocks;
  cancelling to the phone PIN unlocks; 10 s away → no prompt, >30 s
  away → prompt; the widget's Expense pill from a locked state unlocks
  straight into the add screen with the account preselected; toggling
  off ends the prompts. Shipped in 3.0.0.

### 5.24 Erebor V4 — Calm UI/UX Redesign ✅ Built & Verified

**Started 2026-10-05**, on branch `redesign/v4`, shipping as one release
(**4.0.0**). The goal is a calm, premium, easy-to-scan app: "at a glance
first, details when I ask for them." This is a presentation and
information-hierarchy redesign. **Financial truth is preserved:** no
change to balances, transfers, recurrence, funds, currency conversion,
schema or backup/restore. Any calculation issue found along the way is
flagged separately, not silently fixed.

**Decisions (user questionnaire, 2026-10-05):**
- **Octet blue** primary `#0D51FB` on Black Metal/Umbra/Jet Black neutrals
  (user-supplied palette, 2026-10-05, after trying indigo and navy); Dark uses
  `#5C8DFF` for blue text, `#0D51FB` for fills. Replaces the neon-cyan
  dark / saturated-purple light pair. `DESIGN.md` §3–§4 rewritten.
- `react-native-paper` may be added, scoped to specific controls
  (search bar, menus, chips) and themed from `theme/palette.ts`.
  NativeWind stays the styling system.
- Dashboard: always the current month (no month arrows); shortcut tiles
  removed; customisation (§5.22) **kept** for the remaining sections. Adds
  **net worth change this month** and **spending vs last month**, both
  derived from existing calculations.
- Accounts list keeps its month arrows; grouped by account type.
- Transactions: grouped by date, filters move into a sheet, **search**,
  **Income/Expense** type filter values, row icons replaced by tap = edit /
  long-press = Duplicate / Delete.
- Base-currency picker moves to Settings; the global header shrinks to
  contextual actions.
- Analytics custom date range: ⏸️ deferred at 4.0.0 — **built and verified
  on the emulator 2026-10-08** (see below); shipped in 4.1.0 (vc25), live in Production 2026-10-08.
- Home-screen widgets rethemed in this release (native change, so 4.0.0
  goes to Internal testing first).

**Added 2026-10-07 (user request, backlog):** a save confirmation after adding a
transaction — `components/SaveConfirmation.tsx` banner with Account /
Transactions shortcuts; a system toast on the widget cold-start path.
Analytics also shows a month that hasn't started as "Scheduled" rather than
as spending.

**Added 2026-10-08 — Analytics custom date range.** A calendar action in the
Analytics header swaps the month arrows for From / To fields (inclusive, no
later than today; moving one past the other drags it along; × returns to
months). Every figure is the month calculation over the picked range:
spending from `getPeriodTotals`, net worth at the range's end and its change
from the balances at its start (the month's carry-forward rule), categories
and the cumulative chart over the same rows. The comparison is with the
equally long stretch just before ("48% more than the 38 days before";
`customRanges` / `cumulativeRangeSpend`, 4 tests). The net worth trend runs up
to the month the range ends in. Also fixed: a Wallet / Cash account's default
icon (`wallet`) had no icon-map entry and showed "…".

**Flagged, not changed:** Dashboard *Debt* counts only negative
credit-card balances and *Assets* only positive balances, so an
overdrawn savings or wallet account appears in neither tile. Also flagged (code review, 2026-10-06): the Dashboard's "↑ X this month" is net worth at month end minus at month start, so an opening balance dated this month, or a recurring row already materialised for later this month (e.g. the 28th's salary on the 5th), counts as this month's change — consistent with the existing net worth and income cutoffs, left as is.

**Phases:**
1. ✅ Verified on-device (Pixel 10, Light + Dark) 2026-10-05 — semantic colour
   tokens for Light and Dark (adds `warning`, `on-accent`, `chart1–3`;
   attention items use `warning` instead of `transfer`). Removes the brand
   gradient, glows, card and nav shadows, and the `expo-linear-gradient`
   dependency.
2. ✅ Verified on-device 2026-10-05 — Shell. The "+" opens an Add transaction
   sheet (Expense / Income / Transfer) into the unchanged form via `?type=`.
   The four-control global header is replaced by `ScreenHeader`: a title plus
   contextual actions (Settings on Dashboard, New account on Accounts, Calendar
   on Transactions); browse screens get a back arrow and a title. Base
   currency is changed only in Settings → Default Currency, and the old info
   sheet's content is Settings → Help & Support → Replay the intro.
3. ✅ Verified on-device 2026-10-05 — Dashboard. Four sections with dividers,
   no cards: Net worth (+ change this month) → new `/net-worth` detail screen
   holding Assets/Debt/Earmarked/Unallocated and the month breakdown;
   current month Income/Spending with a like-for-like % (first N days vs the
   same days of last month) → Analytics; up to three
   funds; Needs attention as one summary row per kind. Month arrows and
   shortcut tiles removed; Funds/Commitments/Categories/Tags gained a Settings
   → Manage group. Figures moved verbatim into `hooks/useMonthPosition.ts`
   and checked against the pre-change Dashboard on-device (income, spending
   and available-this-month identical).
4. ✅ Verified on-device 2026-10-05 — Transactions. Search (react-native-paper
   Searchbar, themed from palette.ts via theme/paper.ts) over notes, categories,
   accounts and amounts; every filter in a sheet behind Filter (dot + removable
   chips show what's applied), type filter gains Income/Expense; list grouped by
   day. Rows everywhere lead with the note, spending amounts are neutral, and
   the three row icons became tap = edit / long-press = Edit · Duplicate ·
   Delete. Filtering, totals and future-hiding rules unchanged.
5. ✅ Verified on-device 2026-10-05 — Accounts. A plain list grouped Cash & bank /
   Credit cards / Deposits / Investments: icon, name, type, balance (foreign
   accounts show the ≈ base figure underneath). Month arrows kept; the
   per-row income/expense/transfer strip moved to Account Detail only.
6. ✅ Verified on-device 2026-10-05 — Analytics. Three divider-separated answers:
   spending (total + a one-line like-for-like insight, then the existing
   cumulative chart, now in the accent colour), where the money went (top 5
   categories with a share-of-total line, "Show all", income toggle), and net
   worth (figure + change, masked with the Dashboard eye, then the trend). Asset
   allocation moved to the Net worth screen; its slices sum to Assets on-device.
7. ✅ Verified on-device 2026-10-05 — Secondary screens (Account Detail rows,
   Funds/Commitments/Categories flattened, quieter first-visit tips; Full history
   now filters by account) and the Accounts widget + its setup screen rethemed,
   with a new generic (no personal data) widget-picker preview.
   Performance: one shared settings query, list-level row data, batched
   lists, memoised synchronous reads — verified live updates on-device.
8. ✅ Accessibility: roles/states on controls, no text under 12px. (A very
   large system-font pass on the user's own phone is still worth doing.)
9. ✅ Regression: independent code review (approve with notes; all findings fixed, Full-history repeat bug reproduced and verified fixed) and test review (conditional go; added likeForLikeRanges + net-worth-change tests, 142 tests pass). Shipped: vc24 → Internal testing (verified on the user's Pixel 10) → Production 2026-10-07.

### 5.27 Balance reconciliation ✅ Built & Verified

**Requested 2026-11-29** (Obsidian usage observations; requirements
settled by questionnaire the same day). The app's balance can drift from
the bank's — a missed entry, a fee, interest. Reconciling corrects it.

- **What it writes.** The user types the real balance at the end of a
  chosen day (today by default, any past day, never a future one, never
  before the account's first entry or creation). The app compares it with
  `getAccountBalanceMinor` cut off at the start of the next day — so
  entries dated later in the month are excluded and listed as a note —
  and writes the difference as a **normal income (real is higher) or
  expense (real is lower)** under the **"Adjusting"** category, found by
  name and kind or created. Adjustments therefore count in every report,
  budget, export and widget like any other entry; this was the user's
  explicit choice over a reports-neutral adjustment type. A downward
  adjustment uses Budget Mode's cap and counts as "an expense today" for
  the expense reminder. Note "Balance reconciliation" unless the user
  types one. Today's adjustment is stamped now; a past day's at noon.
- **Credit cards** are entered as the amount owed, with a "card is in
  credit" switch.
- **Matching balances** write no transaction; the check is still recorded.
- **Batch.** Opened from an account (`/reconcile?accountId=`) it shows that
  account; from the Accounts tab header or Settings → Manage it lists all
  accounts, and blank rows are skipped. The save is one database
  transaction that re-reads every balance, so it writes all rows or none.
- **History** (`reconciliations` table, migration `0021`): date, actual,
  app balance at the time, link to the adjustment and a snapshot of it
  (type, amount, date). Flags are derived at read time, never stored:
  *adjustment edited* (amount, type, account or date differ from the
  snapshot — a note or category change doesn't count), *adjustment
  deleted* (`transaction_id` set null by the FK), and *balance for that day
  changed since, by X* (only on the newest check for each day). The
  adjustment stays an ordinary, editable, deletable transaction. Deleting
  the account deletes its history (cascade). The account screen shows
  "Last reconciled …" linking to History.
- **Reminder**, off by default (Settings → Notifications): the last day or
  1–4 days before it (default the second-last day), at a chosen time. Date
  triggers fire once, so the next three months are scheduled under fixed
  ids and re-derived on app open, after a save and on a setting change;
  today's is skipped once every account has a check made today.
- **Unchanged:** `services/balance.ts`, the widgets' native code, Safe to
  Spend, backup/restore (the new table rides along in `VACUUM INTO`).
- **Verified 2026-11-29 on the Pixel_10 emulator** over fictional data
  rolled back to migration 0020, so 0021 ran on populated tables: single
  and all-accounts reconcile (blank row skipped, match recorded with no
  transaction, card owed), later-dated rent excluded and noted, past-day
  picker capped at today, Adjusting created once and reused, edit of an
  adjustment flagged with "changed since, by +₹181", reminder scheduling
  three months ahead with today skipped once all accounts were done, and
  cancelled when switched off. Code review: approve, two low findings fixed
  (no DB write during render; "last reconciled" reads one row). Test
  review: two missing tests added (recurring materialization before the
  read; account delete after an adjustment was deleted).
- Code: `services/reconciliation.ts` (20 tests in
  `__tests__/reconciliation.test.ts`), `db/actions/reconciliations.ts`,
  `db/queries/reconciliations.ts`, `app/reconcile/index.tsx`,
  `app/reconcile/history/[id].tsx`, `services/notifications.ts`.

### 5.28 Dashboard totals, shortcuts and two widgets ✅ Built & Verified

**Requested 2026-11-29** (Obsidian usage observations; requirements
settled by questionnaire the same day).

- **Spendable balance** (Dashboard section `spendable`). The month-end
  balances (`useMonthPosition`'s `accountBalanceAsOf`, the account screens'
  figure) of the accounts that count, added up in base currency.
  Savings, wallet, deposit and investment accounts can be ticked;
  savings and wallet count by default; credit cards never count.
  `accounts.spendable_enabled` (migration `0022`, null = default by type)
  is set from "Choose accounts" on the card (a sheet; each switch writes
  at once) or the widget's Customise screen. Negative balances reduce the
  total. A foreign currency with no cached rate adds nothing and is
  flagged. Funds are ignored. Tap the total to list the accounts.
  Separate from Safe to Spend, which is unchanged.
- **Credit cards** (section `creditCards`). Every credit card account:
  total owed as the headline (a card in credit owes 0, as in Net worth's
  debt), then available of limit, a usage bar and %. Usage is owed on
  cards that have a limit over those limits, so it can pass 100% (the
  bar turns red); available is floored at 0 per card and an over-limit
  card says so. A card with no limit counts in owed only. Tap for the
  cards. Short message when there are none.
- **Shortcuts** (section `quickLinks`) bring back the tiles 4.0.0 removed
  (§5.24): Funds, Commitments, Categories, Tags, Reconcile, Calendar, Net
  worth, Export & Statements, Backup (opens Settings), all on by default.
  Customise Dashboard switches each tile (`hiddenTiles` in the saved
  layout, so tiles added later start visible); with every tile off the
  section is hidden. New ids and key, so pre-V4 `shortcuts` data stays
  ignored.
- **Layout.** Default order: Net worth, Spendable, Credit cards, Safe to
  Spend, This month, Funds, Needs attention, Shortcuts. A saved layout
  missing a section gets it inserted after its default predecessor, and
  Shortcuts last, so a 5.1 layout gains the two balance cards under Net
  worth without its own order changing.
- **Widgets** "Erebor Spendable balance" and "Erebor Credit Owed":
  total, with a row per account when the widget is tall enough; tap opens
  the app, "+" opens a new expense, long-press → Customise sets opacity
  (Spendable also ticks accounts, writing the same column as the card).
  The Customise screen is now one shared `AccountTicksConfigActivity`
  with three subclasses (Safe to Spend's behaviour unchanged). Native
  readers in `WidgetSqliteReader.kt` mirror `services/dashboardTotals.ts`
  and return null (widget says "Open Erebor to load") until the app has
  run migration `0022`. All three balance widgets refresh on the same
  writes.
- **Widget sizing and list** (revised 2026-11-30 after the owner's Pixel
  check of vc35: at the same size as Safe to Spend, Spendable showed one
  row + "+2 more" because the whole-row estimate was conservative, and
  couldn't be swiped). Safe to Spend, Spendable balance and Credit Owed now
  share one layout (`TotalsGlanceWidgets.kt`; `SafeToSpendGlanceWidget.kt`
  folded in, class names unchanged so placed widgets keep working). From
  `LocalSize` with `SizeMode.Exact`: under 130dp tall, header + figure
  only; otherwise + caption and the accounts as a swipeable `LazyColumn`
  (owner's choice, matching how Safe to Spend always worked), no "+N
  more". Under 200dp wide: short title ("Safe to spend", "Spendable") and
  a 22sp figure; Safe to Spend gained this (its 28sp figure used to be cut
  off at 2 columns). Everything under the header is centred, so a widget
  taller than its rows splits the spare space instead of leaving a void at
  the bottom. Over-limit cards: red amount on the row and "N card(s) over
  limit" in the caption (on the name it was cut off: "Old Card ·…").
- **Down to 1x1 (owner, 2026-11-30, after the Pixel showed the old Safe to
  Spend figure cut in half at 1 row).** `minResizeWidth/Height` 40dp on
  all three. Under 120dp wide: short label ("Safe/day", "Spendable",
  "Credit Owed") and the amount via `formatMoneyCompact` (whole units;
  ₹12,767 · ₹1.3L · ₹2.1Cr, other currencies K/M/B), centred; the "+"
  joins at 130dp+ tall (1x2 and up). Every figure's size is fitted to the
  width (`fitSp`, ≤28sp) so no size clips it. Verified on the emulator at
  1x1 (Safe/day ₹1.3L, Credit Owed ₹1L), 1x2 and 2x1.
- **Name.** The credit widget is "Credit Owed" (owner, 2026-11-30): widget
  title, picker label "Erebor Credit Owed", preview and Customise screen.
  The Dashboard card stays "Credit cards".
- **Picker previews** are `android:previewLayout` RemoteViews mocks, like
  Safe to Spend's. RemoteViews refuse `Space`/`View`: one `<Space>` turned
  both tiles into a grey "Couldn't add widget" box on the emulator, so the
  previews use margins only. Safe to Spend's preview had its rows on one
  squeezed line; now stacked like the widget (2026-11-30).
- **Speed and size (2026-11-30, from an audit the owner asked for).**
  Migration `0023` replaces `transactions(account_id)` with
  `(account_id, date)` and adds `(to_account_id, date)`: the incoming-
  transfer half of every balance (`services/balance.ts`, widget reader)
  was a full table scan per account; both sums are now index range scans
  (`__tests__/balanceIndexes.test.ts` checks the query plans). Fonts
  imported per weight (the package roots required all 25 files; 7 are
  used), about 5 MB off the app. Transactions: id maps instead of array
  scans per row, filtering/totals/grouping memoised, search deferred
  (`useDeferredValue`), rows `memo`ised. Deferred to a later release: the
  Dashboard's per-account queries after every save (rewrite as grouped
  SQL, needs careful testing of financial figures).
- **Verified 2026-11-29 on the Pixel_10 emulator** over fictional data at
  migration 0018, so 0019–0022 ran on populated tables: a saved 5.1-style
  layout gained the two cards under Net worth with its order kept and
  Shortcuts last; Spendable ₹1,32,040 and cards owed ₹1,00,290.64,
  available ₹7,22,886.75 of ₹8,13,177.40, 12% hand-checked (in-credit card
  0, over-limit card flagged and floored, USD card converted); Choose
  accounts toggled the FD in and out live; Safe to Spend unchanged; all nine
  tiles render. Widget picker shows both previews; both widgets placed,
  refreshed after in-app writes, Spendable Customise ticked the FD and set
  66% opacity; resized short, narrow, tall and default with no clipped
  rows; "+" opens New Transaction. Code review: approve, notes taken
  (switch snap-back, empty-Shortcuts note, over-limit text on the widget).
  Test review: go for Internal testing, no must-add tests.
- **Unchanged:** `services/balance.ts`, Net worth, Safe to Spend, the
  Accounts and Quick Add widgets, backup/restore.
- Code: `services/dashboardTotals.ts` (tests in
  `__tests__/dashboardTotals.test.ts`), `components/DashboardTotals.tsx`,
  `constants/dashboardCards.ts` (tests in `__tests__/dashboardLayout.test.ts`),
  `app/(tabs)/index.tsx`, `app/settings/dashboard.tsx`,
  `modules/widget-bridge/android/.../TotalsGlanceWidgets.kt`,
  `WidgetCustomiseActivities.kt`.

### 5.29 Manual recurring payments, Safe to Spend controls, widget refresh and keypad fixes 🚧 In Progress

From the owner's usage observations of 2026-12-01/02 (Obsidian note). Release
5.3.0 (vc40); one migration (`0024`); Internal testing first. Built with
`eas build --auto-submit` (first release uploaded automatically).
Reviews: code review approve with notes (time-of-day start date and
lookback mismatch fixed); test review conditional go (upgrade-from-0023,
skip filter and month-end tests added). 228 tests. Not exercised on the
emulator: the Safe to Spend Choose accounts sheet (copy of Spendable's) and
the cold-start widget keypad path (the dev launcher intercepts the link).

**A. Manual mode for recurring payments** (decided 2026-12-02)
- Settings: "Record recurring payments: Automatically / I confirm each one"
  (`settings.recurring_manual_global`, default Automatic). Each commitment
  has Follow global / Automatic / Manual (`recurring_rules.manual_override`,
  null = follow global). Existing installs behave exactly as today.
- A manual rule's due occurrences are not materialised. They are *pending*
  (a pure `pendingOccurrences`, lookback 12 months), shown in the Commitments
  tab with **Mark paid** (one tap, planned amount and date, then an Edit
  link) and **Skip this one**, and as one Dashboard "Needs attention" row,
  "N payments to confirm", linking to Commitments. No notification.
- Skips live in a new `recurring_skips` table (rule id + occurrence date,
  cascade on rule delete). `markPaid` is transactional and idempotent
  (unique rule+date); `deleteSingleOccurrence` also records a skip.
- Switching Manual to Automatic records the backlog as paid on their due
  dates (warning first: "N pending payments will be recorded"); skipped
  stay skipped. Switching to Manual removes the not-yet-due, unedited rows
  the app generated automatically (warning first); recorded and edited rows
  stay. Creating a recurring payment in manual mode records the occurrence
  being entered; later ones ask.
- Pending items are not transactions, so no balance, net worth, Safe to
  Spend or widget figure counts them until marked paid (documented; Safe to
  Spend deducting pending is a possible later change). The Dashboard's
  "due this week" also lists manual items due in the window.

**B. Safe to Spend card.** A chevron like the other sections, collapsed by
default (total stays visible), and a "Choose accounts" link opening a sheet
like Spendable's, writing the same per-account setting ("Count toward Safe
to Spend") the account screen and widget already use.

**C. Widget refresh bug.** `createRecurringSeries`, `editSingleOccurrence`,
`editFutureOccurrences`, `deleteSingleOccurrence` and
`deleteFutureOccurrences` never called `refreshAccountsWidget()`, so the
widgets stayed stale after a recurring edit (Pixel, 2026-12-02: Spendable
₹37,340.29 vs ₹22,340.29 in the app). Fixed after each commit, plus after
exchange-rate and base-currency changes.

**D. Keypad glitch from the widget "+".** On a cold start the 5.2.0
slide-in animation could stall, leaving the keypad low and a blank gap
above it (the screen root had no dark background). The slide is removed (the
keypad appears in place) and New/Edit Transaction roots get the app
background. Verify with a cold-start deep link.

## 6. Explicitly out of scope for v1

(Move these up if you want them sooner — just say so.)

- ~~Dark mode / theme customization~~ — **moved in-scope 2026-08-11,
  see §5.12.** Struck rather than deleted so the history of the
  decision stays visible.
- Passcode/biometric lock
- Reminders/notifications
- Reports/charts beyond the monthly summary and pie charts

**Note:** Dropbox backup/restore is core v1 infrastructure here, not an
add-on — see section 3.

## 7. Open questions / things to decide

- [x] ~~Monetization: how should the Claude-powered features (§5.7) be
      sold~~ — **moot, 2026-08-28.** §5.7 was dropped entirely
      2026-08-20; there's no Claude feature left to price or host a
      proxy for. One-time purchase for the core app is still the
      confirmed direction (see §9 Monetization).
- [ ] **Which cloud backup providers beyond Dropbox, if any, and in what
      order?** (Google Drive, iCloud)
- [x] **App Store / Play Store submission specifics** — Play Store side
      tracked in detail in §9 (Play Store Launch Readiness). iOS/App
      Store equivalent **deliberately deferred 2026-08-28** — Android
      ships first, iOS is a follow-up phase (see §2 Platform); not
      scoped out further until that phase starts.
- [ ] (Add your own notes here)

---

## 8. Build Progress

_Last updated: 2026-11-29. Maintained per CLAUDE.md's Idea Backlog
Protocol. **The Status Dashboard at the top of this file is the
authoritative, currently-accurate per-feature status** — check that
first. This section is a short narrative history; day-to-day
what-shipped-when detail lives in `backlog.md`'s Triaged/Done sections,
not duplicated here._

**History, briefly:** the app was first built as a simpler v1 (core
offline ledger — accounts, transactions, categories, tags, a basic
dashboard). Comparing against the real web app repo
(github.com/jsphemil/claude-spending-tracker — see
[[project-repo-source-of-truth]]) then showed the gap to full
logic+design parity was much bigger than originally scoped, so the plan
was redone as 13 phases (see `C:\Users\jsphe\.claude\plans\idempotent-kindling-quilt.md`
for the full phase-by-phase plan). Phases 1-12 are code-complete;
several have cleared on-device verification (marked ✅ in the Status
Dashboard). Phase 13 (final audit) finished 2026-08-28.

### Tech stack in use

Expo SDK 57, TypeScript, Expo Router, NativeWind (Tailwind v3 line —
pinned below NativeWind's Tailwind v4 support), Drizzle ORM 0.45 +
expo-sqlite (`PRAGMA foreign_keys = ON` explicitly enabled — SQLite
defaults it off, which would otherwise silently no-op every
`onDelete: restrict/cascade/set null` rule in the schema), Zustand not
yet needed (no cross-screen UI state has required it so far), Jest +
ts-jest + better-sqlite3 for the service-layer test suite. All
monetary amounts are stored as integers in the currency's smallest
unit (paise/fils/cents), not floats, to avoid rounding drift.

**Notable environment finding:** Expo Go on the Play/App Store is
capped at SDK 54 and no longer tracks new SDKs at all (per Expo's own
May 2026 changelog) — this project is on SDK 57, so it requires an EAS
development build (or a local `expo run:android`/`expo run:ios` build)
rather than plain Expo Go. This also means the app can no longer be
previewed in a browser: real `expo-sqlite` storage needs
`SharedArrayBuffer` on web, which requires cross-origin-isolation
headers the dev server doesn't send — consistent with the spec's
mobile-only scope, but worth knowing if browser preview is ever
attempted again.

### Next priorities

Nothing is planned. The app has been live on Google Play since
2026-10-02 (currently 5.0.4, versionCode 32). New work comes from the
backlog Inbox and the Obsidian usage-observations note. The only open
verification items are under the Status Dashboard's "Remaining known
gaps".

## 9. Play Store Launch Readiness

_Last updated: 2026-11-29. Tracked separately from the Status Dashboard
above since these are Play Console/submission requirements, not app
features — reviewed against Google's Play Store requirements
2026-08-12, code re-reviewed end-to-end 2026-08-29. Re-check the
"Privacy & data" items every time a feature that talks to the network
or a third party lands (Dropbox backup, Claude smart features,
analytics, IAP)._

### Technical / build
- [x] Production build outputs a signed `.aab`, not `.apk` —
      `eas.json`'s `production` profile has no `buildType` override
      (only `development`/`preview` force `apk`, correctly, for
      internal test installs).
- [x] Play App Signing — default behavior for EAS-managed builds,
      nothing in the repo opts out of it.
- [x] Minimal, justified permissions — no `expo-location`/
      `expo-camera`/`expo-notifications`/`expo-media-library` in
      `package.json`, no explicit `android.permissions` block in
      `app.json`. `AndroidManifest.xml`'s `SYSTEM_ALERT_WINDOW` entry
      traced to `react-native`'s own `debug`-variant manifest
      (`ReactAndroid/src/debug/AndroidManifest.xml`) — merged into
      debug builds only, absent from release/AAB.
- [x] Target/compile SDK — confirmed via `react-native@0.86.3`'s
      bundled version catalog (`node_modules/react-native/gradle/libs.versions.toml`):
      `targetSdk = 36`, `compileSdk = 36`, `minSdk = 24`, satisfying
      Play's current minimum (targetSdk 35). Not independently
      verifiable whether any vendored `.so` is 16KB-page-aligned from
      source — still worth a glance at the next EAS build log.
- [x] **Dependency drift fixed 2026-08-29** — `npx expo-doctor` was
      20/21 (patch-version mismatches on `expo`, `expo-constants`,
      `expo-dev-client`, `expo-file-system`, `expo-font`,
      `expo-router`, `expo-sharing`, `expo-sqlite`, `react-native`
      against what SDK 57.0.18 expects). Ran `npx expo install --fix`;
      now 21/21. `npx tsc --noEmit` and `npx jest` (53 tests) stay
      clean after the bump.
- [x] **Splash screen white-flash on cold launch fixed 2026-08-29** —
      root cause: `app.json` had no splash config at all (defaulted to
      white) and `userInterfaceStyle` was `"light"` on a dark-only app.
      Fixed via the `expo-splash-screen` config plugin
      (`backgroundColor: "#0c1120"`, using the real app icon) plus
      `userInterfaceStyle: "dark"` + `expo-system-ui` (required for
      that setting to take effect on Android). Confirmed via live SDK
      57 docs that the legacy top-level `"splash"` key no longer
      exists.
- [x] **Fresh production AAB built 2026-08-29** (versionCode 3,
      auto-incremented from 2), including all of today's fixes above —
      splash/theme config, in-app privacy policy link, and the
      dependency-alignment bump: `eas build --platform android --profile production`
      https://expo.dev/artifacts/eas/i2-lEOzak6-uE2IZ69iaMY3j2z-gQZd5iyUlQwEBSlw.aab
      (build logs: https://expo.dev/accounts/jsphemil/projects/spending-tracker-mobile/builds/c175a84b-51a0-4d78-87ec-066e8880b362).
      Signed with the existing EAS-managed remote keystore (Build
      Credentials `uwbFl8AYVm`) — confirms release builds never touch
      the local debug keystore.
- [x] **R8/ProGuard code shrinking enabled for release builds —
      shipped 2026-09-05**, versionCode 13, versionName 2.0.1. Required
      fixing an unrelated local build-environment problem first:
      `./gradlew :app:assembleRelease` had never been run on this
      Windows machine before, and failed during
      `react-native-reanimated`'s native CMake build ("manifest
      'build.ninja' still dirty after 100 tries") because the Android
      SDK's bundled `ninja` (1.10.2) mishandles the longer file paths a
      release build produces — fixed locally (not a code change) by
      replacing it with ninja 1.13.2, per reanimated's own Windows
      build guide. Verified R8 actually ran (`mapping.txt`/`usage.txt`
      present, not just a successful build), then tested on-device as
      an upgrade install against the three reflection-exposed surfaces
      (Dropbox connect/backup/restore, home screen widget,
      notifications) — all passed, no keep rules needed. See
      `closed-testing-guide.md` for the full record.

### Legal
- [x] **License decided 2026-08-28: All Rights Reserved / proprietary**
      (`LICENSE`), copyright held by Melior Developments by EJE —
      replaces the leftover Expo-template MIT license, correctly
      reflecting this as a closed-source commercial product.

### Store listing
- [x] **App icon — done 2026-08-28.** Designed in Claude Design (dark
      glassy-neon mountain-peak glyph on the brand gradient, per
      `store-assets-guide.md`), exported text-free after an initial
      version with a wordmark was rejected for illegibility at small
      sizes. Play Store listing icon at `project-docs/store/assets/icon-512.png`
      (512×512, RGBA PNG). Also regenerated the in-app icon set from
      it: `assets/icon.png` (1024×1024, iOS/general), Android adaptive
      icon layers (`assets/android-icon-foreground.png`,
      `-background.png` — the brand gradient recreated at full bleed,
      `-monochrome.png` — a white silhouette for Android 13+ themed
      icons), and `assets/favicon.png`. The glyph was rescaled/
      recentered programmatically to fit Android's adaptive-icon safe
      zone (verified via a circle-mask composite preview — no
      clipping). `app.json`'s `adaptiveIcon.backgroundColor` updated
      to `#4c7dff` to match. Native rebuild done same day — new icon
      confirmed live on the user's device.
- [x] **Feature graphic — done 2026-08-28.** `project-docs/store/assets/feature-graphic.png`
      (1024×500, RGB, no alpha). First draft used an unrelated orange
      dot-pyramid mark that didn't match the real app icon — caught in
      review, regenerated in Claude Design using the actual icon file
      as reference; now uses the same chevron glyph and brand
      gradient as `assets/icon.png`.
- [x] **Screenshots (V1 UI) — done 2026-08-28, now stale — see V4 set below.**
      7 phone screenshots at `project-docs/store/assets/screenshots/`
      (1080×2340, RGB, no alpha), covering Dashboard (net worth, asset
      allocation, accounts card), Accounts, Transactions, Categories,
      and Profile — each a real screenshot in a device frame with a
      marketing caption, per `store-assets-guide.md`. Two review
      rounds caught real defects before these shipped: (1) the first
      batch had a systemic double-exposure/ghosting artifact on every
      image (unrelated content bleeding through near the tab bar) —
      regenerated; (1a) that same first batch leaked the user's **real
      personal Dropbox email** in the Profile screenshot's ghosted
      layer — fixed by both removing the ghosting and anonymizing the
      shown email to `you@example.com`; (2) two of the regenerated
      screenshots (allocation legend, account list) had text wrapping
      and overlapping the line below it — fixed with a targeted
      spacing prompt, verified clean on the third pass. This set shows
      the pre-V2 6-tab nav and is no longer the live listing.
- [x] ~~**Screenshots (V2 UI), built 2026-09-04**~~ — superseded by the
      V4 set in `project-docs/store/assets/screenshots-v4/`, uploaded to
      the Play listing 2026-10-08.
- [x] Title (≤30 chars) / short description (≤80 chars) / full
      description (≤4,000 chars) — **drafted 2026-08-28**, see
      `store-listing.md`. Product name decided 2026-08-28: **Erebor
      Wealth Management** — `app.json`'s `name` updated to match;
      `slug`/`scheme`/Android package/iOS bundle identifier stay as
      the original technical project name (internal identifiers, not
      user-facing).
- [x] Content Rating questionnaire — completed in Play Console before
      production release (2026-10-02).
- [x] Target Audience declaration — completed in Play Console before
      production release (2026-10-02).

### Privacy & data
- [x] **Privacy policy hosted at a public URL — live 2026-08-28:**
      https://meliordevelopments.github.io/erebor-wealth-management-pp/
      Hosted via GitHub Pages from a dedicated public repo
      (`meliordevelopments/erebor-wealth-management-pp`), not a raw
      `github.com/.../blob/main/*.md` link, per the 2026-08-12
      decision — keeps the main app repo private. Content
      (`privacy-policy.md`) covers the Frankfurter currency API and
      the Dropbox backup section (App-folder-scoped access, on-device
      secure token storage, never seeing backup content), and lists
      meliordevelopments@gmail.com as the contact email.
- [x] **In-app link added 2026-08-29** — Profile screen footer now
      links to the hosted policy above and shows the app version
      (`app/(tabs)/profile.tsx`), so the policy isn't reachable only
      from the Play Store listing page.
- [x] **Data Safety form** — submitted in Play Console before production
      release (2026-10-02). Re-check it whenever a feature adds network or
      third-party data flows.

### Monetization
- [x] **Final, 2026-10-02: the app is free, permanently.** Erebor
      shipped to Google Play on 2026-10-02 as a free listing and the
      user has decided it stays that way — "this app is going to be
      free forever." This closes monetization as a topic: no price, no
      in-app purchases, no subscriptions, no payments profile, no
      Merchant KYC. The Play rule that a free listing cannot later be
      converted to a paid one is therefore not a constraint to work
      around; it simply matches the decision. The earlier paid-app
      reasoning below is kept as a record of how the decision was
      reached, not as a plan.
- [x] ~~**Resolved 2026-08-28: simple paid app, no in-app purchases.**~~
      *(Superseded 2026-10-02 — free forever, see above.)*
      Now that §5.7 (Smart Features, the only feature that ever needed
      a separate unlock) is dropped, there's nothing left to sell
      beyond the core app itself. This means: **no `expo-iap`/
      RevenueCat integration and no Restore Purchases flow needed** —
      a one-time purchase price is set directly in Play Console's
      Pricing & Distribution page for the app listing, a pure Play
      Console config step with zero code dependency. Whether Play
      Console still requires some form of payments-profile/Merchant
      KYC just to set a price on a paid listing (separate from IAP) is
      a Play Console policy question, not confirmable from this repo
      — see the Payments Merchant item below.

### Play Console advisories — assessed 2026-10-02
Play Console raises four "recommended actions" against the 3.1.0
release. Each was assessed against this codebase; only one was real.
Recorded here so they aren't re-litigated at every release:

- **Deprecated edge-to-edge APIs** (`Window.getStatusBarColor`,
  `setStatusBarColor`, `setNavigationBarColor`) — **no action.** Every
  stack frame Play names is inside React Native
  (`StatusBarModule`, `WindowUtilKt.enableEdgeToEdge`) or Material
  Components' bottom sheet, not this app's code. It clears when
  RN/Expo stop calling them; nothing to migrate here.
- **Orientation restriction on `MainActivity`** — **declined,
  deliberately.** The app stays portrait-locked (`app.json`
  `"orientation": "portrait"`). Android 16 already ignores the
  restriction on large screens, so foldables and tablets rotate
  regardless, while phones stay locked — which is the intended
  experience. The advisory will keep appearing; that is accepted. If
  this is ever revisited, the work is a landscape pass over every
  screen, not just the flag.
- **Manual bitmap download/decode** — **not applicable.** The app has
  no `Image` component and no remote image URL anywhere. The frames
  Play names are Fresco (`com.facebook.imagepipeline`), which React
  Native links into every binary whether or not an app uses it.
- **R8 optimisation not enabled** — **fixed in 3.1.1.** Real finding:
  the RN template's `app/build.gradle` used
  `getDefaultProguardFile("proguard-android.txt")`, the non-optimizing
  default containing `-dontoptimize`, so R8 was shrinking and
  obfuscating but never optimizing. `plugins/withR8Optimization.js`
  now swaps in `proguard-android-optimize.txt` and sets
  `android.r8.optimizedResourceShrinking=true` (needed on AGP 8.12;
  AGP 9 does it automatically), with keep rules for the widget module,
  Glance and expo-notifications added through
  `expo-build-properties`. The advisory's third point — upgrade to AGP
  9 — is **not actioned**: AGP is pinned by React Native 0.86
  (`@react-native/gradle-plugin`'s version catalog) and forcing it on
  SDK 57 is unsupported. It resolves with a future Expo SDK bump.

### Accounts & process
- [x] Google Play Developer account — **confirmed ready 2026-08-29**
      by the user ("ready with the google account and everything").
      Not independently re-verified in Play Console this session; if
      closed testing hasn't actually started yet, see the item below.
- [x] **Google Payments Merchant account — not needed at all, closed
      2026-10-02.** The app is free forever (see Monetization above),
      so there is no price to set and no payments profile or BillDesk
      KYC to complete. The paused form can be abandoned. History below
      for the record.
- [x] ~~**Google Payments Merchant account — not needed yet, revisited
      2026-08-28.**~~ *(Closed 2026-10-02.)* The user had started this (Play Console prompted
      for it while poking at payments setup) and hit BillDesk's KYC
      form asking for a live Website URL / Mobile App APK URL that
      didn't exist yet — paused pending a monetization decision. Now
      that monetization is resolved (simple one-time-purchase paid
      listing, no IAP/subscriptions — see Monetization above), the
      `expo-iap`/RevenueCat-specific reason for this account is gone.
      **Not independently verified whether Play Console still requires
      a payments profile just to set a price on a paid app listing at
      all** (separate from IAP) — that's a Play Console policy
      question, not something confirmable from this repo. Revisit when
      actually setting the app's price in Play Console; if prompted
      there, this is that same flow, now with a real Play Store
      listing to reference in the KYC form.
- [x] **Publish ≥3 updates during the 14-day window — done 2026-09-05.**
      versionCode 9 (widget fix, update 1), versionCode 12 (Erebor V2,
      2.0.0, update 2), versionCode 13 (R8/ProGuard, 2.0.1, update 3) —
      all real, user-visible changes with honest release notes, not
      padding. See `closed-testing-guide.md` §8 for the full record.
- [x] **Closed testing** — completed (8 updates, 2026-08-28 →
      2026-09-15); production access applied 2026-09-16, approved
      2026-09-18; live 2026-10-02. See `closed-testing-guide.md`.

---
*Once this file reflects what you want, the next step is setting up a
new Claude Code project for this app — separate from the existing web
app's project — and starting the build.*
