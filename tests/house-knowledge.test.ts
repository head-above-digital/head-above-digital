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
