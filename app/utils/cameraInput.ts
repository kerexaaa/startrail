// Single owner for camera zoom input. Sky owns it through enter (skyMode),
// active (both flags) and exit (skyEngaged stays true until the flight ends).
export type CameraInputOwner = "sky" | "freecam" | "orbit";

export function getCameraInputOwner(state: {
  skyMode: boolean;
  skyEngaged: boolean;
  isFreeCam: boolean;
}): CameraInputOwner {
  if (state.skyMode || state.skyEngaged) return "sky";
  if (state.isFreeCam) return "freecam";
  return "orbit";
}
