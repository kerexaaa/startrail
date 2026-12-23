// Orrery display scale.
// True size AND distance scale is unviewable on screen: at 1 AU = 40 units the
// Sun would be ~0.2 units and Earth sub-pixel. We compress both with a power
// law so the inner system has room and outer planets stay in frame.
// Directions, inclinations and eccentricities come straight from the ephemeris;
// only the radial distance and the drawn radii are shaped here.

export const AU_DISTANCE_UNITS = 78;
export const AU_DISTANCE_EXPONENT = 0.6;

export const SIZE_EARTH_RADIUS = 0.9;
export const SIZE_EXPONENT = 0.6;

// Sun radius in Earth radii (109.2) through the same size law -> ~15 units.
export const SUN_DISPLAY_RADIUS = 15;

/** Heliocentric distance in AU -> scene units (monotonic, compressed). */
export const mapAuToUnits = (au: number): number =>
  AU_DISTANCE_UNITS * Math.pow(au, AU_DISTANCE_EXPONENT);

/** Body radius in Earth radii -> scene units (compressed, kept ordered). */
export const earthRadiusToUnits = (earthRadii: number): number =>
  SIZE_EARTH_RADIUS * Math.pow(earthRadii, SIZE_EXPONENT);
