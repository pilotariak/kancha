import {
  buildVenuesData,
  courtKind,
  type DataEsRecord,
  emptyUnknownValues,
  groupVenues,
  isPelotaRecord,
  known,
  namesPelota,
  parseOpening,
  parsePlaces,
  selectPelotaRecords,
  serializeVenuesData,
  toCourt,
} from "./records";
import {
  BLAGNAC,
  MAITENA,
  NO_COORDINATES,
  PAJAU,
  PORT_DU_LOGEO,
  STE_CLUQUE,
  TENNIS_WALL,
  YO_SPORT,
} from "./records.fixture";

const PELOTA_APS =
  "Cesta punta/Mains nues/Pala/Chistera (grande/joko garbi)/Paleta/Xare/Frontenis/Pala corta/Rebot";

const with_ = (record: DataEsRecord, changes: Partial<DataEsRecord>): DataEsRecord => ({
  ...record,
  ...changes,
});

describe("selection", () => {
  it("keeps the pelota courts of the wall family", () => {
    expect([...YO_SPORT, ...MAITENA, ...PAJAU, ...BLAGNAC].every(isPelotaRecord)).toBe(true);
  });

  it("names the kind of each wall and fronton type, with Data ES's spelling of jaï-alaï", () => {
    const [trinquet] = PAJAU;
    expect(courtKind(trinquet)).toBe("trinquet");
    expect(courtKind(with_(trinquet, { equip_type_name: "Mur à gauche" }))).toBe("murAGauche");
    expect(courtKind(with_(trinquet, { equip_type_name: "Fronton place libre" }))).toBe(
      "placeLibre",
    );
    expect(courtKind(with_(trinquet, { equip_type_name: "Mur ou fronton mixte" }))).toBe("mixed");
    expect(courtKind(with_(trinquet, { equip_type_name: "Jaï-Laï" }))).toBe("jaiAlai");
  });

  it("leaves out the tennis walls, though their activities name pelota", () => {
    expect(TENNIS_WALL[0].aps_name).toEqual([PELOTA_APS]);
    expect(isPelotaRecord(TENNIS_WALL[0])).toBe(false);
  });

  it("keeps a gymnasium whose activities name pelota, as a hall", () => {
    expect(courtKind(STE_CLUQUE[0])).toBe("hall");
    expect(isPelotaRecord(STE_CLUQUE[0])).toBe(true);
  });

  it("leaves out a hall whose activities do not name pelota", () => {
    const hall = with_(STE_CLUQUE[0], { aps_name: ["Basket-Ball", "Handball / Mini hand"] });
    expect(isPelotaRecord(hall)).toBe(false);
    expect(isPelotaRecord(with_(STE_CLUQUE[0], { aps_name: null }))).toBe(false);
  });

  it("leaves out the noise of the activity search: a marina, a tennis court, a track", () => {
    expect(PORT_DU_LOGEO[0].aps_name).toContain(PELOTA_APS);
    expect(isPelotaRecord(PORT_DU_LOGEO[0])).toBe(false);
    for (const type of [
      "Court de tennis",
      "Piste d'athlétisme isolée",
      "Multisports/City-stades",
    ]) {
      const record = with_(STE_CLUQUE[0], { equip_type_famille: type, equip_type_name: type });
      expect(isPelotaRecord(record)).toBe(false);
    }
  });

  it("leaves out a record without coordinates", () => {
    expect(courtKind(NO_COORDINATES[0])).toBe("placeLibre");
    expect(isPelotaRecord(NO_COORDINATES[0])).toBe(false);
  });

  it("leaves out an installation out of service", () => {
    expect(isPelotaRecord(with_(PAJAU[0], { inst_hs_bool: "Oui" }))).toBe(false);
  });

  it("finds pelota in an activity by any of its specialities, whatever the case", () => {
    expect(namesPelota([PELOTA_APS])).toBe(true);
    expect(namesPelota(["Basket-Ball", "mains nues"])).toBe(true);
    expect(namesPelota(["Palais des sports"])).toBe(false);
    expect(namesPelota([])).toBe(false);
    expect(namesPelota(null)).toBe(false);
  });

  it("keeps each record once when two downloads overlap", () => {
    const records = selectPelotaRecords([...YO_SPORT, ...YO_SPORT, ...TENNIS_WALL]);
    expect(records.map((r) => r.equip_numero)).toEqual(["E003I330750005", "E006I330750005"]);
  });
});

describe("unknown is not zero", () => {
  it("treats 0, a negative, NaN and nothing as unknown", () => {
    expect(known(0)).toBeUndefined();
    expect(known(-1)).toBeUndefined();
    expect(known(Number.NaN)).toBeUndefined();
    expect(known(null)).toBeUndefined();
    expect(known(29)).toBe(29);
  });

  it("gives Yo Sport's trinquets no dimensions and no stands, from 0 × 0 and 0 seats", () => {
    expect(YO_SPORT[0].equip_long).toBe(0);
    expect(YO_SPORT[0].equip_trib_nb).toBe(0);
    const court = toCourt(YO_SPORT[0]);
    expect(court.size).toBeUndefined();
    expect(court.stands).toBeUndefined();
  });

  it("keeps known dimensions and stands", () => {
    expect(toCourt(PAJAU[0])).toMatchObject({ size: [29, 9], stands: 100 });
  });

  it("drops a size with one side at 0", () => {
    expect(toCourt(with_(PAJAU[0], { equip_larg: 0 })).size).toBeUndefined();
  });

  it("states no false: an open fronton is neither lit nor free when Data ES says false", () => {
    const court = toCourt(
      with_(BLAGNAC[1], {
        equip_eclair: "false",
        equip_acc_libre: "false",
        equip_acces_handi_mobilite: null,
      }),
    );
    expect(court).not.toHaveProperty("lit");
    expect(court).not.toHaveProperty("free");
    expect(court).not.toHaveProperty("accessible");
  });

  it("reads the court's facts as keys", () => {
    expect(toCourt(BLAGNAC[0])).toEqual({
      kind: "trinquet",
      nature: "indoor",
      size: [27, 8],
      floor: "synthetic",
      stands: 150,
      opened: { year: 2007 },
      lit: true,
    });
    expect(toCourt(BLAGNAC[1])).toEqual({
      kind: "placeLibre",
      nature: "outdoor",
      size: [43, 22],
      floor: "asphalt",
      opened: { year: 2007 },
      free: true,
      accessible: true,
    });
  });

  it("reports values it has no key for, and leaves them out", () => {
    const unknown = emptyUnknownValues();
    const court = toCourt(
      with_(PAJAU[0], { equip_nature: "Sous l'eau", equip_sol: "Autre", equip_service_date: null }),
      unknown,
    );
    expect(court.nature).toBeUndefined();
    expect(court.floor).toBeUndefined();
    expect([...unknown.natures]).toEqual(["Sous l'eau"]);
    // "Autre" names no floor: it is left out without a report.
    expect(unknown.floors.size).toBe(0);
  });
});

describe("parseOpening", () => {
  it("prefers the year to the period", () => {
    expect(parseOpening("1995", "1995-2004")).toEqual({ year: 1995 });
  });

  it("reads the three kinds of period", () => {
    expect(parseOpening(null, "1975-1984")).toEqual({ from: 1975, to: 1984 });
    expect(parseOpening(null, "Avant 1945")).toEqual({ before: 1945 });
    expect(parseOpening(null, "A partir de 2005")).toEqual({ since: 2005 });
  });

  it("knows no opening without a year or a period it reads", () => {
    expect(parseOpening(null, null)).toBeUndefined();
    const unknown = new Set<string>();
    expect(parseOpening("vers 1950", "Années 50", unknown)).toBeUndefined();
    expect([...unknown]).toEqual(["Années 50"]);
  });
});

describe("parsePlaces", () => {
  it("reads Data ES's list in the order of the page", () => {
    expect(parsePlaces("Sanitaires,Aire de jeu,Cheminements")).toEqual([
      "playArea",
      "paths",
      "toilets",
    ]);
    expect(parsePlaces(null)).toEqual([]);
  });
});

describe("groupVenues", () => {
  const venues = groupVenues([...YO_SPORT, ...MAITENA, ...PAJAU, ...BLAGNAC, ...TENNIS_WALL]);
  const byId = (id: string) => venues.find((venue) => venue.id === id)!;

  it("makes one venue per installation, sorted by id", () => {
    expect(venues.map((venue) => venue.id)).toEqual([
      "I310690005",
      "I330750005",
      "I331220004",
      "I335500021",
    ]);
  });

  it("shows Yo Sport once, with its two trinquets", () => {
    const yoSport = byId("I330750005");
    expect(yoSport.name).toBe("Yo Sport");
    expect(yoSport.town).toBe("Bruges");
    expect(yoSport.counts).toEqual({ trinquet: 2 });
    expect(yoSport.courts).toHaveLength(2);
  });

  it("shows Trinquet Maïtena once, with its two trinquets", () => {
    const maitena = byId("I335500021");
    expect(maitena.name).toBe("Trinquet Maïtena");
    expect(maitena.town).toBe("Villenave-d'Ornon");
    expect(maitena.counts).toEqual({ trinquet: 2 });
  });

  it("names a venue after its installation, spaces collapsed, in mixed case", () => {
    expect(PAJAU[0].inst_nom).toBe("TRINQUET DU  PAJAU");
    expect(PAJAU[0].equip_nom).toBe("TRINQUET");
    expect(byId("I331220004").name).toBe("Trinquet du Pajau");
    // A name with lower-case letters keeps Data ES's spelling.
    expect(byId("I310690005").name).toBe("Complexe Sportf de Naudin");
  });

  it("counts the courts of each kind and lists them in the order of the kinds", () => {
    const blagnac = byId("I310690005");
    expect(blagnac.counts).toEqual({ trinquet: 1, placeLibre: 1 });
    expect(blagnac.courts.map((court) => court.kind)).toEqual(["trinquet", "placeLibre"]);
  });

  it("puts the amenities of its courts together, without adding up shared changing rooms", () => {
    expect(byId("I310690005")).toMatchObject({ changingRooms: 4, showers: true });
    expect(byId("I310690005")).not.toHaveProperty("bar");
    expect(byId("I310690005").mobility).toEqual(["playArea", "changingRooms", "toilets"]);
    expect(byId("I310690005").sensory).toEqual(["toilets"]);
  });

  it("finds the refreshment bar among the extra rooms", () => {
    const [venue] = groupVenues([
      with_(PAJAU[0], { equip_loc_type: '["Buvette", "Local de rangement"]' }),
    ]);
    expect(venue.bar).toBe(true);
  });

  it("keeps the address, the postcode and coordinates rounded to 5 decimals", () => {
    expect(byId("I330750005")).toMatchObject({
      address: "16 -18 rue de l'Hermite",
      postcode: "33520",
      lat: 44.89063,
      lon: -0.60456,
    });
  });
});

describe("buildVenuesData", () => {
  it("dedupes and selects before grouping, and stamps the day", () => {
    const data = buildVenuesData([...YO_SPORT, ...YO_SPORT, ...PORT_DU_LOGEO], "2026-12-18");
    expect(data.generatedAt).toBe("2026-12-18");
    expect(data.venues).toHaveLength(1);
    expect(data.venues[0].courts).toHaveLength(2);
  });

  it("writes one venue per line, and the text reads back as the data", () => {
    const data = buildVenuesData([...PAJAU, ...BLAGNAC], "2026-12-18");
    const text = serializeVenuesData(data);
    expect(text.split("\n")).toHaveLength(5);
    expect(text.endsWith("]}\n")).toBe(true);
    expect(JSON.parse(text)).toEqual(data);
  });
});
