import type { Href } from "expo-router";
import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  FlatList,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import { CardLink } from "@/components/CardLink";
import { FilterChips } from "@/components/FilterChips";
import {
  ChevronRight,
  ExternalLink,
  List,
  LocateFixed,
  Map as MapIcon,
  RotateCcw,
  Search,
  X,
} from "@/components/icons";
import { PICTOGRAMS } from "@/components/pictograms";
import { ScreenHeader } from "@/components/ScreenHeader";
import { type Segment, SegmentedControl } from "@/components/SegmentedControl";
import { mapAvailable, VenueMap } from "@/components/venue-map";
import type { CameraMove } from "@/components/venue-map/types";
import type { Palette } from "@/constants/colors";
import type { Translate } from "@/features/slots/format";
import { distanceKm, sortByDistance } from "@/features/venues/distance";
import { formatCounts, formatDataDate, formatDistance, mainKind } from "@/features/venues/facts";
import {
  hasFilters,
  matchesQuery,
  NO_FILTERS,
  sortByTown,
  toggleKind,
  type VenueFilters,
  venueMatches,
  venueWords,
} from "@/features/venues/filters";
import { NEAR_ZOOM, searchView } from "@/features/venues/map";
import { COURT_KINDS, type CourtKind, type Venue } from "@/features/venues/types";
import {
  type InteractionState,
  showsFocusRing,
  useFieldFocus,
  useInteractionStyles,
} from "@/hooks/use-interaction-styles";
import { useTextColumn } from "@/hooks/use-layout";
import { useTheme, useThemedStyles } from "@/hooks/use-theme";
import { LocationDeniedError, useNearMe, useVenues } from "@/hooks/use-venues";

/** The census's site, where an owner declares a missing venue. */
const DATA_ES_URL = "https://equipements.sports.gouv.fr/";

/** The kinds with a pictogram; jaï-alaï, mixed walls and halls have none. */
const PICTOGRAM_KINDS: Partial<Record<CourtKind, keyof typeof PICTOGRAMS>> = {
  trinquet: "trinquet",
  murAGauche: "murAGauche",
  placeLibre: "placeLibre",
};

const ATTRIBUTE_FILTERS = ["covered", "free", "accessible"] as const;
type AttributeFilter = (typeof ATTRIBUTE_FILTERS)[number];

const isAttribute = (id: string): id is AttributeFilter =>
  (ATTRIBUTE_FILTERS as readonly string[]).includes(id);

/** The map, or the list: the map first, where the device can draw it. */
type ViewMode = "map" | "list";

/** How long the map waits for the typing to stop before it moves to what the search finds. */
const SEARCH_MOVE_DELAY = 400;

const venueHref = (id: string): Extract<Href, string> => `/(tabs)/venues/venue?id=${id}`;

/** A venue in the list, with its distance once the user is located. */
type Listed = { venue: Venue; km?: number };

/** "33520 Bruges". */
const placeLine = (venue: Venue) => [venue.postcode, venue.town].filter(Boolean).join(" ");

// ─── Row ──────────────────────────────────────────────────────────────────────

/**
 * A venue: a row of the list, or the summary of the venue a map marker picked, which `onClose`
 * puts away. Both open the venue page.
 */
const VenueCard = memo(function VenueCard({
  venue,
  km,
  onClose,
}: {
  venue: Venue;
  km?: number;
  onClose?: () => void;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const kind = mainKind(venue);
  const pictogramKey = kind ? PICTOGRAM_KINDS[kind] : undefined;
  const Pictogram = pictogramKey ? PICTOGRAMS[pictogramKey] : null;
  const distance = km === undefined ? null : formatDistance(t as Translate, km);
  const meta = [placeLine(venue), distance].filter(Boolean).join(" · ");
  const counts = formatCounts(t as Translate, venue);

  const link = (
    <CardLink
      href={venueHref(venue.id)}
      style={onClose ? styles.summaryLink : styles.card}
      accessibilityRole="button"
      accessibilityLabel={[venue.name, meta, counts].join(", ")}
      accessibilityHint={t("venues.row_hint")}
      testID={onClose ? "venue-summary-link" : `venue-${venue.id}`}
    >
      <View style={styles.pictogram}>
        {Pictogram ? <Pictogram color={colors.ink} size={24} /> : null}
      </View>
      <View style={styles.cardBody}>
        <Text style={styles.cardTitle}>{venue.name}</Text>
        <Text style={styles.cardMeta}>{meta}</Text>
        <Text style={styles.cardCounts}>{counts}</Text>
        {onClose ? <Text style={styles.seeVenue}>{t("venues.see_venue")} ›</Text> : null}
      </View>
      {onClose ? null : <ChevronRight color={colors.muted} size={18} />}
    </CardLink>
  );
  if (!onClose) return link;

  return (
    <View style={styles.summary} testID="venue-summary">
      {link}
      <Pressable
        style={(state: InteractionState) => [
          styles.close,
          (state.pressed || state.hovered) && styles.closeActive,
          showsFocusRing(state) && styles.clearFocus,
        ]}
        onPress={onClose}
        hitSlop={6}
        accessibilityRole="button"
        accessibilityLabel={t("common.close")}
        testID="venue-summary-close"
      >
        <X color={colors.ink} size={18} />
      </Pressable>
    </View>
  );
});

// ─── Near me ──────────────────────────────────────────────────────────────────

/**
 * Asks for the position on a press, and only then. On the list it sorts the venues by
 * distance, then offers the town order back; on the map it centres the map on the user.
 */
function NearMe({ nearMe, mode }: { nearMe: ReturnType<typeof useNearMe>; mode: ViewMode }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const interaction = useInteractionStyles();
  const pending = nearMe.isPending;
  // On the map, located or not, the button locates the user again and the map follows.
  const sorted = mode === "list" && !!nearMe.data;

  return (
    <Pressable
      style={(state: InteractionState) => [
        styles.pillButton,
        state.pressed && styles.pillPressed,
        state.hovered && interaction.hoverBorder,
        showsFocusRing(state) && interaction.focusRing,
      ]}
      // Not `disabled` while locating: a disabled button loses the keyboard focus it was
      // pressed with on web. A press while pending does nothing; aria-busy says why.
      onPress={() => {
        if (pending) return;
        if (sorted) nearMe.reset();
        else nearMe.mutate();
      }}
      accessibilityRole="button"
      accessibilityHint={
        sorted
          ? undefined
          : mode === "map"
            ? t("venues.near_me_map_hint")
            : t("venues.near_me_hint")
      }
      aria-busy={pending}
      testID="venues-near-me"
    >
      {pending ? (
        <ActivityIndicator color={colors.ink} size="small" />
      ) : sorted ? (
        <RotateCcw color={colors.ink} size={16} />
      ) : (
        <LocateFixed color={colors.ink} size={16} />
      )}
      <Text style={styles.pillLabel} numberOfLines={1}>
        {pending ? t("venues.locating") : sorted ? t("venues.by_town") : t("venues.near_me")}
      </Text>
    </Pressable>
  );
}

// ─── Header and footer ────────────────────────────────────────────────────────

interface ControlsProps {
  mode: ViewMode;
  /** Whether the map can show: false in Expo Go, and on web without WebGL. */
  canMap: boolean;
  onMode: (mode: ViewMode) => void;
  mapFailed: boolean;
  query: string;
  onQuery: (query: string) => void;
  filters: VenueFilters;
  onFilters: (filters: VenueFilters) => void;
  nearMe: ReturnType<typeof useNearMe>;
  shown: number | null;
}

function Controls({
  mode,
  canMap,
  onMode,
  mapFailed,
  query,
  onQuery,
  filters,
  onFilters,
  nearMe,
  shown,
}: ControlsProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const column = useTextColumn();
  const searchFocus = useFieldFocus();
  const filtered = hasFilters(filters) || query.trim().length > 0;
  const message = nearMe.error
    ? nearMe.error instanceof LocationDeniedError
      ? t("venues.location_denied")
      : t("venues.location_unavailable")
    : null;

  const segments: Segment<ViewMode>[] = [
    { value: "map", label: t("venues.view_map"), icon: MapIcon },
    { value: "list", label: t("venues.view_list"), icon: List },
  ];
  // One row of chips, scrolling sideways: the types, then the other filters. Types add up,
  // the others narrow (src/features/venues/filters.ts).
  const options = [
    ...COURT_KINDS.map((kind) => ({ id: kind, name: t(`venues.kind.${kind}`) })),
    ...ATTRIBUTE_FILTERS.map((key) => ({ id: key, name: t(`venues.filter.${key}`) })),
  ];
  const selected = [...filters.kinds, ...ATTRIBUTE_FILTERS.filter((key) => filters[key])];
  const toggle = (id: string) =>
    onFilters(
      isAttribute(id)
        ? { ...filters, [id]: !filters[id] }
        : toggleKind(filters, id as CourtKind, COURT_KINDS),
    );

  return (
    <>
      <ScreenHeader
        eyebrow={t("venues.eyebrow")}
        title={t("venues.title")}
        // The map takes the height the controls leave: its band is compact, without subtitle.
        subtitle={mode === "list" ? t("venues.subtitle") : undefined}
        compact={mode === "map"}
        column={column}
      />
      <View style={[styles.controls, mode === "map" && styles.controlsMap, column]}>
        <View style={[styles.searchBox, searchFocus.focusStyle]}>
          <Search color={colors.muted} size={18} />
          <TextInput
            {...searchFocus.focusProps}
            style={[styles.searchInput, searchFocus.inputStyle]}
            value={query}
            onChangeText={onQuery}
            placeholder={t("venues.search_placeholder")}
            placeholderTextColor={colors.placeholder}
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="search"
            clearButtonMode="while-editing"
            accessibilityLabel={t("venues.search_label")}
            testID="venues-search"
          />
        </View>

        <View style={styles.viewRow}>
          {canMap ? (
            <View style={styles.segments}>
              <SegmentedControl
                segments={segments}
                value={mode}
                onChange={onMode}
                testID="venues-view"
              />
            </View>
          ) : null}
          <NearMe nearMe={nearMe} mode={mode} />
        </View>
        {message || mapFailed ? (
          <Text style={styles.notice} accessibilityLiveRegion="polite" testID="venues-notice">
            {[mapFailed ? t("venues.map_unavailable") : null, message].filter(Boolean).join(" ")}
          </Text>
        ) : null}

        <FilterChips
          options={options}
          value={selected}
          onChange={toggle}
          accessibilityLabel={t("venues.filters_label")}
          testID="venues-filters"
        />

        {shown !== null ? (
          <View style={styles.countRow}>
            <Text style={styles.count} accessibilityLiveRegion="polite" testID="venues-count">
              {mode === "map"
                ? t("venues.results", { count: shown })
                : [
                    t("venues.results", { count: shown }),
                    nearMe.data ? t("venues.sorted_by_distance") : t("venues.sorted_by_town"),
                  ].join(" · ")}
            </Text>
            {filtered ? (
              <Pressable
                style={(state: InteractionState) => [
                  styles.clear,
                  showsFocusRing(state) && styles.clearFocus,
                ]}
                onPress={() => {
                  onQuery("");
                  onFilters(NO_FILTERS);
                }}
                accessibilityRole="button"
                hitSlop={8}
                testID="venues-clear"
              >
                {({ hovered }: InteractionState) => (
                  <Text style={[styles.clearLabel, hovered && styles.underline]}>
                    {t("venues.clear_filters")}
                  </Text>
                )}
              </Pressable>
            ) : null}
          </View>
        ) : null}
      </View>
    </>
  );
}

function ListFooter({ generatedAt }: { generatedAt?: string }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const interaction = useInteractionStyles();
  const column = useTextColumn();
  if (!generatedAt) return null;

  return (
    <View style={[styles.footer, column]}>
      <View style={styles.missing} testID="venues-missing">
        <Text style={styles.missingTitle} accessibilityRole="header">
          {t("venues.missing_title")}
        </Text>
        <Text style={styles.missingText}>{t("venues.missing_text")}</Text>
        <Pressable
          style={(state: InteractionState) => [
            styles.pillButton,
            state.pressed && styles.pillPressed,
            state.hovered && interaction.hoverBorder,
            showsFocusRing(state) && interaction.focusRing,
          ]}
          onPress={() => void Linking.openURL(DATA_ES_URL)}
          accessibilityRole="button"
          testID="venues-data-es"
        >
          <Text style={styles.pillLabel}>{t("venues.missing_link")}</Text>
          <ExternalLink color={colors.ink} size={14} />
        </Pressable>
      </View>
      <Text style={styles.source} testID="venues-source">
        {t("venues.source", { date: formatDataDate(t as Translate, generatedAt) })}
      </Text>
    </View>
  );
}

function RowGap() {
  return <View style={rowGap.gap} />;
}

const rowGap = StyleSheet.create({ gap: { height: 10 } });

/**
 * The foot of the map that MapLibre's logo and credits take: the summary keeps above it, as
 * OpenStreetMap's licence wants its credit in sight.
 */
const CREDITS_ROW = 40;

// ─── Screen ───────────────────────────────────────────────────────────────────

// The root provider sits outside the native tab bar, so its bottom inset is the home indicator
// alone. This one is inside the tab: its bottom inset covers the tab bar too, which the map
// runs under on iOS.
export default function VenuesScreen() {
  return (
    <SafeAreaProvider>
      <Venues />
    </SafeAreaProvider>
  );
}

function Venues() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const column = useTextColumn();
  const { bottom } = useSafeAreaInsets();
  const { data, isPending, isError, refetch, isRefetching } = useVenues();
  const nearMe = useNearMe();
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState<VenueFilters>(NO_FILTERS);
  const [mapFailed, setMapFailed] = useState(false);
  const canMap = mapAvailable && !mapFailed;
  const [chosenMode, setMode] = useState<ViewMode>("map");
  const mode: ViewMode = canMap ? chosenMode : "list";
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [move, setMove] = useState<CameraMove | null>(null);

  const words = useMemo(
    () => new Map((data?.venues ?? []).map((venue) => [venue.id, venueWords(venue)])),
    [data],
  );
  const byTown = useMemo(() => sortByTown(data?.venues ?? []), [data]);
  const origin = nearMe.data;
  // Nearest first once located; by town until then, and at one distance.
  const ordered = useMemo<Listed[]>(
    () => (origin ? sortByDistance(byTown, origin) : byTown.map((venue) => ({ venue }))),
    [byTown, origin],
  );
  const shown = useMemo(
    () =>
      ordered.filter(
        ({ venue }) =>
          venueMatches(venue, filters) && matchesQuery(words.get(venue.id) ?? [], query),
      ),
    [ordered, filters, query, words],
  );
  const shownVenues = useMemo(() => shown.map(({ venue }) => venue), [shown]);
  const selected = selectedId ? shown.find(({ venue }) => venue.id === selectedId) : undefined;

  // The map follows the search, once the typing stops: around the venues found, or back to
  // France once it is cleared. Filters alone leave it where the user put it.
  const latestShown = useRef(shownVenues);
  latestShown.current = shownVenues;
  const searched = useRef(false);
  useEffect(() => {
    if (!searched.current) {
      searched.current = true;
      return;
    }
    const timer = setTimeout(() => {
      const bounds = searchView(latestShown.current, query);
      if (bounds) setMove({ bounds });
    }, SEARCH_MOVE_DELAY);
    return () => clearTimeout(timer);
  }, [query]);

  // Located, the map goes to the user.
  useEffect(() => {
    if (origin) setMove({ center: [origin.lon, origin.lat], zoom: NEAR_ZOOM });
  }, [origin]);

  const onUnavailable = useCallback(() => setMapFailed(true), []);
  const closeSummary = useCallback(() => setSelectedId(null), []);

  const renderItem = useCallback(
    ({ item }: { item: Listed }) => (
      <View style={[styles.rowWrap, column]}>
        <VenueCard venue={item.venue} km={item.km} />
      </View>
    ),
    [styles.rowWrap, column],
  );

  const controls = (
    <Controls
      mode={mode}
      canMap={canMap}
      onMode={setMode}
      mapFailed={mapFailed}
      query={query}
      onQuery={setQuery}
      filters={filters}
      onFilters={setFilters}
      nearMe={nearMe}
      shown={data ? shown.length : null}
    />
  );

  const states = isPending ? (
    <View style={styles.centered}>
      <ActivityIndicator color={colors.red} size="large" accessibilityLabel={t("common.loading")} />
    </View>
  ) : isError ? (
    <View style={styles.errorBox} accessibilityRole="alert">
      <Text style={styles.errorTitle}>{t("error.title")}</Text>
      <Pressable
        style={styles.retryButton}
        onPress={() => void refetch()}
        disabled={isRefetching}
        accessibilityRole="button"
        aria-busy={isRefetching}
      >
        <RotateCcw color={colors.red} size={14} />
        <Text style={styles.retryLabel}>{t("error.retry")}</Text>
      </Pressable>
    </View>
  ) : null;

  if (mode === "map") {
    // Not in a scroll view: the map takes every drag, and the height the controls leave.
    return (
      <SafeAreaView style={styles.safeArea} edges={["top"]}>
        <View style={styles.mapScreen} testID="venues-screen">
          {controls}
          {data ? (
            <View style={styles.mapArea}>
              <VenueMap
                venues={shownVenues}
                selectedId={selected ? selectedId : null}
                onSelect={setSelectedId}
                here={origin ?? null}
                move={move}
                onUnavailable={onUnavailable}
                accessibilityLabel={t("venues.map_label")}
                bottomInset={bottom}
                style={StyleSheet.absoluteFill}
                testID="venues-map"
              />
              {selected ? (
                <View style={[styles.summaryWrap, { bottom: bottom + CREDITS_ROW }, column]}>
                  <VenueCard
                    venue={selected.venue}
                    km={origin ? distanceKm(origin, selected.venue) : undefined}
                    onClose={closeSummary}
                  />
                </View>
              ) : (
                // Top left: the corners below hold MapLibre's credits and logo, the top right
                // its zoom buttons on web.
                <Text style={styles.mapSource} numberOfLines={2} testID="venues-map-source">
                  {t("venues.source_short", {
                    date: formatDataDate(t as Translate, data.generatedAt),
                  })}
                </Text>
              )}
            </View>
          ) : (
            <View style={[styles.rowWrap, column]}>{states}</View>
          )}
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <FlatList
        style={styles.scroll}
        contentContainerStyle={styles.content}
        data={data ? shown : []}
        keyExtractor={(item) => item.venue.id}
        renderItem={renderItem}
        ItemSeparatorComponent={RowGap}
        initialNumToRender={10}
        windowSize={9}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
        testID="venues-screen"
        ListHeaderComponent={controls}
        ListEmptyComponent={
          <View style={[styles.rowWrap, column]}>
            {states ?? (
              <View style={styles.emptyBox} testID="venues-empty">
                <Text style={styles.emptyText}>{t("venues.empty")}</Text>
              </View>
            )}
          </View>
        }
        ListFooterComponent={<ListFooter generatedAt={data?.generatedAt} />}
      />
    </SafeAreaView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: c.redFill },
    scroll: { backgroundColor: c.cream },
    content: { paddingBottom: 120 },
    controls: { paddingHorizontal: 20, paddingTop: 22, paddingBottom: 14, gap: 14 },
    controlsMap: { paddingTop: 16, paddingBottom: 10, gap: 10 },
    rowWrap: { paddingHorizontal: 20 },

    // Search
    searchBox: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      borderRadius: 16,
      backgroundColor: c.white,
      borderWidth: 1,
      borderColor: c.line,
      paddingHorizontal: 16,
    },
    searchInput: { flex: 1, minHeight: 52, color: c.ink, fontSize: 16, fontWeight: "600" },

    // Map or list, and near me: one row, which wraps when the labels are long
    viewRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 10 },
    segments: { flexGrow: 1, flexBasis: 180 },
    pillButton: {
      alignSelf: "flex-start",
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      minHeight: 44,
      paddingHorizontal: 16,
      borderRadius: 9999,
      backgroundColor: c.white,
      borderWidth: 1,
      borderColor: c.line,
    },
    pillPressed: { backgroundColor: c.line },
    pillLabel: { color: c.ink, fontSize: 14, fontWeight: "700" },
    notice: { color: c.text, fontSize: 13, fontWeight: "600", lineHeight: 18 },

    // Count
    countRow: {
      flexDirection: "row",
      flexWrap: "wrap",
      alignItems: "center",
      justifyContent: "space-between",
      columnGap: 12,
      rowGap: 4,
    },
    count: { color: c.placeholder, fontSize: 13, fontWeight: "700", flexShrink: 1 },
    clear: { borderRadius: 4 },
    clearFocus: { outlineColor: c.red, outlineStyle: "solid", outlineWidth: 2, outlineOffset: 2 },
    clearLabel: { color: c.red, fontSize: 13, fontWeight: "700" },
    underline: { textDecorationLine: "underline" },

    // Rows
    card: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      borderRadius: 16,
      backgroundColor: c.white,
      borderWidth: 1,
      borderColor: c.line,
      padding: 14,
    },
    pictogram: { width: 24, alignItems: "center" },
    cardBody: { flex: 1, gap: 3 },
    cardTitle: { color: c.ink, fontSize: 15, fontWeight: "700", lineHeight: 20 },
    cardMeta: { color: c.placeholder, fontSize: 12, fontWeight: "600", lineHeight: 16 },
    cardCounts: { color: c.text, fontSize: 13, fontWeight: "600", lineHeight: 18 },

    // Map
    mapScreen: { flex: 1, backgroundColor: c.cream },
    mapArea: { flex: 1, overflow: "hidden" },
    mapSource: {
      position: "absolute",
      top: 8,
      left: 8,
      maxWidth: "78%",
      color: c.text,
      fontSize: 11,
      fontWeight: "600",
      lineHeight: 15,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 8,
      backgroundColor: c.card,
      overflow: "hidden",
      // A label on the map, not a control: presses go through it to the map.
      pointerEvents: "none",
    },
    summaryWrap: { position: "absolute", left: 12, right: 12 },
    summary: {
      flexDirection: "row",
      alignItems: "flex-start",
      borderRadius: 16,
      backgroundColor: c.white,
      borderWidth: 1,
      borderColor: c.line,
      shadowColor: c.shadow,
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 1,
      shadowRadius: 16,
      elevation: 8,
    },
    summaryLink: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      borderRadius: 16,
      padding: 14,
    },
    seeVenue: { color: c.red, fontSize: 13, fontWeight: "700", marginTop: 2 },
    close: {
      width: 44,
      height: 44,
      margin: 4,
      borderRadius: 22,
      alignItems: "center",
      justifyContent: "center",
    },
    closeActive: { backgroundColor: c.line },

    // States
    centered: { paddingVertical: 60, alignItems: "center" },
    emptyBox: {
      borderRadius: 16,
      backgroundColor: c.white,
      padding: 20,
      alignItems: "center",
      borderWidth: 1,
      borderColor: c.line,
    },
    emptyText: { color: c.muted, fontSize: 14, fontWeight: "600", textAlign: "center" },
    errorBox: {
      borderRadius: 16,
      backgroundColor: c.redSoft,
      padding: 16,
      gap: 8,
      borderWidth: 1,
      borderColor: "rgba(200,16,46,0.2)",
    },
    errorTitle: { color: c.redDark, fontSize: 14, fontWeight: "600" },
    retryButton: {
      flexDirection: "row",
      alignItems: "center",
      alignSelf: "flex-start",
      gap: 6,
      minHeight: 44,
      paddingHorizontal: 16,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: c.red,
    },
    retryLabel: { color: c.red, fontSize: 14, fontWeight: "700" },

    // Footer
    footer: { paddingHorizontal: 20, paddingTop: 22, gap: 16 },
    missing: {
      gap: 8,
      borderRadius: 16,
      backgroundColor: c.card,
      borderWidth: 1,
      borderColor: c.line,
      padding: 16,
    },
    missingTitle: { color: c.ink, fontSize: 15, fontWeight: "800" },
    missingText: { color: c.text, fontSize: 13, fontWeight: "500", lineHeight: 19 },
    source: { color: c.placeholder, fontSize: 12, fontWeight: "500", lineHeight: 17 },
  });
