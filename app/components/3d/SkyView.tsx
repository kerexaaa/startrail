"use client";

import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import * as Astronomy from "astronomy-engine";
import { useUIStore } from "@/app/states/useUIStore";
import { usePlanetStore } from "@/app/states/usePlanetStore";
import {
  REAL_TIME_MULTIPLIER,
  SKY_FOV_DEFAULT as SKY_FOV,
  SKY_FOV_MIN as MIN_FOV,
  SKY_FOV_MAX as MAX_FOV,
  SKY_FOV_WHEEL_STEP,
} from "@/app/constants/ui";
import { getSimDays, simDateFromDays } from "@/app/utils/simClock";
import { mapAuToUnits, earthRadiusToUnits } from "@/app/utils/scale";
import {
  lookDirection,
  observerBasis,
  type ObserverBasis,
} from "@/app/utils/skyMath";
import {
  setSkyHorizon,
  setSkyHorizonInactive,
} from "@/app/utils/skyState";
import { getSkyBody } from "@/app/utils/skyBodies";
import { getCameraInputOwner } from "@/app/utils/cameraInput";
import {
  MINOR_BODIES,
  eclipticPosition,
  type OrbitalOut,
} from "@/app/utils/minorOrbit";

// "Sky from here": puts the camera on Earth's surface at the observer's
// latitude/longitude, oriented by local sidereal time, and renders an opaque
// horizon disk around Earth. Stars, planets, the Sun, comets and asteroids all
// share the same ecliptic scene coordinates, so everything below the horizon is
// simply occluded by the ground. Drag looks around, wheel changes the field of
// view. Enter/exit are smooth camera flights back to the heliocentric view.

type Phase = "off" | "enter" | "on" | "exit";

const EARTH_SCENE_RADIUS = earthRadiusToUnits(1);
const EYE_ABOVE_GROUND = 0.35;
const GROUND_RADIUS = 3000;
const TRANSITION_IN = 1.8;
const TRANSITION_OUT = 1.2;
const DEFAULT_PITCH = 22; // horizon sits in the lower third of the frame
const DEG_PER_PX = 0.12;
const MS_TO_JD_OFFSET = 2440587.5;
const FALLBACK_LAT = 59.437;
const FALLBACK_LON = 24.754;
// star magnitude shown at the widest and the tightest field of view
const ORBIT_MAG_LIMIT = 4.6;
const SKY_WIDE_MAG_LIMIT = 5.2;
const SKY_TIGHT_MAG_LIMIT = 6.0;

const smooth = (t: number) => t * t * (3 - 2 * t);
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

export default function SkyView() {
  const skyMode = useUIStore((s) => s.skyMode);
  const observer = useUIStore((s) => s.observer);
  const setSkyEngaged = useUIStore((s) => s.setSkyEngaged);
  const lastMagLimit = useRef(-1);
  const { gl } = useThree();

  const phase = useRef<Phase>("off");
  const anim = useRef(0);
  const saved = useRef({
    pos: new THREE.Vector3(),
    quat: new THREE.Quaternion(),
    fov: SKY_FOV,
  });
  const exitFrom = useRef({
    pos: new THREE.Vector3(),
    quat: new THREE.Quaternion(),
    fov: SKY_FOV,
  });
  const yaw = useRef(180);
  const pitch = useRef(DEFAULT_PITCH);
  const yawTarget = useRef(180);
  const pitchTarget = useRef(DEFAULT_PITCH);
  const lastAimKey = useRef(0);
  const anglePublishAcc = useRef(0);
  const trackAcc = useRef(1);
  const savedSpeed = useRef<number | null>(null);
  const minorTmp = useRef<OrbitalOut>({ x: 0, y: 0, z: 0, r: 1 });
  const dirTmp = useRef(new THREE.Vector3());
  const dragging = useRef(false);
  const lastPointer = useRef({ x: 0, y: 0 });

  const frameAcc = useRef(1);
  const earthPos = useRef(new THREE.Vector3());
  const zenith = useRef(new THREE.Vector3(0, 1, 0));
  const basis = useRef<ObserverBasis>({
    zenith: [0, 1, 0],
    north: [0, 0, -1],
    east: [1, 0, 0],
  });

  const skyPos = useRef(new THREE.Vector3());
  const skyQuat = useRef(new THREE.Quaternion());
  const lookMat = useRef(new THREE.Matrix4());
  const lookTarget = useRef(new THREE.Vector3());
  const lookDir = useRef(new THREE.Vector3());
  const zAxis = useRef(new THREE.Vector3(0, 0, 1));

  const groundRef = useRef<THREE.Mesh>(null);
  const groundMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const horizonMatRef = useRef<THREE.MeshBasicMaterial>(null);

  const computeFrame = () => {
    const date = simDateFromDays(getSimDays());
    const jd = date.getTime() / 86400000 + MS_TO_JD_OFFSET;
    const eqj = Astronomy.HelioVector(Astronomy.Body.Earth, date);
    const ecl = Astronomy.Ecliptic(eqj).vec;
    const r = Math.hypot(ecl.x, ecl.y, ecl.z) || 1;
    const k = mapAuToUnits(r) / r;
    earthPos.current.set(ecl.x * k, ecl.z * k, -ecl.y * k);

    const lat = observer?.lat ?? FALLBACK_LAT;
    const lon = observer?.lon ?? FALLBACK_LON;
    const b = observerBasis(lat, lon, jd);
    basis.current = b;
    zenith.current.set(b.zenith[0], b.zenith[1], b.zenith[2]);
    setSkyHorizon(
      true,
      [earthPos.current.x, earthPos.current.y, earthPos.current.z],
      b.zenith,
    );
  };

  useEffect(() => {
    const el = gl.domElement;
    const canLook = () =>
      phase.current === "on" &&
      getCameraInputOwner(useUIStore.getState()) === "sky";
    const onDown = (e: PointerEvent) => {
      if (!canLook()) return;
      dragging.current = true;
      lastPointer.current = { x: e.clientX, y: e.clientY };
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging.current || !canLook()) return;
      const dx = e.clientX - lastPointer.current.x;
      const dy = e.clientY - lastPointer.current.y;
      lastPointer.current = { x: e.clientX, y: e.clientY };
      if (dx !== 0 || dy !== 0) {
        const st = useUIStore.getState();
        if (st.skyTrack) st.setSkyTrack(null);
      }
      yaw.current -= dx * DEG_PER_PX;
      pitch.current = clamp(pitch.current + dy * DEG_PER_PX, -85, 88);
      yawTarget.current = yaw.current;
      pitchTarget.current = pitch.current;
    };
    const onUp = () => {
      dragging.current = false;
    };
    const onWheel = (e: WheelEvent) => {
      const st = useUIStore.getState();
      if (getCameraInputOwner(st) !== "sky") return;
      e.preventDefault();
      // Shared target/clamp path with the +/- zoom buttons. Applies through
      // enter/on/exit so sky wheel input is never dropped or sent to orbit zoom.
      st.setSkyFov((prev) => prev + Math.sign(e.deltaY) * SKY_FOV_WHEEL_STEP);
    };
    el.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      el.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      el.removeEventListener("wheel", onWheel);
    };
  }, [gl]);

  useFrame((state, delta) => {
    const cam = state.camera as THREE.PerspectiveCamera;
    const dt = Math.min(delta, 0.1);

    if (skyMode && phase.current === "off") {
      saved.current.pos.copy(cam.position);
      saved.current.quat.copy(cam.quaternion);
      saved.current.fov = cam.fov;
      const lat = observer?.lat ?? FALLBACK_LAT;
      yaw.current = lat >= 0 ? 180 : 0;
      pitch.current = DEFAULT_PITCH;
      yawTarget.current = yaw.current;
      pitchTarget.current = pitch.current;
      useUIStore.getState().setSkyFov(SKY_FOV);
      anim.current = 0;
      frameAcc.current = 1;
      phase.current = "enter";
      if (!useUIStore.getState().skyEngaged) setSkyEngaged(true);
      // Sky mode locks the clock to real time so the sky drifts at its true
      // 15 deg/hour instead of racing at the orbit-view speed.
      const planet = usePlanetStore.getState();
      savedSpeed.current = planet.timeMultiplier;
      if (
        planet.timeMultiplier !== 0 &&
        planet.timeMultiplier !== REAL_TIME_MULTIPLIER
      ) {
        planet.setTimeMultiplier(REAL_TIME_MULTIPLIER);
      }
    } else if (
      !skyMode &&
      (phase.current === "on" || phase.current === "enter")
    ) {
      exitFrom.current.pos.copy(cam.position);
      exitFrom.current.quat.copy(cam.quaternion);
      exitFrom.current.fov = cam.fov;
      anim.current = 0;
      phase.current = "exit";
      // Drop the sky FOV target on exit so re-entry inherits the default.
      useUIStore.getState().setSkyFov(SKY_FOV);
      // restore the orbit-view speed unless the user picked another one in sky
      if (
        savedSpeed.current !== null &&
        usePlanetStore.getState().timeMultiplier === REAL_TIME_MULTIPLIER
      ) {
        usePlanetStore.getState().setTimeMultiplier(savedSpeed.current);
      }
      savedSpeed.current = null;
    }

    const ph = phase.current;
    if (ph === "off") {
      setSkyHorizonInactive();
      if (lastMagLimit.current !== ORBIT_MAG_LIMIT) {
        lastMagLimit.current = ORBIT_MAG_LIMIT;
        useUIStore.getState().setStarMagLimit(ORBIT_MAG_LIMIT);
      }
      return;
    }

    frameAcc.current += dt;
    if (frameAcc.current >= 0.1) {
      frameAcc.current = 0;
      computeFrame();
    }

    // desired sky pose
    skyPos.current
      .copy(earthPos.current)
      .addScaledVector(zenith.current, EARTH_SCENE_RADIUS + EYE_ABOVE_GROUND);
    const d = lookDirection(basis.current, yaw.current, pitch.current);
    lookDir.current.set(d[0], d[1], d[2]);
    lookTarget.current.copy(skyPos.current).add(lookDir.current);
    lookMat.current.lookAt(skyPos.current, lookTarget.current, zenith.current);
    skyQuat.current.setFromRotationMatrix(lookMat.current);

    const ground = groundRef.current;
    const groundMat = groundMatRef.current;

    let groundAlpha = 1;

    if (ph === "enter") {
      anim.current = Math.min(1, anim.current + dt / TRANSITION_IN);
      const a = smooth(anim.current);
      cam.position.lerpVectors(saved.current.pos, skyPos.current, a);
      cam.quaternion.slerpQuaternions(
        saved.current.quat,
        skyQuat.current,
        a,
      );
      cam.fov = THREE.MathUtils.lerp(saved.current.fov, SKY_FOV, a);
      cam.updateProjectionMatrix();
      groundAlpha = a;
      if (anim.current >= 1) phase.current = "on";
    } else if (ph === "on") {
      // click-to-aim from the Sky now panel: ease toward the requested az/alt
      const aim = useUIStore.getState().skyAim;
      if (aim && aim.key !== lastAimKey.current) {
        lastAimKey.current = aim.key;
        yawTarget.current = aim.az;
        pitchTarget.current = clamp(aim.alt, -85, 88);
      }
      // optional tracking: follow the chosen body as time advances (5 Hz)
      const trackName = useUIStore.getState().skyTrack;
      if (trackName) {
        trackAcc.current += dt;
        if (trackAcc.current >= 0.2) {
          trackAcc.current = 0;
          const lat = observer?.lat ?? FALLBACK_LAT;
          const lon = observer?.lon ?? FALLBACK_LON;
          const date = simDateFromDays(getSimDays());
          let az: number | null = null;
          let alt: number | null = null;
          const skyBody = getSkyBody(trackName);
          if (skyBody) {
            const obs = new Astronomy.Observer(lat, lon, 0);
            const eq = Astronomy.Equator(skyBody, date, obs, true, true);
            const hor = Astronomy.Horizon(date, obs, eq.ra, eq.dec, "normal");
            az = hor.azimuth;
            alt = hor.altitude;
          } else {
            const mb = MINOR_BODIES.find((b) => b.name === trackName);
            if (mb) {
              const jd = date.getTime() / 86400000 + MS_TO_JD_OFFSET;
              const ee = Astronomy.Ecliptic(
                Astronomy.HelioVector(Astronomy.Body.Earth, date),
              ).vec;
              const pos = minorTmp.current;
              eclipticPosition(mb, jd, pos);
              // scene vector from Earth (x = ecl.x, y = ecl.z, z = -ecl.y)
              dirTmp.current.set(pos.x - ee.x, pos.z - ee.z, -(pos.y - ee.y));
              dirTmp.current.normalize();
              const v = dirTmp.current;
              const b = basis.current;
              const sinAlt =
                v.x * b.zenith[0] + v.y * b.zenith[1] + v.z * b.zenith[2];
              const altRad = Math.asin(clamp(sinAlt, -1, 1));
              const east =
                v.x * b.east[0] + v.y * b.east[1] + v.z * b.east[2];
              const north =
                v.x * b.north[0] + v.y * b.north[1] + v.z * b.north[2];
              az = (((Math.atan2(east, north) * 180) / Math.PI) % 360 + 360) % 360;
              alt = (altRad * 180) / Math.PI;
            }
          }
          if (az !== null && alt !== null) {
            if (alt < -3) {
              useUIStore.getState().setSkyTrack(null);
            } else {
              yawTarget.current = az;
              pitchTarget.current = clamp(alt, -85, 88);
            }
          }
        }
      }

      const dYaw = ((yawTarget.current - yaw.current + 540) % 360) - 180;
      const dPitch = pitchTarget.current - pitch.current;
      if (Math.abs(dYaw) > 0.05 || Math.abs(dPitch) > 0.05) {
        const k = Math.min(1, dt * 7);
        yaw.current += dYaw * k;
        pitch.current += dPitch * k;
      }
      // rebuild look pose after smoothing
      const d2 = lookDirection(basis.current, yaw.current, pitch.current);
      lookDir.current.set(d2[0], d2[1], d2[2]);
      lookTarget.current.copy(skyPos.current).add(lookDir.current);
      lookMat.current.lookAt(skyPos.current, lookTarget.current, zenith.current);
      skyQuat.current.setFromRotationMatrix(lookMat.current);

      cam.position.copy(skyPos.current);
      cam.quaternion.copy(skyQuat.current);
      cam.fov = THREE.MathUtils.lerp(
        cam.fov,
        useUIStore.getState().skyFov,
        Math.min(1, dt * 6),
      );
      cam.updateProjectionMatrix();
      groundAlpha = 1;

      anglePublishAcc.current += dt;
      if (anglePublishAcc.current >= 0.12) {
        anglePublishAcc.current = 0;
        const azNow = ((yaw.current % 360) + 360) % 360;
        const altNow = pitch.current;
        const st = useUIStore.getState();
        if (
          Math.abs(st.skyViewAz - azNow) > 0.4 ||
          Math.abs(st.skyViewAlt - altNow) > 0.4
        ) {
          st.setSkyViewAngles(azNow, altNow);
        }
      }
    } else {
      anim.current = Math.min(1, anim.current + dt / TRANSITION_OUT);
      const a = smooth(anim.current);
      cam.position.lerpVectors(exitFrom.current.pos, saved.current.pos, a);
      cam.quaternion.slerpQuaternions(
        exitFrom.current.quat,
        saved.current.quat,
        a,
      );
      cam.fov = THREE.MathUtils.lerp(exitFrom.current.fov, saved.current.fov, a);
      cam.updateProjectionMatrix();
      groundAlpha = 1 - a;
      if (anim.current >= 1) {
        phase.current = "off";
        cam.position.copy(saved.current.pos);
        cam.quaternion.copy(saved.current.quat);
        cam.fov = saved.current.fov;
        cam.updateProjectionMatrix();
        if (useUIStore.getState().skyEngaged) setSkyEngaged(false);
        groundAlpha = 0;
      }
    }

    if (ground) {
      ground.position
        .copy(earthPos.current)
        .addScaledVector(zenith.current, EARTH_SCENE_RADIUS);
      ground.quaternion.setFromUnitVectors(zAxis.current, zenith.current);
      ground.visible = groundAlpha > 0.001;
    }
    if (groundMat) groundMat.opacity = groundAlpha;
    if (horizonMatRef.current) horizonMatRef.current.opacity = groundAlpha * 0.85;

    // stars split by magnitude: wider field = only bright stars, zoom = deeper
    const fovNow = cam.fov;
    const tFov = clamp((fovNow - MIN_FOV) / (MAX_FOV - MIN_FOV), 0, 1);
    const magLimit =
      SKY_TIGHT_MAG_LIMIT - tFov * (SKY_TIGHT_MAG_LIMIT - SKY_WIDE_MAG_LIMIT);
    const rounded = Math.round(magLimit * 20) / 20;
    if (rounded !== lastMagLimit.current) {
      lastMagLimit.current = rounded;
      useUIStore.getState().setStarMagLimit(rounded);
    }
  });

  return (
    <mesh ref={groundRef} visible={false}>
      <circleGeometry args={[GROUND_RADIUS, 64]} />
      <meshBasicMaterial
        ref={groundMatRef}
        color="#070d1a"
        transparent
        opacity={0}
        depthWrite
        side={THREE.DoubleSide}
      />
      <mesh position={[0, 0, 0.3]}>
        <ringGeometry args={[GROUND_RADIUS - 60, GROUND_RADIUS - 6, 64]} />
        <meshBasicMaterial
          ref={horizonMatRef}
          color="#4a6aa8"
          transparent
          opacity={0}
          depthWrite={false}
          side={THREE.DoubleSide}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
    </mesh>
  );
}
