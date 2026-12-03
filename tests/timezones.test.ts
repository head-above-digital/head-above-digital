import { describe, expect, it } from "vitest";
import { isValidTimezone, timezoneForRegion, timezoneLabel, timezoneOptions, TIMEZONE_CHOICES } from "@/lib/timezones";

describe("time zones", () => {
  it("every listed zone is real", () => {
    for (const c of TIMEZONE_CHOICES) expect(isValidTimezone(c.tz)).toBe(true);
    expect(isValidTimezone("America/Vancuver")).toBe(false);
    expect(isValidTimezone("")).toBe(false);
    expect(isValidTimezone("Pacific")).toBe(false);
  });
  it("defaults a new business to its province or state", () => {
    expect(timezoneForRegion("BC")).toBe("America/Vancouver");
    expect(timezoneForRegion("bc")).toBe("America/Vancouver");
    expect(timezoneForRegion("British Columbia")).toBe("America/Vancouver");
    expect(timezoneForRegion("AB")).toBe("America/Edmonton");
    expect(timezoneForRegion("Ontario")).toBe("America/Toronto");
    expect(timezoneForRegion("NS")).toBe("America/Halifax");
    expect(timezoneForRegion("WA")).toBe("America/Los_Angeles");
    expect(timezoneForRegion("FL")).toBe("America/New_York");
    expect(timezoneForRegion(null)).toBe("America/Vancouver");
    expect(timezoneForRegion("Somewhere")).toBe("America/Vancouver");
  });
  it("labels zones and keeps an unlisted current zone in the list", () => {
    expect(timezoneLabel("America/Vancouver")).toBe("Pacific (Vancouver)");
    expect(timezoneLabel("Europe/London")).toBe("London");
    expect(timezoneOptions("Europe/London")[0]).toEqual({ tz: "Europe/London", label: "London" });
    expect(timezoneOptions("America/Vancouver")).toBe(TIMEZONE_CHOICES);
  });
});
