import type { Court, CourtKind, Venue } from "./types";

/**
 * The filters of the Venues tab. Every filter holds on one court: "Place libre" and "Covered"
 * keep a venue with a covered fronton, not one with an open fronton and an indoor trinquet.
 *
 * There is no speciality filter: Data ES gives every pelota court the same activity, which
 * names all the specialities at once (see `PELOTA_SPECIALITIES`).
 */
export interface VenueFilters {
  /** The kinds to keep; none keeps every kind. */
  kinds: readonly CourtKind[];
  /** Indoor or covered: a court with a roof. */
  covered: boolean;
  /** Open to anyone, without booking. */
  free: boolean;
  /** Its play area is accessible to people with reduced mobility. */
  accessible: boolean;
}

export const NO_FILTERS: VenueFilters = {
  kinds: [],
  covered: false,
  free: false,
  accessible: false,
};

export const hasFilters = (filters: VenueFilters) =>
  filters.kinds.length > 0 || filters.covered || filters.free || filters.accessible;

export function courtMatches(court: Court, filters: VenueFilters): boolean {
  if (filters.kinds.length > 0 && !filters.kinds.includes(court.kind)) return false;
  if (filters.covered && court.nature !== "indoor" && court.nature !== "covered") return false;
  if (filters.free && !court.free) return false;
  if (filters.accessible && !court.accessible) return false;
  return true;
}

export const venueMatches = (venue: Venue, filters: VenueFilters) =>
  venue.courts.some((court) => courtMatches(court, filters));

/** Adds a kind to the filter, or takes it out, keeping the order of the chips. */
export function toggleKind(
  filters: VenueFilters,
  kind: CourtKind,
  order: readonly CourtKind[],
): VenueFilters {
  const kinds = filters.kinds.includes(kind)
    ? filters.kinds.filter((k) => k !== kind)
    : order.filter((k) => k === kind || filters.kinds.includes(k));
  return { ...filters, kinds };
}

// ─── Search ───────────────────────────────────────────────────────────────────

/**
 * Text for searching and sorting: no accents, lower case, any run of spaces, hyphens,
 * apostrophes or punctuation turned into one space. "Villenave-d’Ornon" is "villenave d ornon".
 * No Intl or localeCompare: Hermes and the browsers do not agree on them, Basque least of all.
 */
export function searchText(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** The words a venue is found by: its name, its town and its postcode. */
export const venueWords = (venue: Venue) =>
  searchText([venue.name, venue.town, venue.postcode ?? ""].join(" ")).split(" ");

/**
 * True when each word of the query starts a word of the venue: "cestas", "trinq pajau", "33610"
 * and "ornon" find the Trinquet du Pajau or Villenave-d'Ornon; "33" finds no venue in 64330.
 */
export function matchesQuery(words: readonly string[], query: string): boolean {
  const wanted = searchText(query);
  if (!wanted) return true;
  return wanted.split(" ").every((part) => words.some((word) => word.startsWith(part)));
}

// ─── Order ────────────────────────────────────────────────────────────────────

const compareText = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/** By town, then by name, accents and case aside. */
export function sortByTown(venues: readonly Venue[]): Venue[] {
  const keyed = venues.map((venue) => ({
    venue,
    town: searchText(venue.town),
    name: searchText(venue.name),
  }));
  keyed.sort((a, b) => compareText(a.town, b.town) || compareText(a.name, b.name));
  return keyed.map(({ venue }) => venue);
}
