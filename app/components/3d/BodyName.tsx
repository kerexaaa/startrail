import { useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import useParentPlanetName from "@/app/hooks/useParentPlanetName";
import { usePlanetStore } from "@/app/states/usePlanetStore";
import { Html } from "@react-three/drei";
import { BODY_DATA } from "../../constants/index";
import { getEnglishPlanetName } from "@/app/utils/bodies";
import { isAboveHorizon, skyHorizon } from "@/app/utils/skyState";

const worldPos = new THREE.Vector3();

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

  // Inner planets crowd around the Sun at default zoom: nudge their chips in
  // screen space (below / higher / sideways) so each label stays readable.
  const labelOffset =
    {
      Mercury: "translate-y-4",
      Venus: "-translate-y-10",
      Earth: "-translate-y-8 translate-x-6",
      Mars: "-translate-y-3 -translate-x-6",
    }[name] ?? "-translate-y-5";

  // Hide labels of bodies below the sky-view horizon (no depth-mask planes).
  const anchorRef = useRef<THREE.Group>(null);
  const aboveRef = useRef(true);
  const [aboveHorizon, setAboveHorizon] = useState(true);

  useFrame(() => {
    if (!skyHorizon.active) {
      if (!aboveRef.current) {
        aboveRef.current = true;
        setAboveHorizon(true);
      }
      return;
    }
    const anchor = anchorRef.current;
    if (!anchor) return;
    anchor.getWorldPosition(worldPos);
    const above = isAboveHorizon(worldPos.x, worldPos.y, worldPos.z);
    if (above !== aboveRef.current) {
      aboveRef.current = above;
      setAboveHorizon(above);
    }
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const stopEvent = (e: any) => e.stopPropagation();

  return (
    <group ref={anchorRef}>
      {aboveHorizon && (isTargeted ? (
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
            className={`transition duration-300 pointer-events-none select-none ${labelOffset} ${opacityStyle}`}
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
