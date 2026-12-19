import { createInstance } from "i18next";

import type { Translate } from "@/features/slots/format";
import en from "@/i18n/locales/en.json";
import es from "@/i18n/locales/es.json";
import eu from "@/i18n/locales/eu.json";
import fr from "@/i18n/locales/fr.json";

import {
  amenities,
  courtFacts,
  formatCounts,
  formatDataDate,
  formatDecimal,
  formatDistance,
  formatOpening,
  formatSize,
  kindCounts,
  mainKind,
  numberCourts,
} from "./facts";
import { groupVenues } from "./records";
import { BLAGNAC, MAITENA, PAJAU, STE_CLUQUE, YO_SPORT } from "./records.fixture";
import { COURT_KINDS } from "./types";

const LOCALES = { en, fr, es, eu } as const;

function translate(lng: keyof typeof LOCALES): Translate {
  const instance = createInstance();
  void instance.init({
    lng,
    resources: { [lng]: { translation: LOCALES[lng] } },
    interpolation: { escapeValue: false },
    initAsync: false,
  });
  return instance.t.bind(instance) as Translate;
}

const venues = groupVenues([...YO_SPORT, ...MAITENA, ...PAJAU, ...BLAGNAC, ...STE_CLUQUE]);
const byId = (id: string) => venues.find((venue) => venue.id === id)!;
const yoSport = byId("I330750005");
const pajau = byId("I331220004");
const blagnac = byId("I310690005");

describe("counts and kinds", () => {
  it("lists the kinds with their counts in the order of the filters", () => {
    expect(kindCounts(blagnac)).toEqual([
      { kind: "trinquet", count: 1 },
      { kind: "placeLibre", count: 1 },
    ]);
  });

  it("writes Yo Sport's courts as two trinquets", () => {
    expect(formatCounts(translate("en"), yoSport)).toBe("2 trinquets");
    expect(formatCounts(translate("fr"), yoSport)).toBe("2 trinquets");
    expect(formatCounts(translate("fr"), blagnac)).toBe("1 trinquet · 1 fronton place libre");
    expect(formatCounts(translate("eu"), pajau)).toBe("trinquet 1");
  });

  it("draws the kind with the most courts, the first on a tie, none without a court", () => {
    expect(mainKind({ counts: { placeLibre: 2, trinquet: 1 } })).toBe("placeLibre");
    expect(mainKind(blagnac)).toBe("trinquet");
    expect(mainKind({ counts: {} })).toBeNull();
  });

  it("numbers the courts of a kind only when the venue has several", () => {
    expect(numberCourts(yoSport.courts).map(({ number }) => number)).toEqual([1, 2]);
    expect(numberCourts(blagnac.courts).map(({ number }) => number)).toEqual([
      undefined,
      undefined,
    ]);
  });
});

describe("courtFacts", () => {
  it("lists only the known facts: no dimensions and no stands for Yo Sport", () => {
    expect(courtFacts(yoSport.courts[0]).map((fact) => fact.key)).toEqual([
      "nature",
      "floor",
      "opened",
      "lit",
    ]);
  });

  it("lists every fact Data ES gives, in the page's order", () => {
    expect(courtFacts(pajau.courts[0])).toEqual([
      { key: "nature", nature: "indoor" },
      { key: "size", length: 29, width: 9 },
      { key: "floor", floor: "parquet" },
      { key: "stands", count: 100 },
      { key: "opened", opened: { year: 1995 } },
      { key: "lit" },
    ]);
  });

  it("lists nothing for a court Data ES says nothing about", () => {
    expect(courtFacts({ kind: "mixed" })).toEqual([]);
  });
});

describe("amenities", () => {
  it("names what a venue has, never what it lacks", () => {
    expect(amenities(pajau)).toEqual([{ key: "changingRooms", count: 2 }, { key: "showers" }]);
    expect(amenities({ ...pajau, changingRooms: undefined, showers: undefined })).toEqual([]);
  });
});

describe("words", () => {
  it("writes decimals with the locale's separator, without trailing zeros", () => {
    expect(formatDecimal(28.5, 1, ",")).toBe("28,5");
    expect(formatDecimal(29, 1, ",")).toBe("29");
    expect(formatDecimal(4.2, 1, ".")).toBe("4.2");
    expect(formatDecimal(850, 0, ",")).toBe("850");
  });

  it("writes the dimensions", () => {
    expect(formatSize(translate("en"), 28.5, 9.3)).toBe("28.5 × 9.3 m");
    expect(formatSize(translate("fr"), 28.5, 9.3)).toBe("28,5 × 9,3 m");
    expect(formatSize(translate("eu"), 29, 9)).toBe("29 × 9 m");
  });

  it("writes the distance in m, then km with a decimal, then whole km", () => {
    expect(formatDistance(translate("fr"), 0.854)).toBe("850 m");
    expect(formatDistance(translate("fr"), 4.24)).toBe("4,2 km");
    expect(formatDistance(translate("en"), 4.24)).toBe("4.2 km");
    expect(formatDistance(translate("es"), 37.4)).toBe("37 km");
  });

  it("writes when a court opened", () => {
    const t = translate("fr");
    expect(formatOpening(t, { year: 1995 })).toBe("1995");
    expect(formatOpening(t, { from: 1975, to: 1984 })).toBe("1975–1984");
    expect(formatOpening(t, { before: 1945 })).toBe("avant 1945");
    expect(formatOpening(t, { since: 2005 })).toBe("2005 ou après");
    expect(formatOpening(translate("en"), { since: 2005 })).toBe("2005 or later");
  });

  it.each([
    ["en", "18 December 2026"],
    ["fr", "18 décembre 2026"],
    ["es", "18 de diciembre de 2026"],
    ["eu", "2026(e)ko abenduaren 18(a)"],
  ] as const)("writes the data's date in %s without Intl", (lng, expected) => {
    expect(formatDataDate(translate(lng), "2026-12-18")).toBe(expected);
  });

  it("keeps a date it cannot read as it is", () => {
    expect(formatDataDate(translate("en"), "soon")).toBe("soon");
  });
});

/** Every dotted key under `node`. */
function keys(node: unknown, prefix: string): string[] {
  if (node === null || typeof node !== "object" || Array.isArray(node)) return [prefix];
  return Object.entries(node).flatMap(([key, value]) => keys(value, `${prefix}.${key}`));
}

describe("the Venues strings", () => {
  it.each(Object.entries(LOCALES))("has the keys of English in %s, each filled", (_, locale) => {
    expect(keys(locale.venues, "venues").sort()).toEqual(keys(en.venues, "venues").sort());
    expect(locale.tabs.venues).toBeTruthy();
  });

  it.each(Object.keys(LOCALES) as (keyof typeof LOCALES)[])(
    "names every kind and counts it in %s",
    (lng) => {
      const t = translate(lng);
      for (const kind of COURT_KINDS) {
        expect(t(`venues.kind.${kind}`)).not.toBe(`venues.kind.${kind}`);
        expect(String(t(`venues.count.${kind}`, { count: 2 }))).toContain("2");
      }
    },
  );
});
