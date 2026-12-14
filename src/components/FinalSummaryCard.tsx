import { router } from "expo-router";
import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { ChevronDown, ChevronRight, Trophy } from "@/components/icons";
import { StatusPill } from "@/components/StatusPill";
import type { Palette } from "@/constants/colors";
import {
  factsText,
  finalDateText,
  finalLabel,
  type FinalSummary,
  scoreText,
  semiFinalistsLabel,
  type SummaryPlayer,
  type SummaryTeam,
  winnersLineLabel,
} from "@/features/competitions/finalSummary";
import {
  type InteractionState,
  showsFocusRing,
  useInteractionStyles,
} from "@/hooks/use-interaction-styles";
import { useTheme, useThemedStyles } from "@/hooks/use-theme";

/** A winner with a licence: a pill that opens the player, as in the ranking. */
function WinnerLink({ player }: { player: SummaryPlayer & { licence: string } }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const interaction = useInteractionStyles();

  return (
    <Pressable
      onPress={() =>
        router.push({
          pathname: "/(tabs)/competitions/player",
          params: { licence: player.licence },
        })}
      hitSlop={4}
      accessibilityRole="button"
      accessibilityLabel={player.name}
      accessibilityHint={t("player.open_hint")}
      style={(state: InteractionState) => [
        styles.playerLink,
        (state.pressed || state.hovered) && styles.playerLinkPressed,
        showsFocusRing(state) && interaction.focusRing,
      ]}
      testID={`final-summary-player-${player.licence}`}
    >
      <Text style={styles.playerLinkLabel}>{player.name}</Text>
      <ChevronRight color={colors.muted} size={14} />
    </Pressable>
  );
}

/** A team on two lines: its players, then its club. A team without lineup is its club alone. */
function TeamLines({ team, prefix }: { team: SummaryTeam; prefix?: (name: string) => string }) {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.teamLines}>
      <Text style={styles.teamName}>{prefix ? prefix(team.name) : team.name}</Text>
      {team.players.length > 0 ? <Text style={styles.club}>{team.club}</Text> : null}
    </View>
  );
}

/**
 * What a finished competition comes down to, in place of the progress row: the winners, the
 * final, the losing semi-finalists and a few facts. Each part reads as one sentence to screen readers; the
 * winners' links stay their own buttons.
 *
 * `collapsible` folds it to one line, the winners and the final's score, where the card would
 * push the content under it off the first screen (the bracket view on a phone). That line is a
 * button, which opens the whole card; the card's head is then the button that folds it again.
 */
export function FinalSummaryCard(
  { summary, collapsible = false }: { summary: FinalSummary; collapsible?: boolean },
) {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const interaction = useInteractionStyles();
  const locale = i18n.resolvedLanguage ?? "en";
  const { winners } = summary;
  const date = finalDateText(summary, locale);
  const [expanded, setExpanded] = useState(false);
  const folded = collapsible && !expanded;

  const trophy = (
    <View style={styles.trophy} aria-hidden>
      <Trophy color={colors.amber} size={18} />
    </View>
  );
  const head = collapsible
    ? (
      <Pressable
        onPress={() => setExpanded((open) => !open)}
        accessibilityRole="button"
        accessibilityLabel={folded ? winnersLineLabel(summary, t) : t("final_summary.title")}
        // accessibilityState is dropped on web: aria-expanded carries the state everywhere.
        aria-expanded={expanded}
        style={(state: InteractionState) => [
          styles.head,
          styles.headButton,
          folded && styles.headFolded,
          (state.pressed || state.hovered) && styles.headActive,
          showsFocusRing(state) && interaction.focusRing,
        ]}
        testID="final-summary-toggle"
      >
        {trophy}
        {folded
          ? (
            <>
              <Text style={styles.title} numberOfLines={1} testID="final-summary-line-winners">
                {winners.name}
              </Text>
              <Text style={styles.lineScore} testID="final-summary-line-score">
                {scoreText(summary.sets)}
              </Text>
            </>
          )
          : (
            <>
              <Text style={styles.title}>{t("final_summary.title")}</Text>
              <StatusPill label={t("details.finished")} tone="dark" />
            </>
          )}
        <View style={expanded && styles.chevronOpen}>
          <ChevronDown color={colors.muted} size={18} />
        </View>
      </Pressable>
    )
    : (
      <View style={styles.head}>
        {trophy}
        <Text style={styles.title} accessibilityRole="header">{t("final_summary.title")}</Text>
        <StatusPill label={t("details.finished")} tone="dark" />
      </View>
    );

  if (folded) {
    return <View style={[styles.card, styles.cardFolded]} testID="final-summary">{head}</View>;
  }

  return (
    <View style={styles.card} testID="final-summary">
      {head}

      <View style={styles.section}>
        {winners.players.length > 0
          ? (
            <View style={styles.players}>
              {winners.players.map((player) =>
                player.licence
                  ? (
                    <WinnerLink
                      key={player.licence}
                      player={{ name: player.name, licence: player.licence }}
                    />
                  )
                  : <Text key={player.name} style={styles.winnerName}>{player.name}</Text>
              )}
            </View>
          )
          : null}
        <Text
          style={winners.players.length > 0 ? styles.club : styles.winnerName}
          testID="final-summary-club"
        >
          {winners.club}
        </Text>
      </View>

      <View
        style={[styles.section, styles.sectionLine]}
        accessible
        accessibilityLabel={finalLabel(summary, t, locale)}
        role="group"
        testID="final-summary-final"
      >
        <View style={styles.sectionInner} aria-hidden>
          <Text style={styles.sectionLabel}>
            {t("rounds.F")}
            {date ? <Text style={styles.sectionDate}>{` · ${date}`}</Text> : null}
          </Text>
          <View style={styles.finalRow}>
            {/* The digits sit in their own Text: they take the condensed font (#115). */}
            <Text style={styles.finalScore}>{scoreText(summary.sets)}</Text>
            <TeamLines
              team={summary.runnerUp}
              prefix={(team) => t("final_summary.against", { team })}
            />
          </View>
        </View>
      </View>

      {summary.semiFinalists.length > 0
        ? (
          <View
            style={[styles.section, styles.sectionLine]}
            accessible
            accessibilityLabel={semiFinalistsLabel(summary, t)}
            role="group"
            testID="final-summary-semi-finalists"
          >
            <View style={styles.sectionInner} aria-hidden>
              <Text style={styles.sectionLabel}>{t("final_summary.semi_finalists")}</Text>
              {summary.semiFinalists.map((team, i) => <TeamLines key={i} team={team} />)}
            </View>
          </View>
        )
        : null}

      <Text style={[styles.facts, styles.sectionLine]} testID="final-summary-facts">
        {factsText(summary, t, locale)}
      </Text>
    </View>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    card: {
      borderRadius: 16,
      backgroundColor: c.white,
      borderWidth: 1,
      borderColor: c.line,
      paddingHorizontal: 14,
      paddingVertical: 12,
    },
    // Folded, the card is its 44px button and little more (48px): every pixel it gives back is
    // the bracket's.
    cardFolded: { paddingVertical: 7 },
    head: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 10 },
    trophy: {
      width: 32,
      height: 32,
      borderRadius: 16,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: c.amberBg,
    },
    title: { flex: 1, color: c.ink, fontSize: 15, fontWeight: "800", lineHeight: 20 },
    // The head as a button (`collapsible`): 44px tall for the touch, 8px wider than the head for
    // the pressed fill, with the margins that keep the card's measures.
    headButton: {
      minHeight: 44,
      marginTop: -6,
      marginBottom: 4,
      marginHorizontal: -8,
      paddingHorizontal: 8,
      borderRadius: 10,
    },
    headFolded: { marginBottom: -6 },
    headActive: { backgroundColor: c.cream },
    // Folded: the final's score after the winners, in the final's digits, a size down.
    lineScore: {
      color: c.ink,
      fontSize: 17,
      fontWeight: "800",
      lineHeight: 20,
      fontVariant: ["tabular-nums"],
    },
    chevronOpen: { transform: [{ rotate: "180deg" }] },

    // Parts of the card, split by hairlines.
    section: { gap: 6, paddingBottom: 12 },
    sectionLine: { borderTopWidth: 1, borderTopColor: c.line, paddingTop: 12 },
    sectionInner: { gap: 6 },
    sectionLabel: {
      color: c.muted,
      fontSize: 11,
      fontWeight: "700",
      letterSpacing: 0.6,
      textTransform: "uppercase",
      lineHeight: 16,
    },
    sectionDate: {
      fontSize: 12,
      fontWeight: "600",
      letterSpacing: 0,
      textTransform: "none",
    },

    // Winners: their players as links, wrapping, then their club.
    players: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
    winnerName: { color: c.ink, fontSize: 14, fontWeight: "700", lineHeight: 18 },
    // 36pt tall plus a 4pt hit slop on each side reaches the 44pt touch target.
    playerLink: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      minHeight: 36,
      paddingHorizontal: 12,
      borderRadius: 18,
      backgroundColor: c.cream,
      borderWidth: 1,
      borderColor: c.line,
    },
    playerLinkPressed: { backgroundColor: c.line },
    playerLinkLabel: { color: c.ink, fontSize: 14, fontWeight: "700", flexShrink: 1 },
    club: { color: c.muted, fontSize: 12, fontWeight: "600", lineHeight: 16 },

    // Final: the score, then the beaten team.
    finalRow: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
    finalScore: {
      color: c.ink,
      fontSize: 20,
      fontWeight: "800",
      lineHeight: 22,
      fontVariant: ["tabular-nums"],
    },
    teamLines: { flex: 1, minWidth: 0 },
    teamName: { color: c.text, fontSize: 13, fontWeight: "600", lineHeight: 18 },

    facts: { color: c.muted, fontSize: 12, fontWeight: "600", lineHeight: 16 },
  });
