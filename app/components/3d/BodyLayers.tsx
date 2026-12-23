"use client";

import { useTexture } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { getGlowTexture } from "@/app/utils/glowTexture";

// Extra visual layers for bodies that need more than a colour map: Earth cloud
// shell + night lights, and a soft atmosphere halo (sprite) for several bodies.

export function EarthClouds({
  radius,
  segments,
}: {
  radius: number;
  segments: number;
}) {
  const clouds = useTexture("/textures/earth_clouds.jpg");
  const ref = useRef<THREE.Mesh>(null);
  // slow independent drift on top of the planet's own rotation
  useFrame((_, delta) => {
    const m = ref.current;
    if (m) m.rotation.y += delta * 0.006;
  });
  return (
    <mesh ref={ref}>
      <sphereGeometry args={[radius * 1.008, segments, segments]} />
      <meshStandardMaterial
        map={clouds}
        alphaMap={clouds}
        color="#ffffff"
        transparent
        opacity={0.85}
        depthWrite={false}
        roughness={1}
        metalness={0}
      />
    </mesh>
  );
}

export function EarthNight({
  radius,
  segments,
}: {
  radius: number;
  segments: number;
}) {
  const night = useTexture("/textures/earth_night.jpg");
  return (
    <mesh>
      <sphereGeometry args={[radius * 1.002, segments, segments]} />
      <meshBasicMaterial
        map={night}
        blending={THREE.AdditiveBlending}
        transparent
        depthWrite={false}
        opacity={1}
      />
    </mesh>
  );
}

export function AtmosphereHalo({
  radius,
  color,
  scale = 2.4,
  opacity = 0.4,
}: {
  radius: number;
  color: string;
  scale?: number;
  opacity?: number;
}) {
  const tex = useMemo(() => getGlowTexture(), []);
  const size = radius * scale;
  return (
    <sprite scale={[size, size, 1]}>
      <spriteMaterial
        map={tex}
        color={color}
        transparent
        opacity={opacity}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </sprite>
  );
}

// Earth surface material with normal + roughness maps (roughness derived from
// the specular map, so oceans get a sharper Sun glint than land).
export function EarthMaterial({ map }: { map: THREE.Texture }) {
  const [normalMap, roughnessMap] = useTexture([
    "/textures/earth_normal.jpg",
    "/textures/earth_roughness.jpg",
  ]);
  const normalScale = useMemo(() => new THREE.Vector2(0.9, 0.9), []);
  return (
    <meshStandardMaterial
      map={map}
      normalMap={normalMap}
      normalScale={normalScale}
      roughnessMap={roughnessMap}
      roughness={1}
      metalness={0.05}
    />
  );
}
