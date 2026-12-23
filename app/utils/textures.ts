import { useTexture } from "@react-three/drei";

const CDN_URL = "https://cdn.startrail.codes/textures";

// Local maps that replace the CDN version (Venus cloud tops instead of the
// radar surface map).
const LOCAL_BODY_TEXTURES: Record<string, string> = {
  venus: "/textures/venus_atmosphere.jpg",
};

interface BodyTexturesConfig {
  hasTexture: boolean;
  hasRings: boolean;
  ringScales?: [number, number];
}

interface BodyLayersConfig {
  clouds?: boolean;
  night?: boolean;
  halo?: { color: string; scale: number; opacity: number };
}

const BODY_LAYERS: Record<string, BodyLayersConfig> = {
  earth: {
    clouds: true,
    night: true,
    halo: { color: "#5fa8ff", scale: 2.7, opacity: 0.72 },
  },
  venus: { halo: { color: "#ffd79a", scale: 2.3, opacity: 0.5 } },
  mars: { halo: { color: "#ff9a6b", scale: 1.9, opacity: 0.14 } },
  jupiter: { halo: { color: "#ffd9a8", scale: 1.9, opacity: 0.16 } },
  saturn: { halo: { color: "#ffe2b0", scale: 1.9, opacity: 0.14 } },
  titan: { halo: { color: "#ffb066", scale: 2.3, opacity: 0.35 } },
};

const BODY_MANIFEST: Record<string, BodyTexturesConfig> = {
  sun: { hasTexture: true, hasRings: false },
  mercury: { hasTexture: true, hasRings: false },
  venus: { hasTexture: true, hasRings: false },
  earth: { hasTexture: true, hasRings: false },
  mars: { hasTexture: true, hasRings: false },
  jupiter: { hasTexture: true, hasRings: false },
  saturn: { hasTexture: true, hasRings: true, ringScales: [1.2, 2.4] },
  uranus: { hasTexture: true, hasRings: true, ringScales: [1.6, 2.0] },
  neptune: { hasTexture: true, hasRings: false },
  pluto: { hasTexture: true, hasRings: false },
  moon: { hasTexture: true, hasRings: false },
  europa: { hasTexture: true, hasRings: false },
  titan: { hasTexture: true, hasRings: false },
  ganymede: { hasTexture: true, hasRings: false },
  callisto: { hasTexture: true, hasRings: false },
  io: { hasTexture: true, hasRings: false },
};

export function getBodyTextureUrls(name: string) {
  const safeName = name.toLowerCase();

  const config = BODY_MANIFEST[safeName];

  if (!config) {
    return {
      bodyUrl: `${CDN_URL}/generic_moon.jpg`,
      ringUrl: null,
      ringScales: undefined,
      layers: undefined,
    };
  }

  return {
    bodyUrl:
      LOCAL_BODY_TEXTURES[safeName] ??
      (config.hasTexture
        ? `${CDN_URL}/${safeName}.jpg`
        : `${CDN_URL}/generic_moon.jpg`),
    ringUrl: config.hasRings ? `${CDN_URL}/${safeName}_rings.png` : null,
    ringScales: config.ringScales,
    layers: BODY_LAYERS[safeName],
  };
}

export function getMoonTint(name: string) {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }

  const h = Math.abs(hash) % 360;
  const s = 5 + (Math.abs(hash >> 8) % 20);
  const l = 50 + (Math.abs(hash >> 16) % 30);

  return `hsl(${h}, ${s}%, ${l}%)`;
}

useTexture.preload(`${CDN_URL}/generic_moon.jpg`);
