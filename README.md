# Startrail: Interactive 3D Solar System

An interactive 3D Solar System in the browser. No install, no sign-up. Fly between planets, focus on a body, and read real ephemeris data (distance, light travel time, signal ping, azimuth and altitude, constellation), or check whether a planet is visible from where you are right now.

**[Live demo: startrail.codes](https://startrail.codes/)**

![Startrail tracking Earth to Mars: real light-time, signal ping, relative speed and distance](docs/screenshots/telemetry.png)

<p align="center">
  <img src="docs/screenshots/home-desktop.png" width="62%" alt="Startrail solar system view, desktop" />
  <img src="docs/screenshots/home-mobile.png" width="30%" alt="Startrail on mobile" />
</p>

<p align="center">
  <img src="docs/screenshots/info-modal.png" width="70%" alt="Startrail modes and controls" />
</p>

## What it is

Startrail is a simulation, not a looping animation. Planetary positions are computed in real time with [astronomy-engine](https://github.com/cosinekitty/astronomy), the same library astronomers use. Pick "My Location" and a planet, and it returns live observing data (altitude, azimuth, magnitude, constellation) you can plan real stargazing around.

## Features

- **Real ephemeris, not keyframes.** Heliocentric and geocentric vectors, distances, light-time and relative velocities are computed live.
- **Real sky from where you stand.** "Sky from here" puts the camera on Earth at your latitude/longitude, with a horizon that hides everything below it, a real catalog of 5044 stars plus constellation figures; drag to look, scroll to zoom, and a smooth flight back to the orbit view.
- **Named minor bodies.** 12 main-belt asteroids and 6 periodic comets propagated live from JPL SBDB orbital elements.
- **Telescope mode.** "Sky tonight from where I stand": azimuth, altitude, magnitude and constellation for any body from your GPS position.
- **Interplanetary mode.** Distance, light travel time, round-trip ping and relative speed between any two bodies.
- **Satellites mode.** Browse moons with their radii, orbital periods and distance from the parent planet, and jump to the parent.
- **Cinematic camera.** Custom smooth zoom plus a free-cam drone controller, decoupled from React state so camera motion never triggers re-renders.
- **Time machine.** Scrub simulation speed from frozen to fast-forward.
- **60 FPS on mid-range phones.** Object pooling, fine-grained Zustand selectors, geometry and material disposal, and adaptive DPR keep the WebGL loop smooth.
- **Glassmorphism HUD.** 2D interface layered over the canvas, animated with Framer Motion, with keyboard and touch controls.

## Notes on the hard parts

- **Render loop.** Every `useFrame` hot path reuses pooled `THREE.Vector3` / `THREE.Vector2` instances (no allocation in the loop) and mutates refs instead of calling `setState`, so the scene never thrashes React.
- **Camera.** The rig reads intent from the store but drives the camera imperatively, which keeps 60 Hz movement out of the React render cycle.
- **State.** The UI subscribes to slices of the Zustand stores (`usePlanetStore(s => s.focusedPlanet)`), not the whole store, so dragging the joystick does not re-render the entire HUD.
- **Memory.** Geometries, materials and planet refs are disposed and unregistered on unmount to avoid GPU leaks as moons and bodies come and go.
- **Failure handling.** Error boundaries around the canvas plus a WebGL-context fallback, so a lost GPU context degrades gracefully instead of showing a blank page.

## Tech stack

| Layer | Tech |
|---|---|
| Framework | Next.js 16 (App Router), React 19, TypeScript |
| 3D | Three.js, React Three Fiber 9, Drei |
| State | Zustand 5 (domain stores, persistence) |
| Styling | Tailwind CSS 4 |
| Animation | Framer Motion |
| Astronomy | astronomy-engine |

## Getting started

```bash
git clone https://github.com/kerexaaa/startrail.git
cd startrail
npm install

# copy the env template and fill in the keys you need
cp .env.example .env.local

npm run dev
# open http://localhost:3000
```

### Environment variables

See [`.env.example`](.env.example).

| Variable | Purpose |
|---|---|
| `API_KEY_OPENDATA` | Bearer key for [le-systeme-solaire](https://api.le-systeme-solaire.net). The moon dataset is proxied by `/api/opendata`. |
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
  api/            # routes: /api/opendata (moons), /api/feedback (Discord)
  components/3d/  # R3F scene: Sun, planets, moons, orbits, rings, camera, asteroid belt
  components/ui/  # HUD: search, telescope data, time controls, menus, modals, joystick
  hooks/          # state and logic: astro calcs, physics, interaction, idle timer
  states/         # Zustand stores (planet and UI domains)
  utils/          # ephemeris, textures, body helpers
```

## License

[MIT](LICENSE) (c) kerexaaa

## Credits

Planet and moon textures are based on these open resources. Please respect their original licenses.

- Planet and moon texture maps: [Solar System Scope](https://www.solarsystemscope.com/textures/)
- Uranus rings, Europa, Titan, Callisto and Io: texture maps by the respective DeviantArt authors (source links are in the project history)

- Minor-body orbital elements (named asteroids, periodic comets): [JPL Small-Body Database](https://ssd-api.jpl.nasa.gov/) (public data)
- Star and constellation data (Sky view): [d3-celestial](https://github.com/ofrohn/d3-celestial) by Olaf Frohn, BSD-3-Clause (Hipparcos/Yale bright star catalog)

Built with [Next.js](https://nextjs.org), [Three.js](https://threejs.org), [React Three Fiber](https://r3f.docs.pmnd.rs) and [astronomy-engine](https://github.com/cosinekitty/astronomy).
