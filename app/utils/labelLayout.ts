// Screen-space label collision culling for world-space HTML labels (BodyName).
// Each label reports its projected screen box + priority; labels that overlap a
// higher-priority label are hidden. Keeps the zoomed-out view readable instead
// of piling every planet name on top of the Sun.

type LabelBox = {
  x: number;
  y: number;
  w: number;
  h: number;
  priority: number;
  active: boolean;
  visible: boolean;
};

const boxes = new Map<string, LabelBox>();

export function updateLabelBox(
  id: string,
  x: number,
  y: number,
  w: number,
  h: number,
  priority: number,
  active: boolean,
) {
  boxes.set(id, { x, y, w, h, priority, active, visible: true });
}

export function removeLabelBox(id: string) {
  boxes.delete(id);
}

/** Re-solve the greedy layout and return whether `id` stays visible. */
export function resolveLabelCollision(id: string): boolean {
  const ordered = [...boxes.entries()]
    .filter(([, b]) => b.active)
    .sort((a, b) => b[1].priority - a[1].priority);
  const accepted: LabelBox[] = [];
  for (const [, b] of ordered) {
    let hit = false;
    for (const a of accepted) {
      if (
        Math.abs(b.x - a.x) < (b.w + a.w) / 2 + 6 &&
        Math.abs(b.y - a.y) < (b.h + a.h) / 2 + 2
      ) {
        hit = true;
        break;
      }
    }
    b.visible = !hit;
    if (!hit) accepted.push(b);
  }
  return boxes.get(id)?.visible ?? true;
}
