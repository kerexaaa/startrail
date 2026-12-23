"use client";

import { useEffect, useMemo, useState } from "react";
import * as Astronomy from "astronomy-engine";
import { useUIStore } from "@/app/states/useUIStore";
import { getSimDate } from "@/app/utils/simClock";

// "Sky now" panel: live readout for the active sky view. Everything is derived
// from the same sim clock and observer coordinates the 3D sky uses, so the list
// matches what is actually above the horizon in the scene. Clicking a row aims
// the camera at that body.

const SKY_BODIES: { name: string; body: Astronomy.Body }[] = [
  { name: "Sun", body: Astronomy.Body.Sun },
  { name: "Moon", body: Astronomy.Body.Moon },
  { name: "Mercury", body: Astronomy.Body.Mercury },
  { name: "Venus", body: Astronomy.Body.Venus },
  { name: "Mars", body: Astronomy.Body.Mars },
  { name: "Jupiter", body: Astronomy.Body.Jupiter },
  { name: "Saturn", body: Astronomy.Body.Saturn },
  { name: "Uranus", body: Astronomy.Body.Uranus },
  { name: "Neptune", body: Astronomy.Body.Neptune },
  { name: "Pluto", body: Astronomy.Body.Pluto },
];

const CARDINALS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];

type SkyItem = {
  name: string;
  alt: number;
  az: number;
  constellation: string;
  mag: number | null;
};

function cardinal(az: number) {
  const a = ((az % 360) + 360) % 360;
  return CARDINALS[Math.round(a / 45) % 8];
}

function computeVisible(lat: number, lon: number, date: Date): SkyItem[] {
  const observer = new Astronomy.Observer(lat, lon, 0);
  const items: SkyItem[] = [];
  for (const { name, body } of SKY_BODIES) {
    try {
      const eq = Astronomy.Equator(body, date, observer, true, true);
      const hor = Astronomy.Horizon(date, observer, eq.ra, eq.dec, "normal");
      if (hor.altitude <= 0) continue;
      const con = Astronomy.Constellation(eq.ra, eq.dec).name;
      let mag: number | null = null;
      try {
        mag = Astronomy.Illumination(body, date).mag;
      } catch {
        mag = null;
      }
      items.push({
        name,
        alt: hor.altitude,
        az: hor.azimuth,
        constellation: con,
        mag,
      });
    } catch {
      /* body not supported for this observer, skip */
    }
  }
  items.sort((a, b) => b.alt - a.alt);
  return items;
}

export default function SkyHud() {
  const skyMode = useUIStore((s) => s.skyMode);
  const isFreeCam = useUIStore((s) => s.isFreeCam);
  const observer = useUIStore((s) => s.observer);
  const viewAz = useUIStore((s) => s.skyViewAz);
  const viewAlt = useUIStore((s) => s.skyViewAlt);
  const setSkyAim = useUIStore((s) => s.setSkyAim);

  const [tick, setTick] = useState(0);
  const active = skyMode && !isFreeCam;

  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => setTick((t) => t + 1), 1000);
    return () => window.clearInterval(id);
  }, [active]);

  const lat = observer?.lat ?? 59.437;
  const lon = observer?.lon ?? 24.754;

  const date = getSimDate();
  const items = useMemo(() => {
    if (!active) return [];
    // tick re-runs this every second so the list follows the sim clock
    void tick;
    return computeVisible(lat, lon, getSimDate());
  }, [active, lat, lon, tick]);

  if (!active) return null;

  const timeText = date.toLocaleString(undefined, {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
  const latStr = `${Math.abs(lat).toFixed(1)}°${lat >= 0 ? "N" : "S"}`;
  const lonStr = `${Math.abs(lon).toFixed(1)}°${lon >= 0 ? "E" : "W"}`;

  return (
    <div
      data-refract="1.1"
      data-refract-bezel="26"
      data-refract-dispersion="0.02"
      data-refract-magnify="0.02"
      data-refract-blur="2.2"
      className="glassmorphism fixed left-4 bottom-28 lg:left-8 lg:bottom-8 z-30 w-72 sm:w-80 rounded-2xl p-4 text-white text-xs flex flex-col gap-2 pointer-events-auto select-none"
    >
      <div className="flex items-baseline justify-between gap-2">
        <span className="font-medium text-sm">Sky now</span>
        <span className="font-mono text-[10px] text-white/55">
          {latStr} {lonStr}
        </span>
      </div>
      <div className="font-mono text-[11px] text-white/70 flex items-center justify-between gap-2">
        <span>{timeText}</span>
        <span>
          {cardinal(viewAz)} {Math.round(viewAz)}° alt {Math.round(viewAlt)}°
        </span>
      </div>
      <div className="h-px bg-white/10" />
      {items.length === 0 ? (
        <div className="text-white/60 py-1">
          Nothing bright is above the horizon right now.
        </div>
      ) : (
        <ul className="flex flex-col gap-1 max-h-56 overflow-y-auto custom-scrollbar pr-1">
          {items.map((it) => (
            <li key={it.name}>
              <button
                type="button"
                onClick={() => setSkyAim(it.az, it.alt)}
                title={`Look toward ${it.name}`}
                className="w-full flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 hover:bg-white/10 active:bg-white/15 transition-colors text-left"
              >
                <span className="flex flex-col">
                  <span className="font-medium text-white/90">{it.name}</span>
                  <span className="text-[10px] text-white/45">
                    {it.constellation}
                    {it.mag !== null ? ` · mag ${it.mag.toFixed(1)}` : ""}
                  </span>
                </span>
                <span className="font-mono text-[10px] text-blue-200/80 text-right whitespace-nowrap">
                  +{Math.round(it.alt)}°
                  <br />
                  {cardinal(it.az)} {Math.round(it.az)}°
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="text-[10px] text-white/40">
        Click a body to point the view at it
      </div>
    </div>
  );
}
