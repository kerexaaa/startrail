import { useTexture } from "@react-three/drei";
import { useMemo, useEffect } from "react";
import * as THREE from "three";

const RING_COLOR = new THREE.Color(1.8, 1.8, 1.8);
const RING_EMISSIVE = new THREE.Color("#ffffff");
const RING_OPACITY = 0.6;
const RING_ALPHA_TEST = 0.4;

export default function Rings({
  radius,
  ringUrl,
  ringScales = [1.4, 2.4],
}: {
  radius: number;
  ringUrl: string;
  ringScales: [number, number];
}) {
  const ringTexture = useTexture(ringUrl);

  const ringGeo = useMemo(() => {
    const inner = radius * ringScales[0];
    const outer = radius * ringScales[1];
    const geometry = new THREE.RingGeometry(inner, outer, 128);

    const pos = geometry.attributes.position;
    const uvs = geometry.attributes.uv;

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const dist = Math.sqrt(x * x + y * y);

      const u = (dist - inner) / (outer - inner);
      uvs.setXY(i, u, 0.5);
    }
    return geometry;
  }, [radius, ringScales]);

  // Shadow pass uses this depth material so the ring gaps (texture alpha)
  // stay transparent in the shadow map: Saturn gets a banded ring shadow
  // on its globe instead of a solid annulus, and the planet's shadow on
  // the rings reads sharper against the darkened rings.
  const ringDepthMaterial = useMemo(
    () =>
      new THREE.MeshDepthMaterial({
        depthPacking: THREE.RGBADepthPacking,
        map: ringTexture,
        alphaTest: RING_ALPHA_TEST,
      }),
    [ringTexture],
  );

  useEffect(() => {
    return () => {
      ringGeo.dispose();
    };
  }, [ringGeo]);

  useEffect(() => {
    return () => {
      ringDepthMaterial.dispose();
    };
  }, [ringDepthMaterial]);

  return (
    <mesh rotation={[Math.PI / 2, 0, 0]} geometry={ringGeo} castShadow receiveShadow>
      <meshLambertMaterial
        map={ringTexture}
        transparent={true}
        opacity={RING_OPACITY}
        side={THREE.DoubleSide}
        depthWrite={false}
        color={RING_COLOR}
        emissiveMap={ringTexture}
        emissive={RING_EMISSIVE}
        emissiveIntensity={0.06}
      />
      <primitive object={ringDepthMaterial} attach="customDepthMaterial" />
    </mesh>
  );
}
