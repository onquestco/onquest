// Ages sent as whole numbers (days_since_publish, age_days, comment_age_hours, …). A time that
// isn't known gives undefined, so the property is left out rather than guessed (spec §4.2).

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

function elapsed(iso: string | null | undefined, now: Date, unit: number): number | undefined {
  const then = iso ? Date.parse(iso) : Number.NaN;
  return Number.isNaN(then) ? undefined : Math.max(0, Math.floor((now.getTime() - then) / unit));
}

/** Whole days since an ISO time (never negative), or undefined when there isn't one. */
export function daysSince(iso: string | null | undefined, now: Date): number | undefined {
  return elapsed(iso, now, DAY_MS);
}

/** Whole hours since an ISO time (never negative), or undefined when there isn't one. */
export function hoursSince(iso: string | null | undefined, now: Date): number | undefined {
  return elapsed(iso, now, HOUR_MS);
}
