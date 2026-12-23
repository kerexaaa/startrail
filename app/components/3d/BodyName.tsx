import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import useParentPlanetName from "@/app/hooks/useParentPlanetName";
import { usePlanetStore } from "@/app/states/usePlanetStore";
import { Html } from "@react-three/drei";
import { BODY_DATA } from "../../constants/index";
import { getEnglishPlanetName } from "@/app/utils/bodies";
import { isAboveHorizon, skyHorizon } from "@/app/utils/skyState";
import {
  removeLabelBox,
  resolveLabelCollision,
  updateLabelBox,
} from "@/app/utils/labelLayout";

const worldPos = new THREE.Vector3();
const projPos = new THREE.Vector3();

// Higher priority wins when two labels overlap on screen.
const PLANET_PRIORITY: Record<string, number> = {
  Sun: 100,
  Jupiter: 92,
  Saturn: 88,
  Earth: 84,
  Mars: 78,
  Venus: 72,
  Mercury: 62,
  Uranus: 52,
  Neptune: 46,
  Pluto: 34,
};

interface BodyNameProps {
  name: string;
  isVisible: boolean;
  isVIP?: boolean;
  isFocused?: boolean;
  showLabels: boolean;
  radius: number;
  onLabelClick?: () => void;
  onHover: (state: boolean) => void;
}

export default function BodyName({
  name,
  isVisible,
  isVIP = false,
  isFocused = false,
  showLabels,
  radius,
  onLabelClick,
  onHover,
}: BodyNameProps) {
  const focusedPlanet = usePlanetStore((state) => state.focusedPlanet);
  const searchTarget = usePlanetStore((state) => state.searchTarget);
  const apiMoons = usePlanetStore((state) => state.apiMoons);
  const parentPlanetName = useParentPlanetName({ apiMoons, name });
  const isAnyPlanetSelected = !!searchTarget;
  const isOtherPlanetSelected = isAnyPlanetSelected && searchTarget !== name;
  const shouldShow = !isFocused && (isVisible || (showLabels && isVIP));

  const opacityStyle = shouldShow
    ? isVisible
      ? "opacity-100 scale-105"
      : isOtherPlanetSelected
        ? "opacity-0 scale-90"
        : "opacity-100"
    : "opacity-0";

  const targetParentPlanetName = useMemo(() => {
    if (!searchTarget || !apiMoons) return null;
    const thisMoon = apiMoons.find((m) => m.englishName === searchTarget);
    if (!thisMoon?.aroundPlanet) return null;
    return getEnglishPlanetName(thisMoon.aroundPlanet.planet);
  }, [searchTarget, apiMoons]);

  const isParentFocused =
    focusedPlanet?.name === parentPlanetName ||
    searchTarget === parentPlanetName ||
    (targetParentPlanetName !== null &&
      targetParentPlanetName === parentPlanetName);

  const isTargeted = searchTarget === name;
  const isMajorMoon = name in BODY_DATA;

  const isOtherMoonSelected = !!targetParentPlanetName && !isTargeted;
  const moonOpacityStyle = isVisible
    ? "opacity-100 scale-105"
    : isOtherMoonSelected
      ? "opacity-30 scale-95"
      : "opacity-100";

  // Hide labels of bodies below the sky-view horizon (no depth-mask planes).
  const anchorRef = useRef<THREE.Group>(null);
  const aboveRef = useRef(true);
  const [aboveHorizon, setAboveHorizon] = useState(true);
  const collideRef = useRef(true);
  const [labelFree, setLabelFree] = useState(true);
  const boxAcc = useRef(0);

  const labelActive =
    isTargeted ||
    isParentFocused ||
    (shouldShow && !isOtherPlanetSelected);

  useEffect(() => {
    return () => removeLabelBox(name);
  }, [name]);

  useFrame((state, delta) => {
    const anchor = anchorRef.current;
    if (!anchor) return;
    anchor.getWorldPosition(worldPos);

    if (skyHorizon.active) {
      const above = isAboveHorizon(worldPos.x, worldPos.y, worldPos.z);
      if (above !== aboveRef.current) {
        aboveRef.current = above;
        setAboveHorizon(above);
      }
    } else if (!aboveRef.current) {
      aboveRef.current = true;
      setAboveHorizon(true);
    }

    // screen-space collision check ~10 Hz
    boxAcc.current += delta;
    if (boxAcc.current < 0.1) return;
    boxAcc.current = 0;
    if (!labelActive || !aboveRef.current) {
      updateLabelBox(name, 0, 0, 0, 0, 0, false);
      if (!collideRef.current) {
        collideRef.current = true;
        setLabelFree(true);
      }
      return;
    }
    const cam = state.camera as THREE.PerspectiveCamera;
    projPos.copy(worldPos).project(cam);
    const onScreen =
      projPos.z > -1 && projPos.z < 1 &&
      projPos.x > -1.2 && projPos.x < 1.2 &&
      projPos.y > -1.2 && projPos.y < 1.2;
    if (!onScreen) {
      updateLabelBox(name, 0, 0, 0, 0, 0, false);
      if (!collideRef.current) {
        collideRef.current = true;
        setLabelFree(true);
      }
      return;
    }
    const sx = (projPos.x * 0.5 + 0.5) * state.size.width;
    const sy = (-projPos.y * 0.5 + 0.5) * state.size.height;
    const w = Math.max(28, name.length * 6.4 + 18);
    const h = 22;
    const yOffset = isTargeted ? 44 : isParentFocused ? 20 : 28;
    const priority = isTargeted
      ? 400
      : isParentFocused
        ? isMajorMoon
          ? 18
          : 12
        : (PLANET_PRIORITY[name] ?? 40);
    updateLabelBox(name, sx, sy - yOffset, w, h, priority, true);
    const free = resolveLabelCollision(name);
    if (free !== collideRef.current) {
      collideRef.current = free;
      setLabelFree(free);
    }
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const stopEvent = (e: any) => e.stopPropagation();

  return (
    <group ref={anchorRef}>
      {aboveHorizon && labelFree && (isTargeted ? (
        <>
          {/* Target Reticle at center of body */}
          <Html
            center
            zIndexRange={[14, 0]}
            className="pointer-events-none"
            pointerEvents="none"
            style={{ pointerEvents: "none" }}
          >
            <div className="flex items-center justify-center relative">
              <div className="absolute w-12 h-12 border border-white/30 rounded-full animate-[spin_4s_linear_infinite]" />
              <div className="absolute w-16 h-16 border-t border-b border-blue-400/50 rounded-full animate-[spin_3s_linear_infinite_reverse]" />
            </div>
          </Html>
          {/* Bright, prominent label above the body */}
          <Html
            position={[0, radius + 0.8, 0]}
            center
            zIndexRange={[15, 0]}
            className="pointer-events-none"
            pointerEvents="none"
            style={{ pointerEvents: "none" }}
          >
            <div className="select-none flex flex-col items-center -translate-y-8 pointer-events-none">
              <div className="glassmorphism glassmorphism-popover glassmorphism-accent text-white text-[11px] font-bold px-3 py-1.5 rounded-md whitespace-nowrap flex items-center gap-1.5 pointer-events-auto">
                {name}
              </div>
            </div>
          </Html>
        </>
      ) : isParentFocused ? (
        <Html
          position={[0, radius + 0.3, 0]}
          center
          zIndexRange={[10, 0]}
          pointerEvents="none"
          style={{ pointerEvents: "none" }}
        >
          <div
            className={`flex items-center gap-2 select-none -translate-y-4 pointer-events-none transition duration-300 ${moonOpacityStyle}`}
          >
            <button type="button"
              onPointerEnter={(e) => {
                stopEvent(e);
                onHover(true);
              }}
              onPointerLeave={(e) => {
                stopEvent(e);
                onHover(false);
              }}
              onClick={(e) => {
                stopEvent(e);
                if (onLabelClick) onLabelClick();
              }}
              className={`glassmorphism glassmorphism-popover text-[8px] font-semibold font-mono px-1.5 py-0.5 rounded-md pointer-events-auto cursor-pointer transition hover:brightness-110 ${
                isMajorMoon ? "text-cyan-200" : "text-neutral-300"
              }`}
            >
              {name}
            </button>
          </div>
        </Html>
      ) : (
        <Html
          position={[0, radius + 0.5, 0]}
          center
          zIndexRange={[isVIP ? 5 : 2, 0]}
          pointerEvents="none"
          style={{ pointerEvents: "none" }}
        >
          <div
            className={`transition duration-300 pointer-events-none select-none -translate-y-5 ${opacityStyle}`}
          >
            <div className="flex flex-col items-center">
              <button type="button"
                onPointerEnter={(e) => {
                  stopEvent(e);
                  onHover(true);
                }}
                onPointerLeave={(e) => {
                  stopEvent(e);
                  onHover(false);
                }}
                onClick={(e) => {
                  stopEvent(e);
                  if (onLabelClick) onLabelClick();
                }}
                className="glassmorphism glassmorphism-popover text-white text-[10px] font-mono px-2 py-1 rounded-md whitespace-nowrap pointer-events-auto cursor-pointer hover:brightness-110 transition-transform"
              >
                {name}
              </button>
            </div>
          </div>
        </Html>
      ))}
    </group>
  );
}
