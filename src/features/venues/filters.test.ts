import {
  courtMatches,
  hasFilters,
  matchesQuery,
  NO_FILTERS,
  searchText,
  sortByTown,
  toggleKind,
  type VenueFilters,
  venueMatches,
  venueWords,
} from "./filters";
import { groupVenues } from "./records";
import { BLAGNAC, MAITENA, PAJAU, STE_CLUQUE, YO_SPORT } from "./records.fixture";
import { COURT_KINDS } from "./types";

const venues = groupVenues([...YO_SPORT, ...MAITENA, ...PAJAU, ...BLAGNAC, ...STE_CLUQUE]);
const byId = (id: string) => venues.find((venue) => venue.id === id)!;
const blagnac = byId("I310690005");
const filters = (changes: Partial<VenueFilters>): VenueFilters => ({ ...NO_FILTERS, ...changes });
const kept = (f: VenueFilters) =>
  venues
    .filter((venue) => venueMatches(venue, f))
    .map((venue) => venue.name)
    .sort();

describe("filters", () => {
  it("keeps every venue without a filter", () => {
    expect(hasFilters(NO_FILTERS)).toBe(false);
    expect(kept(NO_FILTERS)).toHaveLength(venues.length);
  });

  it("keeps the venues with a court of a chosen kind", () => {
    expect(kept(filters({ kinds: ["placeLibre"] }))).toEqual(["Complexe Sportf de Naudin"]);
    expect(kept(filters({ kinds: ["hall"] }))).toEqual(["Gymnase Ste Cluque"]);
    expect(kept(filters({ kinds: ["placeLibre", "hall"] }))).toHaveLength(2);
  });

  it("combines the kind with the other filters on one court", () => {
    // Blagnac has an indoor trinquet and an open fronton: no covered fronton.
    expect(venueMatches(blagnac, filters({ kinds: ["placeLibre"], covered: true }))).toBe(false);
    expect(venueMatches(blagnac, filters({ kinds: ["trinquet"], covered: true }))).toBe(true);
    // Its open fronton is free and accessible; its trinquet neither.
    expect(venueMatches(blagnac, filters({ free: true, accessible: true }))).toBe(true);
    expect(venueMatches(blagnac, filters({ covered: true, free: true }))).toBe(false);
    expect(venueMatches(blagnac, filters({ kinds: ["trinquet"], accessible: true }))).toBe(false);
  });

  it("counts indoor and covered as covered, and an unknown nature as neither", () => {
    const court = { kind: "mixed" as const };
    const covered = filters({ covered: true });
    expect(courtMatches({ ...court, nature: "indoor" }, covered)).toBe(true);
    expect(courtMatches({ ...court, nature: "covered" }, covered)).toBe(true);
    expect(courtMatches({ ...court, nature: "outdoor" }, covered)).toBe(false);
    expect(courtMatches(court, covered)).toBe(false);
  });

  it("toggles a kind, keeping the order of the chips", () => {
    const once = toggleKind(NO_FILTERS, "hall", COURT_KINDS);
    const twice = toggleKind(once, "trinquet", COURT_KINDS);
    expect(twice.kinds).toEqual(["trinquet", "hall"]);
    expect(toggleKind(twice, "trinquet", COURT_KINDS).kinds).toEqual(["hall"]);
    expect(hasFilters(twice)).toBe(true);
  });
});

describe("search", () => {
  it("writes text without accents, case or punctuation", () => {
    expect(searchText("Villenave-d’Ornon")).toBe("villenave d ornon");
    expect(searchText("  Trinquet  MAÏTENA ")).toBe("trinquet maitena");
  });

  const find = (query: string) =>
    venues.filter((venue) => matchesQuery(venueWords(venue), query)).map((venue) => venue.name);

  it("finds Cestas by its town", () => {
    expect(find("Cestas")).toEqual(["Trinquet du Pajau"]);
    expect(find("cest")).toEqual(["Trinquet du Pajau"]);
  });

  it("finds a venue by its name, without accents, word by word", () => {
    expect(find("maitena")).toEqual(["Trinquet Maïtena"]);
    expect(find("trinq pajau")).toEqual(["Trinquet du Pajau"]);
  });

  it("finds a town by any of its words, and a postcode by its start", () => {
    expect(find("ornon")).toEqual(["Trinquet Maïtena"]);
    expect(find("33520")).toEqual(["Yo Sport"]);
    expect(find("315")).toEqual([]);
  });

  it("finds every venue for an empty query", () => {
    expect(find("  ")).toHaveLength(venues.length);
  });
});

describe("sortByTown", () => {
  it("sorts by town, accents aside, then by name", () => {
    expect(sortByTown(venues).map((venue) => venue.town)).toEqual([
      "Bazas",
      "Blagnac",
      "Bruges",
      "Cestas",
      "Villenave-d'Ornon",
    ]);
    const twoInOneTown = sortByTown([
      { ...byId("I331220004"), town: "Écully", name: "Zénith" },
      { ...byId("I330750005"), town: "Ecully", name: "Arène" },
    ]);
    expect(twoInOneTown.map((venue) => venue.name)).toEqual(["Arène", "Zénith"]);
  });
});
