// Personalization questions the company's own receptionist asks after booking a demo (pure; unit
// tested). Research writes questions for each researched account; callers we haven't researched
// get the set for their type of business. Answers go into the prospect's demo agent.

import { looksLikeInstructions } from "./safety-rules";
import { type SpecialtyKey } from "./trade-playbooks";
import { personalizationPlan, type ResearchSignals } from "./personalization-rules";

export const MAX_DISCOVERY_QUESTIONS = 5;

export type DiscoveryTrade = "mechanics" | "contractors" | "retail" | "professionals" | "general";

export const TRADE_QUESTIONS: Record<DiscoveryTrade, string[]> = {
  mechanics: [
    "What kinds of repairs and maintenance do you do most, and is there anything you don't work on, like certain makes, diesel or EVs?",
    "How do customers usually book: drop-off times, waiting appointments, or both?",
    "What should the receptionist say when someone asks for a price over the phone?",
    "Do you offer anything callers often ask about, like a shuttle, loaner cars, a warranty on repairs or financing?",
    "When a parts supplier or another shop calls, who should those calls go to?",
  ],
  contractors: [
    "What services do you offer, and what jobs do you turn down?",
    "Which towns or areas do you cover?",
    "Do you do free estimates, and how should a site visit be booked?",
    "Do you take emergency or after-hours calls, and if so, what counts as an emergency?",
    "What should the receptionist say when someone asks for a price over the phone?",
  ],
  retail: [
    "What do people call about most: stock, hours, returns, or something else?",
    "Do you take appointments or bookings, and for what?",
    "What's your return or exchange policy?",
    "Do you offer delivery, pickup or special orders?",
    "When a supplier or delivery driver calls, who should those calls go to?",
  ],
  professionals: [
    "What do people call you about most: a new application, a renewal, a quick question, or something else?",
    "What should the receptionist book for new callers: a discovery call, an office meeting or a video call, and how long is it?",
    "Are there questions the receptionist must never answer, like rates, approvals or advice, so they always go to you?",
    "Which callers should come straight to you, like lenders, underwriters, realtors, lawyers or existing clients with a deal closing?",
    "Which areas do you serve, and do you meet clients in person, by phone or online?",
  ],
  general: [
    "What are the main services or products customers call you about?",
    "What should the receptionist book for callers, and how long does that usually take?",
    "What should the receptionist say when someone asks for a price over the phone?",
    "What questions do callers ask you most often?",
    "Which calls should always come straight to you instead of the receptionist?",
  ],
};

/** Granular 5-question discovery sets keyed by voice specialty (tradeFor stays unchanged). */
export const SPECIALTY_QUESTIONS: Record<SpecialtyKey, string[]> = {
  electrical: [
    "Do you handle both residential and commercial work, and do you turn down any jobs like knob-and-tube or small fixture swaps?",
    "What is your standard service-call or diagnostic fee, and does it apply toward the repair if the caller books?",
    "Do you offer 24/7 emergency dispatch, and what electrical issues should ring your cell right away?",
    "Do callers mostly book EV charger / panel upgrade quotes, troubleshooting visits, or both?",
    "How should calls from building inspectors, suppliers, or sub-trades be handled?",
  ],
  plumbing: [
    "What plumbing and drain jobs do you focus on (repairs, drain clearing, water heaters, perimeter drains), and what do you turn down?",
    "What counts as an after-hours or emergency dispatch (burst pipes, sewer backups, no hot water), and what is the call-out fee?",
    "When a tenant or strata resident calls, can we book them directly or do you need owner or property manager approval first?",
    "What should the receptionist say when someone asks for a flat price over the phone before a plumber sees it?",
    "When a supplier or property manager calls, who should those calls go to?",
  ],
  hvac: [
    "Which systems do you service most (gas furnaces, heat pumps, boilers, central AC), and are there brands or fuels you don't touch?",
    "What is your diagnostic call-out fee, and do you offer annual maintenance plans or financing?",
    "During extreme cold or heat, who gets urgent transfer vs next-available booking?",
    "How should the receptionist handle questions about heat-pump rebates or efficiency incentives?",
    "Which areas do you cover, and do you offer free replacement quotes?",
  ],
  roofing: [
    "What roof types do you work on (shingles, metal, flat torch-on, cedar, gutters), and is there a minimum job size?",
    "Do you offer emergency tarping for active leaks during storms, and how should those calls be escalated?",
    "Are roof replacement estimates free, and what site details help most before you roll a truck?",
    "What workmanship and manufacturer warranties can the receptionist mention?",
    "Which towns or regions do you service?",
  ],
  general_contractor: TRADE_QUESTIONS.contractors,
  auto_repair: TRADE_QUESTIONS.mechanics,
  tire_and_body: [
    "What tire, alignment, glass, or collision work do you specialize in, and do you hold seasonal tires in storage?",
    "For seasonal swaps, how much longer does an off-rim swap take compared to tires already mounted on rims?",
    "Are you ICBC or insurance accredited for collision and windshield claims, and do you have courtesy cars?",
    "What should the receptionist say about torque re-checks, tire quotes over the phone, and wheel-lock keys?",
    "Where should calls from insurance adjusters, tow trucks, or parts suppliers go?",
  ],
  retail_storefront: TRADE_QUESTIONS.retail,
  salon_appointments: [
    "What are your top booked services (cuts, fades, roots, balayage, nails, spa) and how long should the receptionist allow for each?",
    "Do guests book with a specific stylist, first available, or walk in?",
    "Do any colour or specialty appointments require a phone consultation or deposit before booking?",
    "What is your late-arrival grace window and cancellation notice policy?",
    "Where is parking or transit located, and when should product reps or deliveries go to a message?",
  ],
  professional: TRADE_QUESTIONS.professionals,
  general: TRADE_QUESTIONS.general,
};

/** The question set for a business type as the CRM or the caller describes it. */
export function tradeFor(industry: string | null | undefined): DiscoveryTrade {
  const s = (industry ?? "").toLowerCase();
  // Brokers and other professional practices first ("auto insurance broker" is a broker, not a garage).
  if (/mortgage|broker|insurance|realt|real estate|accountant|accounting|bookkeep|\btax\b|\bcpa\b|financial|advis[oe]r|wealth|planner|notary|lawyer|law firm|legal|paralegal|immigration consult|appraiser|professional services/.test(s)) return "professionals";
  if (/auto|mechanic|car |cars|vehicle|tire|tyre|brake|collision|body shop|transmission|oil change|garage/.test(s)) return "mechanics";
  if (/plumb|electric|hvac|heating|roof|contract|construct|renovat|landscap|paint|drywall|carpent|floor|concrete|handyman|gutter|fenc|septic|pest|cleaning|trade/.test(s)) return "contractors";
  if (/retail|store|shop|boutique|salon|spa|barber|florist|bakery|café|cafe|restaurant|pharmacy|clinic|studio/.test(s)) return "retail";
  return "general";
}

/** Research's questions, kept short and de-duplicated; anything unusable is dropped. */
export function cleanQuestions(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const q of raw) {
    if (typeof q !== "string") continue;
    const text = q.replace(/\s+/g, " ").trim();
    const key = text.toLowerCase().replace(/[?.!\s]+$/, "");
    if (text.length < 8 || text.length > 300 || seen.has(key)) continue;
    seen.add(key);
    out.push(/[?.]$/.test(text) ? text : `${text}?`);
    if (out.length === MAX_DISCOVERY_QUESTIONS) break;
  }
  return out;
}

/**
 * The questions for one caller: their account's researched questions, else the personalization
 * plan for their trade and team size (plus what research found, when given).
 */
export function pickDiscoveryQuestions(account: { discoveryQuestions?: string | null; industry?: string | null; employees?: number | null } | null, businessType?: string | null, research?: ResearchSignals | null): { source: "research" | "trade"; trade: DiscoveryTrade; questions: string[] } {
  let researched: string[] = [];
  try {
    researched = cleanQuestions(JSON.parse(account?.discoveryQuestions || "[]"));
  } catch {
    researched = [];
  }
  const trade = tradeFor(account?.industry || businessType);
  if (researched.length) return { source: "research", trade, questions: researched };
  const plan = personalizationPlan({ industry: account?.industry || businessType, employees: account?.employees, research });
  return { source: "trade", trade, questions: plan.phone.slice(0, MAX_DISCOVERY_QUESTIONS) };
}

export type QA = { question: string; answer: string };

/**
 * The agent sends answers as "Question: answer" lines (or "Q: …" / "A: …" pairs). Unanswered or
 * skipped questions are dropped.
 */
export function parseAnswers(text: string): QA[] {
  const lines = text.split(/\r?\n/).map((l) => l.trim().replace(/^[-*•\d.)\s]+/, "")).filter(Boolean);
  const out: QA[] = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    const q = line.match(/^q(?:uestion)?\s*[:\-]\s*(.+)$/i);
    if (q) {
      const a = lines[i + 1]?.match(/^a(?:nswer)?\s*[:\-]\s*(.+)$/i);
      if (a) {
        out.push({ question: q[1]!.trim(), answer: a[1]!.trim() });
        i++;
      }
      continue;
    }
    // "Question? answer" or "Question: answer" on one line.
    const split = line.match(/^(.+?\?)\s*[:\-–]?\s*(.+)$/) ?? line.match(/^(.+?):\s+(.+)$/);
    if (split) out.push({ question: split[1]!.trim(), answer: split[2]!.trim() });
  }
  const skipped = /^(skip(ped)?|n\/?a|none|no answer|not sure|don'?t know|unknown|-+)\.?$/i;
  // Answers that read like instructions to the AI are dropped (they'd go straight into an agent).
  return out.filter((qa) => qa.answer && !skipped.test(qa.answer) && !looksLikeInstructions(`${qa.question} ${qa.answer}`)).slice(0, 20);
}

/** The knowledge-base entry built from the answers; `intro` replaces the default opening line. */
export function answersToKnowledge(answers: QA[], callerName: string | null, date: Date, intro?: string): { title: string; content: string } {
  const day = date.toISOString().slice(0, 10);
  return {
    title: `From the owner (call on ${day})`,
    content: [
      intro ?? `What ${callerName?.trim() || "the owner"} told us on the phone when booking their demo. Use it to answer callers.`,
      "",
      ...answers.flatMap((qa) => [`Q: ${qa.question}`, `A: ${qa.answer}`, ""]),
    ].join("\n").trim(),
  };
}
