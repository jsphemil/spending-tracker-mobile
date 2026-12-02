// "What's new" (spec.md §5.22). One entry per shipped version, newest
// first — the same wording family as the Play release notes in
// project-docs/store/closed-testing-guide.md, so a tester reads the same
// story in both places. Adding a release means adding an entry here; the
// release checklist in that guide says so.
//
// The version strings must match app.json's "version" exactly: the
// first-launch sheet compares settings.lastSeenVersion against it.

export interface ChangelogEntry {
  version: string;
  date: string; // YYYY-MM-DD
  title: string;
  highlights: string[];
}

export const CHANGELOG: ChangelogEntry[] = [
  {
    version: "5.3.0",
    date: "2026-12-02",
    title: "Confirm recurring payments, and fixes",
    highlights: [
      "Recurring payments can now wait for you. In Settings → Account Details, turn on Confirm recurring payments (or set it per commitment in Commitments). Each due payment then appears under To confirm in Commitments, with Mark paid and Skip this one, and as a line in the Dashboard's Needs attention.",
      "Safe to spend now has a Choose accounts link, and a chevron like the other cards to show or hide its accounts.",
      "Fixed: the home-screen widgets now update right after you add, edit or delete a recurring payment, and when you change the base currency.",
      "Fixed: a blank gap above the keypad when New Transaction opened from the widget's + button.",
      "Includes the Christmas edition: a festive Dashboard from 24 December to 2 January.",
    ],
  },
  {
    version: "5.2.1",
    date: "2026-11-30",
    title: "Christmas edition",
    highlights: [
      "Christmas edition: from 24 December to 2 January the Dashboard has a festive look, with snow falling over it, a tree beside the Erebor name and on the Dashboard tab, and snowflakes beside the section titles.",
      "Only the look changes. Every figure is the same, and the decorations switch off by themselves after 2 January. Snow is hidden if your phone's reduced motion setting is on.",
    ],
  },
  {
    version: "5.2.0",
    date: "2026-11-29",
    title: "Spendable balance, credit cards and shortcuts",
    highlights: [
      "New on the Dashboard: Spendable balance, the month-end total of the accounts you choose. Tap Choose accounts to pick them, and tap the total to see each account.",
      "New on the Dashboard: Credit cards, with what you owe across all cards, your total limit, available credit and how much of it you're using.",
      "Shortcuts are back: tiles for Funds, Commitments, Categories, Tags, Reconcile, Calendar, Net worth, Export and Backup. Choose them, hide them or move them in Settings → Customise Dashboard.",
      "Two new home-screen widgets: Spendable balance and Credit Owed. Long-press → Customise to set the background, and for Spendable, the accounts.",
      "Safe to Spend, Spendable balance and Credit Owed widgets now share one layout: swipe the account list, and shrink them down to a single cell (1×1 shows the amount, e.g. ₹1.3L).",
      "Faster: balances load quicker as your history grows, Transactions search keeps up with your typing, and the app is about 5 MB smaller.",
      "Add and Edit Transaction: the keypad now pushes the form up like the keyboard, so Description, Tags and Repeat stay in reach. The key just says Save, with the amount on the keypad's top line, and Delete is a bin at the top of Edit.",
    ],
  },
  {
    version: "5.1.0",
    date: "2026-11-29",
    title: "Reconcile your balances",
    highlights: [
      "New: Reconcile. When an account doesn't match your bank, type the real balance (or what a card owes) for today or any past day. The difference is added as an Adjusting income or expense.",
      "Reconcile one account from its screen, or all of them at once from the Accounts tab or Settings → Manage.",
      "Each account keeps a history of its checks, and says when an adjustment was changed or the balance for that day moved afterwards.",
      "An optional monthly reminder, on the day you choose near month-end, in Settings → Notifications.",
    ],
  },
  {
    // 5.0.1–5.0.3 only reached Internal testing, so their changes are listed here.
    version: "5.0.4",
    date: "2026-11-13",
    title: "A new look for Erebor",
    highlights: [
      "A new Erebor logo: gold peaks on sea blue, on your home screen, the launch screen and the widget picker. Android themed icons get a matching monochrome version.",
      "The app is now simply \"Erebor\" under its icon on your home screen.",
    ],
  },
  {
    // 4.3.0 only reached Internal testing, so its changes are listed here too.
    version: "5.0.0",
    date: "2026-11-12",
    title: "Safe to spend, refunds and statements",
    highlights: [
      "New: Safe to spend today, on the Dashboard and as a home-screen widget, per account and combined. Choose which accounts count when editing an account or from the widget's Customise screen. The widget has a + to add an expense.",
      "Refunds: on an expense, tap Refund. The money goes back to the account and that category's spending goes down — it isn't counted as income.",
      "Share a PDF statement for any dates and accounts, from Settings → Export & Statements.",
      "Set when your financial year starts (Settings → Financial Year). Analytics has This FY and Last FY shortcuts, and category budgets can now be per financial year.",
      "A Black (AMOLED) theme, for true black on OLED screens.",
      "Budget Mode now shows how much of your monthly cap is left. Fixed Commitments hiding an upcoming occurrence changed with \"just this one\". The net worth hide/show eye has been removed.",
    ],
  },
  {
    version: "4.2.0",
    date: "2026-11-03",
    title: "Add a transaction in three taps",
    highlights: [
      "A redesigned Add Transaction screen: a calculator keypad for the amount, a category grid that leads with what you use most, and account, date, fund, tags and repeat tucked into quick sheets — a common expense now takes no scrolling.",
      "The amount screen suggests your most frequent amounts for the category you picked, and the account you last used for it.",
      "Fixed the keypad and Save button hiding behind the three-button navigation bar, duplicating a transaction leaving its account and category blank, and the Delete button on the edit screen sitting behind the navigation bar too.",
    ],
  },
  {
    version: "4.1.0",
    date: "2026-10-08",
    title: "Any stretch of time",
    highlights: [
      "Analytics can now look at any dates you choose, not just a month. Tap the calendar at the top, pick From and To, and see your spending, where it went and how your net worth moved, compared with the same number of days just before.",
      "Wallet and cash accounts show their wallet icon again instead of three dots.",
    ],
  },
  {
    version: "4.0.0",
    date: "2026-10-06",
    title: "A calmer, clearer Erebor",
    highlights: [
      "A new look in light and dark: quiet neutrals, one clear blue, and colour only where it means something.",
      "The Dashboard now answers four questions at a glance — your net worth and how it moved this month, this month's income and spending, your funds, and anything that needs attention. Tap net worth for the full breakdown.",
      "Transactions has search, a filter sheet, and day-by-day grouping. Tap a transaction to edit it, or press and hold for duplicate and delete.",
      "Saving a transaction now confirms it was recorded, with a shortcut to the account or your transactions.",
      "Accounts are grouped by type, Analytics leads with what changed, and the + button asks whether it's an expense, income or transfer.",
      "Funds, Commitments, Categories and Tags now live under Settings → Manage, and the app runs lighter on older phones.",
    ],
  },
  {
    version: "3.2.1",
    date: "2026-10-05",
    title: "Quick add that closes itself",
    highlights: [
      "Adding a transaction from the home screen widget or an app shortcut now takes you straight back to your home screen once it's saved, instead of leaving the form open — so a second tap can no longer save it twice.",
    ],
  },
  {
    version: "3.2.0",
    date: "2026-10-04",
    title: "What's coming up, and room to tap it",
    highlights: [
      "Commitments now shows when each one is next due, and lists them in the order they'll actually happen rather than by size.",
      "On the Dashboard, each thing needing your attention shows the amount, the account it comes from and your note, so you can recognise it at a glance.",
      "Buttons and last rows no longer hide behind the system navigation bar if you use the three-button layout — forms, settings, the intro and the currency list all sit clear of it.",
    ],
  },
  {
    version: "3.1.1",
    date: "2026-10-02",
    title: "Smaller and quicker",
    highlights: [
      "A build-only release: Erebor is now compiled with full code and resource optimisation, so the app downloads smaller and starts a little faster. Nothing has changed in how it works.",
    ],
  },
  {
    version: "3.1.0",
    date: "2026-09-16",
    title: "Tags with character, accounts a tap apart",
    highlights: [
      "Tags now have their own icon and colour. The Tags screen is a grid of cards showing each tag's transaction count and net amount — switch to a list if you prefer, and the choice sticks.",
      "Edit a tag from its page: rename it, pick a colour and icon, or delete it (its transactions stay, they just lose the label).",
      "On an account's page, tap its name to switch to another account without going back to the list. The month you're viewing carries over.",
    ],
  },
  {
    version: "3.0.1",
    date: "2026-09-15",
    title: "Typing and reading, tidied",
    highlights: [
      "The keyboard no longer covers the field you're typing into — forms scroll the focused field up above it, and the Add money sheet lifts itself out of the way.",
      "Every transaction row now shows the account it belongs to, alongside its category and description, on the Transactions, Account and Tag screens alike.",
    ],
  },
  {
    version: "3.0.0",
    date: "2026-09-11",
    title: "Lock, learn, customise",
    highlights: [
      "Unlock with biometrics: Erebor can ask for your fingerprint, face, or your phone's PIN when it opens. Turn it on under Privacy & Security.",
      "Customise the Dashboard: choose which cards appear and in what order, and which shortcuts sit at the bottom.",
      "Analytics: the net worth trend is a smooth curve, the asset ring marks what's earmarked in funds, and a new chart follows this month's spending day by day against last month's.",
      "Help & Support is now a proper FAQ, with Send feedback and a way to replay the introduction.",
      "First-visit hints on each screen point out what it's for; dismiss them once and they stay gone.",
      "This What's new page, shown once after each update.",
    ],
  },
  {
    version: "2.3.0",
    date: "2026-09-10",
    title: "Widget rebuilt, funds for recurring expenses",
    highlights: [
      "The Accounts home screen widget shows one account at a time with its balance and this month's income, spending and transfers. Tap the name to switch accounts; resize to zoom the whole card.",
      "Recurring expenses can be paid from a Fund, so a pre-funded commitment like an EMI draws the fund down month by month as each instalment lands.",
    ],
  },
  {
    version: "2.2.0",
    date: "2026-09-10",
    title: "Funds",
    highlights: [
      "Set money aside for something specific — a laptop, a trip, next year's insurance — without moving it between accounts. Your net worth doesn't change; the Dashboard now shows what's Earmarked and what's Unallocated.",
      "Spend an expense straight from a fund and it draws down automatically. Edit or delete the expense and the fund adjusts.",
      "Goals has been replaced by Funds.",
      "Net worth is hidden each time you open the app.",
    ],
  },
  {
    version: "2.1.0",
    date: "2026-09-09",
    title: "Quick Add widget",
    highlights: [
      "A Quick Add home screen widget for one-tap Expense, Income and Transfer entry, plus matching long-press app icon shortcuts.",
      "The Dashboard's net worth card gained a privacy toggle.",
      "Fixed the widget picker showing a blank preview.",
    ],
  },
  {
    version: "2.0.1",
    date: "2026-09-05",
    title: "Smaller release builds",
    highlights: ["Android code shrinking turned on for smaller, more secure release builds. No visible changes."],
  },
  {
    version: "2.0.0",
    date: "2026-09-02",
    title: "Erebor V2",
    highlights: [
      "A new four-tab layout: Dashboard, Accounts, Transactions, Analytics — with Commitments, Categories, Funds, Tags and Calendar reachable from Dashboard shortcuts.",
      "A Dashboard built around three questions: where do I stand, how am I doing this month, what needs my attention.",
      "Light, dark and system themes; a daily expense reminder; a new Analytics tab.",
      "Fixed net worth counting next month's already-scheduled transactions, and repeated Save taps writing duplicate transactions.",
    ],
  },
];

// Highest version in the list, i.e. what the What's new sheet shows.
export const LATEST_CHANGELOG_VERSION = CHANGELOG[0].version;

// The one-time sheet fires on the first launch after an update — never on
// a fresh install, whose onboarding writes lastSeenVersion itself.
export function shouldShowWhatsNew(
  settings: { onboardingCompleted: boolean; lastSeenVersion: string | null },
  currentVersion: string,
): boolean {
  if (!settings.onboardingCompleted) return false;
  if (settings.lastSeenVersion === currentVersion) return false;
  // Only fire when there is actually an entry to show for this version.
  return CHANGELOG.some((e) => e.version === currentVersion);
}

export function changelogFor(version: string): ChangelogEntry | undefined {
  return CHANGELOG.find((e) => e.version === version);
}
