// How much the slicer may run. Cloudflare bills a container for every second
// it's awake, so the caps count awake seconds, not slices. No imports, so the
// tests can run it under Node.
export const LIMITS = {
  // The US$5 Workers plan includes 375 vCPU-minutes and 25 GiB-hours of memory
  // a month. At 1 vCPU and 3 GiB the first runs out at 22,500 seconds, so this stops
  // short of paying extra.
  monthSeconds: 20_000,
  // A busy day can't eat the whole month.
  daySeconds: 3_000,
  // Slices one visitor can ask for in a day.
  perVisitorDay: 40,
  // Waiting behind the one being sliced; more than this get "busy".
  queue: 4,
};
export const SLICE_SECONDS = 60; // the slicer gives up on a file after this
export const IDLE_SECONDS = 45; // stays awake this long for the next file
export const START_SECONDS = 30; // a container that takes longer is given up on
export const ANSWER_SECONDS = SLICE_SECONDS + 15; // sending the file, then slicing it
// The most a new slice could add: a cold start, the slowest file, then idling.
export const WORST_SECONDS = START_SECONDS + ANSWER_SECONDS + IDLE_SECONDS;

export const dayOf = (ms) => new Date(ms).toISOString().slice(0, 10);

// `usage` is { day, daySeconds, month, monthSeconds }, zeroed as each turns over.
export function current(usage, now) {
  const day = dayOf(now), month = day.slice(0, 7);
  return {
    day, month,
    daySeconds: usage?.day === day ? usage.daySeconds : 0,
    monthSeconds: usage?.month === month ? usage.monthSeconds : 0,
  };
}

export function add(usage, seconds, now) {
  const u = current(usage, now);
  return { ...u, daySeconds: u.daySeconds + seconds, monthSeconds: u.monthSeconds + seconds };
}

// Is there room for one more slice, with the container awake since `since`
// (null when it's asleep) and that time not counted yet?
export function hasRoom(usage, since, now, limits = LIMITS) {
  const u = add(usage, since ? (now - since) / 1000 : 0, now);
  return u.daySeconds + WORST_SECONDS <= limits.daySeconds && u.monthSeconds + WORST_SECONDS <= limits.monthSeconds;
}
