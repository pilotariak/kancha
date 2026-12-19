/**
 * The federation writes club names in capitals and abbreviated: "AMIS DE LA PEL.BASQUE-LE HAILLAN".
 * `displayClubName` writes them for a title: "Amis de la Pel. Basque – Le Haillan". For display
 * only: the stored name, the search and the follow key keep the federation's name.
 *
 * The rule was read against the club names Frontis serves for lcapb (which holds ccapb), lidfpb,
 * ctpb, ffpb and llpb: 339 names on 2026-12-14.
 */

/** In lower case, except at the start of the name or after a dash between two names. */
const PARTICLES = new Set(["de", "du", "des", "la", "le", "et", "d"]);

/**
 * Acronyms with a vowel, from the club lists. A word without a vowel ("PTT", "BX", "SJS") is an
 * acronym too, and needs no entry.
 */
const ACRONYMS = new Set([
  "AAESB",
  "AS",
  "ASC",
  "ASP",
  "ASPOM",
  "ASPTT",
  "CA",
  "ES",
  "FRJEP",
  "MLAP",
  "PEP",
  "PKE",
  "SA",
  "UA",
  "US",
]);

/** Abbreviations without a vowel that are words, not acronyms: "Saint", "Sainte", "sur". */
const ABBREVIATIONS: Record<string, string> = { ST: "St", STE: "Ste", "S/": "s/" };

const DASH = " – ";
const VOWEL = /[AEIOUYÀÂÄÉÈÊËÎÏÔÖÙÛÜ]/;
const LETTER = /\p{L}/u;
const ARTICLE_AFTER_HYPHEN = /-(?=(?:LE|LA|LES) )/g;

const capitalise = (word: string) => word.charAt(0) + word.slice(1).toLowerCase();

/** A word without dot, hyphen or space: "AMIS", "DE", "US", "D'ORTHE", "CD64", "***". */
function formatWord(word: string, first: boolean): string {
  if (!LETTER.test(word) || /\d/.test(word)) return word;
  const elision = word.match(/^([DL])'(.+)$/);
  if (elision) {
    return `${first ? elision[1] : elision[1].toLowerCase()}'${formatWord(elision[2], true)}`;
  }
  if (ABBREVIATIONS[word]) return ABBREVIATIONS[word];
  if (!first && PARTICLES.has(word.toLowerCase())) return word.toLowerCase();
  if (word.length === 1 || ACRONYMS.has(word) || !VOWEL.test(word)) return word;
  return capitalise(word);
}

/**
 * A word with dots. Initials stay in capitals and together ("U.S.", "F.R.J.E.P."); a longer
 * part is a word, set apart by a space: "PEL.BASQUE" is "Pel. Basque", "U.S.DAX" is "U.S. Dax".
 */
function formatDotted(token: string, first: boolean): string {
  const parts = token.split(".");
  if (parts.length === 1) return formatWord(token, first);
  let out = "";
  parts.forEach((part, i) => {
    if (i > 0) {
      const apart = part.length > 0 && (part.length > 1 || parts[i - 1].length > 1);
      out += apart ? ". " : ".";
    }
    // An initial is no particle: the "D" of "C.D" stays in capitals.
    out += part.length === 1 ? part : formatWord(part, first && i === 0);
  });
  return out;
}

/** A word between spaces, hyphens kept: "SAINT-PAUL" is "Saint-Paul", "ST-P." is "St-P.". */
function formatToken(token: string, first: boolean): string {
  return token
    .split("-")
    .map((part, i) => formatDotted(part, first && i === 0))
    .join("-");
}

/**
 * A club name for a title. A name that already has a lower-case letter is left as it is. In a
 * name in capitals: words take an initial capital, particles go in lower case, acronyms and
 * initials stay in capitals, and a dash between two names ("CLUB - TOWN", "CLUB-LE TOWN")
 * becomes a spaced en dash. Accents the federation left out are not put back.
 */
export function displayClubName(name: string): string {
  if (name !== name.toUpperCase()) return name;
  return name
    .trim()
    .replace(ARTICLE_AFTER_HYPHEN, " - ")
    .split(/\s+-\s+/)
    .map((segment) =>
      segment
        .split(/\s+/)
        .map((token, i) => formatToken(token, i === 0))
        .join(" "),
    )
    .join(DASH);
}
