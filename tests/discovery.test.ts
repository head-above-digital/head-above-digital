import { personalizationPlan } from "@/lib/personalization-rules";
import { describe, expect, it } from "vitest";
import { answersToKnowledge, cleanQuestions, MAX_DISCOVERY_QUESTIONS, parseAnswers, pickDiscoveryQuestions, SPECIALTY_QUESTIONS, tradeFor } from "@/lib/discovery-rules";
import { buildReceptionistPrompt } from "@/lib/rag";

describe("personalization questions", () => {
  it("picks the trade set from the industry or the caller's description", () => {
    expect(tradeFor("Auto Repair")).toBe("mechanics");
    expect(tradeFor("Tire and brake shop")).toBe("mechanics");
    expect(tradeFor("Plumbing & Heating")).toBe("contractors");
    expect(tradeFor("Hair salon")).toBe("retail");
    expect(tradeFor("Accounting")).toBe("professionals");
    expect(tradeFor("Dog grooming")).toBe("general");
    expect(tradeFor(null)).toBe("general");
  });

  it("uses research's questions when the account has them, else the trade set", () => {
    const researched = pickDiscoveryQuestions({ discoveryQuestions: JSON.stringify(["Do you service Subarus", "Do you service Subarus?", "Do you offer a shuttle in Langley?"]), industry: "Auto repair" });
    expect(researched.source).toBe("research");
    expect(researched.questions).toEqual(["Do you service Subarus?", "Do you offer a shuttle in Langley?"]);
    const fallback = pickDiscoveryQuestions({ discoveryQuestions: "", industry: null }, "roofing");
    expect(fallback).toMatchObject({ source: "trade", trade: "contractors" });
    expect(fallback.questions).toEqual(personalizationPlan({ industry: "roofing" }).phone);
    expect(fallback.questions[0]).toMatch(/How many people work/);
    expect(fallback.questions.slice(1)).toEqual(personalizationPlan({ industry: "roofing" }).questions.filter((x) => x.source === "industry").slice(0, 4).map((x) => x.question));
    // Team size changes the questions: a solo electrician vs a 20-person company.
    const solo = pickDiscoveryQuestions({ discoveryQuestions: "", industry: "Electrical", employees: 1 }).questions;
    const big = pickDiscoveryQuestions({ discoveryQuestions: "", industry: "Electrical", employees: 20 }).questions;
    expect(solo[0]).toMatch(/on a job and can't pick up/);
    expect(big[0]).toMatch(/service, estimates, billing, warranty/);
    expect(pickDiscoveryQuestions({ discoveryQuestions: "", industry: "Hair salon", employees: 2 }).questions.join(" ")).toMatch(/with a client/);
    expect(pickDiscoveryQuestions(null).questions).toHaveLength(MAX_DISCOVERY_QUESTIONS);
    expect(pickDiscoveryQuestions({ discoveryQuestions: "not json", industry: "retail" }).source).toBe("trade");
  });

  it("caps and cleans research questions", () => {
    expect(cleanQuestions(["a", 7, ...Array.from({ length: 8 }, (_, i) => `Question number ${i}`)])).toHaveLength(MAX_DISCOVERY_QUESTIONS);
    expect(cleanQuestions("nope")).toEqual([]);
  });

  it("parses the agent's answers and drops skipped ones", () => {
    const answers = parseAnswers([
      "- Do you work on diesels? Yes, light-duty diesel only",
      "Which areas do you cover: Langley and Surrey",
      "Q: Do you offer loaners?",
      "A: Two loaner cars, book ahead",
      "Do you do financing? skipped",
      "What's your warranty? N/A",
    ].join("\n"));
    expect(answers).toEqual([
      { question: "Do you work on diesels?", answer: "Yes, light-duty diesel only" },
      { question: "Which areas do you cover", answer: "Langley and Surrey" },
      { question: "Do you offer loaners?", answer: "Two loaner cars, book ahead" },
    ]);
    expect(parseAnswers("")).toEqual([]);
  });

  it("builds one knowledge entry from the answers", () => {
    const kb = answersToKnowledge([{ question: "Do you work on diesels?", answer: "Light-duty only" }], "Sam", new Date("2026-11-04T18:00:00Z"));
    expect(kb.title).toBe("From the owner (call on 2026-11-04)");
    expect(kb.content).toContain("What Sam told us");
    expect(kb.content).toContain("Q: Do you work on diesels?\nA: Light-duty only");
  });
});

describe("company receptionist prompt", () => {
  const base = { name: "Ava", businessName: "Head Above Digital", greeting: "", persona: "Friendly", timezone: "America/Vancouver", businessHours: "", escalationRules: "", extraInstructions: "" };

  it("only sells demos on the company's own line", () => {
    expect(buildReceptionistPrompt(base)).not.toContain("get_personalization_questions");
    const own = buildReceptionistPrompt({ ...base, bookingAddsToCrm: true, bookingEnabled: true });
    expect(own).toContain("Your main goal: Book a free demo");
    expect(own).toContain("up to five quick questions");
    expect(own).toContain("save_personalization_answers");
    expect(own).toContain("take_client_message");
    expect(own).toContain("Book it with the booking tools.");
    expect(buildReceptionistPrompt({ ...base, bookingAddsToCrm: true })).toContain("Collect two preferred times for the demo");
  });
});

describe("website currency", () => {
  it("shows Canadian dollars first, with both price lists labelled", async () => {
    const { DEFAULT_CURRENCY, formatMoney, PRICES, PRICE_LABEL } = await import("@/lib/site-content");
    expect(DEFAULT_CURRENCY).toBe("CAD");
    expect(PRICE_LABEL).toBe(`CA$${PRICES.CAD.monthly}/month (US$${PRICES.USD.monthly})`);
    expect(PRICES.CAD).toMatchObject({ monthly: 139, blockPrice: 25 });
    expect(PRICES.USD).toMatchObject({ monthly: 109, blockPrice: 19 });
    expect(formatMoney("USD", 3600)).toBe("US$3,600");
    expect(formatMoney("CAD", 139)).toBe("CA$139");
  });
});

describe("company receptionist playbook", async () => {
  const { DEFAULT_PLAYBOOK, housePlaybookSection, parsePlaybook, parseObjections } = await import("@/lib/house-playbook-rules");
  it("parses saved settings with safe defaults", () => {
    expect(parsePlaybook("not json")).toEqual(DEFAULT_PLAYBOOK);
    const p = parsePlaybook(JSON.stringify({ personalizeMax: 9, mainGoal: "", personalize: false, pitch: "We answer calls." }));
    expect(p.personalizeMax).toBe(5);
    expect(p.mainGoal).toBe(DEFAULT_PLAYBOOK.mainGoal);
    expect(p.personalize).toBe(false);
    expect(p.pitch).toBe("We answer calls.");
  });
  it("puts goals, questions, objections and limits into the instructions", () => {
    const p = { ...DEFAULT_PLAYBOOK, qualifyQuestions: "How many trucks do you run?", objections: "Too pricey => Compare it with one missed job.\nbad line", personalizeMax: 3, neverSay: "Never mention competitors." };
    const s = housePlaybookSection(p, { bookingEnabled: true });
    expect(s).toContain("How many trucks do you run?");
    expect(s).toContain('"Too pricey": Compare it with one missed job.');
    expect(s).not.toContain("bad line");
    expect(s).toContain("Ask at most 3");
    expect(s).toContain("- mention competitors.");
    expect(s).toContain("keypad_entry");
    expect(parseObjections("a => b => c")).toEqual([{ objection: "a", answer: "b => c" }]);
  });
  it("skips personalisation when it's switched off", () => {
    const s = housePlaybookSection({ ...DEFAULT_PLAYBOOK, personalize: false }, { bookingEnabled: false });
    expect(s).not.toContain("get_personalization_questions");
    expect(s).toContain("Collect two preferred times");
  });
});
