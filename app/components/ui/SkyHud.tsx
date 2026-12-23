"use client";

import { useEffect, useMemo, useState } from "react";
import * as Astronomy from "astronomy-engine";
import { useUIStore } from "@/app/states/useUIStore";
import { getSimDate } from "@/app/utils/simClock";
import { observerBasis } from "@/app/utils/skyMath";
import { SKY_BODIES } from "@/app/utils/skyBodies";
import {
  MINOR_BODIES,
  MS_TO_JD_OFFSET,
  eclipticPosition,
  type OrbitalOut,
} from "@/app/utils/minorOrbit";

// "Sky now" panel: live readout for the active sky view. Planets/Sun/Moon come
// from astronomy-engine (Equator/Horizon), minor bodies from the same Kepler
// elements the 3D scene uses, so the list matches what is above the horizon.
// Clicking a row aims the camera at that body; clicking again tracks it.

const CARDINALS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];

type SkyItem = {
  name: string;
  kind: "major" | "minor";
  isComet: boolean;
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
        kind: "major",
        isComet: false,
        alt: hor.altitude,
        az: hor.azimuth,
        constellation: con,
        mag,
      });
    } catch {
      /* body not supported for this observer, skip */
    }
  }

  // named asteroids + periodic comets, from the shared Kepler elements
  try {
    const jd = date.getTime() / 86400000 + MS_TO_JD_OFFSET;
    const ee = Astronomy.Ecliptic(Astronomy.HelioVector(Astronomy.Body.Earth, date)).vec;
    const basis = observerBasis(lat, lon, jd);
    const tmp: OrbitalOut = { x: 0, y: 0, z: 0, r: 1 };
    for (const b of MINOR_BODIES) {
      eclipticPosition(b, jd, tmp);
      const dx = tmp.x - ee.x;
      const dy = tmp.z - ee.z;
      const dz = -(tmp.y - ee.y);
      const len = Math.hypot(dx, dy, dz) || 1;
      const nx = dx / len;
      const ny = dy / len;
      const nz = dz / len;
      const sinAlt =
        nx * basis.zenith[0] + ny * basis.zenith[1] + nz * basis.zenith[2];
      if (sinAlt <= 0.005) continue;
      const alt = (Math.asin(Math.min(1, sinAlt)) * 180) / Math.PI;
      const east = nx * basis.east[0] + ny * basis.east[1] + nz * basis.east[2];
      const north = nx * basis.north[0] + ny * basis.north[1] + nz * basis.north[2];
      const az = ((((Math.atan2(east, north) * 180) / Math.PI) % 360) + 360) % 360;
      items.push({
        name: b.name,
        kind: "minor",
        isComet: b.kind === "comet",
        alt,
        az,
        constellation: "",
        mag: null,
      });
    }
  } catch {
    /* keep the major-body list if minor bodies fail */
  }

  // planets/Sun/Moon first, then comets and asteroids; each group by height
  items.sort((a, b) =>
    a.kind === b.kind ? b.alt - a.alt : a.kind === "major" ? -1 : 1,
  );
  return items;
}

export default function SkyHud() {
  const skyMode = useUIStore((s) => s.skyMode);
  const isFreeCam = useUIStore((s) => s.isFreeCam);
  const observer = useUIStore((s) => s.observer);
  const viewAz = useUIStore((s) => s.skyViewAz);
  const viewAlt = useUIStore((s) => s.skyViewAlt);
  const setSkyAim = useUIStore((s) => s.setSkyAim);
  const track = useUIStore((s) => s.skyTrack);
  const setSkyTrack = useUIStore((s) => s.setSkyTrack);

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
        <ul className="flex flex-col gap-1 max-h-72 overflow-y-auto custom-scrollbar pr-1">
          {items.map((it) => {
            const isTracked = track === it.name;
            const meta =
              it.kind === "minor"
                ? it.isComet
                  ? "comet"
                  : "asteroid"
                : it.constellation;
            return (
              <li key={it.name}>
                <button
                  type="button"
                  onClick={() => {
                    setSkyAim(it.az, it.alt);
                    setSkyTrack(isTracked ? null : it.name);
                  }}
                  title={
                    isTracked
                      ? `Stop tracking ${it.name}`
                      : `Aim and track ${it.name}`
                  }
                  className={`w-full flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 hover:bg-white/10 active:bg-white/15 transition-colors text-left ${
                    isTracked ? "bg-white/10" : ""
                  }`}
                >
                  <span className="flex flex-col">
                    <span className="font-medium text-white/90">
                      {it.name}
                      {isTracked && (
                        <span className="ml-1.5 text-[9px] text-blue-200 font-normal">
                          tracking
                        </span>
                      )}
                    </span>
                    <span className="text-[10px] text-white/45">
                      {meta}
                      {it.mag !== null ? `, mag ${it.mag.toFixed(1)}` : ""}
                    </span>
                  </span>
                  <span className="font-mono text-[10px] text-blue-200/80 text-right whitespace-nowrap">
                    +{Math.round(it.alt)}°
                    <br />
                    {cardinal(it.az)} {Math.round(it.az)}°
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <div className="text-[10px] text-white/40">
        Click to aim, click again to track as time runs
      </div>
    </div>
  );
}
