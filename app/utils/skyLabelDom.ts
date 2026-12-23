// Registry between the DOM overlay (SkyLabelsOverlay) and the in-canvas
// projector (SkyLabelsProjector): label elements are positioned imperatively
// to avoid hundreds of React re-renders per second.

export const skyDomLabels = new Map<string, HTMLElement>();

export function registerSkyLabel(id: string, el: HTMLElement) {
  skyDomLabels.set(id, el);
}

export function unregisterSkyLabel(id: string, el: HTMLElement | null) {
  if (skyDomLabels.get(id) === el) skyDomLabels.delete(id);
}
