const DAYS: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

/** Business hours for warm-ups: Mon–Sat, 7am–7pm Vancouver time (override with WARM_* env vars). */
export function inWarmHours(now: Date, env: Record<string, string | undefined> = process.env): boolean {
  const tz = env.WARM_TZ || "America/Vancouver";
  const start = Number(env.WARM_START_HOUR ?? 7);
  const end = Number(env.WARM_END_HOUR ?? 19);
  const days = (env.WARM_DAYS || "1,2,3,4,5,6").split(",").map(Number);
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone: tz, weekday: "short", hour: "numeric", hourCycle: "h23" })
      .formatToParts(now)
      .map((p) => [p.type, p.value]),
  );
  const hour = Number(parts.hour);
  return days.includes(DAYS[parts.weekday]) && hour >= start && hour < end;
}

/** Subscription states that count as a paying client (worth keeping the database awake for). */
export const PAYING_STATUSES = ["ACTIVE", "TRIALING", "PAST_DUE"];
/** How often the warm-up re-checks whether there are paying clients (each check wakes the database once). */
export const PAYING_RECHECK_MS = 3 * 60 * 60 * 1000;

/**
 * Whether the warm-up should re-check for paying clients. `WARM_DB=always` keeps the database warm
 * regardless, `WARM_DB=never` never warms it; otherwise re-check when there's no answer yet or it's stale.
 */
export function warmDbMode(env: Record<string, string | undefined> = process.env): "always" | "never" | "auto" {
  const v = (env.WARM_DB || "").toLowerCase();
  return v === "always" || v === "never" ? v : "auto";
}

export function needsPayingRecheck(cache: { paying: boolean; at: number } | null, now: number): boolean {
  return !cache || now - cache.at >= PAYING_RECHECK_MS;
}
