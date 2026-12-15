// Head Above Digital researched the way the CRM researches a customer (the knowledge-base skill /
// Demo agent research brief): our own website, our Google profile and reviews, and nearby
// competitors, written in the same profile format (demo-research-rules.ts). Rebuild on
// CRM → Head Above receptionist → Knowledge turns it into Grace's entries, alongside the website
// entries (house-knowledge-rules.ts), and the open questions become the knowledge base question sheet.
//
// Researched 2026-12-15. Sources:
// - headabovedigital.com (this repo's site content: pricing, FAQ, privacy and terms pages)
// - Web search for a Google Business profile and reviews: none found yet
// - Competitors: replyfirst.pages.dev; b2b-high-cpl.pages.dev/comparisons/ai-receptionist-comparison-canadian-trades-2026;
//   dev.to/jahanzaibai/virtual-receptionist-canada-real-cad-pricing-your-options-and-the-ai-version-most-businesses-4a2e
//
// Prices only as we publish them. Anything a caller would ask that the research didn't find is in
// `assumed` (a safe answer, no prices) and needs confirming: see the question sheet.

import type { DemoProfile } from "./demo-research-rules";

export const HOUSE_RESEARCH_DATE = "2026-12-15";

export const HOUSE_RESEARCH: DemoProfile = {
  match: "confirmed",
  business: {
    name: "Head Above Digital",
    description:
      "Head Above Digital sets up and runs AI receptionists for local businesses in Canada and the US: trades and contractors, auto shops, retail and salons, and brokers and other professionals. The receptionist answers every call in the business's own name, books jobs into their calendar, takes messages and texts the owner a summary.",
    trade: "AI receptionist service for small businesses",
    phone: null,
    email: "team@headabovedigital.com",
    address: null,
    yearsInBusiness: null,
    licensing: null,
    website: "https://headabovedigital.com",
    logoUrl: null,
    brandColor: "#1F3B2D",
    ownerName: null,
  },
  serviceArea:
    "Based in British Columbia, Canada. Works with businesses across Canada (prices in Canadian dollars) and the US (prices in US dollars); setup and changes are done by phone, so there's no need to be local",
  services: [
    {
      name: "Setup and onboarding",
      description:
        "The team sets everything up: the business's knowledge (hours, services, prices they're happy to quote), call routing, calendar connection and text messages. No setup fee.",
      price: null,
      priceSource: "none",
    },
    {
      name: "Weekly and monthly call reports",
      description: "Every call's transcript and summary in the client's dashboard, with weekly and monthly reports of calls, bookings and after-hours calls emailed to the owner.",
      price: null,
      priceSource: "none",
    },
  ],
  hours: null,
  holidayHours: null,
  afterHours: null,
  booking:
    "New callers book a free 20-minute demo: on the website (Book a demo) or with Grace on the phone. Before the demo the team builds a demo receptionist for the caller's own business so they can hear it answer with their business name.",
  bookingUrl: "https://headabovedigital.com/#demo",
  policies: [
    { topic: "Contracts and annual billing", detail: "No contract, no minimum term and no setup fee; billed monthly. Paying a year upfront saves 20%, and an annual plan can be cancelled any time so it won't renew." },
    { topic: "Taking on a new client", detail: "Head Above Digital tells each business honestly whether the receptionist fits how they work and what it connects to today, on the demo or a follow-up call." },
  ],
  staff: [],
  faqs: [
    { question: "Is Head Above Digital Canadian?", answer: "Yes. Head Above Digital is based in British Columbia, Canada, and handles personal information under Canada's PIPEDA and BC's Personal Information Protection Act." },
    { question: "How do I hear what it sounds like?", answer: "Call Head Above Digital's own line and Grace answers, or book the free demo and hear a receptionist built for your own business." },
  ],
  differentiators: [
    "Month to month: no contract, no minimum term and no setup fee",
    "Done for you: the team sets it up and makes changes by phone, usually the same day",
    "Answers in the business's own name and never makes up prices, availability or policies",
    "Backup on every line: if the voice service can't take a call, the caller leaves a voicemail that's transcribed and texted to the owner",
    "Calls aren't recorded: a written transcript and summary only",
    "Canadian company with Canadian-dollar pricing",
  ],
  tone: "plain-spoken, practical and friendly; talks like the trades it serves",
  reviews: { rating: null, praise: [], complaints: [], callerQuestions: [] },
  competitors: [
    { name: "ReplyFirst", notes: "AI receptionist and after-hours answering for urgent home-service trades across BC (Vancouver, Surrey, Burnaby, Richmond, Victoria). Prices weren't published on the page seen." },
    { name: "Ask Benny", notes: "Canadian AI receptionist listed at about $99/month for 300 minutes and $149/month for 700 minutes on a 2026 comparison page (not their own site; check before quoting it)." },
    { name: "Smith.ai", notes: "US AI and human receptionist service listed from about US$175/month on a 2026 comparison; aimed at US businesses, priced in US dollars." },
  ],
  assumed: [
    { category: "HOURS", title: "Holiday hours", content: "Grace answers every day, holidays included. On statutory holidays the team is off, and messages are followed up the next business day." },
    { category: "POLICY", title: "Payment methods", content: "Plans are paid through a secure online payment link by credit card. The team can confirm other options if a business needs them." },
    { category: "POLICY", title: "Taxes", content: "Plan prices are before applicable sales taxes, which are added at checkout where they apply." },
    { category: "FAQ", title: "How long setup takes", content: "Most receptionists are ready within a few business days of signing up; the team confirms the timeline on the demo." },
    { category: "FAQ", title: "Languages", content: "The receptionist answers in English. If a business needs another language, the team can talk through options on the demo." },
    { category: "POLICY", title: "Refunds", content: "Service runs to the end of the period that's been paid for. Billing questions go to the team, who handle them directly." },
    { category: "OTHER", title: "Speaking to someone on the team", content: "Grace can take a message for the team or book a time to talk; the team calls back during support hours." },
  ],
  ownerQuestions: [
    "Should Grace give callers a public phone number, a mailing address and your name as the owner? If so, what are they?",
    "Do you have a Google Business profile yet? Once it's live, Grace can mention the rating and reviews.",
    "How long has Head Above Digital been running, and may Grace say how many businesses you work with?",
    "What should Grace say when a caller compares you with another AI receptionist service, on price or features?",
    "What does a new client need to have ready for setup (calendar login, list of services, hours, prices they quote)?",
    "Do you take US clients today, or Canadian businesses only for now?",
    "Are there businesses you won't take on (industries, or call volumes that are too high or too low)?",
    "Is there anything callers ask that Grace can't answer yet?",
  ],
};
