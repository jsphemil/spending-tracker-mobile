// Dashboard customisation (spec.md §5.22). The Dashboard's sections are
// rendered from a saved layout — order, hidden set and hidden shortcut
// tiles — stored as JSON in settings.dashboard_layout and always read
// through parseDashboardLayout, which is where every invariant lives:
//   • netWorth is pinned first and can never be hidden — it is the
//     Dashboard's answer to "where do I stand".
//   • unknown ids are dropped, and a section missing from a saved order is
//     inserted right after the section before it in the default order (the
//     last default section goes last), so a section added in a later version
//     shows up where it belongs for users with an older saved layout instead
//     of silently vanishing.
//
// V4 (§5.24) retired the old "shortcuts" tile card; 5.2.0 (§5.28) brought
// tiles back as "quickLinks" with a `hiddenTiles` key. New names on
// purpose: layouts saved before V4 may still carry a "shortcuts" id or a
// `shortcuts` key, and both stay ignored by the rules above.

export const CARD_IDS = [
  "netWorth",
  "spendable",
  "creditCards",
  "safeToSpend",
  "month",
  "funds",
  "attention",
  "quickLinks",
] as const;
export type CardId = (typeof CARD_IDS)[number];

export const PINNED_CARD: CardId = "netWorth";

export const CARD_LABELS: Record<CardId, { label: string; description: string }> = {
  netWorth: { label: "Net worth", description: "Where you stand, and how it changed this month" },
  spendable: { label: "Spendable balance", description: "The total of the accounts you choose" },
  creditCards: { label: "Credit cards", description: "Owed, limit and available credit across your cards" },
  safeToSpend: { label: "Safe to spend today", description: "What you can spend per day for the rest of the month" },
  month: { label: "This month", description: "Income and spending, compared with last month" },
  funds: { label: "Funds", description: "Your top funds and their progress" },
  attention: { label: "Needs attention", description: "Commitments due, budgets exceeded, funds coming up" },
  quickLinks: { label: "Shortcuts", description: "Tiles that open other screens" },
};

// Shortcut tiles, in the order shown. Only screens without a bottom tab.
export const TILES = [
  { id: "funds", label: "Funds", icon: "piggy-bank", href: "/fund" },
  { id: "commitments", label: "Commitments", icon: "calendar-sync-outline", href: "/commitments" },
  { id: "categories", label: "Categories", icon: "shape-outline", href: "/categories" },
  { id: "tags", label: "Tags", icon: "tag-outline", href: "/tag" },
  { id: "reconcile", label: "Reconcile", icon: "check-circle", href: "/reconcile" },
  { id: "calendar", label: "Calendar", icon: "calendar-month-outline", href: "/calendar" },
  { id: "netWorth", label: "Net worth", icon: "chart-line", href: "/net-worth" },
  { id: "export", label: "Export & Statements", icon: "receipt", href: "/settings/export" },
  { id: "backup", label: "Backup", icon: "cloud-upload", href: "/settings" },
] as const;
export type TileId = (typeof TILES)[number]["id"];

export interface DashboardLayout {
  order: CardId[];
  hidden: CardId[];
  // Hidden rather than shown, so a tile added later starts visible.
  hiddenTiles: TileId[];
}

export const DEFAULT_LAYOUT: DashboardLayout = {
  order: [...CARD_IDS],
  hidden: [],
  hiddenTiles: [],
};

function isCardId(v: unknown): v is CardId {
  return typeof v === "string" && (CARD_IDS as readonly string[]).includes(v);
}

function isTileId(v: unknown): v is TileId {
  return typeof v === "string" && TILES.some((t) => t.id === v);
}

// Also used by the customise screen after every edit, so an in-memory
// layout can never violate the invariants either.
export function sanitizeDashboardLayout(input: Partial<DashboardLayout> | null | undefined): DashboardLayout {
  const order: CardId[] = [];
  for (const id of input?.order ?? []) {
    if (isCardId(id) && !order.includes(id)) order.push(id);
  }
  CARD_IDS.forEach((id, i) => {
    if (order.includes(id)) return;
    // After its default-order predecessor (already placed, since CARD_IDS is
    // walked in order). The default's first card goes first and its last
    // card goes last, wherever the user moved its neighbours.
    const at = i === 0 ? 0 : i === CARD_IDS.length - 1 ? order.length : order.indexOf(CARD_IDS[i - 1]) + 1;
    order.splice(at, 0, id);
  });
  // Pinned card first, whatever was saved.
  const pinnedFirst: CardId[] = [PINNED_CARD, ...order.filter((id) => id !== PINNED_CARD)];

  const hidden = Array.from(
    new Set((input?.hidden ?? []).filter((id): id is CardId => isCardId(id) && id !== PINNED_CARD)),
  );
  const hiddenTiles = Array.from(new Set((input?.hiddenTiles ?? []).filter(isTileId)));

  return { order: pinnedFirst, hidden, hiddenTiles };
}

export function parseDashboardLayout(raw: string | null | undefined): DashboardLayout {
  if (!raw) return DEFAULT_LAYOUT;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return DEFAULT_LAYOUT;
    const obj = parsed as Record<string, unknown>;
    const list = <T,>(v: unknown) => (Array.isArray(v) ? (v as T[]) : undefined);
    return sanitizeDashboardLayout({
      order: list<CardId>(obj.order),
      hidden: list<CardId>(obj.hidden),
      hiddenTiles: list<TileId>(obj.hiddenTiles),
    });
  } catch {
    return DEFAULT_LAYOUT;
  }
}

export function serializeDashboardLayout(layout: DashboardLayout): string {
  return JSON.stringify(sanitizeDashboardLayout(layout));
}

export function isDefaultLayout(layout: DashboardLayout): boolean {
  return serializeDashboardLayout(layout) === serializeDashboardLayout(DEFAULT_LAYOUT);
}
