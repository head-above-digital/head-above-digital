import { describe, expect, it } from "vitest";
import { personalizationPlan, researchQuestions, sizeBandFor, sizeBandLabel, MAX_PHONE_QUESTIONS } from "@/lib/personalization-rules";
import { specialtyFor } from "@/lib/trade-playbooks";

describe("personalization questions", () => {
  it("sizes businesses by industry", () => {
    expect(sizeBandFor("plumbing", 1)).toBe("solo");
    expect(sizeBandFor("plumbing", 2)).toBe("solo");
    expect(sizeBandFor("plumbing", 3)).toBe("small");
    expect(sizeBandFor("plumbing", 25)).toBe("mid");
    expect(sizeBandFor("plumbing", 26)).toBe("large");
    // An auto shop with 3 people is still owner-run; a salon with 9 is a full salon.
    expect(sizeBandFor("auto_repair", 3)).toBe("solo");
    expect(sizeBandFor("salon_appointments", 9)).toBe("mid");
    expect(sizeBandFor("retail_storefront", 40)).toBe("mid");
    expect(sizeBandFor("general", null)).toBeNull();
    expect(sizeBandFor("general", 0)).toBeNull();
    expect(sizeBandLabel("hvac", "small")).toBe("Small crew (3–10 people)");
    expect(sizeBandLabel("professional", "solo")).toBe("Sole practitioner (1–2 people)");
  });

  it("turns research findings into questions to confirm", () => {
    const qs = researchQuestions("plumbing", {
      text: "Family-owned since 1987. 24/7 emergency service across Surrey and Langley. Financing available through Financeit. Reviews: 'left a voicemail and never called back'. Hours Mon-Fri 8am-5pm. Free estimates. We also speak Punjabi. Strata and property management clients.",
      tags: ["paid-lsa", "paid-homestars", "call-list"],
      rating: 4.1,
    });
    const topics = qs.map((x) => x.topic);
    expect(topics).toEqual(expect.arrayContaining(["paid-leads", "missed-calls", "emergency", "financing", "languages", "greeting", "commercial", "complaints"]));
    expect(qs.find((x) => x.topic === "paid-leads")!.question).toContain("Google Local Services ads and HomeStars");
    expect(qs.find((x) => x.topic === "languages")!.question).toContain("Punjabi");
    // Found hours and pricing, so those gaps aren't asked.
    expect(topics).not.toContain("hours");
    expect(topics).not.toContain("price-on-phone");
    expect(qs.every((x) => x.source === "research")).toBe(true);
  });

  it("asks about gaps research left, and nothing when there's no research", () => {
    const gaps = researchQuestions("roofing", { text: "Roofing company with good reviews." }).map((x) => x.topic);
    expect(gaps).toEqual(["hours", "area", "price-on-phone"]);
    expect(researchQuestions("roofing", { text: "" })).toEqual([]);
    // "dent" inside "residential" isn't a body shop.
    expect(specialtyFor("Residential plumbing")).toBe("plumbing");
    expect(specialtyFor("Residential electrical")).toBe("electrical");
    expect(specialtyFor("Paintless dent repair")).toBe("tire_and_body");
  });

  it("puts research first on the phone, then size, then the trade, one per topic", () => {
    const plan = personalizationPlan({ industry: "HVAC", employees: 6, research: { text: "24/7 emergency furnace repair. Financing available. Hours 8am-6pm. Diagnostic fee $129. Serving the Fraser Valley." } });
    expect(plan.specialty).toBe("hvac");
    expect(plan.bandLabel).toBe("Small crew (3–10 people)");
    expect(plan.phone).toHaveLength(MAX_PHONE_QUESTIONS);
    expect(plan.phone[0]).toMatch(/emergency or after-hours/);
    expect(plan.phone[1]).toMatch(/financing/);
    expect(plan.phone[2]).toMatch(/dispatches the crew/);
    const topics = plan.questions.map((x) => x.topic);
    expect(new Set(topics).size).toBe(topics.length);
    expect(plan.questions.filter((x) => x.source === "industry").length).toBeGreaterThan(3);
  });

  it("asks for team size when it isn't known", () => {
    const plan = personalizationPlan({ industry: "Auto repair" });
    expect(plan.band).toBeNull();
    expect(plan.phone[0]).toMatch(/How many people work/);
  });
});
