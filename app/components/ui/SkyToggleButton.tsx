"use client";

import { useUIStore } from "@/app/states/useUIStore";
import { useIsTouchDevice } from "@/app/hooks/useIsTouchDevice";

// Default observer if geolocation is denied or unavailable (Tallinn).
const FALLBACK = { lat: 59.437, lon: 24.754, source: "fallback" as const };

export default function SkyToggleButton() {
  const isTouch = useIsTouchDevice();
  const skyMode = useUIStore((s) => s.skyMode);
  const setSkyMode = useUIStore((s) => s.setSkyMode);
  const observer = useUIStore((s) => s.observer);
  const setObserver = useUIStore((s) => s.setObserver);
  const isFreeCam = useUIStore((s) => s.isFreeCam);
  const isMobilePanelOpen = useUIStore(
    (s) =>
      s.isMobileSearchOpen ||
      s.isMobileMenuOpen ||
      s.isMobileTimeControllerOpen,
  );

  const toggle = () => {
    if (skyMode) {
      setSkyMode(false);
      return;
    }
    if (!observer) setObserver(FALLBACK);
    setSkyMode(true);
    if (typeof navigator !== "undefined" && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) =>
          setObserver({
            lat: pos.coords.latitude,
            lon: pos.coords.longitude,
            source: "gps",
          }),
        () => {
          /* keep fallback / previous observer */
        },
        { enableHighAccuracy: false, timeout: 8000, maximumAge: 600000 },
      );
    }
  };

  if (isFreeCam || isMobilePanelOpen) return null;

  const lat = observer?.lat ?? FALLBACK.lat;
  const lon = observer?.lon ?? FALLBACK.lon;
  const latStr = `${Math.abs(lat).toFixed(1)}°${lat >= 0 ? "N" : "S"}`;
  const lonStr = `${Math.abs(lon).toFixed(1)}°${lon >= 0 ? "E" : "W"}`;

  return (
    <div className="absolute top-4 lg:top-18 left-1/2 -translate-x-1/2 z-40 flex flex-col items-center gap-1.5 pointer-events-none">
      <button
        type="button"
        data-refract="1.1" data-refract-bezel="18" data-refract-dispersion="0.02" data-refract-magnify="0.02"
        data-refract-blur="2.2"
        onClick={toggle}
        aria-pressed={skyMode}
        className="glassmorphism glassmorphism-popover pointer-events-auto rounded-full px-4 py-2 text-xs font-mono text-white hover:brightness-110 active:scale-95 transition"
      >
        {skyMode ? "Back to orbit view" : "Sky from here"}
      </button>
      {skyMode && (
        <div className="glassmorphism glassmorphism-popover rounded-full px-3 py-1 text-[10px] font-mono text-white/70 whitespace-nowrap pointer-events-none">
          {latStr} {lonStr} / drag to look / {isTouch ? "pinch to zoom" : "scroll to zoom"}
        </div>
      )}
    </div>
  );
}
