// Shared with process_osm and detail tiles: metres, east +x, south +z.
export const LON0 = 106.68182, LAT0 = 20.85750;
export const UX = 111320 * Math.cos(LAT0 * Math.PI / 180), UZ = 110574;
export const toXZ = (lon, lat) => [(lon - LON0) * UX, -(lat - LAT0) * UZ];
