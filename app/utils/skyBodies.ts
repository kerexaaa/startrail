import * as Astronomy from "astronomy-engine";

// Bodies the Sky now panel and sky tracking know how to aim at with
// astronomy-engine's Equator/Horizon (the Moon is the only satellite included).
export const SKY_BODIES: { name: string; body: Astronomy.Body }[] = [
  { name: "Sun", body: Astronomy.Body.Sun },
  { name: "Moon", body: Astronomy.Body.Moon },
  { name: "Mercury", body: Astronomy.Body.Mercury },
  { name: "Venus", body: Astronomy.Body.Venus },
  { name: "Mars", body: Astronomy.Body.Mars },
  { name: "Jupiter", body: Astronomy.Body.Jupiter },
  { name: "Saturn", body: Astronomy.Body.Saturn },
  { name: "Uranus", body: Astronomy.Body.Uranus },
  { name: "Neptune", body: Astronomy.Body.Neptune },
  { name: "Pluto", body: Astronomy.Body.Pluto },
];

export function getSkyBody(name: string): Astronomy.Body | null {
  const hit = SKY_BODIES.find((b) => b.name === name);
  return hit ? hit.body : null;
}
