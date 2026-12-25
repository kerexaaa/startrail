import * as THREE from "three";
import minorData from "@/app/data/minorBodies.json";
import { mapAuToUnits } from "@/app/utils/scale";

// Shared Kepler propagation for the named asteroids and periodic comets
// (elements from JPL SBDB, J2000 ecliptic). Used by the 3D MinorBodies layer,
// the Sky now list and sky tracking.

export type MinorBody = {
  name: string;
  kind: "asteroid" | "comet";
  fullname: string;
  epoch: number;
  a: number;
  e: number;
  i: number;
  om: number;
  w: number;
  ma: number;
  n: number;
  diameterKm: number;
};

export type OrbitalOut = { x: number; y: number; z: number; r: number };

export const DEG = Math.PI / 180;
export const MS_TO_JD_OFFSET = 2440587.5;
export const ORBIT_SEGMENTS = 256;

export const SHORT_LABEL: Record<string, string> = {
  "67P/Churyumov-Gerasimenko": "67P/C-G",
};

export const MINOR_BODIES = minorData.bodies as MinorBody[];

/** Heliocentric ecliptic position in AU from classical elements (out is reused). */
export const eclipticPosition = (b: MinorBody, jd: number, out: OrbitalOut) => {
  const M = ((b.ma + b.n * (jd - b.epoch)) % 360) * DEG;
  let E = M;
  for (let k = 0; k < 8; k++) {
    E -= (E - b.e * Math.sin(E) - M) / (1 - b.e * Math.cos(E));
  }
  const cosE = Math.cos(E);
  const sinE = Math.sin(E);
  const r = b.a * (1 - b.e * cosE);
  const nu = Math.atan2(Math.sqrt(1 - b.e * b.e) * sinE, cosE - b.e);
  const u = nu + b.w * DEG;
  const om = b.om * DEG;
  const inc = b.i * DEG;
  const cu = Math.cos(u);
  const su = Math.sin(u);
  const co = Math.cos(om);
  const so = Math.sin(om);
  const ci = Math.cos(inc);
  const si = Math.sin(inc);

  out.x = r * (co * cu - so * su * ci);
  out.y = r * (so * cu + co * su * ci);
  out.z = r * (su * si);
  out.r = r;
};

/** Sampled orbit in scene coordinates (for the faint orbit lines). */
export const orbitPositions = (b: MinorBody) => {
  const pts: THREE.Vector3[] = [];
  const q = Math.sqrt(1 - b.e * b.e);
  const om = b.om * DEG;
  const inc = b.i * DEG;
  const co = Math.cos(om);
  const so = Math.sin(om);
  const ci = Math.cos(inc);
  const si = Math.sin(inc);

  for (let k = 0; k <= ORBIT_SEGMENTS; k++) {
    const E = (k / ORBIT_SEGMENTS) * Math.PI * 2;
    const r = b.a * (1 - b.e * Math.cos(E));
    const nu = Math.atan2(q * Math.sin(E), Math.cos(E) - b.e);
    const u = nu + b.w * DEG;
    const cu = Math.cos(u);
    const su = Math.sin(u);
    const xe = r * (co * cu - so * su * ci);
    const ye = r * (so * cu + co * su * ci);
    const ze = r * (su * si);
    const k2 = mapAuToUnits(r) / r; // scene: x = xe, y = ze, z = -ye
    pts.push(new THREE.Vector3(xe * k2, ze * k2, -ye * k2));
  }
  return pts;
};
