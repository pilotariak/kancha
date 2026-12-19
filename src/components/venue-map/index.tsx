import { isRunningInExpoGo } from "expo";
import React, { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { type NativeSyntheticEvent, StyleSheet, Text, View } from "react-native";

import {
  CLUSTER_MAX_ZOOM,
  CLUSTER_RADIUS,
  FRANCE_BOUNDS,
  hereLayer,
  HERE_SOURCE,
  LAYERS,
  type MapLayer,
  mapStyle,
  pickFeature,
  pinLayer,
  pointCollection,
  venueCollection,
  VENUE_ZOOM,
  venueLayers,
  VENUES_SOURCE,
} from "@/features/venues/map";
import type { Palette } from "@/constants/colors";
import { useTheme, useThemedStyles } from "@/hooks/use-theme";

import type { CameraMove, VenueMapProps, VenuePinMapProps } from "./types";

type MapLibreModule = typeof import("@maplibre/maplibre-react-native");
type CameraRef = import("@maplibre/maplibre-react-native").CameraRef;
type MapRef = import("@maplibre/maplibre-react-native").MapRef;
type GeoJSONSourceRef = import("@maplibre/maplibre-react-native").GeoJSONSourceRef;
type LayerProps = import("@maplibre/maplibre-react-native").LayerProps;
type PressEvent = import("@maplibre/maplibre-react-native").PressEvent;
type PressEventWithFeatures = import("@maplibre/maplibre-react-native").PressEventWithFeatures;

/**
 * MapLibre Native is native code that Expo Go does not have: there the module is never loaded,
 * and the Venues tab shows its list only. A development build has it (AGENTS.md).
 */
const MapLibre: MapLibreModule | null = isRunningInExpoGo()
  ? null
  : // eslint-disable-next-line @typescript-eslint/no-require-imports
    (require("@maplibre/maplibre-react-native") as MapLibreModule);

export const mapAvailable = MapLibre !== null;

const EMPTY = { type: "FeatureCollection", features: [] } as const;

const asLayer = (layer: MapLayer) => layer as unknown as LayerProps;

/** Around the venues the map fits, plus the bars over its foot. */
const fitPadding = (bottomInset: number) => ({
  top: 48,
  right: 48,
  bottom: 48 + bottomInset,
  left: 48,
});

/** The gap between the map's edges and its credits. */
const ORNAMENT = 8;

/** Where a new map starts: on the last move asked, made while the list showed, or on France. */
const startView = (move: CameraMove | null, bottomInset: number) =>
  !move
    ? {
        bounds: FRANCE_BOUNDS,
        padding: { top: 24, right: 24, bottom: 24 + bottomInset, left: 24 },
      }
    : "bounds" in move
      ? { bounds: move.bounds, padding: fitPadding(bottomInset) }
      : {
          center: move.center,
          zoom: move.zoom,
          padding: { top: 0, right: 0, bottom: bottomInset, left: 0 },
        };

/**
 * OpenStreetMap's guidelines want its credit in sight, and MapLibre Native shows only its (i)
 * button, which keeps the links: this line says it at the map's foot, in place of the logo.
 */
function Credits({ bottom }: { bottom: number }) {
  const { t } = useTranslation();
  const styles = useThemedStyles(makeStyles);
  return (
    <Text style={[styles.credits, { bottom }]} numberOfLines={1}>
      {t("venues.map_attribution")}
    </Text>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    credits: {
      position: "absolute",
      left: ORNAMENT,
      maxWidth: "78%",
      color: c.text,
      fontSize: 10,
      fontWeight: "600",
      lineHeight: 14,
      paddingHorizontal: 6,
      paddingVertical: 1,
      borderRadius: 6,
      backgroundColor: c.card,
      overflow: "hidden",
      pointerEvents: "none",
    },
  });

export function VenueMap({
  venues,
  selectedId,
  onSelect,
  here,
  move,
  accessibilityLabel,
  bottomInset = 0,
  style,
  testID,
}: VenueMapProps) {
  const { colors, isDark } = useTheme();
  const mapRef = useRef<MapRef>(null);
  const cameraRef = useRef<CameraRef>(null);
  const sourceRef = useRef<GeoJSONSourceRef>(null);
  // The move the map starts on, made by its first view rather than by the camera.
  const first = useRef(move);

  useEffect(() => {
    const camera = cameraRef.current;
    if (!camera || !move || move === first.current) return;
    if ("bounds" in move) {
      camera.fitBounds(move.bounds, { padding: fitPadding(bottomInset), duration: 600 });
    } else {
      camera.flyTo({
        center: move.center,
        zoom: move.zoom,
        padding: { top: 0, right: 0, bottom: bottomInset, left: 0 },
        duration: 800,
      });
    }
    // A new inset alone is no move.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [move]);

  if (!MapLibre) return null;
  const { Map, Camera, GeoJSONSource, Layer } = MapLibre;

  const onSourcePress = (event: NativeSyntheticEvent<PressEventWithFeatures>) => {
    const pick = pickFeature(event.nativeEvent.features);
    if (!pick) return;
    if ("venue" in pick) onSelect(pick.venue);
    else {
      void sourceRef.current
        ?.getClusterExpansionZoom(pick.cluster)
        .then((zoom) => cameraRef.current?.easeTo({ center: pick.center, zoom, duration: 500 }));
    }
  };

  // A press on the bare map closes the summary; one on a marker is the source's.
  const onMapPress = (event: NativeSyntheticEvent<PressEvent | PressEventWithFeatures>) => {
    const { point } = event.nativeEvent;
    void mapRef.current
      ?.queryRenderedFeatures(point, { layers: [LAYERS.selected, LAYERS.venues, LAYERS.clusters] })
      .then((features) => {
        if (features.length === 0) onSelect(null);
      });
  };

  return (
    // One element for screen readers: they read the venues in the list view.
    <View
      style={style}
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
      testID={testID}
    >
      <Map
        ref={mapRef}
        style={{ flex: 1 }}
        mapStyle={mapStyle(isDark)}
        touchRotate={false}
        touchPitch={false}
        compass={false}
        logo={false}
        attributionPosition={{ bottom: bottomInset + ORNAMENT, right: ORNAMENT }}
        onPress={onMapPress}
      >
        <Camera ref={cameraRef} initialViewState={startView(first.current, bottomInset)} />
        <GeoJSONSource
          ref={sourceRef}
          id={VENUES_SOURCE}
          data={venueCollection(venues) as GeoJSON.FeatureCollection}
          cluster
          clusterRadius={CLUSTER_RADIUS}
          clusterMaxZoom={CLUSTER_MAX_ZOOM}
          onPress={onSourcePress}
        >
          {venueLayers(colors, selectedId).map((layer) => (
            <Layer key={layer.id} {...asLayer(layer)} />
          ))}
        </GeoJSONSource>
        <GeoJSONSource
          id={HERE_SOURCE}
          data={(here ? pointCollection(here) : EMPTY) as GeoJSON.FeatureCollection}
        >
          <Layer {...asLayer(hereLayer(colors))} />
        </GeoJSONSource>
      </Map>
      <Credits bottom={bottomInset + ORNAMENT} />
    </View>
  );
}

/**
 * The venue page's map: one marker, every gesture off, so it never takes a scroll of the page.
 * Hidden from screen readers: the address under it says where the venue is.
 */
export function VenuePinMap({ venue, style, testID }: VenuePinMapProps) {
  const { colors, isDark } = useTheme();
  if (!MapLibre) return null;
  const { Map, Camera, GeoJSONSource, Layer } = MapLibre;
  return (
    // Its gestures are off, not its touches: the attribution button stays in reach.
    <View
      style={style}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      testID={testID}
    >
      <Map
        style={{ flex: 1 }}
        mapStyle={mapStyle(isDark)}
        dragPan={false}
        touchZoom={false}
        doubleTapZoom={false}
        doubleTapHoldZoom={false}
        touchRotate={false}
        touchPitch={false}
        compass={false}
        logo={false}
        attributionPosition={{ bottom: ORNAMENT, right: ORNAMENT }}
      >
        <Camera initialViewState={{ center: [venue.lon, venue.lat], zoom: VENUE_ZOOM }} />
        <GeoJSONSource id="venue" data={pointCollection(venue) as GeoJSON.FeatureCollection}>
          <Layer {...asLayer(pinLayer(colors, "venue"))} />
        </GeoJSONSource>
      </Map>
      <Credits bottom={ORNAMENT} />
    </View>
  );
}
