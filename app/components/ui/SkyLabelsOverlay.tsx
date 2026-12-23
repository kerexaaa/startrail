"use client";

import starData from "@/app/data/starMap.json";
import { useUIStore } from "@/app/states/useUIStore";
import {
  registerSkyLabel,
  unregisterSkyLabel,
} from "@/app/utils/skyLabelDom";

// DOM layer for bright star names and constellation names shown in the sky
// view. Elements are positioned by SkyLabelsProjector inside the canvas.

type StarName = [string, number, number, number];
type ConstName = [string, number, number];

const starNames = starData.starNames as unknown as StarName[];
const constellations = starData.constellations as unknown as ConstName[];

export default function SkyLabelsOverlay() {
  const skyEngaged = useUIStore((s) => s.skyEngaged);
  const isFreeCam = useUIStore((s) => s.isFreeCam);
  const showStarNames = useUIStore((s) => s.showStarNames);

  if (!skyEngaged || isFreeCam || !showStarNames) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-20 overflow-hidden select-none"
    >
      {starNames.map(([name]) => (
        <span
          key={`s-${name}`}
          ref={(el) => {
            if (el) registerSkyLabel(`s:${name}`, el);
            else unregisterSkyLabel(`s:${name}`, el);
          }}
          style={{ opacity: 0 }}
          className="absolute left-0 top-0 text-[11px] font-mono text-white whitespace-nowrap will-change-transform"
        >
          {name}
        </span>
      ))}
      {constellations.map(([name]) => (
        <span
          key={`c-${name}`}
          ref={(el) => {
            if (el) registerSkyLabel(`c:${name}`, el);
            else unregisterSkyLabel(`c:${name}`, el);
          }}
          style={{ opacity: 0 }}
          className="absolute left-0 top-0 text-[11px] text-sky-200 whitespace-nowrap will-change-transform"
        >
          {name}
        </span>
      ))}
    </div>
  );
}
