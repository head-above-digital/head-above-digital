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
