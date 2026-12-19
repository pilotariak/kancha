import { distanceKm, roundDistance, sortByDistance } from "./distance";
import { groupVenues } from "./records";
import { BLAGNAC, MAITENA, PAJAU, YO_SPORT } from "./records.fixture";

/** Place Pey-Berland, Bordeaux. */
const BORDEAUX = { lat: 44.83778, lon: -0.57802 };

describe("distanceKm", () => {
  it("is 0 from a point to itself", () => {
    expect(distanceKm(BORDEAUX, BORDEAUX)).toBe(0);
  });

  it("measures Bordeaux to Toulouse as the crow flies, about 212 km", () => {
    const toulouse = { lat: 43.60445, lon: 1.44199 };
    expect(distanceKm(BORDEAUX, toulouse)).toBeGreaterThan(210);
    expect(distanceKm(BORDEAUX, toulouse)).toBeLessThan(215);
  });
});

describe("sortByDistance", () => {
  it("lists the Gironde venues nearest Bordeaux first, Blagnac last", () => {
    const venues = groupVenues([...BLAGNAC, ...PAJAU, ...YO_SPORT, ...MAITENA]);
    const sorted = sortByDistance(venues, BORDEAUX);
    expect(sorted.map(({ venue }) => venue.name)).toEqual([
      "Trinquet Maïtena",
      "Yo Sport",
      "Trinquet du Pajau",
      "Complexe Sportf de Naudin",
    ]);
    expect(sorted[0].km).toBeGreaterThan(5);
    expect(sorted[0].km).toBeLessThan(7);
  });
});

describe("roundDistance", () => {
  it("gives metres to the nearest 10 below 1 km, at least 10", () => {
    expect(roundDistance(0)).toEqual({ unit: "m", value: 10, decimals: 0 });
    expect(roundDistance(0.854)).toEqual({ unit: "m", value: 850, decimals: 0 });
  });

  it("goes to km at 1 km, with one decimal below 10 km", () => {
    expect(roundDistance(0.996)).toEqual({ unit: "km", value: 1, decimals: 1 });
    expect(roundDistance(4.24)).toEqual({ unit: "km", value: 4.2, decimals: 1 });
  });

  it("gives whole km from 10 km", () => {
    expect(roundDistance(9.96)).toEqual({ unit: "km", value: 10, decimals: 0 });
    expect(roundDistance(212.4)).toEqual({ unit: "km", value: 212, decimals: 0 });
  });
});
