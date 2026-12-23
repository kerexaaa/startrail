"use client";

import { useEffect } from "react";
import { useFrame } from "@react-three/fiber";
import { usePlanetStore } from "@/app/states/usePlanetStore";
import {
  advanceSimDays,
  resetSimDays,
} from "@/app/utils/simClock";

// Single driver for the shared simulation clock. Lives inside <Canvas /> so it
// ticks once per frame; bodies, orbit paths and telemetry just read getSimDate().
// Delta is clamped so a background tab or a long frame does not jump the sim by
// hours (default speed is 1 hour per second).
const MAX_FRAME_DELTA = 0.1;

export default function SimClock() {
  const timeResetTrigger = usePlanetStore((s) => s.timeResetTrigger);

  useEffect(() => {
    resetSimDays();
  }, [timeResetTrigger]);

  useFrame((_, delta) => {
    const multiplier = usePlanetStore.getState().timeMultiplier;
    advanceSimDays(Math.min(delta, MAX_FRAME_DELTA) * multiplier);
  });

  return null;
}
