"use client";

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import * as Astronomy from "astronomy-engine";
import { useUIStore } from "@/app/states/useUIStore";
import { getSimDate } from "@/app/utils/simClock";
import { observerBasis } from "@/app/utils/skyMath";
import Icon from "./common/Icon";
import { closeIcon, dropdownIcon } from "@/app/assets/icons";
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


type SkyEvent = { label: string; detail: string; date: Date };

const EVENT_BODIES = SKY_BODIES.filter((b) => b.name !== "Sun");
const DAY_MS = 86400000;
const CONJUNCTION_LIMIT_DEG = 3;

function angularSeparation(
  a: { ra: number; dec: number },
  b: { ra: number; dec: number },
) {
  const ra1 = (a.ra * Math.PI) / 180;
  const dec1 = (a.dec * Math.PI) / 180;
  const ra2 = (b.ra * Math.PI) / 180;
  const dec2 = (b.dec * Math.PI) / 180;
  const cos =
    Math.sin(dec1) * Math.sin(dec2) +
    Math.cos(dec1) * Math.cos(dec2) * Math.cos(ra1 - ra2);
  return (Math.acos(Math.min(1, Math.max(-1, cos))) * 180) / Math.PI;
}


// Oppositions of outer planets and greatest elongations of Mercury/Venus.
// Uses heliocentric ecliptic vectors only (no observer needed).
function computeHighlights(date: Date): SkyEvent[] {
  const events: SkyEvent[] = [];
  const start = date.getTime();
  const outer: { name: string; body: Astronomy.Body; span: number }[] = [
    { name: "Mars", body: Astronomy.Body.Mars, span: 800 },
    { name: "Jupiter", body: Astronomy.Body.Jupiter, span: 420 },
    { name: "Saturn", body: Astronomy.Body.Saturn, span: 420 },
    { name: "Uranus", body: Astronomy.Body.Uranus, span: 420 },
    { name: "Neptune", body: Astronomy.Body.Neptune, span: 420 },
  ];

  const elongation = (body: Astronomy.Body, t: number) => {
    const dt = new Date(t);
    const e = Astronomy.HelioVector(Astronomy.Body.Earth, dt);
    const p = Astronomy.HelioVector(body, dt);
    const px = p.x - e.x;
    const py = p.y - e.y;
    const pz = p.z - e.z;
    const sx = -e.x;
    const sy = -e.y;
    const sz = -e.z;
    const dot = px * sx + py * sy + pz * sz;
    const len = Math.hypot(px, py, pz) * Math.hypot(sx, sy, sz) || 1;
    const sep = (Math.acos(Math.min(1, Math.max(-1, dot / len))) * 180) / Math.PI;
    const east = sx * py - sy * px > 0;
    return { sep, east };
  };

  for (const { name, body, span } of outer) {
    let best = -1;
    let bestT = 0;
    for (let d = 0; d <= span; d += 4) {
      const t = start + d * DAY_MS;
      const s = elongation(body, t).sep;
      if (s > best) {
        best = s;
        bestT = t;
      }
    }
    let fineBest = -1;
    let fineT = bestT;
    for (let k = -4; k <= 4; k++) {
      const t = bestT + (k * DAY_MS) / 4;
      const s = elongation(body, t).sep;
      if (s > fineBest) {
        fineBest = s;
        fineT = t;
      }
    }
    if (fineBest > 160) {
      events.push({
        label: `${name} opposition`,
        detail: "",
        date: new Date(fineT),
      });
    }
  }

  const inner: { name: string; body: Astronomy.Body; min: number }[] = [
    { name: "Mercury", body: Astronomy.Body.Mercury, min: 15 },
    { name: "Venus", body: Astronomy.Body.Venus, min: 40 },
  ];
  for (const { name, body, min } of inner) {
    const samples: { t: number; sep: number; east: boolean }[] = [];
    for (let d = 0; d <= 220; d += 2) {
      const t = start + d * DAY_MS;
      const e = elongation(body, t);
      samples.push({ t, sep: e.sep, east: e.east });
    }
    for (let i = 1; i < samples.length - 1; i++) {
      const a = samples[i - 1];
      const b = samples[i];
      const c = samples[i + 1];
      if (b.sep >= a.sep && b.sep >= c.sep && b.sep > min) {
        events.push({
          label: `${name} greatest elongation`,
          detail: `${b.sep.toFixed(0)}° ${b.east ? "E" : "W"}`,
          date: new Date(b.t),
        });
        break;
      }
    }
  }

  return events;
}

function computeEvents(lat: number, lon: number, date: Date): SkyEvent[] {
  const events: SkyEvent[] = [];
  const observer = new Astronomy.Observer(lat, lon, 0);

  // lunar phases
  try {
    const full = Astronomy.SearchMoonPhase(180, date, 30);
    if (full) events.push({ label: "Full moon", detail: "", date: full.date });
    const newMoon = Astronomy.SearchMoonPhase(0, date, 30);
    if (newMoon) events.push({ label: "New moon", detail: "", date: newMoon.date });
  } catch {
    /* phases unavailable, keep conjunctions */
  }

  // close pairings over the next two weeks (daily samples, 9 bodies)
  try {
    const days = 14;
    const names = EVENT_BODIES.map((b) => b.name);
    const samples: { t: number; pos: Record<string, { ra: number; dec: number }> }[] = [];
    for (let d = 0; d <= days; d++) {
      const dt = new Date(date.getTime() + d * DAY_MS);
      const pos: Record<string, { ra: number; dec: number }> = {};
      for (const b of EVENT_BODIES) {
        try {
          const eq = Astronomy.Equator(b.body, dt, observer, true, true);
          pos[b.name] = { ra: eq.ra, dec: eq.dec };
        } catch {
          /* skip body */
        }
      }
      samples.push({ t: dt.getTime(), pos });
    }
    for (let i = 0; i < names.length; i++) {
      for (let j = i + 1; j < names.length; j++) {
        const a = names[i];
        const b = names[j];
        let best = Infinity;
        let bestT = 0;
        for (const s of samples) {
          const pa = s.pos[a];
          const pb = s.pos[b];
          if (!pa || !pb) continue;
          const sep = angularSeparation(pa, pb);
          if (sep < best) {
            best = sep;
            bestT = s.t;
          }
        }
        if (best < CONJUNCTION_LIMIT_DEG && bestT > date.getTime() - DAY_MS) {
          events.push({
            label: `${a} + ${b}`,
            detail: `${best.toFixed(1)}°`,
            date: new Date(bestT),
          });
        }
      }
    }
  } catch {
    /* keep whatever events we have */
  }

  try {
    events.push(...computeHighlights(date));
  } catch {
    /* highlights unavailable, keep the rest */
  }

  events.sort((x, y) => x.date.getTime() - y.date.getTime());
  return events;
}

function formatEventDay(d: Date, now: Date) {
  const diff = d.getTime() - now.getTime();
  if (diff < DAY_MS) return "today";
  if (diff < 2 * DAY_MS) return "tomorrow";
  return d.toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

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

// The facing readout changes ~8 times a second while the camera turns; keep it
// in its own tiny subscriber so the whole body list does not re-render.
function SkyFacing() {
  const viewAz = useUIStore((s) => s.skyViewAz);
  const viewAlt = useUIStore((s) => s.skyViewAlt);
  return (
    <>
      {cardinal(viewAz)} {Math.round(viewAz)}° alt {Math.round(viewAlt)}°
    </>
  );
}


function SkyHeader({
  timeText,
  latStr,
  lonStr,
}: {
  timeText: string;
  latStr: string;
  lonStr: string;
}) {
  return (
    <>
      <div className="flex items-baseline justify-between gap-2">
        <span className="font-medium text-sm">Sky now</span>
        <span className="font-mono text-[10px] text-white/55">
          {latStr} {lonStr}
        </span>
      </div>
      <div className="font-mono text-[11px] text-white/70 flex items-center justify-between gap-2">
        <span>{timeText}</span>
        <span>
          <SkyFacing />
        </span>
      </div>
    </>
  );
}

function SkyBodyList({
  items,
  track,
  onPick,
  className,
}: {
  items: SkyItem[];
  track: string | null;
  onPick: (it: SkyItem) => void;
  className?: string;
}) {
  if (items.length === 0) {
    return (
      <div className="text-white/60 py-1">
        Nothing bright is above the horizon right now.
      </div>
    );
  }
  return (
    <ul
      className={`flex flex-col gap-1 overflow-y-auto custom-scrollbar pr-1 ${className ?? ""}`}
    >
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
              onClick={() => onPick(it)}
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
  );
}

function SkyEvents({
  events,
  date,
}: {
  events: SkyEvent[];
  date: Date;
}) {
  if (events.length === 0) return null;
  return (
    <>
      <div className="h-px bg-white/10" />
      <div className="text-[11px] font-medium text-white/60">Soon</div>
      <ul className="flex flex-col gap-1">
        {events.map((ev) => (
          <li
            key={`${ev.label}-${ev.date.getTime()}`}
            className="flex items-baseline justify-between gap-2"
          >
            <span className="text-white/85">
              {ev.label}
              {ev.detail ? (
                <span className="text-white/45"> {ev.detail}</span>
              ) : null}
            </span>
            <span className="font-mono text-[10px] text-blue-200/80 whitespace-nowrap">
              {formatEventDay(ev.date, date)}
            </span>
          </li>
        ))}
      </ul>
    </>
  );
}

export default function SkyHud() {
  const skyMode = useUIStore((s) => s.skyMode);
  const isFreeCam = useUIStore((s) => s.isFreeCam);
  const observer = useUIStore((s) => s.observer);
  const setSkyAim = useUIStore((s) => s.setSkyAim);
  const track = useUIStore((s) => s.skyTrack);
  const setSkyTrack = useUIStore((s) => s.setSkyTrack);
  const showMinorBodies = useUIStore((s) => s.showMinorBodies);

  const [tick, setTick] = useState(0);
  const [sheetOpen, setSheetOpen] = useState(false);
  const active = skyMode && !isFreeCam;

  useEffect(() => {
    // close the mobile sheet when the sky view is left
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (!active) setSheetOpen(false);
  }, [active]);

  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => setTick((t) => t + 1), 1000);
    return () => window.clearInterval(id);
  }, [active]);

  const lat = observer?.lat ?? 59.437;
  const lon = observer?.lon ?? 24.754;

  const date = getSimDate();
  const dayKey = Math.floor(date.getTime() / 86400000);
  const events = useMemo(() => {
    if (!active) return [];
    // recomputed once per simulated day (ephemeris sampling ~135 calls)
    void dayKey;
    const all = computeEvents(lat, lon, getSimDate());
    const conjunctions = all.filter((e) => e.label.includes("+")).slice(0, 2);
    const phase = all.find((e) => !e.label.includes("+") && !/opposition|elongation/.test(e.label));
    const highlight = all.find((e) => /opposition|elongation/.test(e.label));
    const picked = [...conjunctions];
    if (phase) picked.push(phase);
    if (highlight) picked.push(highlight);
    picked.sort((a, b) => a.date.getTime() - b.date.getTime());
    return picked;
  }, [active, lat, lon, dayKey]);
  const items = useMemo(() => {
    if (!active) return [];
    // tick re-runs this every second so the list follows the sim clock
    void tick;
    const all = computeVisible(lat, lon, getSimDate());
    return showMinorBodies ? all : all.filter((it) => it.kind !== "minor");
  }, [active, lat, lon, tick, showMinorBodies]);

  if (!active) return null;

  const timeText = date.toLocaleString(undefined, {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  const latStr = `${Math.abs(lat).toFixed(1)}°${lat >= 0 ? "N" : "S"}`;
  const lonStr = `${Math.abs(lon).toFixed(1)}°${lon >= 0 ? "E" : "W"}`;

  const pick = (it: SkyItem) => {
    setSkyAim(it.az, it.alt);
    setSkyTrack(track === it.name ? null : it.name);
    setSheetOpen(false);
  };

  return (
    <>
      {/* Desktop: fixed panel in the lower-left corner */}
      <div
        data-refract="1.1"
        data-refract-bezel="26"
        data-refract-dispersion="0.02"
        data-refract-magnify="0.02"
        data-refract-blur="2.2"
        className="hidden lg:flex glassmorphism fixed left-8 bottom-8 z-30 w-80 rounded-2xl p-4 text-white text-xs flex-col gap-2 pointer-events-auto select-none"
      >
        <SkyHeader timeText={timeText} latStr={latStr} lonStr={lonStr} />
        <div className="h-px bg-white/10" />
        <SkyBodyList
          items={items}
          track={track}
          onPick={pick}
          className="max-h-56"
        />
        <div className="text-[10px] text-white/40">
          Pick a body to aim, pick again to track as time runs
        </div>
        <SkyEvents events={events} date={date} />
      </div>

      {/* Mobile: collapsed pill that opens a bottom sheet, like BodyInfo */}
      {!sheetOpen && (
        <button
          type="button"
          onClick={() => setSheetOpen(true)}
          className="lg:hidden glassmorphism fixed left-3 right-24 bottom-5 z-30 h-12 rounded-full px-4 flex items-center justify-between gap-2 text-white pointer-events-auto select-none active:bg-white/10"
        >
          <span className="flex items-baseline gap-2">
            <span className="font-medium text-sm">Sky now</span>
            <span className="text-[10px] text-white/50">
              {items.length} above
            </span>
          </span>
          <span className="font-mono text-[10px] text-blue-200/85 flex items-center gap-1.5">
            <SkyFacing />
            <Icon src={dropdownIcon} alt="Expand" className="rotate-180" />
          </span>
        </button>
      )}

      <AnimatePresence>
        {sheetOpen && (
          <motion.div
            key="sky-sheet"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="lg:hidden fixed inset-0 z-40 pointer-events-none"
          >
            <motion.div
              aria-hidden="true"
              onClick={() => setSheetOpen(false)}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/65 pointer-events-auto"
            />
            <motion.div
              data-refract="1.1"
              data-refract-bezel="26"
              data-refract-dispersion="0.02"
              data-refract-magnify="0.02"
              data-refract-blur="2.2"
              drag="y"
              dragConstraints={{ top: 0, bottom: 0 }}
              dragElastic={{ top: 0, bottom: 0.35 }}
              onDragEnd={(_, info) => {
                if (info.offset.y > 70) setSheetOpen(false);
              }}
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", stiffness: 320, damping: 34, mass: 0.9 }}
              style={{ willChange: "transform", backgroundColor: "rgba(6, 10, 20, 0.5)" }}
              className="absolute bottom-0 left-0 right-0 max-h-[74vh] rounded-t-3xl glassmorphism p-5 pb-6 text-white text-xs flex flex-col gap-2 pointer-events-auto select-none shadow-[0_-10px_40px_rgba(0,0,0,0.45)]"
            >
              <div className="mx-auto mb-1 h-1 w-10 rounded-full bg-white/25" />
              <div className="flex items-start justify-between gap-2">
                <div className="flex flex-col gap-2 flex-1 min-w-0">
                  <SkyHeader
                    timeText={timeText}
                    latStr={latStr}
                    lonStr={lonStr}
                  />
                </div>
                <button
                  type="button"
                  aria-label="Minimize Sky now"
                  onClick={() => setSheetOpen(false)}
                  className="shrink-0 rounded-full p-2 hover:bg-white/10 active:bg-white/20 transition-colors"
                >
                  <Icon src={closeIcon} alt="Minimize" />
                </button>
              </div>
              <div className="h-px bg-white/10" />
              <div
                className="min-h-0 flex-1 max-h-[32vh] overflow-hidden"
                style={{
                  WebkitMaskImage:
                    "linear-gradient(to bottom, black 90%, transparent)",
                  maskImage:
                    "linear-gradient(to bottom, black 90%, transparent)",
                }}
              >
                <SkyBodyList
                  items={items}
                  track={track}
                  onPick={pick}
                  className="max-h-full"
                />
              </div>
              <div className="h-px bg-white/10" />
              <div className="text-[10px] text-white/40">
                Pick a body to aim, pick again to track as time runs
              </div>
              <SkyEvents events={events} date={date} />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
