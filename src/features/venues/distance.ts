import type { Venue } from "./types";

export interface LatLon {
  lat: number;
  lon: number;
}

/** The mean radius of the Earth, in kilometres. */
const EARTH_RADIUS_KM = 6371.0088;

const radians = (degrees: number) => (degrees * Math.PI) / 180;

/** As the crow flies, in kilometres (haversine). */
export function distanceKm(from: LatLon, to: LatLon): number {
  const dLat = radians(to.lat - from.lat);
  const dLon = radians(to.lon - from.lon);
  const a =
    Math.sin(dLat / 2) ** 2
    + Math.cos(radians(from.lat)) * Math.cos(radians(to.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(a)));
}

export interface VenueAtDistance {
  venue: Venue;
  km: number;
}

/** The nearest first; at one distance, by id, so the order never moves between renders. */
export function sortByDistance(venues: readonly Venue[], origin: LatLon): VenueAtDistance[] {
  return venues
    .map((venue) => ({ venue, km: distanceKm(origin, venue) }))
    .sort((a, b) => a.km - b.km || (a.venue.id < b.venue.id ? -1 : 1));
}

/**
 * A distance rounded as the list shows it: metres to the nearest 10 below 1 km, km with one
 * decimal below 10 km, whole km above. `formatDecimal` writes it with the locale's separator.
 */
export interface RoundedDistance {
  unit: "m" | "km";
  value: number;
  decimals: 0 | 1;
}

export function roundDistance(km: number): RoundedDistance {
  const metres = Math.max(10, Math.round((km * 1000) / 10) * 10);
  if (metres < 1000) return { unit: "m", value: metres, decimals: 0 };
  const tenths = Math.round(km * 10);
  if (tenths < 100) return { unit: "km", value: tenths / 10, decimals: 1 };
  return { unit: "km", value: Math.round(km), decimals: 0 };
}
