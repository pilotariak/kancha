import type { StyleProp, ViewStyle } from "react-native";

import type { LatLon } from "@/features/venues/distance";
import type { Bounds, LonLat } from "@/features/venues/map";
import type { Venue } from "@/features/venues/types";

/**
 * A move the screen asks of the map: around a box, or to a point at a zoom. A new object is a
 * new move, even to the same place.
 */
export type CameraMove = { bounds: Bounds } | { center: LonLat; zoom: number };

export interface VenueMapProps {
  /** The venues the search and the filters leave. */
  venues: readonly Venue[];
  selectedId: string | null;
  /** A venue pressed, or null on a press on the bare map. */
  onSelect: (id: string | null) => void;
  /** The user's position, once located. */
  here: LatLon | null;
  move: CameraMove | null;
  /** The map could not start (no WebGL): the screen shows its list instead. */
  onUnavailable: () => void;
  /** Names the map for screen readers, which read the venues in the list view. */
  accessibilityLabel: string;
  /**
   * The height of the bars over the foot of the map: the iOS tab bar. The logo, the credits
   * and the camera keep above it. The web map ends above its tab bar and needs none.
   */
  bottomInset?: number;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export interface VenuePinMapProps {
  venue: LatLon;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}
