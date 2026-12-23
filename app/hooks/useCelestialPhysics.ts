import { useEffect, useMemo, useRef } from "react";
import { usePlanetStore } from "../states/usePlanetStore";
import { getBody } from "./useAstroCalcs";
import { SUN_RADIUS, DISTANCE_SCALE } from "@/app/constants";
import { simDateFromDays } from "@/app/utils/simClock";
import * as Astronomy from "astronomy-engine";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";

interface UseCelestialPhysicsProps {
  name: string;
  startAngle: number;
  travelSpeed: number;
  distance: number;
  rotationSpeed: number;
  eccentricity: number;
  orbitGroupRef: React.RefObject<THREE.Group<THREE.Object3DEventMap> | null>;
  bodyMeshRef: React.RefObject<THREE.Mesh<
    THREE.BufferGeometry<
      THREE.NormalBufferAttributes,
      THREE.BufferGeometryEventMap
    >,
    THREE.Material | THREE.Material[],
    THREE.Object3DEventMap
  > | null>;
}

function solveKepler(meanAnomaly: number, eccentricity: number): number {
  let E = meanAnomaly;
  for (let i = 0; i < 6; i++) {
    E =
      E -
      (E - eccentricity * Math.sin(E) - meanAnomaly) /
        (1 - eccentricity * Math.cos(E));
  }
  return E;
}

export default function useCelestialPhysics({
  name,
  startAngle,
  travelSpeed,
  bodyMeshRef,
  distance,
  rotationSpeed,
  eccentricity,
  orbitGroupRef,
}: UseCelestialPhysicsProps) {
  // simTime is simulated days elapsed since the sim start
  const simTime = useRef(0);
  const posAccum = useRef(0);
  const firstPos = useRef(true);

  const timeMultiplier = usePlanetStore((s) => s.timeMultiplier);
  const timeResetTrigger = usePlanetStore((s) => s.timeResetTrigger);

  useEffect(() => {
    simTime.current = 0;
    posAccum.current = 0;
    firstPos.current = true;
  }, [timeResetTrigger]);

  // Planets have a real ephemeris body; moons / generic bodies do not and keep
  // the simplified Keplerian animation.
  const body = useMemo(() => getBody(name), [name]);
  const isRealPlanet = body !== null;

  const initialAngle = useMemo(() => {
    const b = getBody(name);
    if (!b) return 0;
    const vector = Astronomy.HelioVector(b, new Date());
    return Math.atan2(vector.x, vector.z);
  }, [name]);

  const a = distance;
  const b = a * Math.sqrt(1 - eccentricity * eccentricity);
  const focalOffset = a * eccentricity;

  useFrame((_, delta) => {
    simTime.current += delta * timeMultiplier;

    if (isRealPlanet && body) {
      // Real heliocentric position from astronomy-engine, throttled to ~20 Hz.
      posAccum.current += delta;
      if (firstPos.current || posAccum.current >= 0.05) {
        firstPos.current = false;
        posAccum.current = 0;

        const date = simDateFromDays(simTime.current);
        const eqj = Astronomy.HelioVector(body, date);
        const ecl = Astronomy.Ecliptic(eqj).vec; // AU, ecliptic J2000
        const r = Math.hypot(ecl.x, ecl.y, ecl.z) || 1;

        // Keep the existing radial mapping (SUN_RADIUS bias + AU * DISTANCE_SCALE)
        // so inner planets clear the Sun and outer system stays in frame,
        // while direction / inclination / eccentricity are the real ones.
        const mappedR = SUN_RADIUS + r * DISTANCE_SCALE;
        const k = mappedR / r;

        if (orbitGroupRef.current) {
          // scene: x = ecl.x, y (up) = ecl.z, z = -ecl.y
          orbitGroupRef.current.position.set(ecl.x * k, ecl.z * k, -ecl.y * k);
        }
      }

      if (bodyMeshRef.current) {
        bodyMeshRef.current.rotation.y =
          simTime.current * Math.PI * 2 * rotationSpeed;
      }
      return;
    }

    // Moons and generic bodies: simplified Keplerian motion
    const M =
      (startAngle === 0 ? initialAngle : startAngle) +
      simTime.current * travelSpeed;

    if (eccentricity > 0.001) {
      const E = solveKepler(M, eccentricity);
      if (orbitGroupRef.current) {
        orbitGroupRef.current.position.set(
          a * Math.cos(E) - focalOffset,
          0,
          b * Math.sin(E),
        );
      }
    } else if (orbitGroupRef.current) {
      orbitGroupRef.current.position.set(
        Math.sin(M) * distance,
        0,
        Math.cos(M) * distance,
      );
    }

    if (bodyMeshRef.current) {
      bodyMeshRef.current.rotation.y = simTime.current * rotationSpeed;
    }
  });
}
