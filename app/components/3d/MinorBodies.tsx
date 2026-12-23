"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import * as THREE from "three";
import { mapAuToUnits, earthRadiusToUnits } from "@/app/utils/scale";
import { getSimDays } from "@/app/utils/simClock";
import { EARTH_RADIUS_KM } from "@/app/constants";
import { useUIStore } from "@/app/states/useUIStore";
import { usePlanetStore } from "@/app/states/usePlanetStore";
import {
  MINOR_BODIES,
  MS_TO_JD_OFFSET,
  SHORT_LABEL,
  eclipticPosition,
  orbitPositions,
  type MinorBody,
  type OrbitalOut,
} from "@/app/utils/minorOrbit";
import { simDateFromDays } from "@/app/utils/simClock";

// Named asteroids of the main belt + periodic comets. Elements and Kepler
// propagation live in utils/minorOrbit.ts (shared with the Sky now list);
// positions are mapped through the same power-law scale as the planets.

const COMPUTE_INTERVAL = 0.1; // seconds; 18 bodies, no need for 60 Hz

const jdFromSimDays = (days: number) =>
  simDateFromDays(days).getTime() / 86400000 + MS_TO_JD_OFFSET;

function MinorBodyView({
  body,
  hideOrbit,
  hideLabel,
  interactive,
}: {
  body: MinorBody;
  hideOrbit: boolean;
  hideLabel: boolean;
  interactive: boolean;
}) {
  const isComet = body.kind === "comet";
  const setFocusedPlanet = usePlanetStore((s) => s.setFocusedPlanet);
  const setSearchTarget = usePlanetStore((s) => s.setSearchTarget);
  const groupRef = useRef<THREE.Group>(null);
  const tailPivotRef = useRef<THREE.Group>(null);
  const acc = useRef(0);
  const first = useRef(true);
  const tmp = useRef<OrbitalOut>({ x: 0, y: 0, z: 0, r: 1 });
  const tailDir = useRef(new THREE.Vector3());
  const zAxis = useMemo(() => new THREE.Vector3(0, 0, 1), []);

  const label = SHORT_LABEL[body.name] ?? body.name;
  const radius = isComet
    ? 0.22
    : Math.max(0.28, earthRadiusToUnits(body.diameterKm / 2 / EARTH_RADIUS_KM));
  const color = isComet ? "#c3ecff" : "#cfc5b4";

  const focusMe = () => {
    const g = groupRef.current;
    if (!g) return;
    setFocusedPlanet(g, Math.max(2.5, radius * 18));
    setSearchTarget(body.name);
  };

  const orbitGeo = useMemo(
    () => new THREE.BufferGeometry().setFromPoints(orbitPositions(body)),
    [body],
  );

  // Unit line along +Z; the pivot group scales it to the tail length and
  // rotates +Z toward the anti-sun direction.
  const tailGeo = useMemo(() => {
    if (!isComet) return null;
    return new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0, 1),
    ]);
  }, [isComet]);

  useEffect(() => {
    return () => {
      orbitGeo.dispose();
      tailGeo?.dispose();
    };
  }, [orbitGeo, tailGeo]);

  useFrame((_, delta) => {
    acc.current += delta;
    if (!first.current && acc.current < COMPUTE_INTERVAL) return;
    first.current = false;
    acc.current = 0;

    const group = groupRef.current;
    if (!group) return;

    const jd = jdFromSimDays(getSimDays());
    const o = tmp.current;
    eclipticPosition(body, jd, o);
    const k = mapAuToUnits(o.r) / o.r;
    group.position.set(o.x * k, o.z * k, -o.y * k);

    const pivot = tailPivotRef.current;
    if (pivot) {
      const dist = group.position.length() || 1;
      const len = Math.min(16, 10 / Math.max(o.r, 0.8));
      pivot.scale.set(1, 1, len);
      tailDir.current.copy(group.position).divideScalar(dist);
      pivot.quaternion.setFromUnitVectors(zAxis, tailDir.current);
    }
  });

  return (
    <>
      <group ref={groupRef}>
        <mesh>
          <sphereGeometry args={[radius, isComet ? 10 : 12, isComet ? 10 : 12]} />
          <meshBasicMaterial color={color} />
        </mesh>
        {interactive && (
          <mesh
            onClick={(e) => {
              e.stopPropagation();
              focusMe();
            }}
            onPointerOver={(e) => {
              e.stopPropagation();
              document.body.style.cursor = "pointer";
            }}
            onPointerOut={() => {
              document.body.style.cursor = "auto";
            }}
          >
            <sphereGeometry args={[Math.max(radius * 3, 1.0), 8, 8]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </mesh>
        )}
        {isComet && tailGeo && (
          <group ref={tailPivotRef}>
            <line>
              <primitive object={tailGeo} attach="geometry" />
              <lineBasicMaterial
                color="#b7ecff"
                transparent
                opacity={0.75}
                depthWrite={false}
                blending={THREE.AdditiveBlending}
              />
            </line>
          </group>
        )}
        {!hideLabel && (
          <Html
            position={[0, radius + 0.3, 0]}
            center
            zIndexRange={[3, 0]}
            pointerEvents="none"
            style={{ pointerEvents: "none" }}
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                if (interactive) focusMe();
              }}
              className={`glassmorphism glassmorphism-popover pointer-events-auto px-1.5 py-0.5 rounded-md text-[8px] font-mono whitespace-nowrap select-none cursor-pointer ${
                isComet ? "text-cyan-100/85" : "text-amber-50/75"
              }`}
            >
              {label}
            </button>
          </Html>
        )}
      </group>
      {!hideOrbit && (
        <line>
          <primitive object={orbitGeo} attach="geometry" />
          <lineBasicMaterial
            color={isComet ? "#aadfff" : "#cfc5b4"}
            transparent
            opacity={isComet ? 0.18 : 0.05}
            depthWrite={false}
          />
        </line>
      )}
    </>
  );
}

export default function MinorBodies() {
  const skyEngaged = useUIStore((s) => s.skyEngaged);
  const showMinorBodies = useUIStore((s) => s.showMinorBodies);
  const focusedPlanet = usePlanetStore((s) => s.focusedPlanet);
  const searchTarget = usePlanetStore((s) => s.searchTarget);
  const targetZoom = usePlanetStore((s) => s.targetZoom);
  if (!showMinorBodies) return null;
  return (
    <>
      {MINOR_BODIES.map((b) => {
        const isTarget = searchTarget === b.name;
        // Labels stay hidden in the default view and under the sky horizon;
        // the selected minor body keeps its label while focused.
        const hideLabel =
          skyEngaged ||
          (!isTarget && (!!focusedPlanet || targetZoom > 125));
        return (
          <MinorBodyView
            key={b.name}
            body={b}
            hideOrbit={skyEngaged}
            hideLabel={hideLabel}
            interactive={!skyEngaged}
          />
        );
      })}
    </>
  );
}
