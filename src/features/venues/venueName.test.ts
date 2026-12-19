import { venueName } from "./venueName";

// Installation names (`inst_nom`) read from Data ES on 2026-12-18.
describe("venueName", () => {
  it("collapses repeated spaces before the case: TRINQUET DU  PAJAU", () => {
    expect(venueName("TRINQUET DU  PAJAU")).toBe("Trinquet du Pajau");
  });

  it.each([
    ["YO SPORT", "Yo Sport"],
    ["TRINQUET MAÏTENA", "Trinquet Maïtena"],
    ["PÔLE DE L'ARDILOUSE", "Pôle de l'Ardilouse"],
    ["STADE MUNICIPAL D'HOSSEGOR", "Stade Municipal d'Hossegor"],
    ["COMPLEXE SPORTIF DE LA PISCINE", "Complexe Sportif de la Piscine"],
  ])("puts a name in capitals in mixed case: %s", (name, expected) => {
    expect(venueName(name)).toBe(expected);
  });

  it("makes curly apostrophes straight, so the elision reads", () => {
    expect(venueName("PÔLE DE L’ARDILOUSE")).toBe("Pôle de l'Ardilouse");
  });

  it("leaves a name in mixed case as Data ES spells it", () => {
    expect(venueName("COMPLEXE Sportif Daniel Colombier")).toBe(
      "COMPLEXE Sportif Daniel Colombier",
    );
    expect(venueName("Gymnase  Ste Cluque ")).toBe("Gymnase Ste Cluque");
  });
});
