"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import starData from "@/app/data/starMap.json";
import { raDecToScene } from "@/app/utils/skyMath";
import { useUIStore } from "@/app/states/useUIStore";
import { isAboveHorizon } from "@/app/utils/skyState";
import { skyDomLabels } from "@/app/utils/skyLabelDom";

// Projects bright star names and constellation names to screen space while the
// sky view is active, hides them below the horizon and culls overlapping ones.
// Positions are written straight to the DOM elements of SkyLabelsOverlay.

type StarName = [string, number, number, number];
type ConstName = [string, number, number];

const starNames = starData.starNames as unknown as StarName[];
const constellations = starData.constellations as unknown as ConstName[];

const STAR_RADIUS = 2400;
const CONST_RADIUS = 2360;
const UPDATE_INTERVAL = 0.12;

const entries = [
  ...starNames.map(([name, ra, dec]) => ({
    id: `s:${name}`,
    ra,
    dec,
    radius: STAR_RADIUS,
    w: name.length * 5.8 + 10,
    h: 14,
    isStar: true,
  })),
  ...constellations.map(([name, ra, dec]) => ({
    id: `c:${name}`,
    ra,
    dec,
    radius: CONST_RADIUS,
    w: name.length * 6.0 + 10,
    h: 14,
    isStar: false,
  })),
];

const dirs = entries.map((e) => {
  const [x, y, z] = raDecToScene(e.ra, e.dec);
  return new THREE.Vector3(x, y, z);
});

const tmp = new THREE.Vector3();

// Remember the last written style per label so unchanged labels do not cause
// style recalculations while the view rotates.
const lastStyle = new Map<string, string>();

function writeLabel(
  id: string,
  el: HTMLElement,
  opacity: string,
  transform?: string,
) {
  const key = transform ? `${opacity}|${transform}` : opacity;
  if (lastStyle.get(id) === key) return;
  lastStyle.set(id, key);
  el.style.opacity = opacity;
  if (transform) el.style.transform = transform;
}

export default function SkyLabelsProjector() {
  const acc = useRef(UPDATE_INTERVAL);

  useFrame((state, delta) => {
    if (!useUIStore.getState().skyEngaged) return;
    acc.current += delta;
    if (acc.current < UPDATE_INTERVAL) return;
    acc.current = 0;

    const cam = state.camera as THREE.PerspectiveCamera;
    const W = state.size.width;
    const H = state.size.height;
    const placed: { x: number; y: number; w: number; h: number }[] = [];

    for (let i = 0; i < entries.length; i++) {
      const e = entries[i];
      const el = skyDomLabels.get(e.id);
      if (!el) continue;

      tmp.copy(dirs[i]).multiplyScalar(e.radius);
      let visible = isAboveHorizon(tmp.x, tmp.y, tmp.z, 0.04);
      if (visible) {
        tmp.project(cam);
        visible =
          tmp.z > -1 &&
          tmp.z < 1 &&
          tmp.x > -1.08 &&
          tmp.x < 1.08 &&
          tmp.y > -1.08 &&
          tmp.y < 1.08;
        if (visible) {
          const sx = (tmp.x * 0.5 + 0.5) * W;
          const sy = (-tmp.y * 0.5 + 0.5) * H - 14;
          // keep labels fully inside the viewport so text never clips at edges
          const inside =
            sx > e.w / 2 + 8 &&
            sx < W - e.w / 2 - 8 &&
            sy > 18 &&
            sy < H - 20;
          if (!inside) {
            visible = false;
          } else {
            let hit = false;
            for (const a of placed) {
              if (
                Math.abs(sx - a.x) < (e.w + a.w) / 2 + 4 &&
                Math.abs(sy - a.y) < (e.h + a.h) / 2 + 2
              ) {
                hit = true;
                break;
              }
            }
            if (!hit) {
              placed.push({ x: sx, y: sy, w: e.w, h: e.h });
              writeLabel(
                e.id,
                el,
                e.isStar ? "0.88" : "0.72",
                `translate(${(sx - e.w / 2).toFixed(1)}px, ${(sy - 12).toFixed(1)}px)`,
              );
            } else {
              visible = false;
            }
          }
        }
      }
      if (!visible) writeLabel(e.id, el, "0");
    }
  });

  return null;
}
