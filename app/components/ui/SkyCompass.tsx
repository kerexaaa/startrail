"use client";

import { useUIStore } from "@/app/states/useUIStore";

// Compass ribbon for the sky view: a sliding strip of 15-degree ticks and
// N/E/S/W labels that follows the camera azimuth. Clicking a cardinal label
// swings the view to that bearing while keeping the current altitude.

const CARDINALS: { deg: number; label: string }[] = [
  { deg: 0, label: "N" },
  { deg: 45, label: "NE" },
  { deg: 90, label: "E" },
  { deg: 135, label: "SE" },
  { deg: 180, label: "S" },
  { deg: 225, label: "SW" },
  { deg: 270, label: "W" },
  { deg: 315, label: "NW" },
];

const TICKS = Array.from({ length: 24 }, (_, i) => i * 15);
const PX_PER_DEG = 2.4;
const HALF_SPAN = 76; // degrees visible left/right of the centre

function shortestRel(deg: number, az: number) {
  return ((((deg - az + 180) % 360) + 360) % 360) - 180;
}

export default function SkyCompass() {
  const skyMode = useUIStore((s) => s.skyMode);
  const isFreeCam = useUIStore((s) => s.isFreeCam);
  const az = useUIStore((s) => s.skyViewAz);
  const alt = useUIStore((s) => s.skyViewAlt);
  const setSkyAim = useUIStore((s) => s.setSkyAim);
  const setSkyTrack = useUIStore((s) => s.setSkyTrack);

  if (!skyMode || isFreeCam) return null;

  return (
    <div
      aria-label="Compass"
      className="glassmorphism fixed left-1/2 -translate-x-1/2 bottom-32 lg:bottom-28 z-30 w-56 sm:w-80 h-9 rounded-full overflow-hidden pointer-events-none select-none"
      style={{
        WebkitMaskImage:
          "linear-gradient(to right, transparent, black 14%, black 86%, transparent)",
        maskImage:
          "linear-gradient(to right, transparent, black 14%, black 86%, transparent)",
      }}
    >
      {TICKS.map((deg) => {
        const rel = shortestRel(deg, az);
        if (Math.abs(rel) > HALF_SPAN) return null;
        // cardinal angles carry a text label; skip their tick so it does not
        // strike through the label at the centre of the ribbon
        if (deg % 45 === 0) return null;
        const major = false;
        return (
          <div
            key={`t-${deg}`}
            className={`absolute top-1/2 -translate-y-1/2 w-px ${
              major ? "h-2.5 bg-white/45" : "h-1.5 bg-white/25"
            }`}
            style={{ left: `calc(50% + ${(rel * PX_PER_DEG).toFixed(1)}px)` }}
          />
        );
      })}
      {CARDINALS.map(({ deg, label }) => {
        const rel = shortestRel(deg, az);
        if (Math.abs(rel) > HALF_SPAN - 4) return null;
        const major = label.length === 1;
        return (
          <button
            key={label}
            type="button"
            title={`Turn to ${label}`}
            onClick={() => {
              setSkyTrack(null);
              setSkyAim(deg, Math.max(5, Math.min(60, alt)));
            }}
            className={`pointer-events-auto absolute top-1/2 -translate-y-1/2 -translate-x-1/2 px-1 text-[10px] font-mono transition-colors hover:text-white ${
              major ? "text-white/90" : "text-white/55"
            }`}
            style={{ left: `calc(50% + ${(rel * PX_PER_DEG).toFixed(1)}px)` }}
          >
            {label}
          </button>
        );
      })}
      <div className="absolute left-1/2 top-0 -translate-x-1/2 w-px h-2 bg-white/80" />
      <div className="absolute left-1/2 bottom-0 -translate-x-1/2 w-px h-1.5 bg-white/50" />
    </div>
  );
}
