// Personalization questions for a business's receptionist (pure; unit tested).
//
// Three sources, in the order they're most useful on a call with the owner:
//   1. Research: what we found about this business (emergency service, financing, paid lead
//      channels, online booking, missed-call complaints…) turned into a question to confirm it.
//   2. Size: a one-person shop and a 20-person company want calls handled differently (who
//      answers, who gets transferred, departments). Bands differ by industry.
//   3. Industry: what callers to this trade ask, and the rules the receptionist needs.
// The phone discovery call asks the top MAX_DISCOVERY_QUESTIONS; the account page shows the rest.

import { specialtyFor, type SpecialtyKey } from "./trade-playbooks";

export const MAX_PHONE_QUESTIONS = 5;

export type SizeBand = "solo" | "small" | "mid" | "large";
export type QuestionSource = "research" | "size" | "industry";
export type PersonalQuestion = { question: string; why: string; source: QuestionSource; topic: string };

type SizeGroup = "trades" | "auto" | "salon" | "retail" | "professional" | "general";

const GROUP: Record<SpecialtyKey, SizeGroup> = {
  electrical: "trades",
  plumbing: "trades",
  hvac: "trades",
  roofing: "trades",
  general_contractor: "trades",
  auto_repair: "auto",
  tire_and_body: "auto",
  salon_appointments: "salon",
  retail_storefront: "retail",
  professional: "professional",
  general: "general",
};

/** Upper bounds (inclusive) of the solo / small / mid bands; anything above is "large". */
const BAND_LIMITS: Record<SizeGroup, [number, number, number]> = {
  trades: [2, 10, 25],
  auto: [3, 10, 25],
  salon: [2, 8, 20],
  retail: [3, 15, 40],
  professional: [2, 10, 25],
  general: [2, 10, 25],
};

const BAND_LABELS: Record<SizeGroup, Record<SizeBand, string>> = {
  trades: { solo: "Owner-operator", small: "Small crew", mid: "Established company", large: "Multi-crew company" },
  auto: { solo: "Owner-run shop", small: "Busy independent shop", mid: "Multi-bay shop", large: "Multi-location shop" },
  salon: { solo: "Solo stylist", small: "Boutique salon", mid: "Full-service salon", large: "Multi-location salon" },
  retail: { solo: "Owner-run store", small: "Neighbourhood store", mid: "Large store", large: "Multi-location retailer" },
  professional: { solo: "Sole practitioner", small: "Small practice", mid: "Established firm", large: "Large firm" },
  general: { solo: "Owner-run", small: "Small team", mid: "Established business", large: "Large business" },
};

export function sizeBandFor(specialty: SpecialtyKey, employees: number | null | undefined): SizeBand | null {
  if (employees == null || !Number.isFinite(employees) || employees < 1) return null;
  const [solo, small, mid] = BAND_LIMITS[GROUP[specialty]];
  return employees <= solo ? "solo" : employees <= small ? "small" : employees <= mid ? "mid" : "large";
}

/** "Owner-operator (1–2 people)" etc., for the account page. */
export function sizeBandLabel(specialty: SpecialtyKey, band: SizeBand): string {
  const group = GROUP[specialty];
  const [solo, small, mid] = BAND_LIMITS[group];
  const range = band === "solo" ? `1–${solo}` : band === "small" ? `${solo + 1}–${small}` : band === "mid" ? `${small + 1}–${mid}` : `${mid + 1}+`;
  return `${BAND_LABELS[group][band]} (${range} people)`;
}

export function sizeBands(specialty: SpecialtyKey): { band: SizeBand; label: string }[] {
  return (["solo", "small", "mid", "large"] as SizeBand[]).map((band) => ({ band, label: sizeBandLabel(specialty, band) }));
}

const q = (topic: string, question: string, why: string): Omit<PersonalQuestion, "source"> => ({ topic, question, why });

// --- Size ---------------------------------------------------------------------------------

const SIZE_QUESTIONS: Record<SizeGroup, Record<SizeBand, Omit<PersonalQuestion, "source">[]>> = {
  trades: {
    solo: [
      q("reach-owner", "When you're on a job and can't pick up, which calls should still interrupt you, and which can wait for a message?", "An owner-operator is usually the only person on the tools and the phone."),
      q("callbacks", "When do you usually return calls: between jobs, at lunch, or end of day? The receptionist will tell callers that.", "Sets honest callback expectations instead of 'someone will call you shortly'."),
      q("capacity", "How far out are you booked right now, and should the receptionist offer the next opening or take details for you to call back?", "A one-person schedule fills fast; this stops over-promising."),
    ],
    small: [
      q("dispatch", "Who books the jobs and dispatches the crew: you, an office person, or whoever is free?", "Decides who gets bookings, urgent transfers and messages."),
      q("ask-for-tech", "Do customers ask for a specific tech by name, and should the receptionist try to book them with that person?", "Repeat customers often want the same tech."),
      q("estimates", "Who does estimates and site visits, and on which days?", "Estimate visits are often handled by one person on set days."),
    ],
    mid: [
      q("departments", "Which kinds of calls go to which person or team: service, estimates, billing, warranty, and the owner?", "An established company has people for each kind of call."),
      q("office-hours", "Is there an office person answering during the day, so the receptionist covers overflow, lunch and after hours?", "Tells the receptionist whether it's the backup or the front line."),
      q("job-status", "When a customer calls about a job already booked or in progress, who can give them an update?", "Status calls are a big share of calls at this size."),
    ],
    large: [
      q("routing", "What are your departments or crews (service, installs, commercial, estimates, accounts), and the number or person for each?", "A larger company needs calls routed, not just messages taken."),
      q("commercial", "Do commercial, strata or property-manager accounts get a different process or priority line than homeowners?", "Contract customers usually expect faster, separate handling."),
      q("on-call", "Is there an on-call rotation after hours, and how does the receptionist find out who's on call tonight?", "Emergency transfers must reach whoever is on call."),
    ],
  },
  auto: {
    solo: [
      q("reach-owner", "When you're under a car and can't answer, which calls should still come to you right away?", "In an owner-run shop the owner is usually also the main tech."),
      q("bay-capacity", "How many cars can you take in a day, and how far out are you booked?", "Stops the receptionist overbooking a small shop."),
      q("status-calls", "When people call to ask if their car is ready, should the receptionist take a message or tell them a usual time you call back?", "Status calls interrupt a small shop the most."),
    ],
    small: [
      q("service-advisor", "Is there a service writer or front counter person, and when should calls go to them instead of a message?", "Decides transfer vs message."),
      q("drop-off", "What are your drop-off times, and do you take waiting appointments?", "The most-asked booking detail for a shop this size."),
      q("parts", "Who handles parts suppliers and other shops when they call?", "Keeps supplier calls out of the customer booking flow."),
    ],
    mid: [
      q("advisors", "How many service advisors do you have, and should callers be booked with a specific one?", "Customers often have 'their' advisor."),
      q("fleet", "Do you have fleet or commercial accounts that need a separate booking or billing process?", "Fleet work is common at multi-bay shops."),
      q("loaners", "Do you offer loaners, a shuttle or rentals, and how are they booked?", "Callers ask this before booking a full-day job."),
    ],
    large: [
      q("locations", "Which location should callers be booked into, and how should the receptionist decide (area, service, the closest)?", "Multi-location shops need routing by location."),
      q("departments", "What departments do you have (service, tires, body, parts, sales), and the number or person for each?", "Calls need routing, not just messages."),
      q("fleet", "Do fleet or commercial customers have their own line or priority?", "Contract customers expect separate handling."),
    ],
  },
  salon: {
    solo: [
      q("in-service", "When you're with a client, should the receptionist book straight into your calendar, or take requests for you to confirm?", "A solo stylist can't pick up mid-service."),
      q("deposits", "Do you take deposits for colour or long appointments, and how does a client pay one?", "No-shows hurt a single chair the most."),
      q("new-clients", "Are you taking new clients, and is there anything they should know before booking (consult first, patch test)?", "Solo stylists often have a waitlist or consult rule."),
    ],
    small: [
      q("stylists", "Who's on your team, what does each person specialise in, and which days do they work?", "Callers ask for stylists by name and specialty."),
      q("first-available", "If a caller has no preference, should they go to the first available stylist or a particular person?", "Decides how new clients are spread across the team."),
      q("front-desk", "Is anyone at the front desk, or should every call go to the receptionist?", "Tells the receptionist whether it's the backup or the front line."),
    ],
    mid: [
      q("levels", "Do you have stylist levels with different prices (junior, senior, master), and how should the receptionist explain them?", "Pricing by level is common at this size and confuses callers."),
      q("services-menu", "Which services need extra time or a consultation booked first (colour correction, extensions, bridal)?", "Avoids booking a 3-hour job into a 1-hour slot."),
      q("retail", "Do callers ask about products you sell, and should the receptionist check stock or take a hold request?", "Retail calls are common at larger salons."),
    ],
    large: [
      q("locations", "Which location should callers be booked into, and do stylists work at more than one?", "Multi-location salons need routing by location."),
      q("groups", "Do you take group or event bookings (bridal parties, spa packages), and who handles them?", "Group bookings go to a coordinator."),
      q("managers", "Who handles complaints, refunds or gift card issues at each location?", "These calls need a manager, not a booking."),
    ],
  },
  retail: {
    solo: [
      q("stock-checks", "When someone asks if you have an item, should the receptionist take a message for you to check, or can it answer from a list you keep?", "An owner-run store can't step away to check stock mid-sale."),
      q("holds", "Do you hold items for callers, and for how long?", "The most common follow-up to a stock question."),
      q("special-orders", "Do you take special orders over the phone, and is a deposit needed?", "Owner-run stores often special-order on request."),
    ],
    small: [
      q("staff", "Who should stock-check and special-order messages go to, and is someone on the floor who can take a transfer?", "Decides transfer vs message."),
      q("delivery", "Do you deliver or offer curbside pickup, and what does it cost?", "A frequent caller question at this size."),
      q("events", "Do you run sales, events or classes callers ask about?", "Callers ask about promotions they've seen."),
    ],
    mid: [
      q("departments", "Which departments should calls be routed to, and is there a number for each?", "Larger stores have departments."),
      q("returns", "What's your return and exchange policy, including sale items and no-receipt returns?", "Return questions are a big share of calls."),
      q("online-orders", "Do callers ask about online orders, and who can look up an order?", "Order-status calls need a person with access."),
    ],
    large: [
      q("locations", "Which location should the receptionist send callers to, and does stock move between stores?", "Multi-location retailers need routing by location."),
      q("customer-service", "Is there a customer service line or person for order problems, complaints and refunds?", "These calls need routing, not a message."),
      q("corporate", "How should calls from suppliers, landlords or head office be handled?", "Keeps business calls away from customers."),
    ],
  },
  professional: {
    solo: [
      q("in-meeting", "When you're with a client, which calls should still reach you (a closing, a deadline), and which wait for a message?", "A sole practitioner is usually in meetings."),
      q("consults", "How long is a first consultation, is it free, and is it by phone, video or in person?", "The first booking a new caller makes."),
      q("documents", "How should new clients send you documents securely?", "Keeps sensitive files off the phone."),
    ],
    small: [
      q("assistant", "Is there an assistant or office manager, and which calls go to them instead of you?", "Decides transfer vs message."),
      q("advisors", "Do clients ask for a specific advisor, and should new clients go to anyone in particular?", "Clients usually have 'their' advisor."),
      q("intake", "What do you need to know from a new caller before the first meeting?", "Lets the receptionist do a short intake."),
    ],
    mid: [
      q("practice-areas", "What are your practice areas or teams, and who handles each?", "An established firm routes by practice area."),
      q("existing-clients", "How should calls from existing clients be handled versus new enquiries?", "Existing clients expect to reach their team."),
      q("partners", "Which outside callers (lenders, underwriters, other firms, courts) should be put straight through?", "Partner calls are time-sensitive."),
    ],
    large: [
      q("directory", "Can you share a staff directory (names, roles, extensions) so callers can be transferred?", "A large firm needs a directory, not messages."),
      q("offices", "Which office should callers be sent to, and how should the receptionist decide?", "Multi-office firms route by location."),
      q("conflicts", "Are there callers the receptionist must not book (conflicts, opposing parties) and how should it check?", "Larger firms often need a conflict check first."),
    ],
  },
  general: {
    solo: [
      q("reach-owner", "When you're busy, which calls should still reach you right away, and which can wait for a message?", "The owner is usually the only person available."),
      q("callbacks", "When do you usually return calls, so the receptionist can tell callers?", "Sets honest callback expectations."),
      q("booking", "Should the receptionist book straight into your calendar, or take requests for you to confirm?", "Decides how much it can do alone."),
    ],
    small: [
      q("who-handles", "Who handles which calls on your team, and who should urgent calls go to?", "Decides transfers and messages."),
      q("front-desk", "Is someone answering during the day, so the receptionist covers overflow and after hours?", "Backup vs front line."),
      q("faq", "What do callers ask most that your team answers over and over?", "The best knowledge to add first."),
    ],
    mid: [
      q("departments", "Which kinds of calls go to which person or department?", "An established business routes calls."),
      q("existing-customers", "How should existing customers with an open order or job be handled?", "Status calls need the right person."),
      q("vendors", "How should vendor, supplier and partner calls be handled?", "Keeps business calls out of the customer flow."),
    ],
    large: [
      q("directory", "Can you share a directory (departments, names, numbers) for transfers?", "A large business needs routing."),
      q("locations", "Which location should callers be sent to, and how should the receptionist decide?", "Multi-location routing."),
      q("escalation", "Who handles complaints and escalations?", "These calls need a manager."),
    ],
  },
};

// --- Industry -----------------------------------------------------------------------------

const INDUSTRY_QUESTIONS: Record<SpecialtyKey, Omit<PersonalQuestion, "source">[]> = {
  electrical: [
    q("scope", "Do you do residential, commercial or both, and are there jobs you turn down, like knob-and-tube or small fixture swaps?", "Stops the receptionist booking work you don't do."),
    q("price-on-phone", "What's your service-call or diagnostic fee, and does it go toward the repair?", "The first price question callers ask."),
    q("emergency", "Do you take emergency calls 24/7, and which electrical problems should ring your cell right away?", "Sparking, burning smells and no power need a fast path."),
    q("big-jobs", "For panel upgrades, EV chargers and renovations, do you quote on site, by photos, or both?", "These are your highest-value calls."),
    q("permits", "Do you pull the permits, and what should the receptionist say when someone asks about permits or inspections?", "A common question on upgrades."),
    q("area", "Which areas do you cover, and is there a travel charge outside them?", "Avoids booking jobs outside your area."),
  ],
  plumbing: [
    q("scope", "Which jobs do you focus on (repairs, drains, water heaters, renos, perimeter drains), and what do you turn down?", "Stops the receptionist booking work you don't do."),
    q("emergency", "What counts as an emergency (burst pipe, sewer backup, no hot water), and what's the after-hours call-out fee?", "Emergencies need a fast, clear path."),
    q("tenants", "When a tenant or strata resident calls, can they book directly, or do you need the owner or property manager to approve?", "Avoids unpaid jobs."),
    q("price-on-phone", "What should the receptionist say when someone wants a flat price before a plumber sees it?", "The most common price question."),
    q("water-heaters", "Do you supply and install water heaters and tankless units, and which brands?", "Frequent high-value calls."),
    q("area", "Which areas do you cover, and is there a travel charge outside them?", "Avoids booking jobs outside your area."),
  ],
  hvac: [
    q("systems", "Which systems do you service most (furnaces, heat pumps, boilers, AC), and are there brands or fuels you don't touch?", "Stops bookings you can't do."),
    q("price-on-phone", "What's your diagnostic fee, and do you offer maintenance plans or financing?", "The first price questions callers ask."),
    q("no-heat", "In a cold snap or heat wave, who gets an urgent visit versus the next opening?", "No heat with kids or seniors is urgent."),
    q("rebates", "What should the receptionist say about heat pump rebates?", "A top question, and amounts change."),
    q("quotes", "Are replacement quotes free, and are they in-home or virtual?", "High-value bookings."),
    q("area", "Which areas do you cover?", "Avoids booking outside your area."),
  ],
  roofing: [
    q("scope", "Which roof types do you do (shingle, metal, flat, cedar, gutters), and is there a minimum job size?", "Stops bookings you don't do."),
    q("leaks", "Do you do emergency tarping for active leaks, and how should those calls reach you?", "Active leaks are urgent."),
    q("estimates", "Are estimates free, and what details help you most before you go out?", "Estimates are most of your calls."),
    q("warranty", "What workmanship and manufacturer warranties can the receptionist mention?", "Callers compare warranties."),
    q("insurance", "Do you work with insurance claims for storm damage, and what should callers have ready?", "Storm calls come in waves."),
    q("area", "Which towns or regions do you cover?", "Avoids booking outside your area."),
  ],
  general_contractor: [
    q("scope", "Which projects do you take on, and what do you turn down (too small, certain types)?", "Filters out jobs you won't bid."),
    q("minimum", "Is there a minimum project size or budget you work with?", "Saves both sides time."),
    q("process", "How does a new project start: a phone call, a site visit, or drawings first?", "Sets up the right first booking."),
    q("timeline", "How far out are you booking new projects right now?", "Callers always ask when you can start."),
    q("subs", "How should calls from sub-trades, inspectors and suppliers be handled?", "Keeps site calls moving."),
    q("area", "Which areas do you cover?", "Avoids booking outside your area."),
  ],
  auto_repair: [
    q("scope", "Which repairs do you do most, and is there anything you don't work on (certain makes, diesel, EVs)?", "Stops bookings you can't do."),
    q("booking", "Do customers drop off, wait, or both, and what are the drop-off times?", "The main booking detail."),
    q("price-on-phone", "What should the receptionist say when someone asks for a price over the phone?", "The most common price question."),
    q("extras", "Do you offer a shuttle, loaners, a repair warranty or financing?", "Callers ask before choosing a shop."),
    q("diagnostics", "Is there a diagnostic fee, and does it go toward the repair?", "Often asked with warning-light calls."),
    q("parts", "Who should parts suppliers and other shops talk to?", "Keeps supplier calls out of the booking flow."),
  ],
  tire_and_body: [
    q("scope", "What do you specialise in (tires, alignments, collision, glass), and do you store seasonal tires?", "Stops bookings you don't do."),
    q("swaps", "How long does a seasonal swap take with tires on rims versus off rims?", "Sets the right appointment length."),
    q("insurance", "Are you accredited for insurance or ICBC claims, and do you offer courtesy cars?", "The first question after a collision."),
    q("quotes", "Can the receptionist quote tires over the phone, or take details for a callback?", "Tire price calls are constant in season."),
    q("rush", "When the seasonal rush hits, how should the receptionist handle a full schedule (waitlist, next opening)?", "Rush-season calls overwhelm the phone."),
    q("partners", "Where should calls from adjusters, tow trucks and parts suppliers go?", "Business calls need their own path."),
  ],
  retail_storefront: [
    q("top-calls", "What do people call about most: stock, hours, returns or something else?", "Sets the receptionist's priorities."),
    q("stock", "Can the receptionist answer stock questions from a list, or should it take a message for a floor check?", "Avoids promising items that are gone."),
    q("returns", "What's your return and exchange policy?", "A top caller question."),
    q("delivery", "Do you offer delivery, pickup or special orders?", "Frequent caller questions."),
    q("appointments", "Do you take appointments or bookings for anything (fittings, repairs, consultations)?", "Some stores book services."),
    q("vendors", "When a supplier or delivery driver calls, who should those calls go to?", "Keeps business calls separate."),
  ],
  salon_appointments: [
    q("services", "What are your most-booked services, and how long should each be booked for?", "The receptionist needs service lengths to book correctly."),
    q("stylists", "Do clients book with a specific stylist, first available, or walk in?", "Decides how bookings are made."),
    q("consults", "Do any services need a consultation, patch test or deposit before booking?", "Avoids booking colour work without a consult."),
    q("policies", "What's your late-arrival and cancellation policy?", "No-shows cost you directly."),
    q("pricing", "Can the receptionist give prices or ranges, or should it say prices depend on the stylist and hair?", "Price questions are constant."),
    q("parking", "Where can clients park, and is there anything about finding you that callers ask?", "A common pre-visit question."),
  ],
  professional: [
    q("top-calls", "What do people call you about most: new files, renewals, quick questions, or something else?", "Sets the receptionist's priorities."),
    q("first-meeting", "What should the receptionist book for new callers, and how long is it?", "The first booking for a new client."),
    q("never-answer", "Which questions must the receptionist never answer (rates, approvals, advice)?", "Keeps it compliant."),
    q("priority", "Which callers should come straight to you (lenders, underwriters, realtors, lawyers, clients closing)?", "Time-sensitive calls."),
    q("area", "Which areas do you serve, and do you meet in person, by phone or online?", "A common first question."),
    q("fees", "How are you paid (fees, commission, retainer), and what can the receptionist say about it?", "Callers ask what it costs."),
  ],
  general: [
    q("top-calls", "What are the main services or products customers call about?", "Sets the receptionist's priorities."),
    q("booking", "What should the receptionist book for callers, and how long does that usually take?", "The main booking detail."),
    q("price-on-phone", "What should the receptionist say when someone asks for a price over the phone?", "The most common price question."),
    q("faq", "What questions do callers ask you most often?", "The best knowledge to add first."),
    q("priority", "Which calls should always come straight to you?", "Decides transfers."),
    q("area", "Which areas do you serve?", "Avoids booking outside your area."),
  ],
};

// --- Research -----------------------------------------------------------------------------

export type ResearchSignals = {
  /** Research report, key facts and pain signals (any text we found about the business). */
  text?: string | null;
  /** Account tags, e.g. paid-lsa, paid-google-ads (from researched leads). */
  tags?: string[];
  /** Google rating and review count, if known. */
  rating?: number | null;
};

const PAID_TAG_LABELS: Record<string, string> = {
  "paid-lsa": "Google Local Services ads",
  "paid-google-ads": "Google ads",
  "paid-homestars": "HomeStars",
  "paid-meta": "Facebook and Instagram ads",
  "paid-yelp": "Yelp ads",
};

const LANGUAGES = ["French", "Punjabi", "Mandarin", "Cantonese", "Spanish", "Tagalog", "Korean", "Vietnamese", "Hindi", "Farsi", "Arabic", "Portuguese"];

/** Questions to confirm what research found (or to fill the most important gaps it left). */
export function researchQuestions(specialty: SpecialtyKey, r: ResearchSignals): PersonalQuestion[] {
  const t = (r.text ?? "").toLowerCase();
  const out: PersonalQuestion[] = [];
  const add = (topic: string, question: string, why: string) => out.push({ topic, question, why, source: "research" });
  const trades = GROUP[specialty] === "trades";

  const paid = (r.tags ?? []).map((tag) => PAID_TAG_LABELS[tag]).filter((x): x is string => Boolean(x));
  if (paid.length) {
    add("paid-leads", `You're paying for leads through ${joinList([...new Set(paid)])}. When one of those callers rings, what should happen first: book them, set up a quote, or a callback from you?`, "Research found paid lead ads, so every missed call wastes money.");
  }
  if (/\b(missed calls?|voicemail|no answer|never (called|call) back|didn'?t (call|get back)|hard to reach|couldn'?t reach|unanswered|slow to respond)\b/.test(t)) {
    add("missed-calls", "Some reviews mention trouble reaching you. What usually stops you picking up (on a job, after hours, busy season) so the receptionist covers that time?", "Research found complaints about reaching the business.");
  }
  if (/24\/7|24-7|24 hours|emergenc|after[- ]hours/.test(t)) {
    add("emergency", "Your website mentions emergency or after-hours service. Which after-hours calls should ring your cell, and is there an after-hours fee the receptionist can mention?", "Research found emergency service advertised.");
  }
  if (/financ/.test(t)) add("financing", "You mention financing. Who's the lender or plan, and what can the receptionist say about it on the phone?", "Research found financing mentioned.");
  if (/warrant|guarantee/.test(t)) add("warranty", "You advertise a warranty or guarantee. What exactly does it cover, so the receptionist can explain it?", "Research found a warranty or guarantee advertised.");
  if (/\b(locations|branches|second location|two locations|three locations|both locations|our stores|our shops)\b/.test(t)) {
    add("locations", "You have more than one location. Which one should callers be booked into, and do the locations share a calendar?", "Research found several locations.");
  }
  if (/book online|online booking|booking (link|page|system)|schedule online|jane app|janeapp|vagaro|fresha|mindbody|square appointments|calendly|booksy|acuity|housecall pro|jobber|servicetitan|tekmetric|shopmonkey|mitchell/.test(t)) {
    add("booking-system", "You already take bookings online or in a job system. Should the receptionist book into that same system, send callers the link, or take details for you?", "Research found an online booking or job management system.");
  }
  if (trades && /commercial|strata|property manag|landlord|multi-family|apartment/.test(t)) {
    add("commercial", "Do commercial, strata or property-manager callers need different handling than homeowners (approval, PO numbers, billing contact, priority)?", "Research found commercial or property-management work.");
  }
  if (/\bicbc\b|insurance claim|insurance work|direct bill/.test(t) && specialty !== "professional") {
    add("claims", "You work with insurance claims. What should callers have ready, and do you bill the insurer directly?", "Research found insurance or ICBC work.");
  }
  const langs = LANGUAGES.filter((l) => t.includes(l.toLowerCase()));
  if (langs.length) add("languages", `Research suggests you serve customers in ${joinList(langs)}. Should the receptionist switch to that language when a caller uses it?`, "The receptionist can speak other languages.");
  if (/family[- ](owned|run|business)|since (19|20)\d\d|\d+ years in business|generation/.test(t)) {
    add("greeting", "You're a long-standing local business. How do you like the phone answered: the business name only, or with your own name too?", "Long-standing family businesses often want a personal greeting.");
  }
  if (/seasonal|winter tires?|snow (removal|plow)|storm season|spring rush|busy season/.test(t)) {
    add("seasonal", "Your work looks seasonal. When the busy season hits, should the receptionist keep a waitlist, push to the next opening, or take messages?", "Research found seasonal demand.");
  }
  if (r.rating != null && r.rating > 0 && r.rating < 4.2) {
    add("complaints", "When an unhappy customer calls, who should the receptionist pass them to, and how fast do you want to hear about it?", "The Google rating is below 4.2, so complaint handling matters.");
  }
  // Gaps worth asking about when research didn't find them.
  if (t && !/\bhours\b|open (mon|tue|wed|thu|fri|sat|sun|daily|7 days)|\b\d{1,2}(:\d\d)?\s?(am|pm)\b/.test(t)) {
    add("hours", "What are your hours, including holidays, and what should happen to calls outside them?", "Research didn't find published hours.");
  }
  if (t && trades && !/service area|serv(e|ing|ices?) (the )?([a-z]+ )?(area|region|lower mainland|valley|island|county)|areas? we serve|we cover/.test(t)) {
    add("area", "Which areas do you cover, and where do you stop?", "Research didn't find a service area.");
  }
  if (t && !/\$\d|price|pricing|rates?\b|fee\b|free (estimate|quote)/.test(t) && specialty !== "professional") {
    add("price-on-phone", "What can the receptionist say about price on the phone: a call-out fee, a range, or nothing until someone sees it?", "Research didn't find any pricing.");
  }
  return out;
}

function joinList(items: string[]): string {
  return items.length <= 1 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

// --- The plan -----------------------------------------------------------------------------

export type PersonalizationInput = { industry?: string | null; employees?: number | null; research?: ResearchSignals | null };

export type PersonalizationPlan = {
  specialty: SpecialtyKey;
  band: SizeBand | null;
  bandLabel: string | null;
  questions: PersonalQuestion[];
  /** The few asked on the phone after a demo booking: research first, then size, then trade. */
  phone: string[];
};

export function personalizationPlan(input: PersonalizationInput): PersonalizationPlan {
  const specialty = specialtyFor(input.industry);
  const band = sizeBandFor(specialty, input.employees);
  const research = input.research ? researchQuestions(specialty, input.research) : [];
  const size: PersonalQuestion[] = band
    ? SIZE_QUESTIONS[GROUP[specialty]][band].map((x) => ({ ...x, source: "size" as const }))
    : [{ topic: "team", question: "How many people work in the business, and who answers the phone today?", why: "Team size decides who gets transfers and messages.", source: "size" }];
  const industry = INDUSTRY_QUESTIONS[specialty].map((x) => ({ ...x, source: "industry" as const }));

  // One question per topic: research wins (it's specific to them), then size, then trade.
  const seen = new Set<string>();
  const questions: PersonalQuestion[] = [];
  for (const x of [...research, ...size, ...industry]) {
    if (seen.has(x.topic)) continue;
    seen.add(x.topic);
    questions.push(x);
  }

  // Phone: up to 2 research, 1 size, then trade, then whatever is left.
  const pick: PersonalQuestion[] = [];
  const take = (source: QuestionSource, n: number) => {
    for (const x of questions) if (pick.length < MAX_PHONE_QUESTIONS && n > 0 && x.source === source && !pick.includes(x)) { pick.push(x); n--; }
  };
  take("research", 2);
  take("size", 1);
  take("industry", MAX_PHONE_QUESTIONS);
  for (const x of questions) if (pick.length < MAX_PHONE_QUESTIONS && !pick.includes(x)) pick.push(x);

  return { specialty, band, bandLabel: band ? sizeBandLabel(specialty, band) : null, questions, phone: pick.map((x) => x.question) };
}

/** Plain text of a research summary + report, for researchQuestions. */
export function researchText(parts: { output?: string | null; keyFacts?: string[] | null; painSignals?: string[] | null }): string {
  return [...(parts.keyFacts ?? []), ...(parts.painSignals ?? []), (parts.output ?? "").slice(0, 8000)].join("\n");
}
