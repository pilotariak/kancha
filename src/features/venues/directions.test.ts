import { directionsUrl } from "./directions";

const YO_SPORT = { lat: 44.89063, lon: -0.60456 };

describe("directionsUrl", () => {
  it("opens Apple Plans on iOS", () => {
    expect(directionsUrl("ios", YO_SPORT)).toBe("https://maps.apple.com/?daddr=44.89063,-0.60456");
  });

  it("opens Google Maps directions on Android and on the web", () => {
    const google = "https://www.google.com/maps/dir/?api=1&destination=44.89063,-0.60456";
    expect(directionsUrl("android", YO_SPORT)).toBe(google);
    expect(directionsUrl("web", YO_SPORT)).toBe(google);
  });
});
