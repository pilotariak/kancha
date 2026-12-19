import { useLocalSearchParams } from "expo-router";
import React from "react";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { MapPin, Navigation } from "@/components/icons";
import { ListGroup, ROW_INSET } from "@/components/ListGroup";
import { ScreenHeader } from "@/components/ScreenHeader";
import { mapAvailable, VenuePinMap } from "@/components/venue-map";
import type { Palette } from "@/constants/colors";
import type { Translate } from "@/features/slots/format";
import { directionsUrl } from "@/features/venues/directions";
import {
  amenities,
  type CourtFact,
  courtFacts,
  formatCounts,
  formatDataDate,
  formatOpening,
  formatSize,
  numberCourts,
} from "@/features/venues/facts";
import type { Venue } from "@/features/venues/types";
import { type InteractionState, showsFocusRing } from "@/hooks/use-interaction-styles";
import { useTextColumn } from "@/hooks/use-layout";
import { useTheme, useThemedStyles } from "@/hooks/use-theme";
import { useVenue } from "@/hooks/use-venues";

const isWeb = Platform.OS === "web";

/** One fact of a court as its row's label and value. */
function factWords(t: Translate, fact: CourtFact): { label: string; value: string } {
  const label = String(t(`venues.fact.${fact.key}`));
  switch (fact.key) {
    case "nature":
      return { label, value: String(t(`venues.nature.${fact.nature}`)) };
    case "size":
      return { label, value: formatSize(t, fact.length, fact.width) };
    case "floor":
      return { label, value: String(t(`venues.floor.${fact.floor}`)) };
    case "stands":
      return { label, value: String(t("venues.stands", { count: fact.count })) };
    case "opened":
      return { label, value: formatOpening(t, fact.opened) };
    case "lit":
      return { label, value: String(t("venues.yes")) };
    case "free":
      return { label, value: String(t("venues.free_access")) };
  }
}

/** A row of a grouped list: a label on the left, a value on the right. */
function Row({ label, value, testID }: { label: string; value?: string; testID?: string }) {
  const styles = useThemedStyles(makeStyles);
  return (
    <View
      style={styles.row}
      accessible
      accessibilityLabel={value ? `${label}: ${value}` : label}
      testID={testID}
    >
      <Text style={value ? styles.rowLabel : styles.rowItem}>{label}</Text>
      {value ? <Text style={styles.rowValue}>{value}</Text> : null}
    </View>
  );
}

/**
 * "Directions": a real link on web, which opens Google Maps in a new tab and which the browser
 * can open elsewhere; on iOS and Android a button that hands the maps link to the system.
 * react-native-web renders a Pressable with `href` as an `<a>`; its press handler never prevents
 * the click, so web gets no `onPress`, or the link would open twice.
 */
function DirectionsButton({ venue }: { venue: Venue }) {
  const { t } = useTranslation();
  const styles = useThemedStyles(makeStyles);
  const url = directionsUrl(Platform.OS, venue);
  const action = isWeb
    ? { href: url, hrefAttrs: { target: "_blank", rel: "noopener" }, accessibilityRole: "link" }
    : { onPress: () => void Linking.openURL(url), accessibilityRole: "button" };

  return (
    <Pressable
      style={(state: InteractionState) => [
        styles.directions,
        (state.pressed || state.hovered) && styles.directionsActive,
        showsFocusRing(state) && styles.directionsFocus,
      ]}
      {...(action as object)}
      accessibilityHint={t("venues.directions_hint")}
      testID="venue-directions"
    >
      <Navigation color="#FFFFFF" size={16} />
      <Text style={styles.directionsLabel}>{t("venues.directions")}</Text>
    </Pressable>
  );
}

function VenueDetails({ venue, generatedAt }: { venue: Venue; generatedAt: string }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const tr = t as Translate;
  const courts = numberCourts(venue.courts);
  const onSite = amenities(venue);
  const place = [venue.postcode, venue.town].filter(Boolean).join(" ");

  return (
    <>
      <View style={styles.addressCard} testID="venue-address">
        {mapAvailable ? (
          <VenuePinMap venue={venue} style={styles.pinMap} testID="venue-map" />
        ) : null}
        <View style={styles.addressBody}>
          <View
            style={styles.addressRow}
            accessible
            accessibilityLabel={[t("venues.address"), venue.address, place]
              .filter(Boolean)
              .join(", ")}
          >
            <MapPin color={colors.muted} size={18} />
            <View style={styles.addressText}>
              {venue.address ? <Text style={styles.addressLine}>{venue.address}</Text> : null}
              <Text style={venue.address ? styles.addressPlace : styles.addressLine}>{place}</Text>
            </View>
          </View>
          <DirectionsButton venue={venue} />
        </View>
      </View>

      {courts.map(({ court, number }, i) => {
        const kind = String(t(`venues.kind.${court.kind}`));
        const facts = courtFacts(court);
        return (
          <ListGroup
            key={`${court.kind}-${i}`}
            title={number ? String(t("venues.court_number", { kind, number })) : kind}
            testID={`venue-court-${i}`}
          >
            {facts.length > 0 ? (
              facts.map((fact) => {
                const { label, value } = factWords(tr, fact);
                return <Row key={fact.key} label={label} value={value} />;
              })
            ) : (
              <Row label={t("venues.not_stated")} />
            )}
          </ListGroup>
        );
      })}

      <ListGroup title={t("venues.amenities")} testID="venue-amenities">
        {onSite.length > 0 ? (
          onSite.map((amenity) => (
            <Row
              key={amenity.key}
              label={
                amenity.key === "changingRooms"
                  ? t("venues.amenity.changingRooms", { count: amenity.count })
                  : t(`venues.amenity.${amenity.key}`)
              }
            />
          ))
        ) : (
          <Row label={t("venues.not_stated")} />
        )}
      </ListGroup>

      <ListGroup title={t("venues.accessibility")} testID="venue-accessibility">
        {venue.mobility || venue.sensory ? (
          [
            venue.mobility ? (
              <Row
                key="mobility"
                label={t("venues.mobility")}
                value={venue.mobility.map((p) => t(`venues.place.${p}`)).join(", ")}
              />
            ) : null,
            venue.sensory ? (
              <Row
                key="sensory"
                label={t("venues.sensory")}
                value={venue.sensory.map((p) => t(`venues.place.${p}`)).join(", ")}
              />
            ) : null,
          ].filter(Boolean)
        ) : (
          <Row label={t("venues.not_stated")} />
        )}
      </ListGroup>

      <Text style={styles.source} testID="venue-source">
        {t("venues.source", { date: formatDataDate(tr, generatedAt) })}
      </Text>
    </>
  );
}

export default function VenueScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const column = useTextColumn();
  const { id = "" } = useLocalSearchParams<{ id: string }>();
  // `isPending`, not `isLoading`: the static web export renders without the id, and its HTML
  // must match the client's first render, a spinner.
  const { data, isPending } = useVenue(id);
  const venue = data?.venue ?? null;

  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        testID="venue-screen"
      >
        <ScreenHeader
          backLabel={t("common.back")}
          eyebrow={venue ? formatCounts(t as Translate, venue) : t("venues.detail_title")}
          title={venue?.name ?? t("venues.detail_title")}
          subtitle={venue ? [venue.postcode, venue.town].filter(Boolean).join(" ") : undefined}
          loading={isPending}
          column={column}
        />
        <View style={[styles.body, column]}>
          {isPending ? (
            <View style={styles.centered}>
              <ActivityIndicator
                color={colors.red}
                size="large"
                accessibilityLabel={t("common.loading")}
              />
            </View>
          ) : venue && data ? (
            <VenueDetails venue={venue} generatedAt={data.generatedAt} />
          ) : (
            <View style={styles.emptyBox} testID="venue-not-found">
              <Text style={styles.emptyText}>{t("venues.not_found")}</Text>
            </View>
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

    // Address and directions
    // The map fills the card's top, its corners clipped by the card.
    addressCard: {
      overflow: "hidden",
      borderRadius: 20,
      backgroundColor: c.white,
      borderWidth: 1,
      borderColor: c.line,
    },
    pinMap: { height: 180, backgroundColor: c.line },
    addressBody: { gap: 16, padding: ROW_INSET },
    addressRow: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
    addressText: { flex: 1, gap: 2 },
    addressLine: { color: c.ink, fontSize: 15, fontWeight: "700", lineHeight: 20 },
    addressPlace: { color: c.placeholder, fontSize: 14, fontWeight: "600", lineHeight: 19 },
    directions: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      alignSelf: "flex-start",
      gap: 8,
      minHeight: 48,
      paddingHorizontal: 22,
      borderRadius: 9999,
      backgroundColor: c.redFill,
    },
    directionsActive: { backgroundColor: c.redDark },
    directionsFocus: {
      outlineColor: c.red,
      outlineStyle: "solid",
      outlineWidth: 2,
      outlineOffset: 2,
    },
    directionsLabel: { color: "#FFFFFF", fontSize: 15, fontWeight: "800" },

    // Grouped rows, as the About screen's
    row: {
      paddingHorizontal: ROW_INSET,
      paddingVertical: 14,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 12,
    },
    rowLabel: { color: c.placeholder, fontSize: 14, fontWeight: "600" },
    rowItem: { color: c.ink, fontSize: 15, fontWeight: "700", flexShrink: 1 },
    rowValue: {
      color: c.ink,
      fontSize: 15,
      fontWeight: "700",
      flexShrink: 1,
      textAlign: "right",
    },
    source: { color: c.placeholder, fontSize: 12, fontWeight: "500", lineHeight: 17 },
  });
