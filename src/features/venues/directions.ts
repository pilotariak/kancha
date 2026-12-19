import type { LatLon } from "./distance";

/**
 * The link "Itinéraire" opens: directions to the venue's coordinates in the platform's maps.
 * iOS opens Apple Plans (an Apple Maps link, which falls back to the browser without the app);
 * Android and the web open Google Maps, the app when Android has it, else a new browser tab.
 *
 * Apple Maps links: https://developer.apple.com/library/archive/featuredarticles/iPhoneURLScheme_Reference/MapLinks/MapLinks.html
 * Google Maps URLs: https://developers.google.com/maps/documentation/urls/get-started
 */
export function directionsUrl(platform: string, { lat, lon }: LatLon): string {
  const destination = `${lat},${lon}`;
  if (platform === "ios") return `https://maps.apple.com/?daddr=${destination}`;
  return `https://www.google.com/maps/dir/?api=1&destination=${destination}`;
}
