// SPDX-FileCopyrightText: Copyright (C) Nicolas Lamirault <nicolas.lamirault@gmail.com>
// SPDX-License-Identifier: Apache-2.0

/**
 * Generates src/data/venues.json, the pelota venues of the Venues tab, from Data ES, the census
 * of sports facilities of the French ministry of Sports (Licence Ouverte 2.0).
 *
 *   bun hack/gen-venues.ts            # or: make venues
 *
 * The script only downloads and writes: which records are pelota courts, how they group into
 * venues and which facts are unknown is decided in src/features/venues/records.ts, under test.
 * It downloads two overlapping sets, the wall and fronton family and the records whose
 * activities name a pelota speciality, and keeps only the fields those functions read.
 *
 * When Frontis serves the venues (pilotariak/frontis#110), src/hooks/use-venues.ts reads them
 * there and this script and its JSON go.
 */
import { writeFile } from "node:fs/promises";
import { join } from "node:path";

import {
  buildVenuesData,
  DATA_ES_FIELDS,
  type DataEsRecord,
  emptyUnknownValues,
  PELOTA_SPECIALITIES,
  serializeVenuesData,
  WALL_FAMILY,
} from "../src/features/venues/records";

const DATASET = "https://equipements.sports.gouv.fr/api/explore/v2.1/catalog/datasets/data-es";
const OUTPUT = join(import.meta.dirname, "..", "src", "data", "venues.json");

async function download(where: string): Promise<DataEsRecord[]> {
  const url = new URL(`${DATASET}/exports/json`);
  url.searchParams.set("where", where);
  url.searchParams.set("select", DATA_ES_FIELDS.join(","));
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Data ES answered ${response.status} ${response.statusText} for ${url}`);
  }
  const records: unknown = await response.json();
  if (!Array.isArray(records)) throw new Error(`Data ES sent no list for ${url}`);
  return records as DataEsRecord[];
}

async function main() {
  const family = await download(`equip_type_famille="${WALL_FAMILY}"`);
  const activities = await download(
    PELOTA_SPECIALITIES.map((name) => `aps_name like "*${name}*"`).join(" or "),
  );

  const generatedAt = new Date().toISOString().slice(0, 10);
  const unknown = emptyUnknownValues();
  const data = buildVenuesData([...family, ...activities], generatedAt, unknown);
  await writeFile(OUTPUT, serializeVenuesData(data));

  const courts = data.venues.reduce((sum, venue) => sum + venue.courts.length, 0);
  console.log(
    `Downloaded ${family.length} wall and fronton records and ${activities.length} records`
      + ` naming pelota; wrote ${data.venues.length} venues with ${courts} courts to ${OUTPUT}`,
  );
  for (const [field, values] of Object.entries(unknown)) {
    if (values.size > 0) {
      console.warn(`Values without a key (${field}), left out: ${[...values].join(" | ")}`);
    }
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
