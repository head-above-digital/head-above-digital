import { describe, expect, it } from "vitest";
import { dayRange, minutesWarnings } from "@/lib/agent-brief-rules";

const local = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Vancouver", dateStyle: "short", timeStyle: "short", hourCycle: "h23" }).format(d);

describe("dayRange", () => {
  // Offsets come from the tz database (BC moves to permanent daylight time), so check local midnights.
  for (const at of ["2027-01-11T06:00:00Z", "2027-07-01T18:00:00Z", "2026-03-08T20:00:00Z", "2026-11-01T20:00:00Z", "2025-06-01T06:59:00Z"]) {
    it(`brackets the Vancouver day around ${at}`, () => {
      const now = new Date(at);
      const r = dayRange(now);
      expect(local(r.start)).toBe(`${r.date}, 00:00`);
      expect(local(new Date(r.end.getTime() - 60_000))).toBe(`${r.date}, 23:59`);
      expect(local(r.end).endsWith("00:00")).toBe(true);
      expect(now >= r.start && now < r.end).toBe(true);
    });
  }
  it("uses the local date, not UTC", () => {
    expect(dayRange(new Date("2027-01-11T06:00:00Z")).date).toBe("2027-01-10");
  });
});

describe("minutesWarnings", () => {
  it("flags clients at 75% or more, highest first, and skips plans with no minutes", () => {
    const out = minutesWarnings([
      { account: "A", minutesMonth: 74, includedMinutes: 100 },
      { account: "B", minutesMonth: 75, includedMinutes: 100 },
      { account: "C", minutesMonth: 120, includedMinutes: 100 },
      { account: "D", minutesMonth: 500, includedMinutes: 0 },
    ]);
    expect(out.map((r) => r.account)).toEqual(["C", "B"]);
    expect(out[0].share).toBe(1.2);
  });
});

import { needsPayingRecheck, PAYING_RECHECK_MS, warmDbMode } from "@/lib/warm-hours";

describe("warm-up database check", () => {
  it("re-checks for paying clients only when unknown or stale", () => {
    expect(needsPayingRecheck(null, 1000)).toBe(true);
    expect(needsPayingRecheck({ paying: false, at: 0 }, PAYING_RECHECK_MS - 1)).toBe(false);
    expect(needsPayingRecheck({ paying: false, at: 0 }, PAYING_RECHECK_MS)).toBe(true);
  });
  it("reads the WARM_DB override", () => {
    expect(warmDbMode({})).toBe("auto");
    expect(warmDbMode({ WARM_DB: "Always" })).toBe("always");
    expect(warmDbMode({ WARM_DB: "never" })).toBe("never");
    expect(warmDbMode({ WARM_DB: "x" })).toBe("auto");
  });
});
