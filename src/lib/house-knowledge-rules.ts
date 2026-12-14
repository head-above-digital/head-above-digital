// The company receptionist's knowledge, built from the website's own content (pure; unit tested):
// the plan and prices, the FAQ, who it's for, what it connects to, how call data is handled, and
// how the demo and setup work. "Rebuild" in CRM → Head Above receptionist → Knowledge writes these,
// so Grace says exactly what the website says. Entries are facts only (no instructions to the AI).

import { FAQ } from "./site-faq";
import { FOLLOWUP_ADDON_PRICE, INDUSTRIES, PLAN_NAME, PRICES, PRICING, TRADE_KEYS } from "./site-content";
import { CONNECTS, DATA_HANDLING } from "./site-trust";
import { AGENT_TEMPLATES } from "./agent-templates";

export const HOUSE_KB_TAG = "house-kb";

export type HouseKbEntry = { category: string; title: string; content: string };

const money = (cur: "CAD" | "USD", n: number) => `${PRICES[cur].symbol}${n}`;

export function houseKnowledge(o: { company: string; receptionist: string; supportHours: string; demoMinutes?: number }): HouseKbEntry[] {
  const c = o.company;
  const demo = o.demoMinutes ?? 20;
  const out: HouseKbEntry[] = [];
  const add = (category: string, title: string, content: string) => out.push({ category, title, content: content.replace(/\s+/g, " ").trim() });

  // What we do and who it's for.
  add("SERVICE", `What ${c} does`, `${c} sets up and runs AI receptionists for local businesses. The receptionist answers every call in the business's own name, 24 hours a day, books appointments into their calendar, takes messages, transfers urgent calls, and texts the owner a summary after each call. The ${c} team builds it, sets up the business's knowledge, connects the phone line and calendar, and makes changes when the business asks.`);
  add("SERVICE", "Who it's for", `Small and mid-size local businesses that miss calls: ${TRADE_KEYS.map((k) => INDUSTRIES[k].tabLabel.toLowerCase()).join("; ")}. Most clients are owner-run or have a small office team.`);
  for (const k of TRADE_KEYS) {
    const ind = INDUSTRIES[k];
    add("SERVICE", `For ${ind.tabLabel.toLowerCase()}`, `${ind.heroSub} Highlights: ${ind.features.map((f) => `${f.title.replace(/&/g, "and")} (${f.desc.replace(/\.$/, "")})`).join("; ")}.`);
  }
  add("SERVICE", "Follow-Up Agent (add-on)", `An add-on that calls back new enquiries from the business's website forms within minutes, answers their questions and books the job, then sends the owner the details.${FOLLOWUP_ADDON_PRICE ? ` It costs ${money("CAD", FOLLOWUP_ADDON_PRICE.CAD)} a month (${money("USD", FOLLOWUP_ADDON_PRICE.USD)} for US businesses) on top of the ${PLAN_NAME}.` : ""}`);

  // Price.
  add("PRICING", `${PLAN_NAME} price`, `One plan, the ${PLAN_NAME}: ${money("CAD", PRICES.CAD.monthly)} a month for Canadian businesses, or ${money("USD", PRICES.USD.monthly)} a month in US dollars for US businesses. It includes ${PRICING.includedMinutes} minutes of calls a month. No setup fee, no contract and no minimum term: billed monthly, cancel any time. Paying a year upfront saves 20%.`);
  add("PRICING", "Extra minutes", `Past the ${PRICING.includedMinutes} included minutes, minutes are added in ${PRICING.blockMinutes}-minute blocks at ${money("CAD", PRICES.CAD.blockPrice)} a block (${money("USD", PRICES.USD.blockPrice)} in US dollars). The owner gets a heads-up at 75% of their minutes. Most calls take one to two minutes, so ${PRICING.includedMinutes} minutes is roughly 100 to 200 calls.`);
  add("PRICING", "Discounts and special offers", `Any special offer is set by the ${c} team and appears on the client's own sign-up link. ${o.receptionist} doesn't set or promise discounts.`);

  // The demo and getting started.
  add("FAQ", "How the free demo works", `The demo is free and takes about ${demo} minutes with someone from the ${c} team. Before it, the team builds a demo receptionist for the caller's own business, using their business name, services and hours from their website, so on the demo they hear it answer calls as their business. There's no commitment.`);
  add("FAQ", "Getting started after the demo", `The business signs up online with a secure payment link. The ${c} team then sets up their knowledge (hours, services, prices they're happy to quote, who to put through), connects their calendar, and tests the line with them. Then they forward their calls, or move their number over, and the receptionist starts answering.`);
  add("FAQ", "Changes after setup", "Clients call or text with changes. Basic changes (hours, closures, what to tell callers) are usually made the same day; bigger changes are checked by the team and take up to one business day. Clients can also tell their own receptionist basic changes by calling it from their own phone, and edit its knowledge in their online portal.");

  // Website FAQ, word for word.
  for (const f of FAQ) add("FAQ", f.q, f.a);

  // What it connects to.
  for (const x of CONNECTS) add("FAQ", `Works with: ${x.title}`, x.desc);
  add("FAQ", "Other job software (Jobber, Housecall Pro, Tekmetric and others)", `${c} tells each business honestly what works with their system today; the team checks it on the demo or a follow-up call.`);

  // Call data and privacy.
  for (const d of DATA_HANDLING) add("POLICY", `Call data: ${d.label.replace(/[.:]$/, "").toLowerCase()}`, `${d.label.replace(/:$/, "")}: ${d.text}`);
  add("POLICY", "Payment details", "Payment details are never taken over the phone. Clients pay through a secure online payment link.");

  // Our hours.
  add("HOURS", "Support and team hours", `${o.receptionist} answers ${c}'s line 24 hours a day, 7 days a week. Live support and meetings with the team: ${o.supportHours}. Urgent problems with a client's line are passed to the support person straight away at any time.`);
  return out;
}

const STARTERS = new Set(Object.values(AGENT_TEMPLATES).flatMap((t) => t.knowledge.map((k) => `${k.title.trim().toLowerCase()}\n${k.content.trim()}`)));
const TEMPLATE_BOOKING_QUESTIONS = new Set(Object.values(AGENT_TEMPLATES).map((t) => t.settings.bookingQuestions.trim()).filter(Boolean));

/**
 * Entries copied from a client template (written for a trade or shop answering its own customers:
 * service area, "we quote after seeing the job", TO FILL IN questions...). They don't belong on the
 * company line. Anything edited or answered is kept: only blanks and word-for-word starters match.
 */
export function isClientStarter(i: { title: string; content: string; tags: string }): "blank" | "starter" | null {
  const tags = i.tags.split(",").map((t) => t.trim());
  if (tags.includes(HOUSE_KB_TAG)) return null;
  if (/^TO FILL IN/i.test(i.content.trim())) return "blank";
  if (STARTERS.has(`${i.title.trim().toLowerCase()}\n${i.content.trim()}`)) return "starter";
  return null;
}

/** Booking questions left over from a client template ("What's the address of the property?"). */
export function isTemplateBookingQuestions(q: string | null | undefined): boolean {
  return TEMPLATE_BOOKING_QUESTIONS.has((q ?? "").trim());
}
