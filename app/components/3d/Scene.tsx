import Sun from "./Sun";
import PlanetSystem from "./PlanetSystem";
import AsteroidBelt from "./AsteroidBelt";
import MinorBodies from "./MinorBodies";
import RealStars from "./RealStars";
import SkyView from "./SkyView";
import SkyLabelsProjector from "./SkyLabelsProjector";
import CameraRig from "./CameraRig";
import SimClock from "./SimClock";
import useFetchMoons from "@/app/hooks/useFetchMoons";
import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { usePlanetStore } from "@/app/states/usePlanetStore";
import { useUIStore } from "@/app/states/useUIStore";

const SHADOW_MAP_SIZE: [number, number] = [2048, 2048];
const SHADOW_UPDATE_INTERVAL = 0.2; // seconds; positions move slowly, shadows do not need 60 Hz

// The point-light shadow is a 6-face cube map. Re-rendering it every frame is
// the most expensive thing in the scene, so updates are throttled to 5 Hz and
// only while the simulation clock is running.
function ShadowThrottle() {
  const acc = useRef(SHADOW_UPDATE_INTERVAL);
  const first = useRef(true);
  const pausedRef = useRef(false);
  useFrame((state, delta) => {
    const gl = state.gl;
    if (first.current) {
      first.current = false;
      gl.shadowMap.autoUpdate = false;
      gl.shadowMap.needsUpdate = true;
      acc.current = 0;
      return;
    }
    // Pause the cube shadow map in the sky view (invisible there) and when
    // the user turns shadows off in the settings.
    const ui = useUIStore.getState();
    if (ui.skyEngaged || !ui.showShadows) {
      pausedRef.current = true;
      return;
    }
    if (pausedRef.current) {
      pausedRef.current = false;
      acc.current = 0;
      gl.shadowMap.needsUpdate = true;
      return;
    }
    acc.current += delta;
    if (acc.current < SHADOW_UPDATE_INTERVAL) return;
    const running = usePlanetStore.getState().timeMultiplier !== 0;
    if (!running) return;
    acc.current = 0;
    gl.shadowMap.needsUpdate = true;
  });
  return null;
}

export default function Scene() {
  useFetchMoons();
  const showShadows = useUIStore((s) => s.showShadows);

  return (
    <>
      <ambientLight intensity={0.05} />

      <pointLight
        args={["#fff", 2.5, 0]}
        decay={0}
        position={[0, 0, 0]}
        castShadow={showShadows}
        shadow-mapSize={SHADOW_MAP_SIZE}
        shadow-bias={-0.0005}
        shadow-normalBias={0.05}
        shadow-camera-far={1000}
        shadow-radius={1}
      />

      <SimClock />
      <ShadowThrottle />
      <CameraRig />

      <RealStars />
      <Sun />
      <PlanetSystem />
      <MinorBodies />
      <AsteroidBelt />
      <SkyView />
      <SkyLabelsProjector />
    </>
  );
}
