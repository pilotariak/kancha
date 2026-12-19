import { displayClubName } from "@/features/clubs/clubName";

/**
 * A venue's name for display, from Data ES's `inst_nom`: curly apostrophes made straight,
 * repeated spaces collapsed ("TRINQUET DU  PAJAU"), and a name in capitals put in mixed case by
 * the rule of the club names ("Trinquet du Pajau"). The spaces go first: `displayClubName` leaves
 * a name with a lower-case letter as it is.
 */
export function venueName(raw: string): string {
  const name = raw.replace(/[‘’]/g, "'").replace(/\s+/g, " ").trim();
  return displayClubName(name);
}
