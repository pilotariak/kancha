import { monthName, parseIsoDate } from "@/features/slots/dates";
import type { Translate } from "@/features/slots/format";
import { dateNames } from "@/features/slots/format";

import { roundDistance } from "./distance";
import type { Court, CourtKind, Opening, Venue } from "./types";
import { COURT_KINDS } from "./types";

/**
 * What the Venues tab says about a venue and its courts. A fact Data ES leaves unknown is not
 * listed, and a "false" is no fact either: Data ES stores false for a box nobody ticked, so the
 * page names what a venue has, never what it lacks.
 */

/** The kinds of a venue with their counts, in the order of `COURT_KINDS`. */
export const kindCounts = (venue: Pick<Venue, "counts">) =>
  COURT_KINDS.flatMap((kind) => {
    const count = venue.counts[kind] ?? 0;
    return count > 0 ? [{ kind, count }] : [];
  });

/** The kind a venue's pictogram shows: the one with the most courts, the first on a tie. */
export function mainKind(venue: Pick<Venue, "counts">): CourtKind | null {
  let best: { kind: CourtKind; count: number } | null = null;
  for (const entry of kindCounts(venue)) {
    if (!best || entry.count > best.count) best = entry;
  }
  return best?.kind ?? null;
}

/**
 * Each court with its number among the courts of its kind, when the venue has several:
 * Trinquet 1, Trinquet 2, Place libre.
 */
export function numberCourts(courts: readonly Court[]): { court: Court; number?: number }[] {
  const totals = new Map<CourtKind, number>();
  for (const court of courts) totals.set(court.kind, (totals.get(court.kind) ?? 0) + 1);
  const seen = new Map<CourtKind, number>();
  return courts.map((court) => {
    const number = (seen.get(court.kind) ?? 0) + 1;
    seen.set(court.kind, number);
    return (totals.get(court.kind) ?? 0) > 1 ? { court, number } : { court };
  });
}

/** One known fact of a court, in the order the venue page lists them. */
export type CourtFact =
  | { key: "nature"; nature: NonNullable<Court["nature"]> }
  | { key: "size"; length: number; width: number }
  | { key: "floor"; floor: NonNullable<Court["floor"]> }
  | { key: "stands"; count: number }
  | { key: "opened"; opened: Opening }
  | { key: "lit" }
  | { key: "free" };

export function courtFacts(court: Court): CourtFact[] {
  const facts: CourtFact[] = [];
  if (court.nature) facts.push({ key: "nature", nature: court.nature });
  if (court.size) facts.push({ key: "size", length: court.size[0], width: court.size[1] });
  if (court.floor) facts.push({ key: "floor", floor: court.floor });
  if (court.stands) facts.push({ key: "stands", count: court.stands });
  if (court.opened) facts.push({ key: "opened", opened: court.opened });
  if (court.lit) facts.push({ key: "lit" });
  if (court.free) facts.push({ key: "free" });
  return facts;
}

/** What a venue has besides its courts. */
export type Amenity = { key: "changingRooms"; count: number } | { key: "showers" } | { key: "bar" };

export function amenities(venue: Venue): Amenity[] {
  const list: Amenity[] = [];
  if (venue.changingRooms) list.push({ key: "changingRooms", count: venue.changingRooms });
  if (venue.showers) list.push({ key: "showers" });
  if (venue.bar) list.push({ key: "bar" });
  return list;
}

// ─── Words ────────────────────────────────────────────────────────────────────

const text = (value: unknown) => (typeof value === "string" ? value : "");

/**
 * A number with at most `decimals` decimals, trailing zeros dropped, and the locale's separator
 * (`venues.decimal_separator`): 28.5 is "28.5" in English, "28,5" in French. No Intl: Chrome
 * has no Basque number data.
 */
export function formatDecimal(value: number, decimals: number, separator: string): string {
  const fixed = value.toFixed(decimals);
  const trimmed = decimals > 0 ? fixed.replace(/\.?0+$/, "") : fixed;
  return trimmed.replace(".", separator);
}

/** "29 × 9 m", "28,5 × 9,3 m". */
export const formatSize = (t: Translate, length: number, width: number) => {
  const separator = text(t("venues.decimal_separator")) || ".";
  return text(
    t("venues.size", {
      length: formatDecimal(length, 1, separator),
      width: formatDecimal(width, 1, separator),
    }),
  );
};

/** "850 m", "4,2 km", "37 km". */
export function formatDistance(t: Translate, km: number): string {
  const { unit, value, decimals } = roundDistance(km);
  const separator = text(t("venues.decimal_separator")) || ".";
  return text(t(`venues.distance_${unit}`, { value: formatDecimal(value, decimals, separator) }));
}

/** "1995", "1975–1984", "before 1945", "2005 or later". */
export function formatOpening(t: Translate, opened: Opening): string {
  if ("year" in opened) return String(opened.year);
  if ("before" in opened) return text(t("venues.opened_before", { year: opened.before }));
  if ("since" in opened) return text(t("venues.opened_since", { year: opened.since }));
  return `${opened.from}–${opened.to}`;
}

/** "2 trinquets · 1 place libre". */
export const formatCounts = (t: Translate, venue: Pick<Venue, "counts">) =>
  kindCounts(venue)
    .map(({ kind, count }) => text(t(`venues.count.${kind}`, { count })))
    .join(" · ");

/** The day the data was generated, "18 December 2026", with the month names of `slot.date`. */
export function formatDataDate(t: Translate, iso: string): string {
  const date = parseIsoDate(iso);
  if (!date) return iso;
  return text(
    t("venues.date", {
      day: date.day,
      month: monthName(date.month, dateNames(t).months),
      year: date.year,
    }),
  );
}
