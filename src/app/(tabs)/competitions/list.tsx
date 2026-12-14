import { type Href, router } from "expo-router";
import React, { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { CardGrid } from "@/components/CardGrid";
import { CardLink } from "@/components/CardLink";
import { clubHref } from "@/components/ClubLink";
import { FeaturedCard } from "@/components/FeaturedCard";
import {
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Search,
  Shield,
  Trophy,
  User,
} from "@/components/icons";
import { LeagueIcon } from "@/components/LeagueIcon";
import { PressableScale } from "@/components/PressableScale";
import { ScreenHeader } from "@/components/ScreenHeader";
import { SeasonTile } from "@/components/SeasonTile";
import { SectionHeader } from "@/components/SectionHeader";
import { SpecialtyLabel } from "@/components/SpecialtyLabel";
import type { Palette } from "@/constants/colors";
import { LEAGUES } from "@/constants/leagues";
import { displayClubName } from "@/features/clubs/clubName";
import {
  formatSeason,
  groupBySeason,
  keepSeasonTogether,
  type SeasonGroup,
  seasonTileName,
  splitPreviousSeasons,
  toSeasonBlocks,
} from "@/features/competitions/seasons";
import { useCompetitions } from "@/hooks/use-competitions";
import { useWebLayout } from "@/hooks/use-layout";
import { useTheme, useThemedStyles } from "@/hooks/use-theme";
import {
  type FollowedCategory,
  hasFavourites,
  selectLeagueFavourites,
  useFavouritesStore,
} from "@/store/favourites-store";
import { useLeagueStore } from "@/store/league-store";
import type { Competition } from "@/types/competition";

const competitionHref = (id: string): Extract<Href, string> =>
  `/(tabs)/competitions/details?id=${id}`;

const playerHref = (licence: string): Extract<Href, string> =>
  `/(tabs)/competitions/player?licence=${encodeURIComponent(licence)}`;

const categoryHref = (c: FollowedCategory): Extract<Href, string> =>
  `/(tabs)/competitions/details?id=${c.competitionId}&specialtyId=${c.specialtyId}&categoryId=${c.categoryId}`;

interface FollowedCardProps {
  href: Extract<Href, string>;
  icon: typeof Shield;
  /** The kind, above the title: "Club", "Joueur", "Catégorie". */
  kind: string;
  title: string;
  /** The specialty name, shown with its pictograms in place of a plain title. */
  specialty?: boolean;
  /** The lines under the title, joined by " · " on screen and by commas for screen readers. */
  meta?: string[];
  hint: string;
  testID: string;
}

function FollowedCard({
  href,
  icon: Icon,
  kind,
  title,
  specialty,
  meta,
  hint,
  testID,
}: FollowedCardProps) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <CardLink
      style={[styles.card, styles.iconCard]}
      href={href}
      accessibilityRole="button"
      accessibilityLabel={[kind, title, ...(meta ?? [])].join(", ")}
      accessibilityHint={hint}
      testID={testID}
    >
      <View style={styles.iconTile}>
        <Icon color={colors.red} size={18} />
      </View>
      <View style={styles.followedBody}>
        <Text style={styles.followedKind}>{kind}</Text>
        {specialty ? (
          <SpecialtyLabel name={title} textStyle={styles.followedTitle} />
        ) : (
          <Text style={styles.followedTitle}>{title}</Text>
        )}
        {meta ? (
          <Text style={styles.cardMeta}>{meta.map(keepSeasonTogether).join(" · ")}</Text>
        ) : null}
      </View>
      <ChevronRight color={colors.muted} size={18} />
    </CardLink>
  );
}

/**
 * "Suivis": a shortcut to each club, player and category followed in the league, from the
 * names saved with them, so it shows offline. None when the league has no favourite.
 */
function FollowedSection({ leagueId, columns }: { leagueId: string | null; columns: number }) {
  const { t } = useTranslation();
  const styles = useThemedStyles(makeStyles);
  const favourites = useFavouritesStore(selectLeagueFavourites(leagueId));
  if (!hasFavourites(favourites)) return null;

  return (
    <View style={styles.section} testID="followed-section">
      <SectionHeader eyebrow={t("follow.section_eyebrow")} title={t("follow.section_title")} />
      <CardGrid columns={columns} style={styles.list}>
        {favourites.clubs.map((club) => (
          <FollowedCard
            key={`club-${club.id}`}
            href={clubHref(club.id)}
            icon={Shield}
            kind={t("club.eyebrow")}
            title={displayClubName(club.name)}
            hint={t("club.open_hint")}
            testID={`followed-club-${club.id}`}
          />
        ))}
        {favourites.players.map((player) => {
          const licence = t("ranking.licence", { licence: player.licence });
          return (
            <FollowedCard
              key={`player-${player.licence}`}
              href={playerHref(player.licence)}
              icon={User}
              kind={t("player.eyebrow")}
              title={player.name ?? licence}
              meta={player.name ? [licence] : undefined}
              hint={t("player.open_hint")}
              testID={`followed-player-${player.licence}`}
            />
          );
        })}
        {favourites.categories.map((category) => {
          const key = `${category.competitionId}-${category.specialtyId}-${category.categoryId}`;
          return (
            <FollowedCard
              key={`category-${key}`}
              href={categoryHref(category)}
              icon={Trophy}
              kind={t("category.title")}
              title={category.specialtyName}
              specialty
              meta={[category.categoryName, category.competitionName]}
              hint={t("follow.category_hint")}
              testID={`followed-category-${key}`}
            />
          );
        })}
      </CardGrid>
    </View>
  );
}

interface Tile {
  competition: Competition;
  eyebrow?: string;
  title: string;
}

export default function CompetitionsListScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { columns, cellWidth } = useWebLayout();
  const { data: competitions, isPending, isError, error } = useCompetitions();
  const selectedLeagueId = useLeagueStore((s) => s.selectedLeagueId);
  const [expanded, setExpanded] = useState(false);

  const league = LEAGUES.find((l) => l.id === selectedLeagueId);
  const list = useMemo(() => competitions ?? [], [competitions]);
  const seasons = useMemo(() => groupBySeason(list), [list]);

  const renderCard = (item: Competition) => (
    <CardLink
      key={item.id}
      style={styles.card}
      href={competitionHref(item.id)}
      accessibilityRole="button"
      accessibilityLabel={[item.name, item.level, item.year].filter(Boolean).join(", ")}
      testID={`competition-card-${item.id}`}
    >
      <View style={styles.rowBetween}>
        <Text style={styles.cardTitle}>{keepSeasonTogether(item.name)}</Text>
        {item.level && <Text style={styles.cardLevel}>{item.level}</Text>}
      </View>
      {item.year != null && <Text style={styles.cardMeta}>{item.year}</Text>}
    </CardLink>
  );

  // Two tiles per row on a phone, two per grid column on a wider web window: each in a cell
  // without padding, so a short last row keeps its tiles at the same width as the others.
  const tilesPerRow = 2 * columns;
  const renderTiles = (tiles: Tile[], variant: "season" | "name") => {
    const rows: Tile[][] = [];
    for (let i = 0; i < tiles.length; i += tilesPerRow) rows.push(tiles.slice(i, i + tilesPerRow));
    return rows.map((row) => (
      <View key={row[0].competition.id} style={styles.gridRow}>
        {row.map((tile) => (
          <View key={tile.competition.id} style={styles.gridCell}>
            <SeasonTile
              eyebrow={tile.eyebrow}
              title={tile.title}
              variant={variant}
              href={competitionHref(tile.competition.id)}
              accessibilityLabel={tile.competition.name}
              testID={`competition-card-${tile.competition.id}`}
            />
          </View>
        ))}
        {Array.from({ length: tilesPerRow - row.length }, (_, e) => (
          <View key={`empty-${e}`} style={styles.gridCell} />
        ))}
      </View>
    ));
  };

  const renderSeasonGrid = (groups: SeasonGroup[], current: SeasonGroup) =>
    toSeasonBlocks(groups).map((block) =>
      block.kind === "seasons" ? (
        <View key={`seasons-${block.groups[0].season.start}`} style={styles.grid}>
          {renderTiles(
            block.groups.map(({ season, competitions: [{ competition, label }] }) => ({
              competition,
              eyebrow: seasonTileName(label, current),
              title: formatSeason(season),
            })),
            "season",
          )}
        </View>
      ) : (
        <View key={`season-${block.group.season.start}`} style={styles.grid}>
          <Text style={styles.seasonHeading} accessibilityRole="header">
            {t("competitions.season_heading", { season: formatSeason(block.group.season) })}
          </Text>
          {renderTiles(
            block.group.competitions.map(({ competition, label }) => ({
              competition,
              title: label,
            })),
            "name",
          )}
        </View>
      ),
    );

  const renderSeasons = () => {
    if (!seasons) return null;
    const [lead, ...rest] = seasons.current.competitions;
    const { shown, hidden } = splitPreviousSeasons(seasons.previous);

    return (
      <>
        <CardGrid columns={columns} style={styles.list}>
          <FeaturedCard
            eyebrow={t("competitions.current_season")}
            title={keepSeasonTogether(lead.competition.name)}
            footer={t("competitions.see_results")}
            href={competitionHref(lead.competition.id)}
            testID={`competition-card-${lead.competition.id}`}
          />
          {rest.map(({ competition }) => renderCard(competition))}
        </CardGrid>

        {shown.length > 0 && (
          <>
            <SectionHeader
              eyebrow={t("competitions.previous_eyebrow")}
              title={t("competitions.previous_title")}
            />
            <View style={styles.list}>
              {renderSeasonGrid(expanded ? seasons.previous : shown, seasons.current)}
              {hidden.length > 0 && (
                <Pressable
                  style={({ pressed }) => [
                    styles.toggle,
                    // In the grid, a cell wide and centered under the tiles, not the full width.
                    columns > 1 && { width: cellWidth, alignSelf: "center" },
                    pressed && styles.togglePressed,
                  ]}
                  onPress={() => setExpanded((value) => !value)}
                  accessibilityRole="button"
                  aria-expanded={expanded}
                  testID="all-seasons-toggle"
                >
                  <Text style={styles.toggleLabel}>
                    {expanded ? t("competitions.fewer_seasons") : t("competitions.all_seasons")}
                  </Text>
                  {expanded ? (
                    <ChevronUp color={colors.ink} size={18} />
                  ) : (
                    <ChevronDown color={colors.ink} size={18} />
                  )}
                </Pressable>
              )}
            </View>
          </>
        )}

        {seasons.others.length > 0 && (
          <>
            <SectionHeader
              eyebrow={t("competitions.others_eyebrow")}
              title={t("competitions.others_title")}
            />
            <CardGrid columns={columns} style={styles.list}>
              {seasons.others.map(renderCard)}
            </CardGrid>
          </>
        )}
      </>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        testID="competitions-screen"
      >
        <ScreenHeader
          backLabel={t("competitions.back")}
          title={t("competitions.title")}
          subtitle={league?.name}
          trailing={league && <LeagueIcon league={league} onBand />}
        />

        <View style={styles.body}>
          <FollowedSection leagueId={selectedLeagueId} columns={columns} />

          {/* A card like the others: one cell wide in the grid. */}
          <CardGrid columns={columns} style={styles.list}>
            <PressableScale
              style={[styles.card, styles.iconCard]}
              onPress={() => router.push("/(tabs)/competitions/player-search")}
              accessibilityRole="button"
              accessibilityLabel={t("competitions.find_player")}
              accessibilityHint={t("competitions.find_player_subtitle")}
              testID="find-player-card"
            >
              <View style={styles.iconTile}>
                <Search color={colors.red} size={18} />
              </View>
              <View style={styles.iconCardBody}>
                <Text style={styles.cardTitle}>{t("competitions.find_player")}</Text>
                <Text style={styles.cardMeta}>{t("competitions.find_player_subtitle")}</Text>
              </View>
              <ChevronRight color={colors.muted} size={18} />
            </PressableScale>
          </CardGrid>

          {isPending && (
            <View style={styles.centered}>
              <ActivityIndicator
                color={colors.red}
                size="large"
                accessibilityLabel={t("common.loading")}
              />
            </View>
          )}

          {isError && (
            <View style={styles.errorBox} accessibilityRole="alert">
              <Text style={styles.errorText}>
                {error instanceof Error ? error.message : t("competitions.error_load")}
              </Text>
            </View>
          )}

          {!isPending && !isError && list.length === 0 && (
            <View style={styles.emptyBox} testID="competitions-empty">
              <Text style={styles.emptyText}>{t("competitions.empty")}</Text>
            </View>
          )}

          {seasons
            ? renderSeasons()
            : list.length > 0 && (
                <>
                  <SectionHeader
                    eyebrow={t("competitions.all_eyebrow")}
                    title={t("competitions.season_title")}
                    subtitle={t("competitions.season_subtitle")}
                  />
                  <CardGrid columns={columns} style={styles.list}>
                    {list.map(renderCard)}
                  </CardGrid>
                </>
              )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: c.redFill },
    scroll: { backgroundColor: c.cream },
    content: { paddingBottom: 120 },
    body: { paddingHorizontal: 20, paddingTop: 22, gap: 22 },
    centered: {
      paddingVertical: 60,
      alignItems: "center",
    },
    errorBox: {
      borderRadius: 16,
      backgroundColor: c.redSoft,
      padding: 16,
      borderWidth: 1,
      borderColor: "rgba(200,16,46,0.2)",
    },
    errorText: { color: c.red, fontSize: 14, fontWeight: "600" },
    emptyBox: {
      borderRadius: 16,
      backgroundColor: c.white,
      padding: 20,
      borderWidth: 1,
      borderColor: c.line,
      alignItems: "center",
    },
    emptyText: { color: c.muted, fontSize: 14, fontWeight: "600", textAlign: "center" },
    list: { gap: 12 },
    card: {
      borderRadius: 20,
      backgroundColor: c.card,
      padding: 18,
      borderWidth: 1,
      borderColor: c.line,
      gap: 8,
    },
    rowBetween: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      gap: 12,
    },
    cardTitle: { color: c.ink, fontSize: 18, fontWeight: "800", flex: 1 },
    cardLevel: { color: c.muted, fontSize: 13, fontWeight: "600" },
    cardMeta: { color: c.muted, fontSize: 13 },
    iconCard: { flexDirection: "row", alignItems: "center", gap: 12 },
    iconTile: {
      width: 36,
      height: 36,
      borderRadius: 12,
      backgroundColor: c.redSoft,
      alignItems: "center",
      justifyContent: "center",
    },
    iconCardBody: { flex: 1, gap: 2 },
    section: { gap: 12 },
    followedBody: { flex: 1, gap: 4 },
    followedKind: {
      color: c.muted,
      fontSize: 11,
      fontWeight: "800",
      letterSpacing: 0.8,
      textTransform: "uppercase",
    },
    followedTitle: { color: c.ink, fontSize: 16, fontWeight: "800", lineHeight: 21 },
    grid: { gap: 12 },
    gridRow: { flexDirection: "row", gap: 12 },
    gridCell: { flex: 1 },
    seasonHeading: {
      color: c.ink,
      fontSize: 13,
      fontWeight: "800",
      letterSpacing: 0.8,
      textTransform: "uppercase",
      marginTop: 4,
    },
    toggle: {
      minHeight: 44,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      borderRadius: 9999,
      backgroundColor: c.white,
      borderWidth: 1,
      borderColor: c.line,
      paddingHorizontal: 20,
    },
    togglePressed: { backgroundColor: c.line },
    toggleLabel: { color: c.ink, fontSize: 15, fontWeight: "700" },
  });
