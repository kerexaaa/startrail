// Sky-view math: equatorial <-> ecliptic helpers and the local horizon basis.
// Scene axes follow the rest of the app: x = ecliptic x, y (up) = ecliptic z,
// z = -ecliptic y. Equatorial J2000 star coordinates are converted once here
// so the real star field lines up with the planets and the zodiac.

export const DEG = Math.PI / 180;
export const OBLIQUITY = 23.4392911 * DEG;

export type Vec3 = [number, number, number];

/** Equatorial vector -> scene coordinates. */
export function eqToScene(xEq: number, yEq: number, zEq: number): Vec3 {
  const ye = yEq * Math.cos(OBLIQUITY) + zEq * Math.sin(OBLIQUITY);
  const ze = -yEq * Math.sin(OBLIQUITY) + zEq * Math.cos(OBLIQUITY);
  return [xEq, ze, -ye];
}

/** RA/Dec in degrees -> unit vector in scene coordinates. */
export function raDecToScene(raDeg: number, decDeg: number): Vec3 {
  const ra = raDeg * DEG;
  const dec = decDeg * DEG;
  const cd = Math.cos(dec);
  return eqToScene(cd * Math.cos(ra), cd * Math.sin(ra), Math.sin(dec));
}

/** Greenwich mean sidereal time in degrees for a Julian Date. */
export function gmstDegrees(jd: number): number {
  const d = jd - 2451545.0;
  return (((280.46061837 + 360.98564736629 * d) % 360) + 360) % 360;
}

export type ObserverBasis = { zenith: Vec3; north: Vec3; east: Vec3 };

function normalize(v: Vec3): Vec3 {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}

/** Local horizon basis for a ground observer at (lat, lon) on a Julian Date. */
export function observerBasis(
  latDeg: number,
  lonDeg: number,
  jd: number,
): ObserverBasis {
  const lst = (gmstDegrees(jd) + lonDeg) * DEG;
  const phi = latDeg * DEG;
  const zenith = normalize(
    eqToScene(
      Math.cos(phi) * Math.cos(lst),
      Math.cos(phi) * Math.sin(lst),
      Math.sin(phi),
    ),
  );

  // celestial pole projected onto the local tangent plane gives north
  const pole = eqToScene(0, 0, 1);
  const dot =
    pole[0] * zenith[0] + pole[1] * zenith[1] + pole[2] * zenith[2];
  const north = normalize([
    pole[0] - dot * zenith[0],
    pole[1] - dot * zenith[1],
    pole[2] - dot * zenith[2],
  ]);
  // east = north x up (right-handed ENU)
  const east = normalize([
    north[1] * zenith[2] - north[2] * zenith[1],
    north[2] * zenith[0] - north[0] * zenith[2],
    north[0] * zenith[1] - north[1] * zenith[0],
  ]);
  return { zenith, north, east };
}

/** Look direction for azimuth (deg from north toward east) and altitude (deg). */
export function lookDirection(
  b: ObserverBasis,
  azDeg: number,
  altDeg: number,
): Vec3 {
  const az = azDeg * DEG;
  const alt = altDeg * DEG;
  const ca = Math.cos(alt);
  const sa = Math.sin(alt);
  const ch = Math.cos(az);
  const sh = Math.sin(az);
  return normalize([
    ca * (ch * b.north[0] + sh * b.east[0]) + sa * b.zenith[0],
    ca * (ch * b.north[1] + sh * b.east[1]) + sa * b.zenith[1],
    ca * (ch * b.north[2] + sh * b.east[2]) + sa * b.zenith[2],
  ]);
}
