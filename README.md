# 🌌 Startrail — Interactive 3D Solar System

An interactive, astronomically accurate **3D Solar System** that runs in the browser — no install, no sign-up. Fly between planets, focus on a body and read real ephemeris data (distance, light travel time, signal ping, azimuth/altitude, constellation), or find out when a planet is visible from your own rooftop.

> **[Live demo → startrail.codes](https://startrail.codes/)**

![Startrail tracking Earth → Mars: real light-time, signal ping, relative speed and distance](docs/screenshots/telemetry.png)

<p align="center">
  <img src="docs/screenshots/home-desktop.png" width="62%" alt="Startrail solar system view (desktop)" />
  <img src="docs/screenshots/home-mobile.png" width="30%" alt="Startrail on mobile" />
</p>

<p align="center">
  <img src="docs/screenshots/info-modal.png" width="70%" alt="Startrail — modes and controls" />
</p>

## What it is

Startrail is not a looping animation — it's a **simulation**. Planetary positions are computed in real time with [`astronomy-engine`](https://github.com/cosinekitty/astronomy), the same library used by real astronomers. Point it at "My Location" and any planet and it gives you live observability data (altitude, azimuth, magnitude, constellation) so you can plan real stargazing.

## Features

- **Real ephemeris, not keyframes** — heliocentric/geocentric vectors, distances, light-time and relative velocities computed live via `astronomy-engine`.
- **Telescope mode** — "Sky tonight from where I stand": azimuth, altitude, magnitude and constellation for any body from your GPS position.
- **Interplanetary mode** — distance, light travel time, round-trip ping and relative speed between any two bodies.
- **Satellites mode** — browse moons, radii, orbital periods and distance from their parent planet, with jump-to-parent navigation.
- **Cinematic camera** — custom smooth-zoom + free-cam (drone) controller decoupled from React state so camera motion never triggers re-renders.
- **Time machine** — scrub the simulation speed from frozen to fast-forward.
- **60 FPS target, mobile-first** — object pooling, fine-grained Zustand selectors, geometry/material disposal, and adaptive DPR keep the WebGL loop smooth on mid-range phones.
- **Glassmorphism HUD** — 2D UI layered over the canvas, animated with Framer Motion, with keyboard and touch controls.

## Engineering notes (what made it non-trivial)

- **Render-loop discipline** — every `useFrame` hot path reuses pooled `THREE.Vector3`/`Vector2` instances (no `new` in the loop) and mutates refs instead of calling `setState`, so the 3D scene never thrashes React.
- **Camera ⟂ UI state** — the camera rig reads intent from the store but drives the `Camera` imperatively, keeping 60 Hz movement out of the React render cycle.
- **No render storms** — the UI subscribes to *slices* of the Zustand stores (`usePlanetStore(s => s.focusedPlanet)`), not whole-store subscriptions, so dragging a joystick doesn't re-render the entire HUD.
- **Memory hygiene** — geometries, materials and planet refs are disposed/unregistered on unmount to avoid GPU leaks when moons and bodies mount/unmount.
- **Resilient by design** — React error boundaries around the canvas + a WebGL-context fallback, so a lost GPU context degrades gracefully instead of white-screening.

## Tech stack

| Layer | Tech |
|---|---|
| Framework | Next.js 16 (App Router) · React 19 · TypeScript |
| 3D | Three.js · React Three Fiber 9 · Drei |
| State | Zustand 5 (domain stores + persistence) |
| Styling | Tailwind CSS 4 |
| Animation | Framer Motion |
| Astronomy | astronomy-engine |

## Getting started

```bash
git clone https://github.com/kerexaaa/startrail.git
cd startrail
npm install

# copy env template and fill in the keys you need
cp .env.example .env.local

npm run dev
# open http://localhost:3000
```

### Environment variables

See [`.env.example`](.env.example).

| Variable | Purpose |
|---|---|
| `API_KEY_OPENDATA` | Bearer key for [le-systeme-solaire](https://api.le-systeme-solaire.net) — moon dataset proxied by `/api/opendata`. |
| `DISCORD_WEBHOOK_URL` | Webhook used by the in-app feedback form (`/api/feedback`). |

### Scripts

```bash
npm run dev     # dev server
npm run build   # production build
npm run start   # serve the production build
npm run lint    # eslint
```

## Project structure

```
app/
  api/            # edge/server routes: /api/opendata (moons), /api/feedback (Discord)
  components/3d/  # R3F scene: Sun, planets, moons, orbits, rings, camera, asteroid belt
  components/ui/  # HUD: search, telescope data, time controls, menus, modals, joystick
  hooks/          # state/logic: astro calcs, physics, interaction, idle timer…
  states/         # Zustand stores (planet + UI domains)
  utils/          # ephemeris, textures, body helpers
```

## License

[MIT](LICENSE) © kerexaaa

## Credits

Planet and moon textures are based on the following open resources — please respect their original licenses:

- Planet & moon texture maps — [Solar System Scope](https://www.solarsystemscope.com/textures/)
- Uranus rings, Europa, Titan, Callisto, Io — texture maps by the respective DeviantArt authors (see source links in the project history)

Built with [Next.js](https://nextjs.org), [Three.js](https://threejs.org), [React Three Fiber](https://r3f.docs.pmnd.rs) and [astronomy-engine](https://github.com/cosinekitty/astronomy).

---

<p align="center"><i>“We are made of star-stuff, looking up at the stars.”</i></p>
