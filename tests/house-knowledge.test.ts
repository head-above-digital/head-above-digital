import { describe, expect, it } from "vitest";
import { houseKnowledge } from "@/lib/house-knowledge-rules";
import { looksLikeInstructions } from "@/lib/safety-rules";
import { FAQ } from "@/lib/site-faq";
import { PRICES } from "@/lib/site-content";

describe("company receptionist knowledge", () => {
  const kb = houseKnowledge({ company: "Head Above Digital", receptionist: "Grace", supportHours: "Monday to Friday, 9 to 5 Pacific" });
  it("covers the website: plan price, FAQ, data handling, hours", () => {
    const all = kb.map((e) => `${e.title}\n${e.content}`).join("\n");
    expect(all).toContain(`CA$${PRICES.CAD.monthly} a month`);
    expect(all).toContain("Calls aren't recorded");
    for (const f of FAQ) expect(kb.some((e) => e.title === f.q)).toBe(true);
    expect(kb.some((e) => e.category === "HOURS" && e.content.includes("Monday to Friday, 9 to 5 Pacific"))).toBe(true);
  });
  it("has unique titles and only facts", () => {
    expect(new Set(kb.map((e) => e.title.toLowerCase())).size).toBe(kb.length);
    for (const e of kb) {
      expect(e.title.length).toBeLessThanOrEqual(200);
      expect(looksLikeInstructions(`${e.title}\n${e.content}`), e.title).toBe(false);
    }
  });
});

describe("client-template leftovers on the company line", () => {
  it("spots blanks and untouched starters, keeps edited copies and house entries", async () => {
    const { isClientStarter, isTemplateBookingQuestions, HOUSE_KB_TAG } = await import("@/lib/house-knowledge-rules");
    const { AGENT_TEMPLATES } = await import("@/lib/agent-templates");
    const starter = AGENT_TEMPLATES.general.knowledge.find((k) => !k.content.startsWith("TO FILL IN"))!;
    expect(isClientStarter({ title: "Address and service area", content: "TO FILL IN: Street address", tags: "" })).toBe("blank");
    expect(isClientStarter({ title: starter.title, content: starter.content, tags: "" })).toBe("starter");
    expect(isClientStarter({ title: "Business hours", content: "Mon-Fri 9-5 (answered)", tags: "template" })).toBeNull();
    expect(isClientStarter({ title: starter.title, content: "Rewritten for Head Above", tags: "" })).toBeNull();
    expect(isClientStarter({ title: "Pricing", content: "TO FILL IN: x", tags: HOUSE_KB_TAG })).toBeNull();
    expect(isTemplateBookingQuestions("What's the job, roughly?\nWhat's the address of the property?")).toBe(true);
    expect(isTemplateBookingQuestions("How many trucks do you run?")).toBe(false);
    expect(isTemplateBookingQuestions("")).toBe(false);
  });
});

describe("Head Above research, built like a customer's", () => {
  it("is a valid research profile and adds only what the website doesn't cover", async () => {
    const { DemoProfileSchema } = await import("@/lib/demo-research-rules");
    const { HOUSE_RESEARCH } = await import("@/lib/house-research");
    const { houseResearchEntries } = await import("@/lib/house-knowledge-rules");
    expect(DemoProfileSchema.parse(HOUSE_RESEARCH)).toBeTruthy();
    expect(HOUSE_RESEARCH.ownerQuestions.length).toBeLessThanOrEqual(8);
    const site = houseKnowledge({ company: "Head Above Digital", receptionist: "Grace", supportHours: "Mon-Fri" });
    const research = houseResearchEntries(HOUSE_RESEARCH, site.map((e) => e.title));
    const siteTitles = new Set(site.map((e) => e.title.toLowerCase()));
    expect(research.length).toBeGreaterThan(5);
    for (const e of research) {
      expect(siteTitles.has(e.title.replace(/ \(assumed\)$/, "").toLowerCase())).toBe(false);
      expect(e.tags).toContain("house-kb");
      expect(e.tags).not.toContain("layer1");
      if (e.assumed) expect(e.content).not.toMatch(/\$\s?\d/);
    }
    // Trade starters (quotes, suppliers) never come in.
    expect(research.map((e) => e.title)).not.toContain("Suppliers and business partners");
    expect(research.map((e) => e.title)).not.toContain("Pricing");
    expect(research.every((e) => !e.content.includes(".."))).toBe(true);
    expect(research.filter((e) => e.assumed).length).toBe(HOUSE_RESEARCH.assumed.length);
  });

  it("question sheet: assumed entries, blanks, then owner questions", async () => {
    const { questionSheet } = await import("@/lib/house-knowledge-rules");
    const rows = questionSheet({
      items: [
        { id: "a", title: "Holiday hours (assumed)", content: "Closed on holidays", tags: "house-kb,assumed", isActive: true },
        { id: "b", title: "Pricing", content: "TO FILL IN: Prices you quote", tags: "", isActive: false },
        { id: "c", title: "Plan", content: "CA$139", tags: "house-kb", isActive: true },
      ],
      ownerQuestions: ["Which payment methods do you take?"],
    });
    expect(rows.map((r) => r.source)).toEqual(["assumed", "gap", "owner"]);
    expect(rows[0]!.topic).toBe("Holiday hours");
    expect(rows[1]!.question).toBe("Prices you quote");
    expect(rows[0]!.itemId).toBe("a");
    // Answered owner questions drop off.
    const after = questionSheet({ items: [{ id: "d", title: "Which payment methods do you take?", content: "Card", tags: "house-answer", isActive: true }], ownerQuestions: ["Which payment methods do you take?"] });
    expect(after).toEqual([]);
  });
});

describe("question sheet CSV", () => {
  it("quotes cells and defuses formulas", async () => {
    const { toCsv } = await import("@/lib/csv");
    const out = toCsv([["a", 'say "hi"', "=SUM(A1)", "line\nbreak"]]);
    expect(out).toBe('﻿"a","say ""hi""","\'=SUM(A1)","line\nbreak"\r\n');
  });
});
