import { Pressable, Switch, Text, View } from "react-native";

import { ScreenScrollView } from "../../components/ui/ScreenScrollView";
import { SettingsRow, SettingsSection } from "../../components/ui/SettingsRow";
import { Icon } from "../../components/ui/Icon";
import {
  CARD_LABELS,
  DEFAULT_LAYOUT,
  isDefaultLayout,
  parseDashboardLayout,
  PINNED_CARD,
  sanitizeDashboardLayout,
  serializeDashboardLayout,
  TILES,
  type DashboardLayout,
  type TileId,
} from "../../constants/dashboardCards";
import { updateSettings } from "../../db/actions/settings";
import { useSettings } from "../../db/queries/settings";
import { useThemeColors } from "../../theme/palette";

// Customise Dashboard (spec.md §5.22): per-card show/hide and ▲/▼
// ordering, plus which Shortcuts tiles show. Eight rows don't justify a drag library. Every change writes the whole layout back through the
// sanitiser, so the stored value can never violate the invariants.
export default function CustomiseDashboardScreen() {
  const { settings } = useSettings();
  const colors = useThemeColors();
  if (!settings) return null;

  const layout = parseDashboardLayout(settings.dashboardLayout);

  function save(next: DashboardLayout) {
    if (!settings) return;
    const clean = sanitizeDashboardLayout(next);
    updateSettings(settings.id, {
      dashboardLayout: isDefaultLayout(clean) ? null : serializeDashboardLayout(clean),
    });
  }

  function move(index: number, delta: -1 | 1) {
    const order = [...layout.order];
    const target = index + delta;
    if (target < 0 || target >= order.length) return;
    [order[index], order[target]] = [order[target], order[index]];
    save({ ...layout, order });
  }

  function setHidden(id: DashboardLayout["order"][number], hidden: boolean) {
    const set = new Set(layout.hidden);
    if (hidden) set.add(id);
    else set.delete(id);
    save({ ...layout, hidden: Array.from(set) });
  }

  function setTileHidden(id: TileId, hidden: boolean) {
    const set = new Set(layout.hiddenTiles);
    if (hidden) set.add(id);
    else set.delete(id);
    save({ ...layout, hiddenTiles: Array.from(set) });
  }

  const switchProps = {
    trackColor: { false: colors.glassFill, true: colors.accent },
    thumbColor: "#ffffff",
    ios_backgroundColor: colors.glassFill,
  };

  return (
    <ScreenScrollView contentContainerStyle={{ padding: 16, gap: 20 }}>
      <SettingsSection title="Sections">
        {layout.order.map((id, index) => {
          const pinned = id === PINNED_CARD;
          const visible = !layout.hidden.includes(id);
          const last = index === layout.order.length - 1;
          // The pinned card is always first, so the first movable card
          // can't move up past it.
          const canUp = !pinned && index > 1;
          const canDown = !pinned && !last;
          return (
            <View
              key={id}
              className={`flex-row items-center gap-3 px-4 py-3 ${last ? "" : "border-b border-glass-border"}`}
            >
              <View className="flex-1">
                <Text className={`text-base ${visible ? "text-fg" : "text-fg-muted"}`}>
                  {CARD_LABELS[id].label}
                </Text>
                <Text className="text-xs text-fg-muted">{CARD_LABELS[id].description}</Text>
              </View>
              {pinned ? (
                <View className="flex-row items-center gap-1 pr-1">
                  <Icon name="key" size={14} color={colors.fgSubtle} />
                  <Text className="text-xs text-fg-subtle">Always shown</Text>
                </View>
              ) : (
                <>
                  <Pressable
                    onPress={() => move(index, -1)}
                    disabled={!canUp}
                    hitSlop={6}
                    accessibilityRole="button"
                    accessibilityLabel={`Move ${CARD_LABELS[id].label} up`}
                    className="h-8 w-8 items-center justify-center rounded-full bg-glass"
                    style={{ opacity: canUp ? 1 : 0.3 }}
                  >
                    <Icon name="chevron-up" size={16} color={colors.fg} />
                  </Pressable>
                  <Pressable
                    onPress={() => move(index, 1)}
                    disabled={!canDown}
                    hitSlop={6}
                    accessibilityRole="button"
                    accessibilityLabel={`Move ${CARD_LABELS[id].label} down`}
                    className="h-8 w-8 items-center justify-center rounded-full bg-glass"
                    style={{ opacity: canDown ? 1 : 0.3 }}
                  >
                    <Icon name="chevron-down" size={16} color={colors.fg} />
                  </Pressable>
                  <Switch value={visible} onValueChange={(v) => setHidden(id, !v)} {...switchProps} />
                </>
              )}
            </View>
          );
        })}
      </SettingsSection>

      <SettingsSection title="Shortcuts tiles">
        {TILES.map((tile, index) => {
          const last = index === TILES.length - 1;
          const visible = !layout.hiddenTiles.includes(tile.id);
          return (
            <View
              key={tile.id}
              className={`flex-row items-center gap-3 px-4 py-3 ${last ? "" : "border-b border-glass-border"}`}
            >
              <Icon name={tile.icon} size={18} color={visible ? colors.accent : colors.fgSubtle} />
              <Text className={`flex-1 text-base ${visible ? "text-fg" : "text-fg-muted"}`}>{tile.label}</Text>
              <Switch
                value={visible}
                onValueChange={(v) => setTileHidden(tile.id, !v)}
                accessibilityLabel={`Show the ${tile.label} tile`}
                {...switchProps}
              />
            </View>
          );
        })}
      </SettingsSection>
      {layout.hiddenTiles.length === TILES.length && (
        <Text className="-mt-3 px-1 text-xs text-fg-muted">
          With every tile off, the Shortcuts section isn&rsquo;t shown on the Dashboard.
        </Text>
      )}

      {!isDefaultLayout(layout) && (
        <SettingsSection title="Reset">
          <SettingsRow
            icon="recycle"
            label="Reset to default"
            sublabel="All sections and tiles shown, in the original order"
            onPress={() => save(DEFAULT_LAYOUT)}
            last
          />
        </SettingsSection>
      )}
    </ScreenScrollView>
  );
}
