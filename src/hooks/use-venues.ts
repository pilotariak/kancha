import { useMutation, useQuery } from "@tanstack/react-query";
import * as Location from "expo-location";

import type { LatLon } from "@/features/venues/distance";
import type { Venue, VenuesData } from "@/features/venues/types";

/**
 * The pelota venues of the Venues tab, and the day they were read from Data ES.
 *
 * Until Frontis serves them (pilotariak/frontis#110), they come from `src/data/venues.json`,
 * which `hack/gen-venues.ts` generates (`make venues`). The screens read them through these
 * hooks only, so serving them from Frontis changes this file and nothing else.
 *
 * The file is imported on first use: the web build keeps its 400 KB in a chunk of its own,
 * which only the Venues tab loads.
 */
async function loadVenues(): Promise<VenuesData> {
  const data = await import("@/data/venues.json");
  // The generator writes `VenuesData`; JSON types widen its unions to strings.
  return (data.default ?? data) as unknown as VenuesData;
}

const venuesQuery = {
  queryKey: ["venues"],
  queryFn: loadVenues,
  staleTime: Infinity,
  gcTime: Infinity,
} as const;

export function useVenues() {
  return useQuery(venuesQuery);
}

/** One venue by its Data ES `inst_numero`; null when the list has none with that id. */
export function useVenue(id: string) {
  return useQuery({
    ...venuesQuery,
    select: (data): { venue: Venue | null; generatedAt: string } => ({
      venue: data.venues.find((venue) => venue.id === id) ?? null,
      generatedAt: data.generatedAt,
    }),
  });
}

/** The user declined the location permission. */
export class LocationDeniedError extends Error {
  constructor() {
    super("Location permission denied");
    this.name = "LocationDeniedError";
  }
}

/** Long enough for a first fix indoors; a browser without one would otherwise wait forever. */
const LOCATION_TIMEOUT_MS = 20_000;

/**
 * Asks for the foreground location permission, then reads the position once. Called only when
 * the user taps "Near me": the list is sorted by town until then, and stays so on a refusal.
 */
async function currentPosition(): Promise<LatLon> {
  const permission = await Location.requestForegroundPermissionsAsync();
  if (!permission.granted) throw new LocationDeniedError();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("Location timed out")), LOCATION_TIMEOUT_MS);
  });
  try {
    const position = await Promise.race([
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
      timeout,
    ]);
    return { lat: position.coords.latitude, lon: position.coords.longitude };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * The user's position, read when `mutate()` runs. `data` holds it once found; `error` is a
 * `LocationDeniedError` on a refusal, another error when no position came; `reset()` goes back
 * to the town order.
 */
export function useNearMe() {
  return useMutation({ mutationKey: ["near-me"], mutationFn: currentPosition });
}
