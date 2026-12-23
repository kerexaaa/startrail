import CelestialBody from "./CelestialBody";
import { usePlanetStore } from "@/app/states/usePlanetStore";
import { getBodyTextureUrls } from "@/app/utils/textures";
import {
  BASE_SPEED,
  EARTH_RADIUS_KM,
  MOON_ORBIT_PERIOD,
  YEAR_IN_DAYS,
} from "../../constants/index";
import { earthRadiusToUnits } from "@/app/utils/scale";
import { getJ2000Angle } from "@/app/utils/ephemeris";
import { getPlanetMoons } from "@/app/utils/bodies";

interface MoonSystemProps {
  planetId: string;
  planetRadius: number;
}

export default function MoonSystem({
  planetId,
  planetRadius,
}: MoonSystemProps) {
  const apiMoons = usePlanetStore((s) => s.apiMoons);

  const planetMoons = getPlanetMoons(apiMoons, planetId);
  if (planetMoons.length === 0) return null;

  return (
    <>
      {planetMoons.map((moon) => {
        const name = moon.englishName || moon.name;
        const isGeneric =
          getBodyTextureUrls(name).bodyUrl.includes("generic_moon");

        const moonEarthRadii = moon.meanRadius / EARTH_RADIUS_KM;
        const radius = Math.max(
          0.06,
          earthRadiusToUnits(moonEarthRadii) * (isGeneric ? 0.5 : 0.45),
        );

        const distance =
          planetRadius + 1.5 + Math.pow(moon.semimajorAxis / 80000, 0.7);

        const orbitalPeriod = Math.max(
          0.1,
          moon.sideralOrbit || MOON_ORBIT_PERIOD,
        );
        const travelSpeed = (YEAR_IN_DAYS / orbitalPeriod) * BASE_SPEED;

        const startAngle = getJ2000Angle(orbitalPeriod);
        const orbitTilt = (moon.inclination * Math.PI) / 180;

        return (
          <CelestialBody
            key={moon.id}
            name={name}
            radius={radius}
            distance={distance}
            rotationSpeed={1 / orbitalPeriod}
            travelSpeed={travelSpeed}
            orbitTilt={orbitTilt}
            startAngle={startAngle}
            isGeneric={isGeneric}
          />
        );
      })}
    </>
  );
}
