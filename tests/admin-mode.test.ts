import { describe, expect, it } from "vitest";
import {
  AdminInputSchema, MAX_PIN_FAILS, PIN_ACTIONS, PIN_FAIL_WINDOW_MS, UNLOCK_MS, pinLocked, pinProblem, recentFails, spokenBrief, spokenPending, unlockValid,
} from "@/lib/admin-mode-rules";
import { housePlaybookSection, DEFAULT_PLAYBOOK } from "@/lib/house-playbook-rules";

describe("admin PIN", () => {
  it("rejects weak or malformed PINs", () => {
    expect(pinProblem("12345")).toMatch(/6 to 10/);
    expect(pinProblem("12345678901")).toMatch(/6 to 10/);
    expect(pinProblem("12a456")).toMatch(/digits only/);
    expect(pinProblem("111111")).toMatch(/repeat/);
    expect(pinProblem("123456")).toMatch(/run/);
    expect(pinProblem("987654")).toMatch(/run/);
    expect(pinProblem("901234")).toMatch(/run/);
    expect(pinProblem("482915")).toBeNull();
  });

  it("locks after too many recent failures, and forgets old ones", () => {
    const now = 10 * PIN_FAIL_WINDOW_MS;
    const recent = Array.from({ length: MAX_PIN_FAILS }, (_, i) => now - i * 1000);
    expect(pinLocked(recent, now)).toBe(true);
    expect(pinLocked(recent.slice(1), now)).toBe(false);
    const old = recent.map((t) => t - PIN_FAIL_WINDOW_MS);
    expect(recentFails(old, now)).toEqual([]);
    expect(pinLocked(old, now)).toBe(false);
  });

  it("an unlock lasts one call's worth of time", () => {
    expect(unlockValid(null, 1000)).toBe(false);
    expect(unlockValid(1000, 1000 + UNLOCK_MS - 1)).toBe(true);
    expect(unlockValid(1000, 1000 + UNLOCK_MS)).toBe(false);
    expect(unlockValid(5000, 1000)).toBe(false); // from the future: not trusted
  });

  it("reading never needs the PIN; changes always do", () => {
    for (const a of ["brief", "pending", "followups", "unlock"] as const) expect(PIN_ACTIONS).not.toContain(a);
    for (const a of ["decide", "change", "undo", "call_lead", "build_demo"] as const) expect(PIN_ACTIONS).toContain(a);
  });
});

describe("admin tool input", () => {
  it("fills defaults and coerces the item number", () => {
    const v = AdminInputSchema.parse({ action: "decide", item: "2", decision: "approve" });
    expect(v).toMatchObject({ action: "decide", item: 2, decision: "approve", confirmed: false, target: "", call_sid: "" });
  });
  it("rejects unknown actions", () => {
    expect(AdminInputSchema.safeParse({ action: "delete_account" }).success).toBe(false);
  });
});

describe("spoken summaries", () => {
  it("numbers pending items and says how many more", () => {
    const items = Array.from({ length: 7 }, (_, i) => ({ kind: (i % 2 ? "draft" : "request") as "draft" | "request", id: String(i), label: `Biz ${i}`, detail: "x" }));
    const out = spokenPending(items);
    expect(out).toMatch(/^7 waiting\. There are 2 more/);
    expect(out).toContain("1. Request from Biz 0: x");
    expect(out).toContain("2. Draft for Biz 1: x");
    expect(out).not.toContain("6.");
    expect(spokenPending([])).toBe("Nothing is waiting for approval.");
  });

  it("keeps the brief short and skips empty parts", () => {
    const b = {
      date: "2027-01-11",
      totals: { clients: 1, attention: 1, watch: 0, calls7: 12, mrrCents: 0 },
      clientsNeedingAttention: [{ account: "Acme Plumbing", status: "attention", reasons: [{ text: "no calls in 3 days" }] }],
      minutesWarnings: [{ account: "Acme Plumbing", share: 0.8 }],
      bookingsToday: [{ start: "2027-01-11T18:00:00Z", customer: "Dana", business: "Head Above Digital", ourDemo: true }, { start: "2027-01-11T19:00:00Z", customer: "X", business: "Acme", ourDemo: false }],
      newResearchedLeads: [1, 2],
      accountsNeedingReview: [],
      followUpsDue: [],
      syncProblems: [],
      failedResearch: [],
    };
    const s = spokenBrief(b);
    expect(s).toContain("1 demo: Dana at 11:00 AM");
    expect(s).toContain("1 live client, 12 calls");
    expect(s).toContain("Acme Plumbing (no calls in 3 days)");
    expect(s).toContain("Acme Plumbing at 80%");
    expect(s).toContain("2 new researched leads");
    expect(s).not.toMatch(/to review|not synced|failed/);
  });
});

describe("Grace's instructions", () => {
  it("explain admin mode and its roles, tied to admin_mode", () => {
    const s = housePlaybookSection(DEFAULT_PLAYBOOK, { bookingEnabled: true });
    expect(s).toContain("{{admin_mode}}");
    for (const role of ["Briefing", "Head Above account", "Approvals", "Setup agent", "Follow-up agent", "Undo"]) expect(s).toContain(role);
    expect(s).toMatch(/blank = not an admin, so never use the admin tool/);
  });
});
