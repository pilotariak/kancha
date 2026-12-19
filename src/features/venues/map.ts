import type { Palette } from "@/constants/colors";

import type { LatLon } from "./distance";
import { mainKind } from "./facts";
import type { CourtKind, Venue } from "./types";

/**
 * The map of the Venues tab, as data both maps draw: MapLibre GL JS on web
 * (`VenueMap.web.tsx`) and MapLibre Native on iOS and Android (`VenueMap.tsx`). Both take the
 * same sources and the same style layers, so they look and behave alike.
 */

export type LonLat = [longitude: number, latitude: number];
export type Bounds = [west: number, south: number, east: number, north: number];

/** Metropolitan France and Corsica, with a margin: the map's first view. */
export const FRANCE_BOUNDS: Bounds = [-5.2, 41.3, 9.7, 51.2];

/**
 * OpenFreeMap's styles: OpenStreetMap vector tiles, free, with no key, no account and no limit
 * on map views (openfreemap.org, read on 2026-12-18). MapLibre writes the attribution they
 * require, "OpenFreeMap © OpenMapTiles Data from OpenStreetMap", from the tile source.
 */
export const MAP_STYLES = {
  light: "https://tiles.openfreemap.org/styles/positron",
  dark: "https://tiles.openfreemap.org/styles/dark",
} as const;

export const mapStyle = (isDark: boolean) => (isDark ? MAP_STYLES.dark : MAP_STYLES.light);

export const VENUES_SOURCE = "venues";
export const HERE_SOURCE = "here";

export const LAYERS = {
  clusters: "venue-clusters",
  clusterCount: "venue-cluster-count",
  venues: "venue-points",
  selected: "venue-selected",
  here: "here",
} as const;

/** Markers closer than 50px group into one, up to zoom 11, where a town's venues part. */
export const CLUSTER_RADIUS = 50;
export const CLUSTER_MAX_ZOOM = 11;

/** The zoom of the venue page's map, and the one the map takes around the user's position. */
export const VENUE_ZOOM = 15;
export const NEAR_ZOOM = 10;

/**
 * OpenFreeMap serves these glyphs only: a label in another font draws nothing, without an
 * error.
 */
const LABEL_FONT = ["Noto Sans Bold"];

export interface VenueProperties {
  id: string;
  kind: CourtKind | null;
}

export interface PointFeature<P> {
  type: "Feature";
  geometry: { type: "Point"; coordinates: LonLat };
  properties: P;
}

export interface PointCollection<P> {
  type: "FeatureCollection";
  features: PointFeature<P>[];
}

const point = <P>(lat: number, lon: number, properties: P): PointFeature<P> => ({
  type: "Feature",
  geometry: { type: "Point", coordinates: [lon, lat] },
  properties,
});

/** The venues as GeoJSON points, with their id and main type. */
export const venueCollection = (venues: readonly Venue[]): PointCollection<VenueProperties> => ({
  type: "FeatureCollection",
  features: venues.map((venue) =>
    point(venue.lat, venue.lon, { id: venue.id, kind: mainKind(venue) }),
  ),
});

/** One point: the user's position, or the venue of the venue page. */
export const pointCollection = ({ lat, lon }: LatLon): PointCollection<Record<string, never>> => ({
  type: "FeatureCollection",
  features: [point(lat, lon, {})],
});

/** Half the side of the box around a single point, in degrees: a few streets. */
const SINGLE_POINT_MARGIN = 0.01;

/** The smallest box around the points, or null without any. */
export function boundsOf(points: readonly LatLon[]): Bounds | null {
  if (points.length === 0) return null;
  let [west, south, east, north] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const { lat, lon } of points) {
    west = Math.min(west, lon);
    east = Math.max(east, lon);
    south = Math.min(south, lat);
    north = Math.max(north, lat);
  }
  if (west === east && south === north) {
    return [
      west - SINGLE_POINT_MARGIN,
      south - SINGLE_POINT_MARGIN,
      east + SINGLE_POINT_MARGIN,
      north + SINGLE_POINT_MARGIN,
    ];
  }
  return [west, south, east, north];
}

/**
 * Where the map goes once the search changes: around the venues it finds, or back to France
 * once it is cleared. Null when the search finds nothing: the map stays where it is. Filters
 * alone never move the map.
 */
export function searchView(shown: readonly Venue[], query: string): Bounds | null {
  if (query.trim() === "") return FRANCE_BOUNDS;
  return boundsOf(shown);
}

export type MapPick = { venue: string } | { cluster: number; center: LonLat } | null;

interface PressedFeature {
  geometry?: { type: string; coordinates?: unknown } | null;
  properties?: Record<string, unknown> | null;
}

/**
 * What a press on the map hit, from the features under it: a venue, which opens its summary,
 * before a group, which zooms in until it splits.
 */
export function pickFeature(features: readonly PressedFeature[]): MapPick {
  for (const feature of features) {
    const id = feature.properties?.id;
    if (typeof id === "string") return { venue: id };
  }
  for (const feature of features) {
    const cluster = feature.properties?.cluster_id;
    const coordinates = feature.geometry?.coordinates;
    if (typeof cluster === "number" && Array.isArray(coordinates) && coordinates.length >= 2) {
      return { cluster, center: [Number(coordinates[0]), Number(coordinates[1])] };
    }
  }
  return null;
}

/** A style layer, in the MapLibre style specification both maps take. */
export interface MapLayer {
  id: string;
  type: "circle" | "symbol";
  source: string;
  filter?: unknown[];
  paint?: Record<string, unknown>;
  layout?: Record<string, unknown>;
}

/** Drawn on both themes' maps, as the white of a marker's ring and of a group's count. */
const MARKER_RING = "#FFFFFF";

const IS_CLUSTER = ["has", "point_count"];

/** The venue that is selected: no venue matches the empty id. */
export const selectedFilter = (selectedId: string | null) => [
  "all",
  ["!", IS_CLUSTER],
  ["==", ["get", "id"], selectedId ?? ""],
];

/**
 * The venues' layers: groups as red discs sized by their count, with the count in white;
 * venues as small red dots ringed in white; the selected venue larger, in ink.
 */
export function venueLayers(c: Palette, selectedId: string | null): MapLayer[] {
  return [
    {
      id: LAYERS.clusters,
      type: "circle",
      source: VENUES_SOURCE,
      filter: IS_CLUSTER,
      paint: {
        "circle-color": c.redFill,
        "circle-radius": ["step", ["get", "point_count"], 15, 10, 19, 50, 24, 200, 29],
        "circle-stroke-color": MARKER_RING,
        "circle-stroke-width": 2,
      },
    },
    {
      id: LAYERS.clusterCount,
      type: "symbol",
      source: VENUES_SOURCE,
      filter: IS_CLUSTER,
      layout: {
        "text-field": ["get", "point_count_abbreviated"],
        "text-font": LABEL_FONT,
        "text-size": 13,
        "text-allow-overlap": true,
        "text-ignore-placement": true,
      },
      paint: { "text-color": MARKER_RING },
    },
    {
      id: LAYERS.venues,
      type: "circle",
      source: VENUES_SOURCE,
      filter: ["!", IS_CLUSTER],
      paint: {
        "circle-color": c.redFill,
        "circle-radius": 7,
        "circle-stroke-color": MARKER_RING,
        "circle-stroke-width": 2,
      },
    },
    {
      id: LAYERS.selected,
      type: "circle",
      source: VENUES_SOURCE,
      filter: selectedFilter(selectedId),
      paint: {
        "circle-color": c.ink,
        "circle-radius": 10,
        "circle-stroke-color": MARKER_RING,
        "circle-stroke-width": 3,
      },
    },
  ];
}

/** The user's position: a white disc ringed in ink, unlike any venue. */
export const hereLayer = (c: Palette): MapLayer => ({
  id: LAYERS.here,
  type: "circle",
  source: HERE_SOURCE,
  paint: {
    "circle-color": MARKER_RING,
    "circle-radius": 7,
    "circle-stroke-color": c.ink,
    "circle-stroke-width": 4,
  },
});

/** The venue page's marker: the selected venue's look. */
export const pinLayer = (c: Palette, source: string): MapLayer => ({
  id: `${source}-pin`,
  type: "circle",
  source,
  paint: {
    "circle-color": c.redFill,
    "circle-radius": 9,
    "circle-stroke-color": MARKER_RING,
    "circle-stroke-width": 3,
  },
});
