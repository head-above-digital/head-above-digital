// Sample receptionists (pure; unit tested): one ready-to-call agent per trade and size, each for a
// made-up local company, so the team can demo "this is how it sounds for a plumber like you" and
// copy a starting point. Each sample is its own CRM account (industry + employees), so the normal
// machinery picks its template, trade rules, personalization and trade voice. The facts here fill
// the template's "TO FILL IN" entries and add what the business's size changes about the calls.
//
// The companies are invented. Don't rename them after real local businesses.

import { SPECIALTY_KEYS, type SpecialtyKey } from "./trade-playbooks";
import { tradeVoiceSpec, VOICE_STYLES, type VoiceStyle } from "./trade-voices-rules";

export const SAMPLE_TAG = "sample";

export type SampleFact = { category: string; title: string; content: string };

export type SampleCompany = {
  key: string; // the trade voice key: `${specialty}:${style}`
  specialty: SpecialtyKey;
  style: VoiceStyle;
  company: string;
  industry: string; // resolves back to the specialty (specialtyFor)
  employees: number; // resolves to the style (owner-run vs front desk)
  receptionist: string; // matches the voice's gender
  city: string;
  facts: SampleFact[]; // hours, area, pricing, and how calls are handled at this size
};

type Base = { industry: string; local: { company: string; employees: number }; office: { company: string; employees: number }; hours: Record<VoiceStyle, string>; area: Record<VoiceStyle, string>; pricing: Record<VoiceStyle, string> };

const TRADE_AREA = {
  local: "Based in Abbotsford, BC. Serves Abbotsford, Mission and east Langley. Jobs further out are booked when the owner can fit them in.",
  office: "Office and warehouse in Langley, BC. Serves the Fraser Valley and Metro Vancouver from Surrey to Chilliwack, with crews dispatched from Langley each morning.",
};

const BASES: Record<SpecialtyKey, Base> = {
  electrical: {
    industry: "Electrician",
    local: { company: "Brightwire Electric", employees: 2 },
    office: { company: "Coastline Electrical Services", employees: 16 },
    hours: { local: "Monday to Friday, 7:30 a.m. to 4:30 p.m. Closed weekends and statutory holidays. Urgent safety calls are passed to the owner after hours.", office: "Office open Monday to Friday, 7 a.m. to 5 p.m., and Saturday 8 a.m. to noon. An on-call electrician covers emergencies 24/7, including holidays." },
    area: TRADE_AREA,
    pricing: { local: "Service calls have a flat call-out charge that includes the first half hour; the electrician quotes any larger job on site before starting. Panel upgrades and EV chargers are quoted after a site visit.", office: "Service calls are billed at an hourly rate with a minimum call-out; after-hours emergency calls cost more. Panel upgrades, EV chargers and renovations get a written quote after a free estimate visit." },
  },
  plumbing: {
    industry: "Plumbing & drains",
    local: { company: "Kettle Creek Plumbing", employees: 2 },
    office: { company: "Valleywide Plumbing & Drains", employees: 18 },
    hours: { local: "Monday to Friday, 8 a.m. to 5 p.m. Burst pipes and active leaks are passed to the owner any time.", office: "Office open Monday to Saturday, 7 a.m. to 6 p.m. Emergency plumbers on call 24/7 for leaks, floods, no hot water and backed-up drains." },
    area: TRADE_AREA,
    pricing: { local: "A flat call-out charge covers the visit and diagnosis; the plumber quotes the repair before starting. Hot water tank replacements are quoted by tank size and type.", office: "Hourly service rate with a minimum call-out, higher after hours. Drain camera inspections, hot water tanks and repiping get a written quote first." },
  },
  hvac: {
    industry: "Heating & cooling (HVAC)",
    local: { company: "Snowcap Heating & Cooling", employees: 2 },
    office: { company: "Cascade Comfort Systems", employees: 20 },
    hours: { local: "Monday to Friday, 8 a.m. to 5 p.m. No-heat calls in cold weather are passed to the owner after hours.", office: "Office open Monday to Friday, 7 a.m. to 6 p.m., Saturday 9 a.m. to 3 p.m. Technicians on call 24/7 for no heat and no cooling." },
    area: TRADE_AREA,
    pricing: { local: "Furnace and heat pump service calls have a flat diagnostic fee; repairs are quoted before work starts. Annual maintenance is a set price per system.", office: "Flat diagnostic fee per visit, with an after-hours rate. Maintenance plans are billed yearly. New furnaces, heat pumps and AC are quoted after a free in-home assessment; rebate eligibility is confirmed by the office." },
  },
  roofing: {
    industry: "Roofing & gutters",
    local: { company: "Ridgeback Roofing", employees: 2 },
    office: { company: "Summit Line Roofing & Exteriors", employees: 22 },
    hours: { local: "Monday to Friday, 7 a.m. to 4 p.m., weather permitting. Active leaks get a callback the same day.", office: "Office open Monday to Friday, 8 a.m. to 5 p.m. An emergency crew handles active leaks and storm tarping 7 days a week." },
    area: TRADE_AREA,
    pricing: { local: "Repairs and reroofs are quoted after the owner sees the roof; estimates are free. Small repairs may be quoted from clear photos.", office: "Free written estimates for reroofs, repairs, gutters and siding, booked through the office. Emergency tarping is billed separately from the permanent repair." },
  },
  general_contractor: {
    industry: "General contractor & renovations",
    local: { company: "Timberwell Renovations", employees: 2 },
    office: { company: "Granite Peak Builders", employees: 20 },
    hours: { local: "Monday to Friday, 7:30 a.m. to 5 p.m. The owner returns calls in the evening.", office: "Office open Monday to Friday, 8 a.m. to 5 p.m. Site crews work Monday to Saturday." },
    area: TRADE_AREA,
    pricing: { local: "Every project is quoted after a site visit. Small jobs may be done on a time-and-materials basis, agreed up front.", office: "Projects start with a free consultation, then a detailed written estimate. Larger renovations can include design and permit drawings for a separate fee." },
  },
  auto_repair: {
    industry: "Auto repair",
    local: { company: "Mapleway Auto Care", employees: 3 },
    office: { company: "Crossroads Automotive Centre", employees: 14 },
    hours: { local: "Monday to Friday, 8 a.m. to 5 p.m. Closed weekends.", office: "Monday to Friday, 7:30 a.m. to 6 p.m., Saturday 8 a.m. to 4 p.m. Early drop-off and after-hours key drop available." },
    area: { local: "One shop on South Fraser Way in Abbotsford, BC, with street parking out front.", office: "8-bay shop in Langley, BC, near the Langley Bypass, with a customer lounge and free shuttle within 5 km." },
    pricing: { local: "Diagnostics have a set fee that goes toward the repair if the customer goes ahead. Repairs are quoted after inspection; nothing extra is done without the customer's approval.", office: "Set diagnostic fee, and every repair is quoted and approved before work starts. Oil changes and tire swaps are set prices; the service advisor confirms them when booking." },
  },
  tire_and_body: {
    industry: "Tires, auto glass & collision",
    local: { company: "Gravel Road Tire & Wheel", employees: 3 },
    office: { company: "Harbourview Collision & Glass", employees: 15 },
    hours: { local: "Monday to Friday, 8 a.m. to 5 p.m., and Saturday 9 a.m. to 2 p.m. during the spring and fall tire rush.", office: "Monday to Friday, 7:30 a.m. to 5:30 p.m. Estimates by appointment; tows accepted any time through the towing partner." },
    area: { local: "Shop in Mission, BC, off Lougheed Highway. Seasonal tire storage on site.", office: "Collision and glass centre in Surrey, BC, with a second estimating location in Abbotsford. ICBC claims accepted at both." },
    pricing: { local: "Seasonal tire changeovers are a set price on rims, more for mount and balance on loose tires. Storage is a set price per season. Tire prices depend on size and brand.", office: "Collision estimates are free. Insurance and ICBC claims are billed to the claim, minus the deductible. Windshield replacements are quoted by vehicle." },
  },
  retail_storefront: {
    industry: "Retail store",
    local: { company: "Cedar & Twine Home Goods", employees: 3 },
    office: { company: "Westbrook Outdoor Supply", employees: 28 },
    hours: { local: "Tuesday to Saturday, 10 a.m. to 5:30 p.m., Sunday noon to 4 p.m. Closed Mondays.", office: "Monday to Saturday, 9 a.m. to 8 p.m., Sunday 10 a.m. to 6 p.m. Holiday hours are posted on the website." },
    area: { local: "Shop on Essendene Avenue in downtown Abbotsford, BC. Free street parking.", office: "Large store at a Langley, BC shopping centre with free parking. Online orders can be picked up at the customer service desk." },
    pricing: { local: "Prices are on the shelf tags. Returns within 14 days with a receipt, for store credit.", office: "Prices match the website. Returns within 30 days with a receipt for a refund; price matching on identical items from local competitors." },
  },
  salon_appointments: {
    industry: "Hair salon & spa",
    local: { company: "Willow Lane Hair Studio", employees: 2 },
    office: { company: "Bluewater Salon & Spa", employees: 14 },
    hours: { local: "Tuesday to Saturday, 9 a.m. to 6 p.m., Thursday until 8 p.m. Closed Sunday and Monday.", office: "Monday to Saturday, 9 a.m. to 8 p.m., Sunday 10 a.m. to 5 p.m." },
    area: { local: "Small studio in Mission, BC, with parking behind the building.", office: "Full-service salon and spa in White Rock, BC, with free customer parking." },
    pricing: { local: "Cuts and colour are priced by service and hair length; colour starts with a consultation. 24 hours' notice to cancel or reschedule.", office: "Prices vary by stylist level and service. New colour clients need a patch test 48 hours before. 24 hours' notice to cancel, or a cancellation fee applies." },
  },
  professional: {
    industry: "Mortgage broker",
    local: { company: "Alder Mortgage Advisors", employees: 2 },
    office: { company: "Fraserbridge Mortgage & Insurance Group", employees: 15 },
    hours: { local: "Monday to Friday, 9 a.m. to 5 p.m. Evening appointments by request.", office: "Monday to Friday, 8:30 a.m. to 6 p.m., Saturday by appointment." },
    area: { local: "Office in Abbotsford, BC. Meetings in person, by phone or by video; clients anywhere in BC.", office: "Offices in Langley and Surrey, BC. Meetings in person or by video; clients across BC and Alberta." },
    pricing: { local: "Mortgage advice is usually free to the borrower: the broker is paid by the lender. Any fee is explained in writing before the client commits.", office: "Brokers are normally paid by the lender, so there is no cost to most borrowers. Any fee is disclosed in writing first. Insurance advisors are paid by the insurer." },
  },
  general: {
    industry: "Local business services",
    local: { company: "Corner Post Services", employees: 2 },
    office: { company: "Evergreen Business Services", employees: 15 },
    hours: { local: "Monday to Friday, 9 a.m. to 5 p.m.", office: "Monday to Friday, 8 a.m. to 6 p.m., Saturday 10 a.m. to 2 p.m." },
    area: { local: "Based in Abbotsford, BC, serving the Fraser Valley.", office: "Office in Langley, BC, serving the Fraser Valley and Metro Vancouver." },
    pricing: { local: "Quotes are given after a short conversation about what's needed.", office: "Standard services have set prices; custom work is quoted in writing first." },
  },
};

const f = (category: string, title: string, local: string, office: string) => ({ category, title, local, office });

/** The template's trade-specific "TO FILL IN" entries, filled for the small and the larger sample. */
const EXTRA: Record<SpecialtyKey, ReturnType<typeof f>[]> = {
  electrical: [
    f("SERVICE", "Electrical services offered", "Residential troubleshooting, breakers and outlets, lighting, panel upgrades, EV chargers and small renovations. No commercial or industrial work, and no new-home wiring.", "Residential and light commercial: troubleshooting, panel and service upgrades, EV chargers, generators, renovations, new construction wiring, and tenant improvements. No high-voltage industrial work."),
    f("POLICY", "Call-out fees, permits and after-hours", "The call-out charge covers the visit and first half hour. Permits are pulled for panel upgrades and new circuits and included in the quote. After-hours help is only for safety issues, at a higher rate.", "Minimum call-out on every visit, with a higher after-hours rate. Permits and inspections are arranged by the office and included in quotes. Estimates for upgrades and renovations are free; troubleshooting is billed."),
    f("POLICY", "Licences, insurance and warranty", "Licensed electrical contractor with Technical Safety BC, fully insured and covered by WorkSafeBC. One-year workmanship warranty.", "Licensed electrical contractor with Technical Safety BC, red-seal electricians, liability insurance and WorkSafeBC coverage. Two-year workmanship warranty; manufacturer warranties on equipment."),
  ],
  plumbing: [
    f("SERVICE", "Plumbing and drain services", "Leaks, faucets and toilets, drain clearing, hot water tank replacements and small renovations. No hydro-jetting or sewer line replacements: those are referred out.", "Leaks and repairs, drain clearing, camera inspections, hydro-jetting, hot water tanks and tankless units, perimeter drains, sewer lines, gas fitting and renovation plumbing."),
    f("POLICY", "Call-out fee and emergency dispatch", "The call-out charge covers the visit and diagnosis. Emergencies after hours are passed to the owner and cost more. Camera inspections are not offered.", "Dispatch fee on every visit, higher after hours and on holidays. Camera inspections and hydro-jetting are priced separately and quoted first."),
    f("POLICY", "Warranty and strata / tenant work", "One-year workmanship warranty. Tenants need the owner's or property manager's OK before work that isn't an emergency.", "Two-year workmanship warranty, plus manufacturer warranties on tanks. For tenants and strata units, the owner, landlord or property manager approves and pays; the office confirms before booking non-emergency work."),
  ],
  hvac: [
    f("SERVICE", "Heating and cooling systems serviced", "Gas furnaces, heat pumps, central air and ductless mini-splits; most major brands. No boilers or commercial rooftop units.", "Gas and electric furnaces, heat pumps, central air, ductless mini-splits, boilers, ductwork, and light commercial rooftop units. All major brands."),
    f("POLICY", "Diagnostic fees and maintenance plans", "A flat diagnostic fee, credited toward the repair if the customer goes ahead. Yearly tune-ups at a set price per system.", "Flat diagnostic fee, with a higher after-hours rate. Maintenance plan members get yearly tune-ups, priority booking and a repair discount."),
    f("POLICY", "Rebates, financing and warranties", "One-year labour warranty on repairs; manufacturer parts warranties apply. Rebates are discussed during the in-home quote.", "Financing is available on new systems. Up to 10-year parts and labour warranties on installs, depending on the equipment. Rebate eligibility is checked by the office during the in-home assessment, never promised by phone."),
  ],
  roofing: [
    f("SERVICE", "Roofing and exterior services", "Asphalt shingle repairs and reroofs, leak repairs, and gutter cleaning on houses. No flat, metal or commercial roofs.", "Asphalt shingle, metal, cedar and flat torch-on roofs, leak repairs, gutters, siding, skylights and soffits, for homes, strata and commercial buildings."),
    f("POLICY", "Estimates and emergency tarping", "Estimates are free. The owner tarps active leaks when it's safe; nobody goes on a roof in high wind, ice or heavy rain.", "Free written estimates. The emergency crew tarps active leaks 7 days a week when conditions are safe; storm tarping is billed separately from the repair."),
    f("POLICY", "Warranty and WCB / insurance", "Five-year workmanship warranty on reroofs, plus the shingle manufacturer's warranty. Fully insured with WorkSafeBC coverage.", "Ten-year workmanship warranty on reroofs, and manufacturer system warranties. Liability insurance and WorkSafeBC coverage; certificates available to strata and property managers."),
  ],
  general_contractor: [
    f("SERVICE", "Services offered", "Bathroom and kitchen updates, decks, basement finishing and repairs. No additions or new homes.", "Full renovations, additions, basement suites, kitchens and bathrooms, decks, and design-build projects. Commercial tenant improvements by request."),
    f("POLICY", "Estimates and emergencies", "Estimates are free after a site visit. No emergency service: urgent leaks or electrical problems go to the right trade.", "Free consultation and written estimate. Design and permit drawings are a separate fee. Existing clients with an active project can reach the site supervisor for urgent site issues."),
    f("POLICY", "Licences, insurance and warranty", "Fully insured with WorkSafeBC coverage. One-year workmanship warranty.", "Licensed residential builder in BC, with home warranty insurance on qualifying projects, liability insurance and WorkSafeBC coverage. Two-year workmanship warranty on renovations."),
  ],
  auto_repair: [
    f("SERVICE", "Services and vehicles", "Maintenance, brakes, suspension, diagnostics and BC inspections on most cars and light trucks. No diesel, EV battery work or European specialty repairs.", "Full maintenance and repair on cars, light trucks and hybrids: diagnostics, brakes, engines, transmissions, AC, alignments and fleet service. EV maintenance (not battery repair). Light diesel."),
    f("FAQ", "Shuttle, loaners and waiting", "Small waiting area for short jobs. No loaners; keys can go in the drop box after hours.", "Customer lounge with Wi-Fi, a free shuttle within 5 km, and a few loaner cars booked in advance. After-hours key drop."),
    f("POLICY", "Warranty and diagnostics", "One-year, 20,000 km warranty on parts and labour. The diagnostic fee goes toward the repair if done here.", "Two-year, 40,000 km nationwide warranty on parts and labour. The diagnostic fee goes toward the repair if approved."),
  ],
  tire_and_body: [
    f("SERVICE", "Tires, alignments and collision services", "Seasonal tire changeovers, new tires in most sizes, flat repairs, balancing and tire storage. No alignments or bodywork: those are referred to a partner shop.", "Collision repair, paint, auto glass, windshield chip repair, paintless dent repair and ICBC claims, plus alignments after repairs. Tires are referred to a partner."),
    f("FAQ", "Tire storage, on-rim swaps and loaners", "Seasonal storage on site. On-rim swaps take about 30 minutes; loose tires need mounting and balancing and take longer. No loaner cars.", "ICBC-accredited (c.a.r. shop), so many claims go straight through. Courtesy cars or rentals are arranged through the claim. Estimates by appointment."),
    f("POLICY", "Wheel torque re-checks and warranty", "Free lug-nut torque re-check after the first 100 km. Road-hazard coverage available on new tires.", "Lifetime workmanship warranty on collision repairs for as long as the customer owns the vehicle. Glass replacements carry a leak warranty."),
  ],
  retail_storefront: [
    f("SERVICE", "What we sell and do", "Home decor, candles, kitchen linens and local artisan gifts. Gift wrapping is free. Walk-in only.", "Camping, hiking, paddling and outdoor clothing, plus bike and ski tuning in the service shop (booked ahead) and equipment rentals."),
    f("POLICY", "Returns and exchanges", "Returns within 14 days with a receipt, for store credit. Sale items are final.", "Returns within 30 days with a receipt for a refund to the original payment. Used rentals and tuned gear can't be returned. Price match on identical items from local stores."),
    f("FAQ", "Stock, special orders and delivery", "Stock can be checked by phone and held for 24 hours. Local delivery in Abbotsford on Fridays.", "Staff can check stock and hold items for 48 hours. Online orders ready for pickup in 2 hours. Special orders on most brands take 1 to 2 weeks."),
  ],
  salon_appointments: [
    f("SERVICE", "Services and appointment durations", "Women's and men's cuts (45 minutes), root touch-ups (90 minutes), highlights and balayage (2 to 3 hours), and blow-outs.", "Cuts, colour, balayage, extensions, keratin treatments, men's grooming, nails, lashes and brows, facials and massage. Colour appointments run 2 to 4 hours."),
    f("FAQ", "Stylists, walk-ins and parking", "Two stylists, Megan and Tara. Appointments only, no walk-ins. Parking behind the building.", "Junior, senior and master stylists at different prices, plus colour specialists and spa therapists. Walk-ins welcome for men's cuts when there's a gap. Colour changes start with a consultation."),
    f("POLICY", "Cancellation, deposits and late arrivals", "24 hours' notice to cancel or move an appointment. Arriving more than 15 minutes late may mean a shorter service.", "24 hours' notice to cancel, or a cancellation fee. Deposits on colour sessions over 3 hours and on spa packages. More than 15 minutes late may need rebooking."),
  ],
  professional: [
    f("SERVICE", "Services offered", "Mortgages for purchases, renewals, refinances and first-time buyers. No commercial mortgages or insurance.", "Residential and rental-property mortgages, renewals, refinances, self-employed and new-to-Canada borrowers, plus life, critical illness and home insurance."),
    f("FAQ", "How a first meeting works", "A free 30-minute call or meeting to understand the client's goals. Have recent pay stubs or tax returns handy.", "A free 30 to 45 minute consultation with a broker, in person or by video. The office sends a document checklist before the meeting."),
    f("POLICY", "Partner and urgent calls", "Lenders, lawyers and realtors working on an active file get a callback from Priya the same day. Closing dates in the next week are urgent.", "Lenders, underwriters, realtors and lawyers on an active file are passed straight to that file's broker. Closing dates and subject removals in the next 5 days are urgent."),
  ],
  general: [
    f("SERVICE", "Services offered", "Errands, small office help and local business support. Quoted per job.", "Bookkeeping help, office support, courier and errand services, and event help for local businesses."),
  ],
};

type Group = "trades" | "auto" | "salon" | "retail" | "professional" | "general";
const GROUP: Record<SpecialtyKey, Group> = {
  electrical: "trades", plumbing: "trades", hvac: "trades", roofing: "trades", general_contractor: "trades",
  auto_repair: "auto", tire_and_body: "auto", salon_appointments: "salon", retail_storefront: "retail", professional: "professional", general: "general",
};

const OWNERS: Record<SpecialtyKey, string> = {
  electrical: "Dave", plumbing: "Mike", hvac: "Rob", roofing: "Kyle", general_contractor: "Jason",
  auto_repair: "Tony", tire_and_body: "Steve", retail_storefront: "Jenna", salon_appointments: "Megan", professional: "Priya", general: "Chris",
};

/** What the business's size changes about how calls are handled (descriptive facts, no instructions). */
function sizeFacts(sp: SpecialtyKey, style: VoiceStyle, company: string, employees: number): SampleFact[] {
  const owner = OWNERS[sp];
  const g = GROUP[sp];
  if (style === "local") {
    const who: Record<Group, string> = {
      trades: `${company} is owner-run: ${owner}, the owner, does most of the work himself with one helper. He's usually on a job, so calls are answered by the receptionist, and ${owner} returns messages between jobs and in the evening, usually the same day.`,
      auto: `${company} is a small owner-run shop with ${employees} people. ${owner}, the owner, is usually under a car, so the receptionist books work and takes messages, and ${owner} calls back between jobs.`,
      salon: `${company} is a small studio: ${owner}, the owner, and one other stylist. They're with clients most of the day, so the receptionist books appointments and takes messages, and they return calls between clients.`,
      retail: `${company} is a small owner-run shop with ${employees} people. ${owner}, the owner, is often on the floor or doing deliveries, so the receptionist answers questions, checks requests and takes messages.`,
      professional: `${company} is a small practice: ${owner}, the broker, and an assistant. ${owner} is often in client meetings, so the receptionist books consultations and takes messages, and ${owner} returns calls the same business day.`,
      general: `${company} is a small owner-run business. ${owner}, the owner, returns messages the same day.`,
    };
    return [
      { category: "FAQ", title: "Who answers and calls back", content: who[g] },
      { category: "FAQ", title: "Team size", content: `${company} has ${employees === 2 ? "two people" : `${employees} people`}. The owner, ${owner}, handles quotes and billing questions personally.` },
    ];
  }
  const teams: Record<Group, string> = {
    trades: `${company} has about ${employees} people: service coordinators who book and dispatch, estimators who handle quotes and larger projects, field crews, and an office team for billing and warranty questions. An on-call technician handles after-hours emergencies.`,
    auto: `${company} has about ${employees} people: service advisors who book work and give updates, licensed technicians, a parts person and a shop manager. Status updates on cars in the shop come from the service advisors.`,
    salon: `${company} has about ${employees} people: stylists at junior, senior and master levels, colour specialists, estheticians in the spa, and a front desk team that manages bookings and gift cards.`,
    retail: `${company} has about ${employees} people across departments, a customer service desk for orders, returns and holds, and a store manager for complaints and special orders.`,
    professional: `${company} has about ${employees} people: several mortgage brokers, insurance advisors, and an office team that handles documents and appointments. Existing clients have a named advisor.`,
    general: `${company} has about ${employees} people: a front desk, an operations team and a manager who handles escalations.`,
  };
  const routing: Record<Group, string> = {
    trades: "Calls are routed by type: new service calls and bookings to dispatch, quotes and renovations to the estimators, invoices and warranty to the office, and suppliers or inspectors to the operations manager.",
    auto: "Calls are routed by type: new bookings and status updates to the service advisors, parts suppliers to the parts desk, and warranty or complaints to the shop manager.",
    salon: "Calls are routed by type: bookings and changes to the front desk, colour consultations to a colour specialist, spa packages and group bookings to the spa coordinator.",
    retail: "Calls are routed by type: stock checks and holds to the department, online orders and returns to customer service, and vendors to the store manager.",
    professional: "Calls are routed by type: new clients to the next available advisor, existing clients to their own advisor, and lenders, lawyers and realtors straight to the advisor on the file.",
    general: "Calls are routed by type: new enquiries to the front desk, existing customers to their contact, and suppliers to operations.",
  };
  return [
    { category: "FAQ", title: "Team and departments", content: teams[g] },
    { category: "POLICY", title: "Who handles what", content: routing[g] },
  ];
}

const SAMPLE_NAMES = {
  female: ["Ava", "Nora", "Leah", "Claire", "Maya", "Hannah", "Sophie", "Emma", "Chloe", "Olivia", "Ruby", "Jade", "Tessa", "Lily", "Paige", "Erin", "Kate", "Amy", "Zoe", "Ella", "Mia", "Rose"],
  male: ["Owen", "Liam", "Ben", "Noah", "Ethan", "Luke", "Sam", "Ryan", "Jack", "Cole", "Evan", "Adam", "Matt", "Nick", "Dylan", "Tyler", "Eric", "Josh", "Kevin", "Mark", "Paul", "Ian"],
};

export function sampleCompany(specialty: SpecialtyKey, style: VoiceStyle): SampleCompany {
  const b = BASES[specialty];
  const voice = tradeVoiceSpec(specialty, style);
  // A different name for each sample with the same voice gender.
  const sameGender = SPECIALTY_KEYS.flatMap((sp) => VOICE_STYLES.map((st) => tradeVoiceSpec(sp, st))).filter((v) => v.gender === voice.gender);
  const names = SAMPLE_NAMES[voice.gender];
  const { company, employees } = b[style];
  return {
    key: voice.key,
    specialty,
    style,
    company,
    industry: b.industry,
    employees,
    receptionist: names[sameGender.findIndex((v) => v.key === voice.key)]!,
    city: style === "local" ? "Abbotsford, BC" : "Langley, BC",
    facts: [
      { category: "HOURS", title: "Business hours", content: b.hours[style] },
      { category: "LOCATION", title: "Address and service area", content: b.area[style] },
      { category: "PRICING", title: "Pricing", content: b.pricing[style] },
      ...EXTRA[specialty].map((x) => ({ category: x.category, title: x.title, content: x[style] })),
      ...sizeFacts(specialty, style, company, employees),
    ],
  };
}

export function allSampleCompanies(): SampleCompany[] {
  return SPECIALTY_KEYS.flatMap((sp) => VOICE_STYLES.map((st) => sampleCompany(sp, st)));
}

