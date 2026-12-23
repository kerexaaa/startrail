// Shared horizon state published by SkyView (~10 Hz) so world-space HTML labels
// can be hidden when their body drops below the observer's local horizon.
// Replaces drei Html occlude="blending", whose depth planes wrote black quads
// into the canvas near bright bodies.

export const skyHorizon = {
  active: false,
  ex: 0,
  ey: 0,
  ez: 0,
  zx: 0,
  zy: 1,
  zz: 0,
};

export function setSkyHorizon(
  active: boolean,
  earth: readonly [number, number, number],
  zenith: readonly [number, number, number],
) {
  skyHorizon.active = active;
  skyHorizon.ex = earth[0];
  skyHorizon.ey = earth[1];
  skyHorizon.ez = earth[2];
  skyHorizon.zx = zenith[0];
  skyHorizon.zy = zenith[1];
  skyHorizon.zz = zenith[2];
}

export function setSkyHorizonInactive() {
  skyHorizon.active = false;
}

/** True when no horizon is active, or the point sits at/above it. */
export function isAboveHorizon(
  x: number,
  y: number,
  z: number,
  margin = -0.015,
): boolean {
  if (!skyHorizon.active) return true;
  const dx = x - skyHorizon.ex;
  const dy = y - skyHorizon.ey;
  const dz = z - skyHorizon.ez;
  const dist = Math.hypot(dx, dy, dz) || 1;
  const sinAlt =
    (dx * skyHorizon.zx + dy * skyHorizon.zy + dz * skyHorizon.zz) / dist;
  return sinAlt > margin;
}
