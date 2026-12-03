import { describe, expect, it } from "vitest";
import { calendarProblem, retryDue } from "@/lib/calendar-error-rules";

const disabled = 'Google API 403: { "error": { "code": 403, "message": "Google Calendar API has not been used in project 904663510090 before or it is disabled. Enable it by visiting https://console.developers';

describe("calendar failures", () => {
  it("tells our setup problems from the client's", () => {
    const p = calendarProblem(disabled)!;
    expect(p.kind).toBe("setup");
    expect(p.fixUrl).toBe("https://console.cloud.google.com/apis/library/calendar-json.googleapis.com?project=904663510090");
    expect(p.message).toMatch(/client doesn't need to do anything/);
    expect(calendarProblem("invalid_grant: Token has been expired or revoked.")!.kind).toBe("access");
    expect(calendarProblem("fetch failed")!.kind).toBe("temporary");
    expect(calendarProblem(null)).toBeNull();
  });
  it("retries a failed calendar after 10 minutes, but not a revoked one", () => {
    const now = new Date("2026-12-03T12:00:00Z");
    expect(retryDue(null, null, now)).toBe(true);
    expect(retryDue(disabled, new Date("2026-12-03T11:55:00Z"), now)).toBe(false);
    expect(retryDue(disabled, new Date("2026-12-03T11:49:00Z"), now)).toBe(true);
    expect(retryDue(disabled, null, now)).toBe(true);
    expect(retryDue("invalid_grant", new Date("2026-12-01T00:00:00Z"), now)).toBe(false);
  });
});
