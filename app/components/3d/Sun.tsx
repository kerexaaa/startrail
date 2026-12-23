import { useTexture } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import BodyName from "./BodyName";
import { getBodyTextureUrls } from "@/app/utils/textures";
import { SUN_VISUAL_RADIUS, SUN_ROTATION_SPEED } from "../../constants/index";
import { useUIStore } from "@/app/states/useUIStore";
import InteractionZone from "./InteractionZone";
import useCelestialInteraction from "@/app/hooks/useCelestialInteraction";
import { getGlowTexture } from "@/app/utils/glowTexture";

export default function Sun() {
  const sunRef = useRef<THREE.Group>(null);
  const { bodyUrl } = getBodyTextureUrls("Sun");
  const texture = useTexture(bodyUrl);
  const glowTex = useMemo(() => getGlowTexture(), []);
  const showLabels = useUIStore((s) => s.showLabels);
  const skyEngaged = useUIStore((s) => s.skyEngaged);

  const { hovered, setHovered, isFocused, handleFocus } =
    useCelestialInteraction("Sun", SUN_VISUAL_RADIUS, sunRef);

  useFrame(({ clock }, delta) => {
    const time = clock.getElapsedTime();
    if (sunRef.current) {
      sunRef.current.rotation.y = (time * 0.5) / SUN_ROTATION_SPEED;
      // In the sky view the Sun should read as a small bright disk, not a 10 deg blob
      const targetScale = skyEngaged ? 0.16 : 1;
      const s = THREE.MathUtils.lerp(
        sunRef.current.scale.x,
        targetScale,
        Math.min(1, delta * 4),
      );
      sunRef.current.scale.setScalar(s);
    }
  });

  return (
    <group ref={sunRef}>
      <sprite scale={[SUN_VISUAL_RADIUS * 4.4, SUN_VISUAL_RADIUS * 4.4, 1]}>
        <spriteMaterial
          map={glowTex}
          color="#ffb45c"
          transparent
          opacity={0.6}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </sprite>
      <InteractionZone
        name="Sun"
        onHover={setHovered}
        orbitGroupRef={sunRef}
        radius={SUN_VISUAL_RADIUS}
        proxyRadius={SUN_VISUAL_RADIUS}
        isFocused={isFocused}
      >
        <mesh>
          <sphereGeometry args={[SUN_VISUAL_RADIUS, isFocused ? 64 : 32, isFocused ? 64 : 32]} />
          <meshBasicMaterial map={texture} />



          <BodyName
            name={"Sun"}
            isVisible={hovered}
            isVIP={true}
            radius={SUN_VISUAL_RADIUS}
            showLabels={showLabels}
            isFocused={isFocused}
            onLabelClick={handleFocus}
            onHover={setHovered}
          />
        </mesh>
      </InteractionZone>
    </group>
  );
}
