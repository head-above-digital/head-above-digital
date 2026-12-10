// Layer-1 trade/industry playbooks and specialty prompt triage rules (pure; unit tested).
//
// Layer 1 provides universal domain knowledge for each trade or industry without inventing
// client-specific prices, hours or policies. Because ElevenLabs KB documents include a preamble
// ignoring instruction-like text, Layer-1 KB entries are strictly descriptive facts; behavioral
// triage rules live in specialtyPromptRules() inside the system prompt.

export type SpecialtyKey =
  | "electrical"
  | "plumbing"
  | "hvac"
  | "roofing"
  | "general_contractor"
  | "auto_repair"
  | "tire_and_body"
  | "retail_storefront"
  | "salon_appointments"
  | "professional"
  | "general";

export const SPECIALTY_KEYS: SpecialtyKey[] = [
  "electrical",
  "plumbing",
  "hvac",
  "roofing",
  "general_contractor",
  "auto_repair",
  "tire_and_body",
  "retail_storefront",
  "salon_appointments",
  "professional",
  "general",
];

export type Layer1Starter = {
  category: "FAQ" | "POLICY";
  title: string;
  content: string;
  active: true;
};

/** Resolve an account industry or trade description to a granular voice-agent specialty. */
export function specialtyFor(industry: string | null | undefined): SpecialtyKey {
  const s = (industry ?? "").toLowerCase();
  // Brokers and advisory practices first ("auto insurance broker" is a broker, not an auto shop).
  if (/mortgage|broker|insurance|realt|real estate|accountant|accounting|bookkeep|\btax\b|\bcpa\b|financial|advis[oe]r|wealth|planner|notary|lawyer|law firm|legal|paralegal|immigration consult|appraiser|professional services/.test(s)) {
    return "professional";
  }
  if (/\btires?\b|\btyres?\b|wheel|alignment|collision|body shop|auto body|autobody|\bdents?\b|dent repair|paintless|auto glass|windshield/.test(s)) {
    return "tire_and_body";
  }
  if (/\bauto\b|automotive|mechanic|\bcar |\bcars\b|vehicle|brake|transmission|oil change|garage|muffler|exhaust|diesel/.test(s)) {
    return "auto_repair";
  }
  if (/electric|electrician|\bpanels? upgrade|breaker|wiring|ev charger|generator|lighting/.test(s)) {
    return "electrical";
  }
  if (/plumb|drain|sewer|water heater|hot water tank|pipe|septic|gas ?fitt/.test(s)) {
    return "plumbing";
  }
  if (/hvac|heating|furnace|heat pump|air condition|\ba\/c\b|boiler|duct|cooling|ventilat/.test(s)) {
    return "hvac";
  }
  if (/\broof|shingle|flashing|gutter|eavestrough|skylight|torch-on/.test(s)) {
    return "roofing";
  }
  if (/contract|construct|renovat|remodel|landscap|paint|drywall|carpent|floor|concrete|handyman|fenc|deck|framing|masonry|siding|pest|cleaning|\btrade/.test(s)) {
    return "general_contractor";
  }
  if (/salon|\bspa\b|barber|hair|lash|brow|nail|esthetic|aesthetic|massage|medspa/.test(s)) {
    return "salon_appointments";
  }
  if (/retail|store|shop|boutique|florist|bakery|café|cafe|hardware|gift|bookshop|pet supply|garden cent/.test(s)) {
    return "retail_storefront";
  }
  return "general";
}

const LAYER1_KB: Record<SpecialtyKey, Layer1Starter[]> = {
  electrical: [
    {
      category: "POLICY",
      title: "Utility lines versus home electrical",
      content: "Downed street power lines, utility transformer issues, or neighbourhood-wide blackouts belong to the local power utility company, while interior circuits, panels, breakers, EV chargers, and wiring inside the property are handled by a licensed electrician.",
      active: true,
    },
    {
      category: "FAQ",
      title: "What helps diagnose an electrical issue",
      content: "Knowing whether a single room outlet, a 240-volt appliance, or half the building has lost power, the panel amperage rating or brand if visible, and whether any breaker feels hot or emits a burning smell helps the electrician prepare the right parts.",
      active: true,
    },
    {
      category: "POLICY",
      title: "Permits and panel upgrades",
      content: "Service upgrades, sub-panels, EV charger circuits, and major renovation wiring follow local electrical safety codes and municipal permit requirements, which are confirmed during an on-site assessment or estimate.",
      active: true,
    },
  ],
  plumbing: [
    {
      category: "FAQ",
      title: "Shutting off water during a leak",
      content: "Turning the main water shutoff valve clockwise—usually located where the supply line enters the home near the water meter or hot water tank—or closing the oval supply valve beneath a leaking sink or toilet helps stop active water damage while waiting for a plumber.",
      active: true,
    },
    {
      category: "FAQ",
      title: "Single fixture versus main sewer backup",
      content: "A slow drain at a single sink or tub is typically a localized trap blockage, whereas gurgling toilets or wastewater backing up into a lower-level shower when another tap or washing machine drains points to a main sewer or building drain blockage.",
      active: true,
    },
    {
      category: "POLICY",
      title: "Tenants, strata and property managers",
      content: "Repairs in rented suites or strata-managed buildings require authorization from the property owner, strata council, or managing agent for billing approval and any shared water shutoff coordination.",
      active: true,
    },
  ],
  hvac: [
    {
      category: "POLICY",
      title: "Carbon monoxide and gas odours",
      content: "If a carbon monoxide detector sounds or anyone smells rotten-egg natural gas or propane inside, occupants should leave the building immediately and contact 911 or the gas utility emergency line from outside before scheduling a service visit.",
      active: true,
    },
    {
      category: "FAQ",
      title: "Details that speed up heating and cooling service",
      content: "Sharing whether the system is a gas furnace, heat pump, boiler, or central air conditioner, its approximate age, whether the indoor fan or outdoor unit runs, and any thermostat or furnace sight-glass fault code helps the technician arrive prepared.",
      active: true,
    },
    {
      category: "POLICY",
      title: "Heat pump rebates and system sizing",
      content: "Equipment capacity and any utility or government rebate eligibility depend on a home heat-load assessment, electrical panel capacity, and current program requirements reviewed during an in-home quote.",
      active: true,
    },
  ],
  roofing: [
    {
      category: "FAQ",
      title: "Emergency roof tarping versus full roof estimates",
      content: "Active water leaks during rain or wind are prioritized for temporary weatherproofing or tarping once roof conditions are safe to access, followed by a permanent repair or replacement estimate after inspecting the roof deck.",
      active: true,
    },
    {
      category: "FAQ",
      title: "Roof details that help prepare an estimate",
      content: "Knowing the number of storeys, roof type (such as asphalt shingle, metal, cedar shake, flat torch-on membrane, or gutters), approximate roof age, and where interior ceiling staining appears helps the estimator bring the right ladder and inspection tools.",
      active: true,
    },
    {
      category: "POLICY",
      title: "Storm damage and insurance inspections",
      content: "After wind, hail, or fallen-tree damage, written inspection notes and roof photographs can be prepared for the property owner to share with their insurance adjuster.",
      active: true,
    },
  ],
  general_contractor: [
    {
      category: "FAQ",
      title: "Information needed for a renovation or project quote",
      content: "Sharing the project scope, property city or neighbourhood, whether architectural drawings or permits are already in hand, and the target start timeline helps determine whether an initial call or on-site walkthrough is the best next step.",
      active: true,
    },
    {
      category: "POLICY",
      title: "Site visits and written estimates",
      content: "Construction and renovation pricing depends on existing structural conditions, material selections, and code requirements, so written quotes are prepared after reviewing the project scope and site in person.",
      active: true,
    },
    {
      category: "POLICY",
      title: "Sub-trades, inspectors and active job sites",
      content: "Calls from sub-trades, building inspectors, or material deliveries regarding an active construction site go straight to project management so work schedules stay on track.",
      active: true,
    },
  ],
  auto_repair: [
    {
      category: "POLICY",
      title: "Flashing check-engine lights and unsafe vehicles",
      content: "A steady check-engine light can generally be scheduled for a diagnostic bay visit, whereas a flashing check-engine light, soft or lost brake pedal, severe overheating, or heavy smoke makes continued driving unsafe and towing is recommended.",
      active: true,
    },
    {
      category: "FAQ",
      title: "Drop-off diagnostics versus while-you-wait bookings",
      content: "Quick fluid services or basic inspections may fit a while-you-wait slot when scheduled ahead, while electrical faults, warning lights, drivability noises, and major repairs are best handled with a morning drop-off so technicians have full diagnostic and parts time.",
      active: true,
    },
    {
      category: "FAQ",
      title: "Vehicle details helpful at booking",
      content: "Having the vehicle's year, make, model, current symptoms or dashboard warnings, and whether it is safe to drive allows the service desk to assign the proper technician and hoist.",
      active: true,
    },
  ],
  tire_and_body: [
    {
      category: "FAQ",
      title: "Reading a tire size from the sidewall",
      content: "Passenger tire sizes appear on the rubber sidewall and driver door-jamb label as three numbers with a slash and letter, such as 225/65R17, and knowing whether seasonal tires are already mounted on their own wheels affects appointment length.",
      active: true,
    },
    {
      category: "FAQ",
      title: "Wheel-lock keys and seasonal swaps",
      content: "Vehicles fitted with locking lug nuts require the wheel-lock key socket—usually stored in the glovebox, console, or spare-tire well—to be brought in for tire changeovers, flat repairs, rotations, or brake inspections.",
      active: true,
    },
    {
      category: "POLICY",
      title: "Collision estimates and insurance claim numbers",
      content: "Collision and glass repair estimates move fastest when drivers share whether the vehicle is drivable, any active insurance claim number, and clear daylight photos of the damaged panels or glass.",
      active: true,
    },
  ],
  retail_storefront: [
    {
      category: "FAQ",
      title: "Live floor stock checks and short counter holds",
      content: "On-shelf inventory can change with walk-in shoppers during the day, so exact quantities, sizes, or colours are verified by a quick floor check and can be set aside briefly at the counter once confirmed.",
      active: true,
    },
    {
      category: "FAQ",
      title: "Hours, parking and quick store questions",
      content: "General questions about daily opening hours, location, customer parking, and store policies are answered directly right away without requiring an appointment.",
      active: true,
    },
    {
      category: "POLICY",
      title: "Receipts, exchanges and special orders",
      content: "Returns, exchanges, and special-order items follow the store's posted receipt and condition terms, and vendor lead times are confirmed directly by the counter team before promising an arrival date.",
      active: true,
    },
  ],
  salon_appointments: [
    {
      category: "FAQ",
      title: "Booking time differs by service and hair history",
      content: "Chair time varies significantly between a haircut, root touch-up, balayage, colour correction, fade, or spa session, so sharing hair length or prior colour or box-dye history helps reserve the right appointment window.",
      active: true,
    },
    {
      category: "FAQ",
      title: "Stylist requests and walk-in availability",
      content: "Guests may book with a requested stylist, barber, or esthetician or take the first available opening; same-day walk-in openings depend on cancellations.",
      active: true,
    },
    {
      category: "POLICY",
      title: "Late arrivals and rescheduling",
      content: "Arriving on time preserves the full appointment slot, and notice for cancellations or moves follows the studio's posted rescheduling window.",
      active: true,
    },
  ],
  professional: [
    {
      category: "POLICY",
      title: "Rates, eligibility and tailored advice",
      content: "Interest rates, insurance premiums, coverage terms, qualification decisions, and legal, tax, or financial advice depend on a full file review by a licensed advisor and are never quoted by the reception desk.",
      active: true,
    },
    {
      category: "POLICY",
      title: "Confidential documents and ID",
      content: "Social Insurance Numbers, bank account credentials, tax returns, income records, and government IDs are collected solely through the firm's secure client channels rather than read aloud over a regular phone call.",
      active: true,
    },
    {
      category: "FAQ",
      title: "Time-sensitive closings and partner calls",
      content: "Calls involving approaching closing dates, subject removals, filing deadlines, or partner inquiries from lenders, underwriters, realtors, or lawyers are flagged urgent for priority advisor attention.",
      active: true,
    },
  ],
  general: [
    {
      category: "FAQ",
      title: "How quotes and bookings work",
      content: "Standard hours, location details, and published service information are answered directly from the business profile, while custom quotes and special requests are confirmed by the team.",
      active: true,
    },
    {
      category: "POLICY",
      title: "Urgent requests and callbacks",
      content: "Urgent customer issues are flagged priority with the caller's callback number and brief summary so the right person follows up promptly.",
      active: true,
    },
    {
      category: "FAQ",
      title: "Suppliers and business partners",
      content: "Deliveries, vendors, and partner inquiries are logged cleanly for the owner or office without sending business partners through customer booking questions.",
      active: true,
    },
  ],
};

/** Layer-1 domain knowledge entries for the specialty (descriptive facts only; zero prices). */
export function layer1KnowledgeFor(specialty: SpecialtyKey): Layer1Starter[] {
  return LAYER1_KB[specialty].map((item) => ({ ...item }));
}

const SPECIALTY_PROMPT_RULES: Record<SpecialtyKey, string> = {
  electrical: `Electrical triage:
- If there is active sparking, arcing, smoke, or a burning smell from a panel or outlet, tell them to stay clear (call 911 if there is fire or smoke) and take an urgent dispatch message.
- Ask if the whole street or neighbourhood is out (power utility issue) or just one circuit or part of their panel.
- Capture residential or commercial, rough scope (breaker/troubleshooting, panel upgrade, EV charger), and service address. If photo texting is on, invite a clear photo of the electrical panel or breaker label.`,

  plumbing: `Plumbing & drain triage:
- If they smell natural gas or propane, tell them to leave right away and call 911 or the gas utility from outside.
- For an active leak, burst pipe, or flooding, flag an urgent callback and calmly ask if they know where their main water shutoff valve is.
- Distinguish one slow fixture vs multiple fixtures or downstairs gurgling (main line), and gas vs electric tank for water heaters. If a tenant or strata unit, note who approves billing (owner/property manager) plus address.`,

  hvac: `HVAC & heating/cooling triage:
- If a carbon monoxide alarm is sounding or they smell gas, tell them to evacuate immediately and call 911 from outside; never troubleshoot a gas or CO leak.
- Flag no-heat in cold weather (especially with infants, seniors, or vulnerable occupants) or critical cooling loss as urgent.
- Ask system type (gas furnace, heat pump, boiler, central AC), whether the fan or outdoor unit runs, and any error code shown. Never promise rebate amounts or eligibility.`,

  roofing: `Roofing & exteriors triage:
- Ask right away whether water is actively leaking inside now (urgent tarping/repair) or if they want an estimate for a reroof, repair, or gutters.
- For estimates or leaks, ask number of storeys, roof material if known (asphalt shingle, metal, cedar, flat torch-on), and property address so the crew plans ladder access. Never promise a technician will climb a wet or icy roof in a storm.`,

  general_contractor: `General contracting & trades triage:
- If a sub-trade, building inspector, or material supplier calls about an active site, skip customer intake—capture name, company, site/project, and pass a direct message to the owner.
- For new projects, capture rough scope, property city or address, whether drawings or municipal permits exist, and target timeframe. Never ballpark renovation budgets over the phone.`,

  auto_repair: `Auto repair triage:
- Identify quickly whether they want a service booking, a status update on a car already in the shop (take name, vehicle, callback number—never guess completion time), or are a parts vendor/other shop (route straight to a parts/owner message).
- For service bookings, capture Year, Make, and Model, symptom or service needed, and whether it is drivable (warn against driving with a flashing check-engine light, brake loss, or overheating). Ask drop-off vs waiting preference. Never ask for home street address unless arranging a tow.`,

  tire_and_body: `Tire, wheel & collision body triage:
- Tires/wheels: ask Year, Make, Model, sidewall tire size if known (for example "two sixty-five, seventy, R seventeen"), whether seasonal tires are mounted on rims or loose, whether they store tires with the shop, and remind them about the wheel-lock key.
- Collision/glass: ask if everyone is safe, whether the vehicle is drivable, and whether they have an insurance or ICBC claim number. Do not ask for home street address unless arranging a tow.`,

  retail_storefront: `Retail storefront Answer-First rules:
- If the caller asks for opening hours, location, parking, return policy, or a general store question, answer immediately in one crisp sentence and NEVER demand their name or phone number just to answer an FAQ.
- For stock checks, never guarantee shelf stock from memory: offer a quick physical floor check with a callback or short counter hold, capturing name, callback number, and exact item, size, or colour. Route couriers and vendors straight to a brief message.`,

  salon_appointments: `Salon, barber & spa Answer-First rules:
- Answer quick questions about hours, parking, location, or general services right away without asking for contact details first.
- When booking, clarify the exact service (cut, root touch-up, balayage or blonding, fade, nails, lashes, spa treatment), whether they want a specific stylist or first available, and—for colour or blonding—brief hair history so enough chair time is booked.`,

  professional: `Broker & professional practice rules:
- Never quote interest rates, insurance premiums, approval odds, eligibility, or legal, tax, or financial advice—book a consultation or take a message for the advisor.
- Never ask for or accept Social Insurance Numbers, banking logins, account numbers, or tax/ID files on the call. Prioritize urgent closing dates, filing deadlines, and calls from lenders, underwriters, realtors, or lawyers.`,

  general: `Service flow:
- Answer quick factual questions (hours, location, policies) directly from the knowledge base before asking for contact details; collect caller details when booking, quoting, or taking a message. Route vendors and deliveries separately from customer inquiries.`,
};

/** Behavioral prompt section tailored to the account's industry or trade. */
export function specialtyPromptRules(specialty: SpecialtyKey): string {
  return SPECIALTY_PROMPT_RULES[specialty];
}

/** Plain names for the specialties (CRM labels). */
export const SPECIALTY_LABELS: Record<SpecialtyKey, string> = {
  electrical: "Electrical",
  plumbing: "Plumbing & drains",
  hvac: "Heating & cooling",
  roofing: "Roofing & exteriors",
  general_contractor: "Contracting & home services",
  auto_repair: "Auto repair",
  tire_and_body: "Tires, glass & collision",
  retail_storefront: "Retail store",
  salon_appointments: "Salon, barber & spa",
  professional: "Professional services",
  general: "General business",
};
