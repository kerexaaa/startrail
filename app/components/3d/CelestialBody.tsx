"use client";
import { useTexture } from "@react-three/drei";
import { useRef, ReactNode, useMemo } from "react";
import * as THREE from "three";
import OrbitPath from "./OrbitPath";
import BodyName from "./BodyName";
import Rings from "./Rings";
import InteractionZone from "./InteractionZone";
import { MIN_CLICK_RADIUS, PLANETARY_BODIES } from "@/app/constants";
import { getBodyTextureUrls, getMoonTint } from "@/app/utils/textures";
import { useUIStore } from "@/app/states/useUIStore";
import useCelestialPhysics from "@/app/hooks/useCelestialPhysics";
import useCelestialInteraction from "@/app/hooks/useCelestialInteraction";
import { getBody } from "@/app/hooks/useAstroCalcs";
import {
  AtmosphereHalo,
  EarthClouds,
  EarthMaterial,
  EarthNight,
} from "./BodyLayers";

interface CelestialBodyProps {
  name: string;
  radius: number;
  distance: number;
  rotationSpeed: number;
  travelSpeed: number;
  tilt?: number;
  orbitTilt?: number;
  startAngle?: number;
  isGeneric?: boolean;
  eccentricity?: number;
  children?: ReactNode;
}

export default function CelestialBody({
  name,
  radius,
  distance,
  rotationSpeed,
  travelSpeed,
  tilt = 0,
  orbitTilt = 0,
  isGeneric = false,
  startAngle = 0,
  eccentricity = 0,
  children,
}: CelestialBodyProps) {
  const orbitGroupRef = useRef<THREE.Group>(null);
  const bodyMeshRef = useRef<THREE.Mesh>(null);

  const showOrbits = useUIStore((s) => s.showOrbits);
  const showLabels = useUIStore((s) => s.showLabels);

  const isRealPlanet = !isGeneric && getBody(name) !== null;

  const { hovered, setHovered, isFocused, handleFocus } =
    useCelestialInteraction(name, radius, orbitGroupRef);

  useCelestialPhysics({
    name,
    distance,
    rotationSpeed,
    travelSpeed,
    startAngle,
    eccentricity,
    orbitGroupRef,
    bodyMeshRef,
  });

  const proxyRadius = isGeneric
    ? radius * 2
    : Math.max(radius * 1.2, MIN_CLICK_RADIUS);
  // LOD: tiny far-away bodies keep 16 segments, the focused body smooths to 64
  const segments = isFocused ? 64 : isGeneric ? 12 : 16;
  const { bodyUrl, ringUrl, ringScales, layers } = getBodyTextureUrls(name);
  const rockyBump =
    isGeneric || ["Mercury", "Mars", "Moon", "Pluto", "Ceres"].includes(name);
  const bodyColor = useMemo(
    () => (isGeneric ? getMoonTint(name) : "#ffffff"),
    [isGeneric, name],
  );
  const texture = useTexture(bodyUrl);

  return (
    <group rotation={[isRealPlanet ? 0 : orbitTilt, 0, 0]}>
      {showOrbits && distance > 0 && !isGeneric && (
        <OrbitPath
          distance={distance}
          eccentricity={eccentricity}
          name={name}
          travelSpeed={travelSpeed}
        />
      )}

      <group ref={orbitGroupRef}>
        <BodyName
          name={name}
          isVisible={hovered}
          isVIP={!isGeneric && PLANETARY_BODIES.includes(name)}
          radius={radius}
          showLabels={showLabels}
          isFocused={isFocused}
          onLabelClick={handleFocus}
          onHover={setHovered}
        />
        <group rotation={[0, 0, (tilt * Math.PI) / 180]}>
          {children}
          <mesh castShadow receiveShadow ref={bodyMeshRef} name="planet">
            <sphereGeometry args={[radius, segments, segments]} />
            {name === "Earth" && !isGeneric ? (
              <EarthMaterial map={texture} />
            ) : (
              <meshStandardMaterial
                map={texture}
                color={bodyColor}
                transparent={isGeneric}
                opacity={1}
                roughness={0.85}
                metalness={0}
                bumpMap={rockyBump ? texture : undefined}
                bumpScale={rockyBump ? 0.02 : 0}
              />
            )}

            {layers?.clouds && (
              <EarthClouds radius={radius} segments={segments} />
            )}
            {layers?.night && <EarthNight radius={radius} segments={segments} />}

            {ringUrl && ringScales && (
              <Rings
                radius={radius}
                ringUrl={ringUrl}
                ringScales={ringScales}
              />
            )}
          </mesh>
          {layers?.halo && (
            <AtmosphereHalo
              radius={radius}
              color={layers.halo.color}
              scale={layers.halo.scale}
              opacity={layers.halo.opacity}
            />
          )}
          <InteractionZone
            name={name}
            radius={radius}
            proxyRadius={proxyRadius}
            orbitGroupRef={orbitGroupRef}
            onHover={setHovered}
            isFocused={isFocused}
          >
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </InteractionZone>
        </group>
      </group>
    </group>
  );
}
