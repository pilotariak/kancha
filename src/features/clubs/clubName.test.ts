import { displayClubName } from "./clubName";

// Club names from Frontis, read on 2026-12-14 with `clubs { id name }` for lcapb (which holds
// ccapb), lidfpb, ctpb, ffpb and llpb: 339 names.
describe("displayClubName", () => {
  it("writes the name of the issue on one dash: Amis de la Pel. Basque – Le Haillan", () => {
    expect(displayClubName("AMIS DE LA PEL.BASQUE-LE HAILLAN")).toBe(
      "Amis de la Pel. Basque – Le Haillan",
    );
  });

  it.each([
    ["AVIRON BAYONNAIS", "Aviron Bayonnais"],
    ["STADE TOULOUSAIN PELOTE BASQUE", "Stade Toulousain Pelote Basque"],
    ["ZIBURUKO GAZTEAK", "Ziburuko Gazteak"],
    ["TXOST", "Txost"],
    ["IOAR", "Ioar"],
    ["URRUNARRAK", "Urrunarrak"],
  ])("gives each word an initial capital: %s", (name, expected) => {
    expect(displayClubName(name)).toBe(expected);
  });

  it.each([
    ["UNION DE LA JEUNESSE DE MEES", "Union de la Jeunesse de Mees"],
    ["AMICALE DU CD64", "Amicale du CD64"],
    ["ASS. DES PELOTARIS DE BOMBANNES", "Ass. des Pelotaris de Bombannes"],
    ["A.P. AVIATION CIVILE ET METEO. BX", "A.P. Aviation Civile et Meteo. BX"],
    ["ASSOCIATION LE TRINQUET BORDELAIS", "Association le Trinquet Bordelais"],
    ["AS LA NEGRESSE", "AS la Negresse"],
    ["VILLE D ANGLET", "Ville d Anglet"],
  ])("writes particles in lower case: %s", (name, expected) => {
    expect(displayClubName(name)).toBe(expected);
  });

  it.each([
    ["LA GUICHEUSE", "La Guicheuse"],
    ["LES AIGLONS", "Les Aiglons"],
    ["LA PALA POMPIGNACAISE", "La Pala Pompignacaise"],
  ])("keeps the capital of a particle that starts the name: %s", (name, expected) => {
    expect(displayClubName(name)).toBe(expected);
  });

  it.each([
    ["PAYS D'ORTHE MAIN NUE", "Pays d'Orthe Main Nue"],
    ["JEANNE D'ARC PELOTE CLUB", "Jeanne d'Arc Pelote Club"],
    ["HIRIBURUKO AINHARA ST-P. D'IRUBE", "Hiriburuko Ainhara St-P. d'Irube"],
  ])("writes an elided particle in lower case: %s", (name, expected) => {
    expect(displayClubName(name)).toBe(expected);
  });

  it.each([
    ["US BAZAS PELOTE BASQUE", "US Bazas Pelote Basque"],
    ["CA BEGLAIS", "CA Beglais"],
    ["AS HOSSEGOR", "AS Hossegor"],
    ["SA MAULEONAIS - MAULEON", "SA Mauleonais – Mauleon"],
    ["UA MIMIZANNAISE", "UA Mimizannaise"],
    ["ES MASSY PELOTE BASQUE", "ES Massy Pelote Basque"],
    ["ASC DE LAFITOLE", "ASC de Lafitole"],
    ["ASP PALA PERIGUEUX", "ASP Pala Perigueux"],
    ["ASPOM BORDEAUX", "ASPOM Bordeaux"],
    ["ASPTT DAX", "ASPTT Dax"],
    ["FRJEP DE HINX", "FRJEP de Hinx"],
    ["SU-BERRI PKE", "Su-Berri PKE"],
    ["PARIS EUSKAL PILOTA - PEP", "Paris Euskal Pilota – PEP"],
    ["AAESB", "AAESB"],
    ["MLAP", "MLAP"],
  ])("keeps a listed acronym in capitals: %s", (name, expected) => {
    expect(displayClubName(name)).toBe(expected);
  });

  it.each([
    ["PC OLORONAIS", "PC Oloronais"],
    ["LEVALLOIS SC", "Levallois SC"],
    ["PILOTA CLUB SJS", "Pilota Club SJS"],
    ["CLUB OMNISPORTS TBC BORDEAUX", "Club Omnisports TBC Bordeaux"],
    ["CLUB ATHLETIC MUNICIPAUX BDX", "Club Athletic Municipaux BDX"],
    ["PELOTARI CHANTECLER BX LAC", "Pelotari Chantecler BX Lac"],
    ["A.S PTT DAX", "A.S PTT Dax"],
  ])("keeps a word without a vowel in capitals: %s", (name, expected) => {
    expect(displayClubName(name)).toBe(expected);
  });

  it.each([
    ["FRONTON ST LONNAIS", "Fronton St Lonnais"],
    ["AVENIR STE EULALIE", "Avenir Ste Eulalie"],
    ["LOUS MAROUS ST-GEOURS", "Lous Marous St-Geours"],
    ["ST PEE UNION CLUB - ST PEE S/ NIVELLE", "St Pee Union Club – St Pee s/ Nivelle"],
  ])("reads ST, STE and S/ as abbreviations, not acronyms: %s", (name, expected) => {
    expect(displayClubName(name)).toBe(expected);
  });

  it.each([
    ["S.A. GAZINET CESTAS", "S.A. Gazinet Cestas"],
    ["F.R.J.E.P. DE HINX", "F.R.J.E.P. de Hinx"],
    ["U.S.S.P. AMIKUZE", "U.S.S.P. Amikuze"],
    ["DASSAULT AVIATION A.S.C.", "Dassault Aviation A.S.C."],
    ["TOULOUSE O.A.C", "Toulouse O.A.C"],
    ["U.S DAX", "U.S Dax"],
    ["C.D MENDILLORRIKO", "C.D Mendillorriko"],
    ["ZAHARRER SEGI - ST E. BAIGORRY", "Zaharrer Segi – St E. Baigorry"],
    ["BONNET NEVE A S C", "Bonnet Neve A S C"],
    ["U MURU BASCU - COSTA VERDE", "U Muru Bascu – Costa Verde"],
  ])("keeps initials in capitals: %s", (name, expected) => {
    expect(displayClubName(name)).toBe(expected);
  });

  it.each([
    ["U.S.DAX", "U.S. Dax"],
    ["C.A.MORCENAIS", "C.A. Morcenais"],
    ["S.O.MAUBOURGUETOIS", "S.O. Maubourguetois"],
    ["F.R.HEUGAS", "F.R. Heugas"],
    ["U.S.SAINT-LAURENT DE GOSSE", "U.S. Saint-Laurent de Gosse"],
  ])("sets a word apart from the initials it is stuck to: %s", (name, expected) => {
    expect(displayClubName(name)).toBe(expected);
  });

  it.each([
    ["SAINT-PAUL SPORTS", "Saint-Paul Sports"],
    ["PILOTARI CLUB LEGE-CAP-FERRET", "Pilotari Club Lege-Cap-Ferret"],
    ["PILOTARI CLUB TARBAIS-CHENE VERT", "Pilotari Club Tarbais-Chene Vert"],
    ["SPORTING CLUB ST-PIERRE DU MONT", "Sporting Club St-Pierre du Mont"],
    ["ATXARTE-ABADIÑO", "Atxarte-Abadiño"],
  ])("keeps the hyphen of a compound word: %s", (name, expected) => {
    expect(displayClubName(name)).toBe(expected);
  });

  it.each([
    ["ATZARRI - SOURAIDE", "Atzarri – Souraide"],
    ["URRUÑARRAK - URRUGNE", "Urruñarrak – Urrugne"],
    ["LUZEAN - SAINT JEAN DE LUZ", "Luzean – Saint Jean de Luz"],
    ["SECTION PALOISE - PAU - PELOTE BASQUE", "Section Paloise – Pau – Pelote Basque"],
  ])("writes a dash between two names as a spaced en dash: %s", (name, expected) => {
    expect(displayClubName(name)).toBe(expected);
  });

  it.each([
    ["*-AVIRON BAYONNAIS", "*-Aviron Bayonnais"],
    ["*** PAYS BASQUE ***", "*** Pays Basque ***"],
    ["*** PROVENCE-ALPES COTE D'AZUR ***", "*** Provence-Alpes Cote d'Azur ***"],
    ["PARIS PELOTE BASQUE 13", "Paris Pelote Basque 13"],
  ])("keeps the federation's marks and numbers: %s", (name, expected) => {
    expect(displayClubName(name)).toBe(expected);
  });

  it.each([
    "Châtillon Pelote Basque 92",
    "AKITANIA Pelote Basque",
    "DONOSTIA Jai Alai",
    "LES AMIS du TRINQUET des CHARMILLES",
    "*-PILOTA HUTXA de MOUGUERRE",
    "*** Celya S.A. ***",
    "Equipe à désigner",
  ])("leaves a name that is already in mixed case as it is: %s", (name) => {
    expect(displayClubName(name)).toBe(name);
  });

  it("does not put back the accents the federation left out", () => {
    expect(displayClubName("SOCIETE NAUTIQUE")).toBe("Societe Nautique");
  });

  it("trims the name and its inner spaces", () => {
    expect(displayClubName("  CA  BEGLAIS ")).toBe("CA Beglais");
    expect(displayClubName("")).toBe("");
  });
});
