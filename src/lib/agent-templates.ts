// Starting templates for new agents (pure; unit tested). Every agent the app creates (CRM
// "+ Receptionist", demo agents from every path, follow-up agents) starts from one, so the
// best-practice setup is always there: a greeting, a persona,
// escalation rules, booking defaults, customer texts and check-ins, and starter knowledge.
// Safety rules aren't here: they're generated into every prompt on sync (safety-rules.ts) and
// can't be edited per agent.

import { layer1KnowledgeFor, specialtyFor, type SpecialtyKey } from "./trade-playbooks";
import { tradeFor } from "./discovery-rules";

export type TemplateKey =
  | "electrical"
  | "plumbing"
  | "hvac"
  | "roofing"
  | "contractor"
  | "auto_repair"
  | "tire_and_body"
  | "retail"
  | "salon"
  | "professional"
  | "general"
  | "followup";

type KbStarter = { category: string; title: string; content: string; active: boolean };

function dedupeStarters(items: KbStarter[]): KbStarter[] {
  const seen = new Set<string>();
  return items.filter((item) => {
    const key = item.title.trim().toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export type AgentTemplate = {
  key: TemplateKey;
  label: string;
  settings: {
    persona: string;
    greeting: (o: { businessName: string; name: string }) => string;
    escalationRules: string;
    bookingTitle: string;
    bookingSlotMinutes: number;
    bookingHours: string;
    bookingMinNoticeHours: number;
    bookingDaysAhead: number;
    bookingQuestions: string;
    followUpOn: string;
    followUpChannel: string;
    leadAlertOn: string;
    rescueTextsOn: boolean;
    smsAgentOn: boolean;
    remindersOn: boolean;
    checkinsOn: boolean;
    checkinThreshold: number;
  };
  knowledge: KbStarter[];
};

const greet = (o: { businessName: string; name: string }, ask = "How can I help you today?") =>
  `Thanks for calling ${o.businessName}, this is ${o.name}. ${ask}`;

/** Facts that are true for every client on our platform, so every agent knows them from day one. */
const PLATFORM_FACTS: KbStarter[] = [
  { category: "POLICY", title: "Payment details over the phone", content: "We never take credit card, banking or other payment details over the phone or by text. The team handles payment directly and securely.", active: true },
  { category: "POLICY", title: "Call recording", content: "Calls aren't recorded. We keep a written transcript and summary of the call so the team can follow up, not the audio, and voicemail audio is deleted once it's transcribed.", active: true },
  { category: "POLICY", title: "Emergencies", content: "If anyone is in danger (fire, a gas smell, carbon monoxide, an injury or a medical emergency), call 911 right away.", active: true },
];

/** Entries the team fills in for each client: switched off until they're written. */
const fillIn = (category: string, title: string, hint: string): KbStarter => ({ category, title, content: `TO FILL IN: ${hint}`, active: false });

const COMMON_FILL_INS: KbStarter[] = [
  fillIn("HOURS", "Business hours", "Opening hours for each day, and holiday closures."),
  fillIn("LOCATION", "Address and service area", "Street address, parking, and the areas the business serves."),
  fillIn("PRICING", "Pricing", "Prices the receptionist may quote, or 'we quote after seeing the job'."),
];

export const AGENT_TEMPLATES: Record<TemplateKey, AgentTemplate> = {
  electrical: {
    key: "electrical",
    label: "Electrical contractor",
    settings: {
      persona: "Warm, clear and calm, like a seasoned electrical dispatcher. Plain words, one question at a time.",
      greeting: (o) => greet(o),
      escalationRules: "If there is sparking, arcing, smoke, a burning smell, or an injury, tell them to stay clear and call 911 if there is fire or smoke, then transfer or take an urgent dispatch message. Downed street lines belong to the power utility; suppliers and inspectors get a message for the owner.",
      bookingTitle: "Electrical service / estimate",
      bookingSlotMinutes: 60,
      bookingHours: "Mon-Fri 08:00-17:00",
      bookingMinNoticeHours: 4,
      bookingDaysAhead: 21,
      bookingQuestions: "What's the electrical issue or project, and is everything currently safe?\nWhat's the address of the property?",
      followUpOn: "bookings",
      followUpChannel: "sms",
      leadAlertOn: "messages",
      rescueTextsOn: true,
      smsAgentOn: true,
      remindersOn: true,
      checkinsOn: true,
      checkinThreshold: 3,
    },
    knowledge: dedupeStarters([
      ...PLATFORM_FACTS,
      ...layer1KnowledgeFor("electrical"),
      ...COMMON_FILL_INS,
      fillIn("SERVICE", "Electrical services offered", "Panel upgrades, EV chargers, troubleshooting, renovations, commercial work, and jobs turned down."),
      fillIn("POLICY", "Call-out fees, permits and after-hours", "Service-call or diagnostic fee, electrical permits, free-estimate boundaries, and emergency after-hours rates."),
      fillIn("POLICY", "Licences, insurance and warranty", "Electrical contractor licence, liability insurance, WorkSafe/WCB coverage, and workmanship warranty."),
    ]),
  },
  plumbing: {
    key: "plumbing",
    label: "Plumbing & drain",
    settings: {
      persona: "Calm, practical and reassuring, like an experienced plumbing dispatcher. Plain words, one question at a time.",
      greeting: (o) => greet(o),
      escalationRules: "If they smell gas, tell them to leave right away and call 911 or the gas utility from outside. Active flooding, burst pipes, or backed-up sewage are urgent—offer to transfer or take an immediate dispatch message. Tenants need owner or property manager authorization for billing.",
      bookingTitle: "Plumbing service visit",
      bookingSlotMinutes: 60,
      bookingHours: "Mon-Fri 08:00-17:00",
      bookingMinNoticeHours: 2,
      bookingDaysAhead: 21,
      bookingQuestions: "What's the plumbing or drain issue, and is water actively leaking right now?\nWhat's the address of the property?",
      followUpOn: "bookings",
      followUpChannel: "sms",
      leadAlertOn: "messages",
      rescueTextsOn: true,
      smsAgentOn: true,
      remindersOn: true,
      checkinsOn: true,
      checkinThreshold: 3,
    },
    knowledge: dedupeStarters([
      ...PLATFORM_FACTS,
      ...layer1KnowledgeFor("plumbing"),
      ...COMMON_FILL_INS,
      fillIn("SERVICE", "Plumbing and drain services", "Leaks, drain clearing, hydro-jetting, hot water tanks, tankless units, perimeter drains, and jobs not taken."),
      fillIn("POLICY", "Call-out fee and emergency dispatch", "Dispatch or diagnostic fee, after-hours rates, and separate charges for camera inspections or hydro-jetting."),
      fillIn("POLICY", "Warranty and strata / tenant work", "Workmanship warranty and authorization rules for tenants, landlords, and strata buildings."),
    ]),
  },
  hvac: {
    key: "hvac",
    label: "HVAC / heating & cooling",
    settings: {
      persona: "Calm, knowledgeable and clear, like a seasoned HVAC service coordinator. Plain words, one question at a time.",
      greeting: (o) => greet(o),
      escalationRules: "If a carbon monoxide alarm is sounding or anyone smells rotten-egg gas, tell them to leave right away and call 911 or the gas utility from outside. No heat in cold weather (especially for seniors or infants) or critical cooling failure is urgent—offer to transfer or take an immediate dispatch message.",
      bookingTitle: "HVAC service / quote",
      bookingSlotMinutes: 60,
      bookingHours: "Mon-Fri 08:00-17:00",
      bookingMinNoticeHours: 2,
      bookingDaysAhead: 21,
      bookingQuestions: "Is this for a furnace, heat pump, boiler or air conditioner, and what is it doing?\nWhat's the property address?",
      followUpOn: "bookings",
      followUpChannel: "sms",
      leadAlertOn: "messages",
      rescueTextsOn: true,
      smsAgentOn: true,
      remindersOn: true,
      checkinsOn: true,
      checkinThreshold: 3,
    },
    knowledge: dedupeStarters([
      ...PLATFORM_FACTS,
      ...layer1KnowledgeFor("hvac"),
      ...COMMON_FILL_INS,
      fillIn("SERVICE", "Heating and cooling systems serviced", "Furnaces, heat pumps, air conditioners, boilers, ductwork, brands serviced, and systems not worked on."),
      fillIn("POLICY", "Diagnostic fees and maintenance plans", "Diagnostic call-out fee, whether it applies toward repair, and annual tune-up or maintenance plans."),
      fillIn("POLICY", "Rebates, financing and warranties", "Financing options, parts and labour warranties, and how rebate eligibility is assessed during an in-home quote."),
    ]),
  },
  roofing: {
    key: "roofing",
    label: "Roofing & exteriors",
    settings: {
      persona: "Steady, helpful and practical, like an experienced roofing office coordinator. Plain words, one question at a time.",
      greeting: (o) => greet(o),
      escalationRules: "Active interior leaks or storm damage with water entering now are urgent—offer to transfer or take a priority message for tarping. Suppliers, crews, and inspectors get a direct message for the project manager.",
      bookingTitle: "Roof inspection / estimate",
      bookingSlotMinutes: 60,
      bookingHours: "Mon-Fri 08:00-17:00",
      bookingMinNoticeHours: 4,
      bookingDaysAhead: 21,
      bookingQuestions: "Is there an active leak right now or are you looking for an estimate, and what roof material is it?\nWhat's the address of the property?",
      followUpOn: "bookings",
      followUpChannel: "sms",
      leadAlertOn: "messages",
      rescueTextsOn: true,
      smsAgentOn: true,
      remindersOn: true,
      checkinsOn: true,
      checkinThreshold: 3,
    },
    knowledge: dedupeStarters([
      ...PLATFORM_FACTS,
      ...layer1KnowledgeFor("roofing"),
      ...COMMON_FILL_INS,
      fillIn("SERVICE", "Roofing and exterior services", "Shingle, metal, cedar, flat torch-on roofs, leak repairs, gutters, skylights, and minimum job sizes."),
      fillIn("POLICY", "Estimates and emergency tarping", "Whether roof estimates are free, how storm tarping works, and safety limits in high wind or rain."),
      fillIn("POLICY", "Warranty and WCB / insurance", "Workmanship warranty, manufacturer material warranties, liability insurance, and WCB coverage."),
    ]),
  },
  auto_repair: {
    key: "auto_repair",
    label: "Auto repair / mechanic",
    settings: {
      persona: "Friendly, practical and quick, like an experienced service advisor. Plain words, no jargon, one question at a time.",
      greeting: (o) => greet(o),
      escalationRules: "If a caller is stranded, unsafe to drive, upset, or asks for a person, offer to transfer or take an urgent message. Parts suppliers and other shops go to the parts desk or a message for the owner.",
      bookingTitle: "Vehicle drop-off",
      bookingSlotMinutes: 30,
      bookingHours: "Mon-Fri 08:00-17:00",
      bookingMinNoticeHours: 2,
      bookingDaysAhead: 14,
      bookingQuestions: "What's the year, make and model of the vehicle?\nWhat's it doing, or what service do you need?",
      followUpOn: "bookings",
      followUpChannel: "sms",
      leadAlertOn: "messages",
      rescueTextsOn: true,
      smsAgentOn: true,
      remindersOn: true,
      checkinsOn: true,
      checkinThreshold: 3,
    },
    knowledge: dedupeStarters([
      ...PLATFORM_FACTS,
      ...layer1KnowledgeFor("auto_repair"),
      ...COMMON_FILL_INS,
      fillIn("SERVICE", "Services and vehicles", "Repairs and maintenance offered, and anything not worked on (makes, diesel, EVs)."),
      fillIn("FAQ", "Shuttle, loaners and waiting", "Courtesy car, shuttle or waiting area, and drop-off/key procedure."),
      fillIn("POLICY", "Warranty and diagnostics", "Warranty on parts and labour; diagnostic fee and whether it applies to the repair."),
    ]),
  },
  tire_and_body: {
    key: "tire_and_body",
    label: "Tires, wheels & collision body",
    settings: {
      persona: "Friendly, sharp and organized, like an experienced tire and collision service writer. Plain words, one question at a time.",
      greeting: (o) => greet(o),
      escalationRules: "If a driver was just in a collision, is stranded, unsafe to drive, upset, or asks for a person, offer to transfer or take an urgent message. Insurance adjusters, tow drivers, and parts vendors go to the shop desk or an urgent message.",
      bookingTitle: "Shop appointment / estimate",
      bookingSlotMinutes: 30,
      bookingHours: "Mon-Fri 08:00-17:00",
      bookingMinNoticeHours: 2,
      bookingDaysAhead: 21,
      bookingQuestions: "What's the year, make and model of the vehicle?\nAre you calling about tires/wheels (including size or on/off rims) or body/glass damage?",
      followUpOn: "bookings",
      followUpChannel: "sms",
      leadAlertOn: "messages",
      rescueTextsOn: true,
      smsAgentOn: true,
      remindersOn: true,
      checkinsOn: true,
      checkinThreshold: 3,
    },
    knowledge: dedupeStarters([
      ...PLATFORM_FACTS,
      ...layer1KnowledgeFor("tire_and_body"),
      ...COMMON_FILL_INS,
      fillIn("SERVICE", "Tires, alignments and collision services", "Seasonal changeovers, tire brands and sizes stocked, wheel alignments, auto glass, paintless dent repair, and collision work."),
      fillIn("FAQ", "Tire storage, on-rim swaps and loaners", "Seasonal tire storage fees, turnaround for on-rim versus loose swaps, courtesy cars, and insurance accreditation."),
      fillIn("POLICY", "Wheel torque re-checks and warranty", "Lug-nut torque re-check timing, road-hazard coverage, and body/paint workmanship warranty."),
    ]),
  },
  contractor: {
    key: "contractor",
    label: "General contractor / home services",
    settings: {
      persona: "Warm, clear and efficient, like a seasoned dispatcher. Plain words, one question at a time.",
      greeting: (o) => greet(o),
      escalationRules: "If it's an emergency (flooding, no heat in winter, sparking, a gas smell, anything unsafe), or the caller is upset or asks for a person, offer to transfer or take an urgent message. Suppliers, inspectors, and sub-trades get a message for the owner.",
      bookingTitle: "Estimate visit",
      bookingSlotMinutes: 60,
      bookingHours: "Mon-Fri 08:00-17:00",
      bookingMinNoticeHours: 4,
      bookingDaysAhead: 21,
      bookingQuestions: "What's the job, roughly?\nWhat's the address of the property?",
      followUpOn: "bookings",
      followUpChannel: "sms",
      leadAlertOn: "messages",
      rescueTextsOn: true,
      smsAgentOn: true,
      remindersOn: true,
      checkinsOn: true,
      checkinThreshold: 3,
    },
    knowledge: dedupeStarters([
      ...PLATFORM_FACTS,
      ...layer1KnowledgeFor("general_contractor"),
      ...COMMON_FILL_INS,
      fillIn("SERVICE", "Services offered", "The work done, and jobs turned down."),
      fillIn("POLICY", "Estimates and emergencies", "Whether estimates are free; emergency or after-hours service and any extra charge."),
      fillIn("POLICY", "Licences, insurance and warranty", "Licensing, insurance and workmanship warranty, as the owner wants it described."),
    ]),
  },
  retail: {
    key: "retail",
    label: "Retail / storefront",
    settings: {
      persona: "Friendly and upbeat, like a helpful person at the front counter. Answer quick store questions directly without asking for contact info; one question at a time.",
      greeting: (o) => greet(o),
      escalationRules: "If a caller is upset, has a problem with an order, or asks for a person, offer to transfer or take a message. Deliveries and suppliers go to a message for the owner.",
      bookingTitle: "Appointment",
      bookingSlotMinutes: 30,
      bookingHours: "Mon-Sat 10:00-17:00",
      bookingMinNoticeHours: 2,
      bookingDaysAhead: 14,
      bookingQuestions: "What would you like to book?",
      followUpOn: "bookings",
      followUpChannel: "sms",
      leadAlertOn: "messages",
      rescueTextsOn: true,
      smsAgentOn: true,
      remindersOn: true,
      checkinsOn: true,
      checkinThreshold: 3,
    },
    knowledge: dedupeStarters([
      ...PLATFORM_FACTS,
      ...layer1KnowledgeFor("retail_storefront"),
      ...COMMON_FILL_INS,
      fillIn("SERVICE", "What we sell and do", "Main products and services, and what's booked versus walk-in."),
      fillIn("POLICY", "Returns and exchanges", "The return and exchange policy, word for word."),
      fillIn("FAQ", "Stock, special orders and delivery", "How to check stock, special orders, delivery or pickup."),
    ]),
  },
  salon: {
    key: "salon",
    label: "Hair salon, barber & spa",
    settings: {
      persona: "Warm, welcoming and upbeat, like a polished front-desk coordinator at a busy studio. Answer quick questions right away; one question at a time.",
      greeting: (o) => greet(o),
      escalationRules: "If a guest has an allergy/reaction question, is upset about a service, or asks for a person, offer to transfer or take an urgent message. Product reps and deliveries go to a message for the manager.",
      bookingTitle: "Salon appointment",
      bookingSlotMinutes: 45,
      bookingHours: "Tue-Sat 09:30-18:00",
      bookingMinNoticeHours: 2,
      bookingDaysAhead: 30,
      bookingQuestions: "Which service would you like to book?\nDo you prefer a specific stylist or barber, or first available?",
      followUpOn: "bookings",
      followUpChannel: "sms",
      leadAlertOn: "messages",
      rescueTextsOn: true,
      smsAgentOn: true,
      remindersOn: true,
      checkinsOn: true,
      checkinThreshold: 3,
    },
    knowledge: dedupeStarters([
      ...PLATFORM_FACTS,
      ...layer1KnowledgeFor("salon_appointments"),
      ...COMMON_FILL_INS,
      fillIn("SERVICE", "Services and appointment durations", "Cuts, fades, roots, highlights, balayage, nails, brows/lashes, spa services, and how long each takes."),
      fillIn("FAQ", "Stylists, walk-ins and parking", "Stylist roster, levels, walk-in rules, consultation requirements for colour changes, and parking."),
      fillIn("POLICY", "Cancellation, deposits and late arrivals", "Notice needed to move an appointment, deposits on long colour sessions, and late-arrival window."),
    ]),
  },
  professional: {
    key: "professional",
    label: "Broker / professional practice",
    settings: {
      persona: "Calm, discreet and professional, like an experienced office assistant at a brokerage. Plain words, one question at a time. Never sounds salesy.",
      greeting: (o) => greet(o),
      escalationRules: "Never quote rates, approvals, eligibility, prices or advice: those always go to the broker or advisor. Never ask for a SIN, account numbers, income documents or passwords over the phone. If a deal is closing soon, a lender, underwriter, realtor or lawyer is calling about a file, the caller is upset, or they ask for a person, offer to transfer or take an urgent message.",
      bookingTitle: "Discovery call",
      bookingSlotMinutes: 30,
      bookingHours: "Mon-Fri 09:00-17:00",
      bookingMinNoticeHours: 2,
      bookingDaysAhead: 21,
      bookingQuestions: "What would you like help with, roughly?\nWould you prefer a phone call, a video call, or meeting in person?",
      followUpOn: "bookings",
      followUpChannel: "sms",
      leadAlertOn: "messages",
      rescueTextsOn: true,
      smsAgentOn: true,
      remindersOn: true,
      checkinsOn: true,
      checkinThreshold: 3,
    },
    knowledge: dedupeStarters([
      ...PLATFORM_FACTS,
      { category: "POLICY", title: "Rates, approvals and advice", content: "The receptionist never quotes rates, approvals, eligibility or fees, and never gives financial, legal or tax advice. Those questions are for the broker or advisor, so offer to book a call or take a message.", active: true },
      { category: "POLICY", title: "Personal and financial information", content: "We never take a SIN, account numbers, income or ID documents, or passwords over the phone or by text. The team collects anything like that directly and securely.", active: true },
      ...layer1KnowledgeFor("professional"),
      ...COMMON_FILL_INS.filter((k) => k.category !== "PRICING"),
      fillIn("SERVICE", "Services offered", "What the practice helps with (purchases, renewals, refinances, policies, returns...), and what it doesn't do."),
      fillIn("FAQ", "How a first meeting works", "How long the first call or meeting is, what it covers, whether there's any cost, and what to have ready."),
      fillIn("POLICY", "Partner and urgent calls", "Which lenders, underwriters, realtors or lawyers should be put straight through, and what counts as urgent (a closing date, a subject removal)."),
    ]),
  },
  general: {
    key: "general",
    label: "Other service business",
    settings: {
      persona: "Warm, concise and professional. Plain words, one question at a time.",
      greeting: (o) => greet(o),
      escalationRules: "If the caller is upset, has an urgent problem, or asks for a person, offer to transfer or take an urgent message.",
      bookingTitle: "Appointment",
      bookingSlotMinutes: 30,
      bookingHours: "Mon-Fri 09:00-17:00",
      bookingMinNoticeHours: 2,
      bookingDaysAhead: 14,
      bookingQuestions: "What would you like help with?",
      followUpOn: "bookings",
      followUpChannel: "caller_choice",
      leadAlertOn: "messages",
      rescueTextsOn: true,
      smsAgentOn: true,
      remindersOn: true,
      checkinsOn: true,
      checkinThreshold: 3,
    },
    knowledge: dedupeStarters([
      ...PLATFORM_FACTS,
      ...layer1KnowledgeFor("general"),
      ...COMMON_FILL_INS,
      fillIn("SERVICE", "Services offered", "The main services, and what isn't offered."),
    ]),
  },
  followup: {
    key: "followup",
    label: "Follow-Up Agent (calls website leads)",
    settings: {
      persona: "Warm, upbeat and to the point. Sounds like a helpful person from the office, never pushy.",
      greeting: (o) => greet(o),
      escalationRules: "If the person is upset, asks for a person, or the request is urgent, offer to have the owner call them back right away.",
      bookingTitle: "Appointment",
      bookingSlotMinutes: 30,
      bookingHours: "Mon-Fri 09:00-17:00",
      bookingMinNoticeHours: 2,
      bookingDaysAhead: 14,
      bookingQuestions: "",
      followUpOn: "bookings",
      followUpChannel: "sms",
      leadAlertOn: "leads",
      rescueTextsOn: false,
      smsAgentOn: false,
      remindersOn: true,
      checkinsOn: false,
      checkinThreshold: 3,
    },
    knowledge: [...PLATFORM_FACTS],
  },
};

export const TEMPLATE_KEYS = Object.keys(AGENT_TEMPLATES) as TemplateKey[];

const SPECIALTY_TO_TEMPLATE: Record<SpecialtyKey, Exclude<TemplateKey, "followup">> = {
  electrical: "electrical",
  plumbing: "plumbing",
  hvac: "hvac",
  roofing: "roofing",
  general_contractor: "contractor",
  auto_repair: "auto_repair",
  tire_and_body: "tire_and_body",
  retail_storefront: "retail",
  salon_appointments: "salon",
  professional: "professional",
  general: "general",
};

/** The template for a business from its CRM industry (follow-up agents use their own). */
export function templateFor(industry: string | null | undefined, agentType = "inbound"): AgentTemplate {
  if (agentType === "followup") return AGENT_TEMPLATES.followup;
  const specialty = specialtyFor(industry);
  return AGENT_TEMPLATES[SPECIALTY_TO_TEMPLATE[specialty] ?? (tradeFor(industry) === "professionals" ? "professional" : "general")];
}

/** Settings for a new agent; Canadian businesses get BC statutory holidays switched on. */
export function templateSettings(t: AgentTemplate, o: { businessName: string; name: string; canadian: boolean }) {
  const { greeting, ...rest } = t.settings;
  return { ...rest, greeting: greeting({ businessName: o.businessName, name: o.name }), bookingHolidays: o.canadian ? "CA-BC" : "" };
}

/**
 * Applying a template to an existing agent fills only what's still blank or at the factory
 * default, so nothing the team or client set is overwritten. Returns just the fields to change.
 */
const FACTORY: Record<string, unknown> = { persona: "Warm, concise, professional.", greeting: "", escalationRules: "", bookingTitle: "Discovery call", bookingQuestions: "", followUpOn: "", leadAlertOn: "" };

export function templateGaps(current: Record<string, unknown>, t: AgentTemplate, o: { businessName: string; name: string }): Record<string, unknown> {
  const wanted = { ...t.settings, greeting: t.settings.greeting(o) } as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const k of Object.keys(FACTORY)) {
    const cur = current[k];
    if ((cur === undefined || cur === null || cur === "" || cur === FACTORY[k]) && wanted[k] !== undefined && wanted[k] !== cur) out[k] = wanted[k];
  }
  return out;
}

/** Starter knowledge not already there (matched by title). */
export function missingStarters(t: AgentTemplate, existingTitles: string[]): KbStarter[] {
  const have = new Set(existingTitles.map((x) => x.trim().toLowerCase()));
  return t.knowledge.filter((k) => !have.has(k.title.toLowerCase()));
}

export function isCanadian(o: { state?: string | null; timezone?: string }): boolean {
  return Boolean(o.state && /^(BC|AB|SK|MB|ON|QC|NB|NS|PE|NL|YT|NT|NU)$/i.test(o.state.trim())) || /Vancouver|Edmonton|Winnipeg|Toronto|Halifax|Regina|Whitehorse|Montreal/.test(o.timezone ?? "");
}
