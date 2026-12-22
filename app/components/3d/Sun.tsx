import { useTexture } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import * as THREE from "three";
import BodyName from "./BodyName";
import { getBodyTextureUrls } from "@/app/utils/textures";
import { SUN_VISUAL_RADIUS, SUN_ROTATION_SPEED } from "../../constants/index";
import { useUIStore } from "@/app/states/useUIStore";
import InteractionZone from "./InteractionZone";
import useCelestialInteraction from "@/app/hooks/useCelestialInteraction";

export default function Sun() {
  const sunRef = useRef<THREE.Group>(null);
  const { bodyUrl } = getBodyTextureUrls("Sun");
  const texture = useTexture(bodyUrl);
  const showLabels = useUIStore((s) => s.showLabels);

  const { hovered, setHovered, isFocused, handleFocus } =
    useCelestialInteraction("Sun", SUN_VISUAL_RADIUS, sunRef);

  useFrame(({ clock }) => {
    const time = clock.getElapsedTime();
    if (sunRef.current) {
      sunRef.current.rotation.y = (time * 0.5) / SUN_ROTATION_SPEED;
    }
  });

  return (
    <group ref={sunRef}>
      <InteractionZone
        name="Sun"
        onHover={setHovered}
        orbitGroupRef={sunRef}
        radius={SUN_VISUAL_RADIUS}
        proxyRadius={SUN_VISUAL_RADIUS}
        isFocused={isFocused}
      >
        <mesh>
          <sphereGeometry args={[SUN_VISUAL_RADIUS, 32, 32]} />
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
