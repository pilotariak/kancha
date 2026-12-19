import { KanchaColorsDark, KanchaColorsLight } from "@/constants/colors";

import {
  boundsOf,
  FRANCE_BOUNDS,
  LAYERS,
  MAP_STYLES,
  mapStyle,
  pickFeature,
  pointCollection,
  searchView,
  selectedFilter,
  venueCollection,
  venueLayers,
  VENUES_SOURCE,
} from "./map";
import type { Court, Venue } from "./types";

const venue = (id: string, lat: number, lon: number, courts: Court[] = []): Venue => {
  const counts: Venue["counts"] = {};
  for (const { kind } of courts) counts[kind] = (counts[kind] ?? 0) + 1;
  return { id, name: id, town: "Bayonne", lat, lon, counts, courts };
};

const CESTAS_FRONTON = venue("I336100001", 44.74, -0.68, [{ kind: "placeLibre" }]);
const PAJAU = venue("I331220004", 44.74308, -0.67683, [{ kind: "trinquet" }]);
const NOUMEA = venue("I988180087", -22.29633, 166.44977, [{ kind: "placeLibre" }]);

describe("mapStyle", () => {
  it("draws OpenFreeMap's positron in the light theme and its dark style in the dark one", () => {
    expect(mapStyle(false)).toBe(MAP_STYLES.light);
    expect(mapStyle(true)).toBe(MAP_STYLES.dark);
    expect(MAP_STYLES.light).toBe("https://tiles.openfreemap.org/styles/positron");
  });
});

describe("venueCollection", () => {
  it("makes a GeoJSON point per venue, longitude first, with its id and main type", () => {
    const venues = [
      venue("I1", 43.48, -1.47, [{ kind: "trinquet" }, { kind: "trinquet" }, { kind: "hall" }]),
      venue("I2", 43.3, -1.2),
    ];
    expect(venueCollection(venues)).toEqual({
      type: "FeatureCollection",
      features: [
        {
          type: "Feature",
          geometry: { type: "Point", coordinates: [-1.47, 43.48] },
          properties: { id: "I1", kind: "trinquet" },
        },
        {
          type: "Feature",
          geometry: { type: "Point", coordinates: [-1.2, 43.3] },
          properties: { id: "I2", kind: null },
        },
      ],
    });
  });

  it("makes an empty collection when no venue is shown", () => {
    expect(venueCollection([]).features).toEqual([]);
  });
});

describe("pointCollection", () => {
  it("holds one point at the position", () => {
    expect(pointCollection({ lat: 44.83778, lon: -0.57802 }).features).toEqual([
      {
        type: "Feature",
        geometry: { type: "Point", coordinates: [-0.57802, 44.83778] },
        properties: {},
      },
    ]);
  });
});

describe("boundsOf", () => {
  it("is null without points", () => {
    expect(boundsOf([])).toBeNull();
  });

  it("is the smallest box around the points, west, south, east, north", () => {
    expect(boundsOf([CESTAS_FRONTON, PAJAU])).toEqual([-0.68, 44.74, -0.67683, 44.74308]);
  });

  it("spans the overseas venues too", () => {
    expect(boundsOf([PAJAU, NOUMEA])).toEqual([-0.67683, -22.29633, 166.44977, 44.74308]);
  });

  it("gives a single point a box of a few streets", () => {
    const [west, south, east, north] = boundsOf([PAJAU])!;
    expect(east - west).toBeCloseTo(0.02);
    expect(north - south).toBeCloseTo(0.02);
    expect((west + east) / 2).toBeCloseTo(PAJAU.lon);
    expect((south + north) / 2).toBeCloseTo(PAJAU.lat);
  });
});

describe("searchView", () => {
  it("goes back to France when the search is empty or blank", () => {
    expect(searchView([PAJAU], "")).toEqual(FRANCE_BOUNDS);
    expect(searchView([PAJAU], "   ")).toEqual(FRANCE_BOUNDS);
  });

  it("goes around the venues a search finds", () => {
    expect(searchView([CESTAS_FRONTON, PAJAU], "cestas")).toEqual(
      boundsOf([CESTAS_FRONTON, PAJAU]),
    );
  });

  it("stays where it is when a search finds nothing", () => {
    expect(searchView([], "zzz")).toBeNull();
  });
});

describe("pickFeature", () => {
  const cluster = {
    geometry: { type: "Point", coordinates: [-1.4, 43.4] },
    properties: { cluster: true, cluster_id: 12, point_count: 40 },
  };
  const point = {
    geometry: { type: "Point", coordinates: [-1.47, 43.48] },
    properties: { id: "I1", kind: "trinquet" },
  };

  it("picks a venue before a group", () => {
    expect(pickFeature([cluster, point])).toEqual({ venue: "I1" });
  });

  it("picks a group, with its centre, when no venue is under the press", () => {
    expect(pickFeature([cluster])).toEqual({ cluster: 12, center: [-1.4, 43.4] });
  });

  it("picks nothing on the bare map, or on a feature of the basemap", () => {
    expect(pickFeature([])).toBeNull();
    expect(pickFeature([{ geometry: null, properties: { name: "Bayonne" } }])).toBeNull();
  });
});

describe("venueLayers", () => {
  it("draws groups, their counts, venues and the selected venue from the venues source", () => {
    const layers = venueLayers(KanchaColorsLight, null);
    expect(layers.map((layer) => layer.id)).toEqual([
      LAYERS.clusters,
      LAYERS.clusterCount,
      LAYERS.venues,
      LAYERS.selected,
    ]);
    expect(layers.every((layer) => layer.source === VENUES_SOURCE)).toBe(true);
  });

  it("labels the groups in a font OpenFreeMap serves", () => {
    const count = venueLayers(KanchaColorsLight, null).find((l) => l.id === LAYERS.clusterCount)!;
    expect(count.layout?.["text-font"]).toEqual(["Noto Sans Bold"]);
  });

  it("takes the theme's red and ink", () => {
    for (const palette of [KanchaColorsLight, KanchaColorsDark]) {
      const [clusters, , venues, selected] = venueLayers(palette, "I1");
      expect(clusters.paint?.["circle-color"]).toBe(palette.redFill);
      expect(venues.paint?.["circle-color"]).toBe(palette.redFill);
      expect(selected.paint?.["circle-color"]).toBe(palette.ink);
    }
  });

  it("selects one venue, and none without a selection", () => {
    expect(selectedFilter("I1")).toEqual([
      "all",
      ["!", ["has", "point_count"]],
      ["==", ["get", "id"], "I1"],
    ]);
    expect(selectedFilter(null)[2]).toEqual(["==", ["get", "id"], ""]);
  });
});
