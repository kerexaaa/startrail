# Startrail: Interactive 3D Solar System

An interactive 3D Solar System in the browser. No install, no sign-up. Fly between planets, focus on any body, and read real ephemeris data (distance, light travel time, signal ping, azimuth and altitude, constellation), or check whether a planet is visible from where you are right now.

**[Live demo: startrail.codes](https://startrail.codes/)**

![Startrail tracking Earth to Mars: real light-time, signal ping, relative speed and distance](docs/screenshots/telemetry.png)

<p align="center">
  <img src="docs/screenshots/home-desktop.png" width="62%" alt="Startrail solar system view, desktop" />
  <img src="docs/screenshots/home-mobile.png" width="30%" alt="Startrail on mobile" />
</p>

<p align="center">
  <img src="docs/screenshots/sky.png" width="48%" alt="Sky view from Tallinn with star names, constellation figures, Sky now panel and compass" />
  <img src="docs/screenshots/earth.png" width="48%" alt="Focused Earth with cloud layer, night lights, atmosphere halo and normal-mapped terrain" />
</p>

## What it is

Startrail is a simulation, not a looping animation. Planetary positions are computed in real time with [astronomy-engine](https://github.com/cosinekitty/astronomy), the same library astronomers use. Pick a planet or a place on Earth and it returns live observing data you can plan real stargazing around.

## Features

- Real ephemeris, not keyframes: heliocentric and geocentric vectors, distances, light-time and relative velocities are computed live.
- Sky from where you stand: the camera moves to Earth's surface at your latitude and longitude, with a horizon that hides everything below it, 5044 stars plus constellation figures from the Hipparcos/Yale bright star catalog, projected star and constellation names, a compass ribbon and a "Sky now" panel listing every body above the horizon with its altitude, azimuth and magnitude. Click a row to aim at that body and track it while time runs.
- Sky events: the next full and new moon, close conjunctions over the next two weeks, planet oppositions and greatest elongations of Mercury and Venus, computed for the simulated date.
- Real time in the sky view: entering sky mode locks the clock to real time so the sky drifts at its true 15 degrees per hour; the previous speed comes back on exit.
- Named minor bodies: 12 main-belt asteroids and 6 periodic comets propagated live from JPL SBDB orbital elements, each focusable with its own info card.
- Telescope mode: azimuth, altitude, magnitude and constellation for any body from your GPS position.
- Interplanetary mode: distance, light travel time, round-trip ping and relative speed between any two bodies.
- Satellites mode: browse moons with their radii, orbital periods and distance from the parent planet, and jump to the parent.
- Cinematic camera: custom smooth zoom plus a free-cam drone controller, decoupled from React state so camera motion never triggers re-renders.
- Time machine: scrub simulation speed from real time and reverse up to 5 years per second.
- Materials: Earth with cloud layer, night lights, normal and roughness maps; atmosphere halos; bump maps on rocky bodies; a soft corona around the Sun; Venus cloud tops instead of the radar surface.
- Mobile-minded rendering: LOD spheres (16 segments far away, 64 in focus), a throttled cube shadow map that is skipped entirely in the sky view, device pixel ratio capped at 1.5, and no per-frame allocations in the hot paths.
- Graphics toggles in the info panel: orbital paths, planet labels, satellites, constellations, star names, asteroids and comets, and shadows (turning shadows off also stops the shadow map updates).
- Glassmorphism HUD: a 2D liquid-glass interface layered over the canvas, with a single-column action toolbar, keyboard and touch controls, and a compact mobile layout for the sky view.

## Notes on the hard parts

- Render loop. Every `useFrame` hot path reuses scratch `THREE.Vector3` instances and mutates refs instead of calling `setState`, so the scene never thrashes React.
- Camera. The rig reads intent from the store but drives the camera imperatively, which keeps 60 Hz movement out of the React render cycle.
- State. The UI subscribes to slices of the Zustand stores (`usePlanetStore(s => s.focusedPlanet)`), not the whole store, so dragging the joystick does not re-render the entire HUD.
- Sky view. Stars, planets, comets and the ground all live in the same ecliptic scene frame; the sky is the same scene seen from a point on Earth's surface, with the observer's local sidereal time driving the orientation. Labels are projected to screen space and culled against the horizon and each other.
- Label declutter. Planet labels report their screen boxes and priorities; overlapping lower-priority labels hide until there is room again. Star and constellation names go through one DOM overlay positioned from the render loop, not through hundreds of HTML roots.
- Memory. Geometries, materials and planet refs are disposed and unregistered on unmount to avoid GPU leaks as moons and bodies come and go.
- Failure handling. Error boundaries around the canvas plus a WebGL-context fallback, so a lost GPU context degrades gracefully instead of showing a blank page.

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
  components/3d/  # R3F scene: Sun, planets, moons, orbits, rings, minor bodies, stars, sky view
  components/ui/  # HUD: search, telescope data, time controls, Sky now, compass, menus, modals
  hooks/          # state and logic: astro calcs, physics, interaction, idle timer
  states/         # Zustand stores (planet and UI domains)
  utils/          # ephemeris, sky math, scale laws, minor-body orbits, label layout, textures
  data/           # baked star/constellation catalog and minor-body elements
public/textures/  # local Earth cloud/night/normal/roughness maps and Venus cloud tops
```

## License

[MIT](LICENSE) (c) kerexaaa

## Credits

Planet and moon textures are based on these open resources. Please respect their original licenses.

- Planet and moon texture maps: [Solar System Scope](https://www.solarsystemscope.com/textures/)
- Local Earth cloud, night, normal and roughness maps and the Venus cloud-top map: derived from Solar System Scope textures
- Uranus rings, Europa, Titan, Callisto and Io: texture maps by the respective DeviantArt authors (source links are in the project history)

- Minor-body orbital elements (named asteroids, periodic comets): [JPL Small-Body Database](https://ssd-api.jpl.nasa.gov/) (public data)
- Star and constellation data (Sky view): [d3-celestial](https://github.com/ofrohn/d3-celestial) by Olaf Frohn, BSD-3-Clause (Hipparcos/Yale bright star catalog)

Built with [Next.js](https://nextjs.org), [Three.js](https://threejs.org), [React Three Fiber](https://r3f.docs.pmnd.rs) and [astronomy-engine](https://github.com/cosinekitty/astronomy).
