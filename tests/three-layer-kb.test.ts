import { describe, expect, it } from "vitest";
import { DEMO_RESEARCH_TAG, profileToKnowledge, profileToSettings, type DemoProfile } from "@/lib/demo-research-rules";
import { buildReceptionistPrompt, compileLayer2OperationalSummary } from "@/lib/rag";
import { buildFollowupPrompt } from "@/lib/followup-rules";
import { spokenResponseRules } from "@/lib/response-rules";
import { looksLikeInstructions } from "@/lib/safety-rules";
import { layer1KnowledgeFor, SPECIALTY_KEYS, specialtyFor, specialtyPromptRules } from "@/lib/trade-playbooks";

const pricePattern = /\$\s?\d|\d+\s?(dollars|bucks)/i;

const baseReceptionist = {
  name: "Ava",
  businessName: "Pacific Trade Co",
  greeting: "",
  persona: "Warm and practical.",
  timezone: "America/Vancouver",
  businessHours: "Mon-Fri 08:00-17:00",
  escalationRules: "",
  extraInstructions: "",
};

const demoProfile: DemoProfile = {
  match: "confirmed",
  business: {
    name: "Harbour Electrical",
    description: "Licensed residential and commercial electricians in Victoria.",
    trade: "electrical contracting",
    phone: "250-555-0144",
    email: null,
    address: "100 Gorge Rd E, Victoria",
    yearsInBusiness: "15 years",
    licensing: "Licensed & bonded",
    website: "https://harbourelectrical.example",
    logoUrl: null,
    brandColor: null,
    ownerName: "Sam",
  },
  serviceArea: "Greater Victoria",
  services: [{ name: "Panel upgrades", description: "100A to 200A service upgrades.", price: null, priceSource: "none" }],
  hours: "Mon-Fri 8-5",
  holidayHours: null,
  afterHours: "24/7 urgent dispatch",
  booking: "Call for an estimate visit",
  bookingUrl: null,
  policies: [],
  staff: [],
  faqs: [],
  differentiators: [],
  tone: "clear, practical",
  reviews: { rating: null, praise: [], complaints: [], callerQuestions: [] },
  competitors: [],
  assumed: [],
  ownerQuestions: [],
};

describe("Layer-1 trade playbooks", () => {
  it("resolves granular specialties while preserving edge-case boundaries", () => {
    expect(specialtyFor("Electrical contractor")).toBe("electrical");
    expect(specialtyFor("Plumbing & Heating")).toBe("plumbing");
    expect(specialtyFor("HVAC & heat pumps")).toBe("hvac");
    expect(specialtyFor("Roofing & gutters")).toBe("roofing");
    expect(specialtyFor("General contractor / renovations")).toBe("general_contractor");
    expect(specialtyFor("Auto repair")).toBe("auto_repair");
    expect(specialtyFor("Tire and brake shop")).toBe("tire_and_body");
    expect(specialtyFor("Collision body shop")).toBe("tire_and_body");
    expect(specialtyFor("Boutique retail store")).toBe("retail_storefront");
    expect(specialtyFor("Hair salon & barbershop")).toBe("salon_appointments");
    expect(specialtyFor("Mortgage broker")).toBe("professional");
    expect(specialtyFor("Auto insurance broker")).toBe("professional");
    expect(specialtyFor("Professional painting")).toBe("general_contractor");
    expect(specialtyFor("Dog grooming")).toBe("general");
    expect(specialtyFor(null)).toBe("general");
  });

  it("provides safe, descriptive, zero-price Layer-1 starters for every specialty", () => {
    for (const key of SPECIALTY_KEYS) {
      const entries = layer1KnowledgeFor(key);
      expect(entries.length).toBeGreaterThanOrEqual(3);
      for (const item of entries) {
        expect(item.active).toBe(true);
        expect(["FAQ", "POLICY"]).toContain(item.category);
        expect(pricePattern.test(item.content)).toBe(false);
        expect(looksLikeInstructions(`${item.title}\n${item.content}`)).toBe(false);
      }
      expect(specialtyPromptRules(key).trim().length).toBeGreaterThan(40);
    }
  });
});

describe("Layer-2 hot operational summary", () => {
  const sampleItems = [
    { id: "1", category: "HOURS", title: "Shop hours", content: "Mon-Fri 8am-5pm. Closed weekends." },
    { id: "2", category: "LOCATION", title: "Address", content: "123 Main St, free rear parking." },
    { id: "3", category: "PRICING", title: "Pricing", content: "Quotes confirmed after inspection." },
    { id: "4", category: "PRICING", title: "Rates draft", content: "TO FILL IN: Hourly rate", isActive: true },
    { id: "5", category: "HOURS", title: "Old hours", content: "Mon-Sun 24/7", isActive: false },
    { id: "6", category: "FAQ", title: "Shuttle", content: "Wait for RAG search." },
  ];

  it("pins active HOURS, LOCATION, and PRICING while skipping TO FILL IN drafts, inactive rows, and FAQ items", () => {
    const summary = compileLayer2OperationalSummary(sampleItems);
    expect(summary).toContain("Shop hours: Mon-Fri 8am-5pm. Closed weekends.");
    expect(summary).toContain("Address: 123 Main St, free rear parking.");
    expect(summary).toContain("Pricing: Quotes confirmed after inspection.");
    expect(summary).not.toContain("TO FILL IN");
    expect(summary).not.toContain("Old hours");
    expect(summary).not.toContain("Wait for RAG search");
  });

  it("enforces maxChars cleanly", () => {
    const bounded = compileLayer2OperationalSummary(sampleItems, 60);
    expect(bounded).toContain("Shop hours:");
    expect(bounded).not.toContain("Address:");
  });
});

describe("Spoken response rules and trade prompt injection", () => {
  it("enforces voice cadence, anti-slop rules, action-driven intake, and conditional photo-text invites", () => {
    const rules = spokenResponseRules({ canReceivePhotos: true });
    expect(rules).toContain("15 to 30 words");
    expect(rules).toContain("I completely understand");
    expect(rules).toContain("was that fourteen or forty");
    expect(rules).toContain("text a quick photo");
    expect(spokenResponseRules({ canReceivePhotos: false })).not.toContain("text a quick photo");

    const plumbPrompt = buildReceptionistPrompt({
      ...baseReceptionist,
      account: { industry: "Plumbing" },
      lifecycle: "production",
      businessNumber: "+16045550100",
      photoTextsOn: true,
      smsAgentOn: true,
      knowledge: [{ id: "h1", category: "HOURS", title: "Hours", content: "Mon-Fri 8am-5pm" }],
    });
    expect(plumbPrompt).toContain("caller name, best callback number");
    expect(plumbPrompt).toContain("main water shutoff valve");
    expect(plumbPrompt).toContain("Quick-reference facts (Layer 2");
    expect(plumbPrompt).toContain("text a quick photo");

    const retailPrompt = buildReceptionistPrompt({
      ...baseReceptionist,
      account: { industry: "Retail storefront" },
      photoTextsOn: false,
      smsAgentOn: true,
    });
    expect(retailPrompt).toContain("NEVER demand their name or phone number just to answer an FAQ");
    expect(retailPrompt).not.toContain("text a quick photo");

    const tirePrompt = buildReceptionistPrompt({ ...baseReceptionist, industry: "Tire & collision shop" });
    expect(tirePrompt).toContain("wheel-lock key");

    const autoPrompt = buildReceptionistPrompt({ ...baseReceptionist, industry: "Auto repair" });
    expect(autoPrompt).toContain("flashing check-engine light");
  });

  it("omits client trade triage, Layer-2 client facts, and photo invites on the house sales line", () => {
    const house = buildReceptionistPrompt({
      ...baseReceptionist,
      bookingAddsToCrm: true,
      account: { industry: "Plumbing" },
      lifecycle: "production",
      businessNumber: "+16045550100",
      photoTextsOn: true,
      smsAgentOn: true,
      knowledge: [{ id: "h1", category: "HOURS", title: "Hours", content: "Mon-Fri 9-5" }],
    });
    expect(house).not.toContain("main water shutoff valve");
    expect(house).not.toContain("Quick-reference facts (Layer 2");
    expect(house).not.toContain("text a quick photo");
    expect(house).toContain("15 to 30 words");
  });

  it("injects spoken cadence rules into follow-up prompts", () => {
    const fu = buildFollowupPrompt({
      name: "Ava",
      businessName: "Harbour Electrical",
      persona: "Warm",
      timezone: "America/Vancouver",
      businessHours: "Mon-Fri 8-5",
      followupGoal: "",
      followupQuestions: "",
      followupGuardrails: "",
      extraInstructions: "",
    });
    expect(fu).toContain("15 to 30 words");
    expect(fu).not.toContain("text a quick photo");
  });
});

describe("Demo research Layer-1 enrichment", () => {
  it("appends tagged Layer-1 trade entries and specialty escalation rules", () => {
    const kb = profileToKnowledge(demoProfile);
    const layer1Entries = kb.filter((k) => k.tags === `${DEMO_RESEARCH_TAG},layer1-playbook`);
    expect(layer1Entries.length).toBeGreaterThanOrEqual(3);
    expect(kb.every((k) => k.tags.includes(DEMO_RESEARCH_TAG))).toBe(true);
    for (const entry of layer1Entries) {
      expect(pricePattern.test(entry.content)).toBe(false);
    }

    const settings = profileToSettings(demoProfile, { agentName: "Ava" });
    expect(settings.escalationRules).toContain("sparking");
  });
});
