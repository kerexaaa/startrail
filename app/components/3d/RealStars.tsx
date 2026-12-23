"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import starData from "@/app/data/starMap.json";
import { raDecToScene } from "@/app/utils/skyMath";
import { useUIStore } from "@/app/states/useUIStore";

// Real star field: 5044 stars brighter than mag 6 (HIP catalog via d3-celestial,
// BSD-3-Clause) + 89 constellation figures. Positions are J2000 equatorial
// converted to the ecliptic scene frame, so the zodiac sits where it should
// relative to the planets and the sky view horizon.

const STAR_RADIUS = 2400;
const CONSTELLATION_RADIUS = 2385;

type StarTuple = [number, number, number, number]; // ra, dec, mag, bv

function bvToColor(bv: number): [number, number, number] {
  const stops: [number, [number, number, number]][] = [
    [-0.4, [0.62, 0.74, 1.0]],
    [0.0, [0.84, 0.9, 1.0]],
    [0.45, [1.0, 0.98, 0.94]],
    [0.85, [1.0, 0.93, 0.78]],
    [1.4, [1.0, 0.79, 0.57]],
    [2.0, [1.0, 0.64, 0.46]],
  ];
  const v = Math.min(2.0, Math.max(-0.4, bv));
  for (let i = 1; i < stops.length; i++) {
    if (v <= stops[i][0]) {
      const [a, ca] = stops[i - 1];
      const [b, cb] = stops[i];
      const t = (v - a) / (b - a);
      return [
        ca[0] + (cb[0] - ca[0]) * t,
        ca[1] + (cb[1] - ca[1]) * t,
        ca[2] + (cb[2] - ca[2]) * t,
      ];
    }
  }
  return stops[stops.length - 1][1];
}

const vertexShader = `
  attribute float aSize;
  attribute float aMag;
  attribute vec3 aColor;
  uniform float uPixelRatio;
  uniform float uMagLimit;
  varying vec3 vColor;
  varying float vFade;
  void main() {
    // stars are split by apparent magnitude: only those brighter than the
    // current limit are drawn, with a soft one-magnitude fade at the cutoff
    float fade = clamp((uMagLimit - aMag) / 0.6, 0.0, 1.0);
    vFade = fade;
    vColor = aColor;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    if (fade <= 0.001) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      gl_PointSize = 0.0;
      return;
    }
    gl_Position = projectionMatrix * mv;
    gl_PointSize = aSize * uPixelRatio * (0.7 + 0.3 * fade);
  }
`;

const fragmentShader = `
  varying vec3 vColor;
  varying float vFade;
  void main() {
    float d = length(gl_PointCoord - vec2(0.5));
    if (d > 0.5) discard;
    float core = smoothstep(0.5, 0.06, d);
    float halo = smoothstep(0.5, 0.0, d) * 0.35;
    gl_FragColor = vec4(vColor * (0.72 + core * 0.85), clamp(core + halo, 0.0, 1.0) * vFade);
  }
`;

export default function RealStars() {
  const showConstellations = useUIStore((s) => s.showConstellations);
  const skyEngaged = useUIStore((s) => s.skyEngaged);
  const starMagLimit = useUIStore((s) => s.starMagLimit);
  const starMatRef = useRef<THREE.ShaderMaterial | null>(null);

  const starPoints = useMemo(() => {
    const stars = starData.stars as unknown as StarTuple[];
    const n = stars.length;
    const positions = new Float32Array(n * 3);
    const colors = new Float32Array(n * 3);
    const sizes = new Float32Array(n);
    const mags = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const [ra, dec, mag, bv] = stars[i];
      mags[i] = mag;
      const [x, y, z] = raDecToScene(ra, dec);
      positions[i * 3] = x * STAR_RADIUS;
      positions[i * 3 + 1] = y * STAR_RADIUS;
      positions[i * 3 + 2] = z * STAR_RADIUS;
      const c = bvToColor(bv);
      colors[i * 3] = c[0];
      colors[i * 3 + 1] = c[1];
      colors[i * 3 + 2] = c[2];
      sizes[i] = Math.max(1.3, 1.5 + (5.5 - mag) * 0.85);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geo.setAttribute("aColor", new THREE.BufferAttribute(colors, 3));
    geo.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute("aMag", new THREE.BufferAttribute(mags, 1));
    const dpr =
      typeof window !== "undefined"
        ? Math.min(window.devicePixelRatio || 1, 2)
        : 1;
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uPixelRatio: { value: dpr },
        uMagLimit: { value: useUIStore.getState().starMagLimit },
      },
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    return pts;
  }, []);

  useEffect(() => {
    starMatRef.current = starPoints.material as THREE.ShaderMaterial;
    return () => {
      starMatRef.current = null;
      starPoints.geometry.dispose();
      (starPoints.material as THREE.Material).dispose();
    };
  }, [starPoints]);

  useEffect(() => {
    if (starMatRef.current) {
      starMatRef.current.uniforms.uMagLimit.value = starMagLimit;
    }
  }, [starMagLimit]);

  const constellationGeo = useMemo(() => {
    const lines = starData.lines as number[][];
    let segCount = 0;
    for (const l of lines) segCount += l.length / 2 - 1;
    const positions = new Float32Array(segCount * 2 * 3);
    let o = 0;
    const put = (ra: number, dec: number) => {
      const [x, y, z] = raDecToScene(ra, dec);
      positions[o++] = x * CONSTELLATION_RADIUS;
      positions[o++] = y * CONSTELLATION_RADIUS;
      positions[o++] = z * CONSTELLATION_RADIUS;
    };
    for (const l of lines) {
      for (let i = 0; i + 3 < l.length; i += 2) {
        put(l[i], l[i + 1]);
        put(l[i + 2], l[i + 3]);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    return geo;
  }, []);

  useEffect(() => {
    return () => {
      constellationGeo.dispose();
    };
  }, [constellationGeo]);

  return (
    <>
      <primitive object={starPoints} />
      {showConstellations && (
        <lineSegments>
          <primitive object={constellationGeo} attach="geometry" />
          <lineBasicMaterial
            color="#8ea6d8"
            transparent
            opacity={skyEngaged ? 0.18 : 0.08}
            depthWrite={false}
          />
        </lineSegments>
      )}
    </>
  );
}
