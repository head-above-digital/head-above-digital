// Pure helpers for the morning brief the scheduled agent reads (GET /api/agent/brief).

export const BRIEF_TIMEZONE = "America/Vancouver";
export const MINUTES_WARN_SHARE = 0.75;

// Offset (ms) of a time zone from UTC at a given instant.
function tzOffset(at: Date, tz: string): number {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" })
      .formatToParts(at)
      .map((p) => [p.type, p.value]),
  );
  const asUtc = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute, +parts.second);
  return asUtc - Math.floor(at.getTime() / 1000) * 1000;
}

// Start and end of the calendar day containing `now` in `tz`, as UTC instants, plus its date.
export function dayRange(now: Date, tz = BRIEF_TIMEZONE): { start: Date; end: Date; date: string } {
  const date = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  const [y, m, d] = date.split("-").map(Number);
  const midnightAt = (yy: number, mm: number, dd: number) => {
    const guess = new Date(Date.UTC(yy, mm - 1, dd));
    const first = new Date(guess.getTime() - tzOffset(guess, tz));
    return new Date(guess.getTime() - tzOffset(first, tz)); // second pass handles DST edges
  };
  return { start: midnightAt(y, m, d), end: midnightAt(y, m, d + 1), date };
}

export type MinutesRow = { account: string; minutesMonth: number; includedMinutes: number };

// Clients at or over 75% of the minutes their plan includes, highest share first.
export function minutesWarnings(rows: MinutesRow[]): { account: string; minutesMonth: number; includedMinutes: number; share: number }[] {
  return rows
    .filter((r) => r.includedMinutes > 0 && r.minutesMonth / r.includedMinutes >= MINUTES_WARN_SHARE)
    .map((r) => ({ ...r, share: Math.round((r.minutesMonth / r.includedMinutes) * 100) / 100 }))
    .sort((a, b) => b.share - a.share);
}
