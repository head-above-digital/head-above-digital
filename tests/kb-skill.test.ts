import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { parseKbIntake, parseKbLookup, pickKbTarget, type AgentRef } from "@/lib/kb-skill-rules";
import type { DemoProfile } from "@/lib/demo-research-rules";

const profile: DemoProfile = {
  match: "confirmed",
  business: { name: "Coast Plumbing", description: "Residential plumbing.", trade: "plumbing", phone: null, email: null, address: null, yearsInBusiness: null, licensing: null, website: null, logoUrl: null, brandColor: null, ownerName: null },
  serviceArea: null, services: [], hours: null, holidayHours: null, afterHours: null, booking: null, bookingUrl: null,
  policies: [], staff: [], faqs: [], differentiators: [], tone: null,
  reviews: { rating: null, praise: [], complaints: [], callerQuestions: [] },
  competitors: [], assumed: [], ownerQuestions: [],
};
const at = (d: string) => new Date(d);
const agent = (id: string, lifecycle: string, agentType = "inbound", created = "2026-01-01"): AgentRef => ({ id, lifecycle, agentType, createdAt: at(created) });

describe("knowledge base from the Claude skill", () => {
  it("refreshes the demo agent when there is one", () => {
    expect(pickKbTarget([agent("live", "production"), agent("d", "demo")], { isClient: true, isAdmin: false })).toEqual({ mode: "refresh_demo", receptionistId: "d" });
  });
  it("drafts onto a live agent for review, never changing it directly", () => {
    expect(pickKbTarget([agent("old", "production", "inbound", "2025-01-01"), agent("new", "production", "inbound", "2026-05-01")], { isClient: true, isAdmin: false })).toEqual({ mode: "draft_live", receptionistId: "new" });
  });
  it("ignores follow-up agents", () => {
    expect(pickKbTarget([agent("f", "production", "followup")], { isClient: false, isAdmin: false })).toEqual({ mode: "new_demo" });
  });
  it("only an admin builds a new agent on a client account", () => {
    expect(pickKbTarget([], { isClient: true, isAdmin: false }).mode).toBe("refused");
    expect(pickKbTarget([], { isClient: true, isAdmin: true }).mode).toBe("new_demo");
  });
  it("accepts a valid intake and defaults the agent name", () => {
    const r = parseKbIntake({ accountId: "a1", profile, notes: "n" });
    expect(typeof r).toBe("object");
    if (typeof r === "object") expect(r.agentName).toBe("Ava");
  });
  it("says what to fix in a bad profile", () => {
    expect(parseKbIntake({ accountId: "a1", profile: { ...profile, match: "maybe" } })).toMatch(/profile\.match/);
    expect(parseKbIntake({ profile })).toMatch(/accountId/);
  });
  it("parses lookups as names or objects", () => {
    expect(parseKbLookup({ accounts: ["Shine 99", { name: "", website: "coast.example", city: "" }] })).toEqual([
      { name: "Shine 99", website: null, city: null },
      { name: "", website: "coast.example", city: null },
    ]);
    expect(parseKbLookup({})).toMatch(/accounts/);
  });
});

describe("the knowledge-base skill file", () => {
  const md = readFileSync(path.join(process.cwd(), "claude-skill/head-above-knowledge-base/SKILL.md"), "utf8");
  it("is one file that carries the CRM address and key as placeholders, once each", () => {
    expect(md.split("{{APP_URL}}").length - 1).toBe(1);
    expect(md.split("{{API_KEY}}").length - 1).toBe(1);
    expect(readdirSync(path.join(process.cwd(), "claude-skill/head-above-knowledge-base"))).toEqual(["SKILL.md"]);
  });
  it("has a short description, so it can be saved from a chat", () => {
    const description = /^description: (.+)$/m.exec(md)?.[1] ?? "";
    expect(description.length).toBeGreaterThan(20);
    expect(description.length).toBeLessThan(200);
  });
  it("shows an example the CRM accepts", () => {
    const example = /```json\n([\s\S]*?)```/.exec(md)?.[1] ?? "";
    expect(typeof parseKbIntake({ ...JSON.parse(example), accountId: "a1" })).toBe("object");
  });
});
