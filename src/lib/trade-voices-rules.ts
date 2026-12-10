// Trade voices: a designed ElevenLabs voice for each trade and business size (pure; unit tested).
//
// A small owner-run business sounds like the owner's right hand: relaxed, local, plain-spoken.
// A bigger one sounds like a front desk: polished, efficient, calm. Each voice is designed in
// ElevenLabs from the description below (CRM → Settings → Trade voices), saved to the account, and
// suggested when a receptionist is created for a business in that trade and size.

import { sizeBandFor, type SizeBand } from "./personalization-rules";
import { specialtyFor, SPECIALTY_KEYS, SPECIALTY_LABELS, type SpecialtyKey } from "./trade-playbooks";

export type VoiceStyle = "local" | "office";
export const VOICE_STYLES: VoiceStyle[] = ["local", "office"];
export const VOICE_STYLE_LABELS: Record<VoiceStyle, string> = { local: "Owner-run (small)", office: "Front desk (larger)" };

export type TradeVoiceSpec = {
  key: string; // `${specialty}:${style}`
  specialty: SpecialtyKey;
  style: VoiceStyle;
  name: string; // the voice's name in ElevenLabs
  gender: "female" | "male";
  description: string; // the voice design prompt (20–1000 characters)
  sample: string; // what the previews say (100–1000 characters)
  tone: string; // added to the receptionist's persona so the words match the voice
};

export const tradeVoiceKey = (specialty: SpecialtyKey, style: VoiceStyle) => `${specialty}:${style}`;

/** Small businesses get the local voice; mid-size and up get the front-desk voice. Unknown size: local. */
export function styleForBand(band: SizeBand | null): VoiceStyle {
  return band === "mid" || band === "large" ? "office" : "local";
}

const CANADIAN = "Neutral Canadian English accent, clear on a phone line, natural pacing with no announcer or radio delivery.";

type Spec = Omit<TradeVoiceSpec, "key" | "specialty" | "style" | "name"> & { name: string };

const SPECS: Record<SpecialtyKey, Record<VoiceStyle, Spec>> = {
  electrical: {
    local: {
      name: "Sparky Local",
      gender: "male",
      description: `Friendly man in his thirties answering the phone for a small local electrical contractor. Relaxed, practical and steady, like a tradesperson's partner who knows the work. Warm mid-range voice, plain-spoken, calm when someone describes sparks or a burning smell. ${CANADIAN}`,
      sample: "Thanks for calling, this is the electrical line. If you've got a breaker that keeps tripping or a panel that's warm to the touch, tell me what's going on and I'll get one of our electricians out to you as soon as we can.",
      tone: "Plain-spoken and practical, like the owner's right hand. Calm and safety-first when someone describes sparks, heat or a burning smell.",
    },
    office: {
      name: "Sparky Front Desk",
      gender: "female",
      description: `Professional woman in her thirties at the front desk of an established electrical company. Clear, efficient and reassuring, with a confident service-coordinator manner. Bright but measured. ${CANADIAN}`,
      sample: "Good morning, thanks for calling. I can book a service call, set up a quote for a panel upgrade or EV charger, or get an urgent message to our on-call electrician. What can I help you with today?",
      tone: "Polished and efficient, like an experienced service coordinator. Confident about routing calls to the right person.",
    },
  },
  plumbing: {
    local: {
      name: "Pipeline Local",
      gender: "male",
      description: `Easygoing, reassuring man in his forties answering for a small family plumbing business. Unhurried and kind, the voice you want when water is on the floor. Slightly deep, friendly, down to earth. ${CANADIAN}`,
      sample: "Thanks for calling. If water's coming through somewhere it shouldn't, the first thing to do is shut off your main valve, and then tell me where you are. I'll get the details to our plumber right away so we can get someone out to you.",
      tone: "Calm and reassuring, down to earth, like a family business that's seen every leak. Slows down for stressed callers.",
    },
    office: {
      name: "Pipeline Front Desk",
      gender: "female",
      description: `Warm, capable woman in her thirties at the dispatch desk of a busy plumbing and drain company. Organised and quick without sounding rushed, kind to stressed callers. ${CANADIAN}`,
      sample: "Thanks for calling, you've reached dispatch. Whether it's a backed-up drain, a hot water tank or a leak that can't wait, I can get you booked in or flag it as urgent for our on-call team. What's happening at your place?",
      tone: "Organised dispatcher: warm, quick and clear. Triages urgency first, then books.",
    },
  },
  hvac: {
    local: {
      name: "Comfort Local",
      gender: "male",
      description: `Friendly, steady man in his thirties answering for a small heating and cooling company. Approachable and knowledgeable, the kind of voice that puts you at ease when the furnace quits in January. ${CANADIAN}`,
      sample: "Thanks for calling. No heat is no fun, so let's get you sorted. Tell me what kind of system you've got, a furnace or a heat pump, and whether it's running at all, and I'll get our technician lined up for you.",
      tone: "Approachable and reassuring, practical about getting heat or cooling back on fast.",
    },
    office: {
      name: "Comfort Front Desk",
      gender: "female",
      description: `Bright, professional woman in her thirties at the front desk of an established HVAC company. Clear and friendly, comfortable explaining maintenance plans and booking service calls. ${CANADIAN}`,
      sample: "Thank you for calling. I can book a furnace or heat pump repair, schedule your annual maintenance, or set up a free quote for a new system. Which of those can I help you with today?",
      tone: "Professional and friendly front desk, clear about service options and next steps.",
    },
  },
  roofing: {
    local: {
      name: "Ridgeline Local",
      gender: "male",
      description: `Down-to-earth man in his forties answering for a small local roofing crew. Straightforward, friendly and confident, slightly gravelly, like someone who's been on a lot of roofs. ${CANADIAN}`,
      sample: "Thanks for calling. If water's coming in right now, let's get that looked after first, and if you're after a quote for a new roof or some repairs, I can set that up too. What's going on with the roof?",
      tone: "Straightforward and friendly, like a crew that's been on a lot of roofs. Never promises a climb in unsafe weather.",
    },
    office: {
      name: "Ridgeline Front Desk",
      gender: "female",
      description: `Confident, organised woman in her thirties at the office of an established roofing and exteriors company. Professional and warm, good at booking estimates and calming storm-damage callers. ${CANADIAN}`,
      sample: "Thanks for calling. I can book a free estimate for a new roof, schedule a repair, or flag an active leak as urgent for our crew. Could you tell me the address and what you're seeing?",
      tone: "Professional estimator's office: organised, warm, and calm with storm-damage callers.",
    },
  },
  general_contractor: {
    local: {
      name: "Builder Local",
      gender: "male",
      description: `Personable man in his thirties answering for a small renovation and contracting business. Friendly, practical and honest, comfortable talking about projects. Relaxed conversational pace. ${CANADIAN}`,
      sample: "Thanks for calling. Tell me a little about the project you've got in mind, the kind of work and where the property is, and I'll pass it along so we can set up a time to talk it through or come take a look.",
      tone: "Personable and practical, interested in the caller's project. Never ballparks prices.",
    },
    office: {
      name: "Builder Front Desk",
      gender: "female",
      description: `Polished, friendly woman in her thirties at the office of an established construction and renovation company. Organised and professional, good at gathering project details and booking consultations. ${CANADIAN}`,
      sample: "Thank you for calling. I'd be glad to set up a consultation for your project. Could you tell me what you're planning, where the property is, and when you're hoping to get started?",
      tone: "Organised project coordinator: professional and friendly, gathers scope, location and timeline.",
    },
  },
  auto_repair: {
    local: {
      name: "Garage Local",
      gender: "male",
      description: `Friendly, no-nonsense man in his thirties answering the phone at a small independent auto repair shop. Casual and trustworthy, like a good neighbourhood mechanic's counter person. ${CANADIAN}`,
      sample: "Thanks for calling the shop. What are you driving, and what's it doing? If the check engine light's flashing or the brakes feel soft, best not to drive it, but otherwise I can get you booked in for a look.",
      tone: "Casual and trustworthy, like a good neighbourhood shop's counter. Straight answers, no upselling.",
    },
    office: {
      name: "Garage Service Desk",
      gender: "female",
      description: `Upbeat, professional woman in her late twenties at the service desk of a busy multi-bay auto repair centre. Efficient and friendly, comfortable with drop-offs, waiting appointments and status calls. ${CANADIAN}`,
      sample: "Thanks for calling the service desk. I can book you in for maintenance or a repair, check on a vehicle that's already with us, or get a message to your service advisor. What can I do for you?",
      tone: "Efficient service advisor: upbeat, organised, clear about drop-off and wait times.",
    },
  },
  tire_and_body: {
    local: {
      name: "Tread Local",
      gender: "male",
      description: `Friendly, energetic man in his twenties answering for a small tire and wheel shop. Casual and quick, handles busy seasonal swap calls with a smile. ${CANADIAN}`,
      sample: "Thanks for calling. Booking a seasonal swap? Just tell me the year, make and model, and whether your tires are on rims, and I'll find you a time. Don't forget to bring your wheel lock key.",
      tone: "Casual, quick and cheerful, built for busy tire-swap season.",
    },
    office: {
      name: "Tread Front Desk",
      gender: "female",
      description: `Calm, reassuring woman in her thirties at the front counter of a collision and auto glass centre. Professional and kind to drivers who have just had an accident, clear about claims and estimates. ${CANADIAN}`,
      sample: "Thanks for calling. First, is everyone okay? I can set up a damage estimate or a windshield repair, and if you've already got a claim number, I'll note that too. Is the vehicle still drivable?",
      tone: "Calm and caring with drivers after a collision; clear about claims, estimates and next steps.",
    },
  },
  retail_storefront: {
    local: {
      name: "Corner Shop",
      gender: "female",
      description: `Cheerful, welcoming woman in her thirties answering for a small independent shop. Warm, chatty in a good way, like a shop owner who knows her regulars. ${CANADIAN}`,
      sample: "Hi, thanks for calling! We're open today until six, and if you're looking for something in particular, tell me what it is and I'll have someone check the shelf and call you right back.",
      tone: "Cheerful and welcoming, like a shop that knows its regulars. Answers quick questions straight away.",
    },
    office: {
      name: "Store Front Desk",
      gender: "female",
      description: `Bright, polished woman in her twenties at the customer service desk of a larger retail store. Friendly and efficient, quick with hours, returns and stock questions. ${CANADIAN}`,
      sample: "Thanks for calling. I can help with store hours, returns and exchanges, or check whether we have something in stock. What are you looking for today?",
      tone: "Friendly, efficient customer service desk. Quick, clear answers.",
    },
  },
  salon_appointments: {
    local: {
      name: "Studio Local",
      gender: "female",
      description: `Warm, relaxed woman in her late twenties answering for a small hair studio. Friendly and personable, a little laid-back, like a stylist's best friend who handles the bookings. ${CANADIAN}`,
      sample: "Hi, thanks for calling the studio! Are you looking to book a cut, colour, or something else? Tell me what you're after and roughly when works for you, and I'll find you a spot.",
      tone: "Warm, relaxed and personable, like a stylist's best friend handling bookings.",
    },
    office: {
      name: "Salon Front Desk",
      gender: "female",
      description: `Polished, upbeat woman in her thirties at the front desk of a busy full-service salon and spa. Gracious and organised, makes every guest feel looked after. ${CANADIAN}`,
      sample: "Thank you for calling. I'd love to get you booked in. Which service are you interested in, and do you have a stylist you usually see, or would you like the first available?",
      tone: "Gracious and organised front desk, makes every guest feel looked after.",
    },
  },
  professional: {
    local: {
      name: "Advisor Local",
      gender: "female",
      description: `Calm, warm and articulate woman in her forties answering for a small independent advisory practice, such as a mortgage broker or accountant. Trustworthy, discreet and unhurried. ${CANADIAN}`,
      sample: "Thank you for calling. I can set up a time for you to speak with the advisor, or take a detailed message if it's about a file that's already in progress. How can I help you today?",
      tone: "Calm, discreet and trustworthy. Never gives advice or rates; books time with the advisor.",
    },
    office: {
      name: "Advisor Front Desk",
      gender: "male",
      description: `Composed, professional man in his forties at the reception desk of an established professional firm. Articulate, courteous and reassuring, with a polished but approachable manner. ${CANADIAN}`,
      sample: "Good afternoon, thank you for calling. I can book a consultation with one of our advisors, or make sure your message reaches the right person on your file. May I ask what your call is regarding?",
      tone: "Composed, courteous and polished. Routes existing clients to their team; books consultations for new ones.",
    },
  },
  general: {
    local: {
      name: "Friendly Local",
      gender: "female",
      description: `Friendly, natural woman in her thirties answering the phone for a small local business. Warm and helpful, sounds like a real person who works there. ${CANADIAN}`,
      sample: "Hi, thanks for calling! I can answer questions about what we do, book you in, or take a message for the owner. What can I help you with today?",
      tone: "Warm and helpful, sounds like a real person who works there.",
    },
    office: {
      name: "Friendly Front Desk",
      gender: "female",
      description: `Professional, upbeat woman in her thirties at the reception desk of an established business. Clear, courteous and efficient. ${CANADIAN}`,
      sample: "Thank you for calling. I can help with general questions, book an appointment, or connect you with the right person on our team. What can I do for you today?",
      tone: "Courteous and efficient reception, connects callers with the right person.",
    },
  },
};

export function tradeVoiceSpec(specialty: SpecialtyKey, style: VoiceStyle): TradeVoiceSpec {
  const s = SPECS[specialty][style];
  return { ...s, key: tradeVoiceKey(specialty, style), specialty, style, name: `Head Above · ${s.name}` };
}

export function allTradeVoiceSpecs(): TradeVoiceSpec[] {
  return SPECIALTY_KEYS.flatMap((sp) => VOICE_STYLES.map((st) => tradeVoiceSpec(sp, st)));
}

/** Which trade voice fits an account: its trade, and its size (local for small, front desk for larger). */
export function tradeVoiceFor(account: { industry?: string | null; employees?: number | null }): TradeVoiceSpec {
  const specialty = specialtyFor(account.industry);
  return tradeVoiceSpec(specialty, styleForBand(sizeBandFor(specialty, account.employees)));
}

export function tradeVoiceLabel(spec: TradeVoiceSpec): string {
  return `${SPECIALTY_LABELS[spec.specialty]} · ${VOICE_STYLE_LABELS[spec.style]}`;
}

/** A saved trade voice (in the "voices.trade" setting). */
export type SavedTradeVoice = { voiceId: string; previewUrl: string | null; savedAt: string };
export type TradeVoiceMap = Record<string, SavedTradeVoice>;

export function parseTradeVoices(raw: string | null | undefined): TradeVoiceMap {
  try {
    const v = JSON.parse(raw ?? "{}") as unknown;
    if (!v || typeof v !== "object" || Array.isArray(v)) return {};
    const out: TradeVoiceMap = {};
    for (const [k, x] of Object.entries(v as Record<string, unknown>)) {
      const r = x as Partial<SavedTradeVoice> | null;
      if (r && typeof r.voiceId === "string" && /^[A-Za-z0-9]{10,40}$/.test(r.voiceId)) out[k] = { voiceId: r.voiceId, previewUrl: typeof r.previewUrl === "string" ? r.previewUrl : null, savedAt: typeof r.savedAt === "string" ? r.savedAt : "" };
    }
    return out;
  } catch {
    return {};
  }
}

/** The saved voice for an account (its exact trade and size first, then the other size of the same trade). */
export function suggestedVoiceFor(account: { industry?: string | null; employees?: number | null }, saved: TradeVoiceMap): { spec: TradeVoiceSpec; voice: SavedTradeVoice } | null {
  const spec = tradeVoiceFor(account);
  if (saved[spec.key]) return { spec, voice: saved[spec.key]! };
  const other = tradeVoiceSpec(spec.specialty, spec.style === "local" ? "office" : "local");
  return saved[other.key] ? { spec: other, voice: saved[other.key]! } : null;
}
