import "maplibre-gl/dist/maplibre-gl.css";

import type {
  GeoJSONSource,
  LayerSpecification,
  Map as MapLibreMap,
  MapOptions,
} from "maplibre-gl";
import React, { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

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
  selectedFilter,
  VENUE_ZOOM,
  venueCollection,
  venueLayers,
  VENUES_SOURCE,
} from "@/features/venues/map";
import { useTheme } from "@/hooks/use-theme";

import type { CameraMove, VenueMapProps, VenuePinMapProps } from "./types";

/** On web the map needs WebGL, which only the map itself can tell: see `onUnavailable`. */
export const mapAvailable = true;

type MapLibre = typeof import("maplibre-gl");

/**
 * maplibre-gl touches `window` as it loads, so the static export, which renders every route in
 * Node, must never evaluate it: it is imported in an effect, which also puts it in a chunk of
 * its own, loaded when a map first shows.
 */
let loading: Promise<MapLibre> | null = null;
const loadMapLibre = () =>
  (loading ??= import("maplibre-gl").then(
    (module) => ((module as { default?: MapLibre }).default ?? module) as MapLibre,
  ));

const asLayer = (layer: MapLayer) => layer as unknown as LayerSpecification;

/**
 * Fired once the style is read: MapLibre fires it, but its event types leave it out
 * (maplibre-gl 5.24.2).
 */
const STYLE_LOAD = "style.load" as "load";

/** The DOM node of a react-native-web View. */
const nodeOf = (view: View | null) => view as unknown as HTMLElement | null;

/**
 * MapLibre's stylesheet makes its container `position: relative`, which overrides a View's
 * absolute position: it gets a node of its own, which fills the View that takes the style.
 */
const fill = { flex: 1 } as const;

/** The control strings MapLibre writes in the map, in the app's language. */
function useMapLocale(title: string): MapOptions["locale"] {
  const { t } = useTranslation();
  return {
    "Map.Title": title,
    "NavigationControl.ZoomIn": t("venues.zoom_in"),
    "NavigationControl.ZoomOut": t("venues.zoom_out"),
    "AttributionControl.ToggleAttribution": t("venues.map_credits"),
  };
}

export function VenueMap({
  venues,
  selectedId,
  onSelect,
  here,
  move,
  onUnavailable,
  accessibilityLabel,
  style,
  testID,
}: VenueMapProps) {
  const { colors, isDark } = useTheme();
  const locale = useMapLocale(accessibilityLabel);
  const container = useRef<View>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const [ready, setReady] = useState(false);
  // What the map shows when it is built again for the other theme.
  const latest = useRef({
    venues,
    selectedId,
    here,
    move,
    onSelect,
    onUnavailable,
    colors,
    locale,
  });
  latest.current = { venues, selectedId, here, move, onSelect, onUnavailable, colors, locale };
  const camera = useRef<{ center: [number, number]; zoom: number } | null>(null);
  // The last move this map made: each one is made once, not again when the map is rebuilt.
  const applied = useRef<CameraMove | null>(null);

  useEffect(() => {
    let cancelled = false;
    let map: MapLibreMap | null = null;
    void loadMapLibre()
      .then((gl) => {
        const element = nodeOf(container.current);
        if (cancelled || !element) return;
        // Built again for the other theme, the map stays where it was. New, it starts on the
        // last move asked, made while the list showed, or on France.
        const kept = camera.current;
        const asked = latest.current.move;
        applied.current = asked;
        try {
          map = new gl.Map({
            container: element,
            style: mapStyle(isDark),
            ...(kept ? { center: kept.center, zoom: kept.zoom } : startView(asked)),
            attributionControl: { compact: true },
            dragRotate: false,
            pitchWithRotate: false,
            touchPitch: false,
            locale: latest.current.locale,
          });
        } catch {
          latest.current.onUnavailable();
          return;
        }
        const built = map;
        built.touchZoomRotate.disableRotation();
        built.keyboard.disableRotation();
        built.addControl(new gl.NavigationControl({ showCompass: false }), "top-right");
        built.on("moveend", () => {
          const { lng, lat } = built.getCenter();
          camera.current = { center: [lng, lat], zoom: built.getZoom() };
        });
        // As soon as the style is read, not at `load`, which waits for every first tile.
        built.once(STYLE_LOAD, () => {
          const now = latest.current;
          built.addSource(VENUES_SOURCE, {
            type: "geojson",
            data: venueCollection(now.venues),
            cluster: true,
            clusterRadius: CLUSTER_RADIUS,
            clusterMaxZoom: CLUSTER_MAX_ZOOM,
          });
          built.addSource(HERE_SOURCE, {
            type: "geojson",
            data: now.here
              ? pointCollection(now.here)
              : { type: "FeatureCollection", features: [] },
          });
          for (const layer of venueLayers(now.colors, now.selectedId)) {
            built.addLayer(asLayer(layer));
          }
          built.addLayer(asLayer(hereLayer(now.colors)));
          setReady(true);
        });
        const pressable = [LAYERS.selected, LAYERS.venues, LAYERS.clusters];
        built.on("click", (event) => {
          if (!built.getLayer(LAYERS.venues)) return;
          const pick = pickFeature(built.queryRenderedFeatures(event.point, { layers: pressable }));
          if (!pick) latest.current.onSelect(null);
          else if ("venue" in pick) latest.current.onSelect(pick.venue);
          else {
            const source = built.getSource<GeoJSONSource>(VENUES_SOURCE);
            void source
              ?.getClusterExpansionZoom(pick.cluster)
              .then((zoom) => built.easeTo({ center: pick.center, zoom }));
          }
        });
        built.on("mousemove", (event) => {
          if (!built.getLayer(LAYERS.venues)) return;
          const over = built.queryRenderedFeatures(event.point, { layers: pressable }).length > 0;
          built.getCanvas().style.cursor = over ? "pointer" : "";
        });
        mapRef.current = built;
      })
      .catch(() => {
        if (!cancelled) latest.current.onUnavailable();
      });
    return () => {
      cancelled = true;
      setReady(false);
      mapRef.current = null;
      map?.remove();
    };
  }, [isDark]);

  useEffect(() => {
    if (!ready) return;
    mapRef.current?.getSource<GeoJSONSource>(VENUES_SOURCE)?.setData(venueCollection(venues));
  }, [ready, venues]);

  useEffect(() => {
    if (!ready) return;
    mapRef.current?.setFilter(LAYERS.selected, selectedFilter(selectedId) as never);
  }, [ready, selectedId]);

  useEffect(() => {
    if (!ready) return;
    mapRef.current
      ?.getSource<GeoJSONSource>(HERE_SOURCE)
      ?.setData(here ? pointCollection(here) : { type: "FeatureCollection", features: [] });
  }, [ready, here]);

  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map || !move || move === applied.current) return;
    applied.current = move;
    if ("bounds" in move) map.fitBounds(move.bounds, { ...FIT, duration: 600 });
    else map.flyTo({ center: move.center, zoom: move.zoom, duration: 800 });
  }, [ready, move]);

  return (
    <View style={style} testID={testID}>
      <View ref={container} style={fill} />
    </View>
  );
}

/** How long the pin map's credits stay open (OSMF attribution guidelines). */
const CREDITS_IN_SIGHT = 5000;

/** Around the venues a search finds. */
const FIT = { padding: 48, maxZoom: 13 } as const;

/** Where a new map starts: on a move, or on France. */
const startView = (move: CameraMove | null): Partial<MapOptions> =>
  !move
    ? { bounds: FRANCE_BOUNDS, fitBoundsOptions: { padding: 24 } }
    : "bounds" in move
      ? { bounds: move.bounds, fitBoundsOptions: FIT }
      : { center: move.center, zoom: move.zoom };

/**
 * The venue page's map: one marker, no interaction. Hidden from screen readers: the address
 * under it says where the venue is.
 */
export function VenuePinMap({ venue, style, testID }: VenuePinMapProps) {
  const { colors, isDark } = useTheme();
  const container = useRef<View>(null);
  const [failed, setFailed] = useState(false);
  const { lat, lon } = venue;

  useEffect(() => {
    let cancelled = false;
    let map: MapLibreMap | null = null;
    let credits: ReturnType<typeof setTimeout> | undefined;
    void loadMapLibre()
      .then((gl) => {
        const element = nodeOf(container.current);
        if (cancelled || !element) return;
        try {
          map = new gl.Map({
            container: element,
            style: mapStyle(isDark),
            center: [lon, lat],
            zoom: VENUE_ZOOM,
            interactive: false,
            attributionControl: { compact: true },
          });
        } catch {
          setFailed(true);
          return;
        }
        const built = map;
        built.once(STYLE_LOAD, () => {
          built.addSource("venue", { type: "geojson", data: pointCollection({ lat, lon }) });
          built.addLayer(asLayer(pinLayer(colors, "venue")));
        });
        // Narrow, MapLibre shows its credits until the map is first touched, which this one
        // never is, and they cover half of it. OpenStreetMap's guidelines let them fold after
        // five seconds in sight: then they are the (i) button.
        built.once("load", () => {
          credits = setTimeout(() => {
            const control = element.querySelector(".maplibregl-ctrl-attrib");
            control?.removeAttribute("open");
            control?.classList.remove("maplibregl-compact-show");
          }, CREDITS_IN_SIGHT);
        });
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
      clearTimeout(credits);
      map?.remove();
    };
  }, [isDark, colors, lat, lon]);

  if (failed) return null;
  return (
    <View style={style} aria-hidden testID={testID}>
      <View ref={container} style={fill} />
    </View>
  );
}
