/**
 * The pelota venues the Venues tab lists. Until Frontis serves them (pilotariak/frontis#110),
 * `hack/gen-venues.ts` builds them from Data ES, the French census of sports facilities, into
 * `src/data/venues.json`, and `src/hooks/use-venues.ts` reads that file.
 *
 * A fact Data ES leaves at 0 or empty is unknown, not zero: it is absent here, never 0 or false.
 */

/** The kinds of court, in the order the filters and the counts list them. */
export const COURT_KINDS = [
  "trinquet",
  "murAGauche",
  "placeLibre",
  "mixed",
  "jaiAlai",
  "hall",
] as const;

/**
 * Trinquet, mur à gauche, fronton place libre, mixed wall or fronton, jaï-alaï, and an indoor
 * hall (gymnasium, multi-purpose hall) where Data ES lists pelota among the activities.
 */
export type CourtKind = (typeof COURT_KINDS)[number];

/** Data ES `equip_nature`: "Intérieur", "Extérieur couvert", "Découvert". */
export type CourtNature = "indoor" | "covered" | "outdoor";

/** Data ES `equip_sol`, as a key the locales translate. "Autre" is no fact: it is absent. */
export type Floor =
  | "asphalt"
  | "concrete"
  | "synthetic"
  | "stabilised"
  | "parquet"
  | "clay"
  | "grass"
  | "artificialGrass"
  | "natural"
  | "tiles"
  | "sand"
  | "wood";

/**
 * The places Data ES lists as accessible (`equip_acces_handi_mobilite`,
 * `equip_acces_handi_sensoriel`), in the order the venue page lists them.
 */
export const ACCESS_PLACES = [
  "playArea",
  "paths",
  "reception",
  "changingRooms",
  "showers",
  "toilets",
  "stands",
  "signage",
] as const;

export type AccessPlace = (typeof ACCESS_PLACES)[number];

/**
 * When a court opened: the year (`equip_service_date`), or else the period Data ES gives
 * (`equip_service_periode`): "1975-1984", "Avant 1945", "A partir de 2005".
 */
export type Opening =
  | { year: number }
  | { from: number; to: number }
  | { before: number }
  | { since: number };

/** One playing area: one Data ES record. */
export interface Court {
  kind: CourtKind;
  nature?: CourtNature;
  /** Length and width in metres, when Data ES has both above 0. */
  size?: [number, number];
  floor?: Floor;
  /** Seats in the stands, when Data ES has more than 0. */
  stands?: number;
  opened?: Opening;
  /** Lit for play after dark. */
  lit?: boolean;
  /** Open to anyone, without booking (`equip_acc_libre`). */
  free?: boolean;
  /** Its play area is accessible to people with reduced mobility (`equip_pmr_aire`). */
  accessible?: boolean;
}

/** One installation (Data ES `inst_numero`) with its courts. */
export interface Venue {
  /** Data ES `inst_numero`, such as "I330750005". */
  id: string;
  /** The installation's name, spaces collapsed and capitals put in mixed case. */
  name: string;
  address?: string;
  postcode?: string;
  town: string;
  lat: number;
  lon: number;
  /** How many courts of each kind, for "2 trinquets". */
  counts: Partial<Record<CourtKind, number>>;
  /** Its courts, in the order of `COURT_KINDS`. */
  courts: Court[];
  /** Changing rooms for players: the most any of its courts lists, when above 0. */
  changingRooms?: number;
  showers?: boolean;
  /** A refreshment bar ("Buvette" among the extra rooms). */
  bar?: boolean;
  /** Places accessible to people with reduced mobility, over all its courts. */
  mobility?: AccessPlace[];
  /** Places accessible to people with a sensory disability, over all its courts. */
  sensory?: AccessPlace[];
}

/** The file `hack/gen-venues.ts` writes. */
export interface VenuesData {
  /** The day the file was generated from Data ES, "YYYY-MM-DD". */
  generatedAt: string;
  venues: Venue[];
}
