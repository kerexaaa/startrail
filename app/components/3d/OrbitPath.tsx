import { useMemo } from "react";
import * as THREE from "three";
import * as Astronomy from "astronomy-engine";
import { getBody } from "@/app/hooks/useAstroCalcs";
import { mapAuToUnits } from "@/app/utils/scale";
import { SIM_START_MS, MS_PER_DAY } from "@/app/utils/simClock";
import { useUIStore } from "@/app/states/useUIStore";

interface OrbitPathProps {
  distance: number;
  eccentricity?: number;
  name?: string;
  travelSpeed?: number;
}

const ORBIT_SEGMENTS = 256;

export default function OrbitPath({
  distance,
  eccentricity = 0,
  name,
  travelSpeed,
}: OrbitPathProps) {
  const skyEngaged = useUIStore((s) => s.skyEngaged);
  const points = useMemo(() => {
    const body = name ? getBody(name) : null;

    // Real orbit: sample the heliocentric ephemeris over one orbital period,
    // centred on the simulation start so the planet always sits on the line.
    if (body && travelSpeed && travelSpeed > 0) {
      const periodDays = (2 * Math.PI) / travelSpeed;
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= ORBIT_SEGMENTS; i++) {
        const dayOffset = (i / ORBIT_SEGMENTS - 0.5) * periodDays;
        const date = new Date(SIM_START_MS + dayOffset * MS_PER_DAY);
        const ecl = Astronomy.Ecliptic(Astronomy.HelioVector(body, date)).vec;
        const r = Math.hypot(ecl.x, ecl.y, ecl.z) || 1;
        const k = mapAuToUnits(r) / r;
        pts.push(new THREE.Vector3(ecl.x * k, ecl.z * k, -ecl.y * k));
      }
      return pts;
    }

    // Fallback ellipse
    const a = distance;
    const b = a * Math.sqrt(1 - eccentricity * eccentricity);
    const focalOffset = a * eccentricity;

    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= ORBIT_SEGMENTS; i++) {
      const theta = (i / ORBIT_SEGMENTS) * Math.PI * 2;
      const x = a * Math.cos(theta) - focalOffset;
      const z = b * Math.sin(theta);
      pts.push(new THREE.Vector3(x, 0, z));
    }
    return pts;
  }, [distance, eccentricity, name, travelSpeed]);

  const geometry = useMemo(() => {
    return new THREE.BufferGeometry().setFromPoints(points);
  }, [points]);

  if (skyEngaged) return null;

  return (
    <line>
      <primitive object={geometry} attach="geometry" />
      <lineBasicMaterial attach="material" color="white" transparent opacity={0.1} />
    </line>
  );
}
