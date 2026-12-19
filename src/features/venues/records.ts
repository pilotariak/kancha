import type {
  AccessPlace,
  Court,
  CourtKind,
  CourtNature,
  Floor,
  Opening,
  Venue,
  VenuesData,
} from "./types";
import { ACCESS_PLACES, COURT_KINDS } from "./types";
import { venueName } from "./venueName";

/**
 * Data ES, the census of sports facilities of the French ministry of Sports (Licence Ouverte
 * 2.0): https://equipements.sports.gouv.fr/explore/dataset/data-es. One record per playing area,
 * so an installation with two trinquets has two records with the same `inst_numero`.
 *
 * Field names and values were read from the live API on 2026-12-18. The booleans are the strings
 * "true" and "false"; `aps_name` is a list of activities.
 */
export interface DataEsRecord {
  equip_numero: string;
  inst_numero: string;
  inst_nom: string | null;
  equip_nom: string | null;
  inst_adresse: string | null;
  inst_cp: string | null;
  new_name: string | null;
  inst_hs_bool: string | null;
  equip_type_famille: string | null;
  equip_type_name: string | null;
  equip_coordonnees: { lon: number; lat: number } | null;
  equip_nature: string | null;
  equip_sol: string | null;
  equip_long: number | null;
  equip_larg: number | null;
  equip_trib_nb: number | null;
  equip_eclair: string | null;
  equip_service_date: string | null;
  equip_service_periode: string | null;
  equip_acc_libre: string | null;
  equip_vest_sport: number | null;
  equip_douche: string | null;
  equip_loc_type: string | null;
  equip_acces_handi_mobilite: string | null;
  equip_acces_handi_sensoriel: string | null;
  aps_name: string[] | null;
}

/** The fields the generator downloads: the ones these functions read. */
export const DATA_ES_FIELDS: readonly (keyof DataEsRecord)[] = [
  "equip_numero",
  "inst_numero",
  "inst_nom",
  "equip_nom",
  "inst_adresse",
  "inst_cp",
  "new_name",
  "inst_hs_bool",
  "equip_type_famille",
  "equip_type_name",
  "equip_coordonnees",
  "equip_nature",
  "equip_sol",
  "equip_long",
  "equip_larg",
  "equip_trib_nb",
  "equip_eclair",
  "equip_service_date",
  "equip_service_periode",
  "equip_acc_libre",
  "equip_vest_sport",
  "equip_douche",
  "equip_loc_type",
  "equip_acces_handi_mobilite",
  "equip_acces_handi_sensoriel",
  "aps_name",
];

/** The family of walls and frontons. It also holds the tennis walls, which are no pelota court. */
export const WALL_FAMILY = "Mur et fronton";

/** The types of the wall family that are pelota courts. "Jaï-Laï" is Data ES's spelling. */
const WALL_KINDS: Readonly<Record<string, CourtKind>> = {
  Trinquet: "trinquet",
  "Mur à gauche": "murAGauche",
  "Fronton place libre": "placeLibre",
  "Mur ou fronton mixte": "mixed",
  "Jaï-Laï": "jaiAlai",
};

/**
 * Indoor halls, taken when their activities name pelota. A search on the activities alone also
 * returns marinas, tennis courts, tennis walls, a running track and school yards: only these two
 * types, the only ones of their families, are kept.
 */
const HALL_TYPES = new Set([
  "Salle multisports (gymnase)",
  "Salles polyvalentes / des fêtes / non spécialisées",
]);

/**
 * The pelota specialities as Data ES names them. Every pelota record lists them in one
 * activity: "Cesta punta/Mains nues/Pala/Chistera (grande/joko garbi)/Paleta/Xare/Frontenis/Pala
 * corta/Rebot". It tells a pelota record from another, not one speciality from another.
 */
export const PELOTA_SPECIALITIES = [
  "Cesta punta",
  "Mains nues",
  "Chistera",
  "Paleta",
  "Xare",
  "Frontenis",
  "Rebot",
] as const;

const PELOTA_ACTIVITY = new RegExp(`\\b(?:${PELOTA_SPECIALITIES.join("|")})\\b`, "i");

/** True when one of the record's activities names a pelota speciality. */
export const namesPelota = (activities: readonly string[] | null) =>
  !!activities?.some((activity) => PELOTA_ACTIVITY.test(activity));

/** The kind of court of a pelota record, or null when the record is no pelota court. */
export function courtKind(record: DataEsRecord): CourtKind | null {
  const type = record.equip_type_name ?? "";
  if (record.equip_type_famille === WALL_FAMILY) return WALL_KINDS[type] ?? null;
  if (HALL_TYPES.has(type) && namesPelota(record.aps_name)) return "hall";
  return null;
}

const hasCoordinates = (record: DataEsRecord) =>
  Number.isFinite(record.equip_coordonnees?.lat) && Number.isFinite(record.equip_coordonnees?.lon);

/**
 * A pelota court the list can place: a wall or fronton other than a tennis wall, or a hall whose
 * activities name pelota; with coordinates, and not out of service.
 */
export const isPelotaRecord = (record: DataEsRecord) =>
  courtKind(record) !== null && hasCoordinates(record) && record.inst_hs_bool !== "Oui";

/** The pelota records, each once: the generator merges two downloads that overlap. */
export function selectPelotaRecords(records: readonly DataEsRecord[]): DataEsRecord[] {
  const seen = new Set<string>();
  return records.filter((record) => {
    if (seen.has(record.equip_numero) || !isPelotaRecord(record)) return false;
    seen.add(record.equip_numero);
    return true;
  });
}

// ─── Facts of one record ──────────────────────────────────────────────────────

const NATURES: Readonly<Record<string, CourtNature>> = {
  Intérieur: "indoor",
  "Extérieur couvert": "covered",
  Découvert: "outdoor",
};

const FLOORS: Readonly<Record<string, Floor>> = {
  Bitume: "asphalt",
  Béton: "concrete",
  Synthétique: "synthetic",
  "Synthétique (hors gazon)": "synthetic",
  "Stabilisé/cendrée": "stabilised",
  Parquet: "parquet",
  "Terre battue": "clay",
  "Gazon naturel": "grass",
  "Gazon synthétique": "artificialGrass",
  "Surface naturelle": "natural",
  Carrelage: "tiles",
  Sable: "sand",
  Bois: "wood",
};

const PLACES: Readonly<Record<string, AccessPlace>> = {
  "Aire de jeu": "playArea",
  Cheminements: "paths",
  Accueil: "reception",
  Vestiaires: "changingRooms",
  Douches: "showers",
  Sanitaires: "toilets",
  Tribunes: "stands",
  Signalétique: "signage",
};

/** Values Data ES uses that have no key: the generator reports them. */
export interface UnknownValues {
  natures: Set<string>;
  floors: Set<string>;
  periods: Set<string>;
  places: Set<string>;
}

export const emptyUnknownValues = (): UnknownValues => ({
  natures: new Set(),
  floors: new Set(),
  periods: new Set(),
  places: new Set(),
});

const isTrue = (value: string | null) => value === "true";

/** A count or a size Data ES has above 0; 0, a negative or nothing is unknown. */
export const known = (value: number | null | undefined): number | undefined =>
  typeof value === "number" && Number.isFinite(value) && value > 0 ? value : undefined;

function lookup<T>(
  table: Readonly<Record<string, T>>,
  value: string | null,
  unknown?: Set<string>,
) {
  if (!value) return undefined;
  const key = table[value];
  if (key === undefined && value !== "Autre") unknown?.add(value);
  return key;
}

const YEAR = /^\d{4}$/;
const RANGE = /^(\d{4})-(\d{4})$/;
const BEFORE = /^Avant (\d{4})$/;
const SINCE = /^A partir de (\d{4})$/;

/** The year a court opened, or else the period: "1975-1984", "Avant 1945", "A partir de 2005". */
export function parseOpening(
  date: string | null,
  period: string | null,
  unknown?: Set<string>,
): Opening | undefined {
  if (date && YEAR.test(date.trim())) return { year: Number(date.trim()) };
  if (!period) return undefined;
  const range = RANGE.exec(period);
  if (range) return { from: Number(range[1]), to: Number(range[2]) };
  const before = BEFORE.exec(period);
  if (before) return { before: Number(before[1]) };
  const since = SINCE.exec(period);
  if (since) return { since: Number(since[1]) };
  unknown?.add(period);
  return undefined;
}

/** "Aire de jeu,Cheminements" as places, in the order of `ACCESS_PLACES`. */
export function parsePlaces(text: string | null, unknown?: Set<string>): AccessPlace[] {
  if (!text) return [];
  const places = new Set<AccessPlace>();
  for (const part of text.split(",")) {
    const place = lookup(PLACES, part.trim(), unknown);
    if (place) places.add(place);
  }
  return ACCESS_PLACES.filter((place) => places.has(place));
}

/** One record as a court. Unknown facts are left out, never 0 or false. */
export function toCourt(record: DataEsRecord, unknown?: UnknownValues): Court {
  const kind = courtKind(record);
  if (!kind) throw new Error(`Not a pelota record: ${record.equip_numero}`);
  const length = known(record.equip_long);
  const width = known(record.equip_larg);
  const court: Court = { kind };
  const nature = lookup(NATURES, record.equip_nature, unknown?.natures);
  if (nature) court.nature = nature;
  if (length && width) court.size = [length, width];
  const floor = lookup(FLOORS, record.equip_sol, unknown?.floors);
  if (floor) court.floor = floor;
  const stands = known(record.equip_trib_nb);
  if (stands) court.stands = stands;
  const opened = parseOpening(
    record.equip_service_date,
    record.equip_service_periode,
    unknown?.periods,
  );
  if (opened) court.opened = opened;
  if (isTrue(record.equip_eclair)) court.lit = true;
  if (isTrue(record.equip_acc_libre)) court.free = true;
  if (parsePlaces(record.equip_acces_handi_mobilite).includes("playArea")) {
    court.accessible = true;
  }
  return court;
}

// ─── Venues ───────────────────────────────────────────────────────────────────

const clean = (text: string | null) => text?.replace(/\s+/g, " ").trim() || undefined;

const KIND_ORDER = new Map(COURT_KINDS.map((kind, i) => [kind, i]));

/** The number of courts of each kind, for "2 trinquets". */
export function courtCounts(courts: readonly Court[]): Partial<Record<CourtKind, number>> {
  const counts: Partial<Record<CourtKind, number>> = {};
  for (const kind of COURT_KINDS) {
    const count = courts.filter((court) => court.kind === kind).length;
    if (count > 0) counts[kind] = count;
  }
  return counts;
}

const round5 = (value: number) => Math.round(value * 1e5) / 1e5;

const byText = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/**
 * Groups pelota records by installation (`inst_numero`): one venue with its courts, whatever
 * the number of records. The name is the installation's (`inst_nom`), not the generic
 * equipment name ("Trinquet 2"). Amenities hold when any court has them; the changing rooms are
 * the most one court lists, as two records of one hall often list the same rooms.
 */
export function groupVenues(records: readonly DataEsRecord[], unknown?: UnknownValues): Venue[] {
  const byInstallation = new Map<string, DataEsRecord[]>();
  for (const record of records) {
    if (!isPelotaRecord(record)) continue;
    const group = byInstallation.get(record.inst_numero);
    if (group) group.push(record);
    else byInstallation.set(record.inst_numero, [record]);
  }

  const venues: Venue[] = [];
  for (const [id, group] of byInstallation) {
    const ordered = [...group].sort(
      (a, b) =>
        (KIND_ORDER.get(courtKind(a)!) ?? 0) - (KIND_ORDER.get(courtKind(b)!) ?? 0)
        || byText(a.equip_numero, b.equip_numero),
    );
    const first = ordered[0];
    const courts = ordered.map((record) => toCourt(record, unknown));
    const address = clean(first.inst_adresse);
    const postcode = clean(first.inst_cp);
    const venue: Venue = {
      id,
      name: venueName(first.inst_nom ?? first.equip_nom ?? first.new_name ?? id),
      ...(address ? { address } : {}),
      ...(postcode ? { postcode } : {}),
      town: clean(first.new_name) ?? "",
      lat: round5(first.equip_coordonnees!.lat),
      lon: round5(first.equip_coordonnees!.lon),
      counts: courtCounts(courts),
      courts,
    };

    const changingRooms = Math.max(0, ...ordered.map((r) => known(r.equip_vest_sport) ?? 0));
    if (changingRooms > 0) venue.changingRooms = changingRooms;
    if (ordered.some((r) => isTrue(r.equip_douche))) venue.showers = true;
    if (ordered.some((r) => /\bBuvette\b/.test(r.equip_loc_type ?? ""))) venue.bar = true;

    const mobility = new Set(
      ordered.flatMap((r) => parsePlaces(r.equip_acces_handi_mobilite, unknown?.places)),
    );
    const sensory = new Set(
      ordered.flatMap((r) => parsePlaces(r.equip_acces_handi_sensoriel, unknown?.places)),
    );
    if (mobility.size > 0) venue.mobility = ACCESS_PLACES.filter((p) => mobility.has(p));
    if (sensory.size > 0) venue.sensory = ACCESS_PLACES.filter((p) => sensory.has(p));

    venues.push(venue);
  }
  // By id, so a regenerated file only changes where Data ES did.
  return venues.sort((a, b) => byText(a.id, b.id));
}

/** The file the app reads: the venues of the downloaded records and the day of the download. */
export function buildVenuesData(
  records: readonly DataEsRecord[],
  generatedAt: string,
  unknown?: UnknownValues,
): VenuesData {
  return { generatedAt, venues: groupVenues(selectPelotaRecords(records), unknown) };
}

/**
 * The file's text: one venue per line, so a regenerated file diffs venue by venue and stays
 * under the 500 KB of the pre-commit large-file check, which an indented file passes.
 */
export const serializeVenuesData = ({ generatedAt, venues }: VenuesData) =>
  `{"generatedAt":${JSON.stringify(generatedAt)},"venues":[\n${venues
    .map((venue) => JSON.stringify(venue))
    .join(",\n")}\n]}\n`;
