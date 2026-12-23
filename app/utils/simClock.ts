// Shared simulation clock.
// The simulation starts at the moment the app is loaded and advances by
// (elapsed real seconds * timeMultiplier) days. timeMultiplier is in
// "days per real second" (default 1/24 = 1 hour per second), pause sets it to 0.
// Orbit paths, 3D planet positions and the telemetry panel all read from this
// so they stay aligned.

export const SIM_START_MS = Date.now();
export const MS_PER_DAY = 86400000;

export const simDateFromDays = (days: number) =>
  new Date(SIM_START_MS + days * MS_PER_DAY);

// Elapsed simulated days since SIM_START_MS. Advanced once per frame by
// <SimClock /> (a single driver inside the Canvas) so every consumer sees
// the same instant regardless of mount order.
let simDays = 0;

export const getSimDays = () => simDays;

export const getSimDate = () => simDateFromDays(simDays);

export const advanceSimDays = (days: number) => {
  simDays += days;
};

export const resetSimDays = () => {
  simDays = 0;
};
