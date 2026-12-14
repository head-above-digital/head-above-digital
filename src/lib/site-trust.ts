// What the service connects to and how call data is handled: shown on the website (TrustSections)
// and written into the company receptionist's knowledge. Every statement must match the product
// and the privacy policy; keep them in step.

export const CONNECTS: { title: string; desc: string }[] = [
  { title: "Your current phone number", desc: "Forward from any Canadian or US carrier (Telus, Rogers, Bell, Shaw, Freedom and the rest), or move the number to us." },
  { title: "Google Calendar", desc: "Checks when you're busy before it books, and puts each booking in your calendar with the customer invited." },
  { title: "Online booking link", desc: "No calendar? Bookings go into your own Head Above calendar, and customers get a link to book or move a time." },
  { title: "Text messages", desc: "Confirmations, reminders and a summary to you after every call. Customers can text your number too, including photos." },
  { title: "Email", desc: "Lead alerts, and weekly and monthly reports of calls, bookings and after-hours calls." },
  { title: "Your website's forms", desc: "Wix, WordPress, Squarespace, or anything that works with Zapier or Make: new enquiries are called back within minutes (Follow-Up Agent)." },
  { title: "Google reviews", desc: "After a booked appointment, customers can get a short text asking for a Google review." },
  { title: "Your dashboard", desc: "Every call's transcript and summary, bookings, messages and reports, in one place." },
];

export const DATA_HANDLING: { label: string; text: string }[] = [
  { label: "Calls aren't recorded.", text: "We keep a written transcript and summary, not the audio. Voicemail audio is deleted once it's been transcribed." },
  { label: "How long:", text: "transcripts held by our voice provider are deleted after 90 days. Photos customers text you are deleted after 60 days. Your call history stays in your account while you're a client and is deleted when you ask or after you leave. Encrypted backups are kept for 30 days." },
  { label: "Where:", text: "with the providers that run the service (ElevenLabs for the voice, Twilio for calls and texts, Anthropic and Google AI for call summaries, and our database and hosting). Some of them store or process data in the United States." },
  { label: "The law:", text: "we handle personal information under Canada's PIPEDA and BC's Personal Information Protection Act. We never sell it or use it for advertising, and your calendar data is never used to train AI." },
  { label: "Security:", text: "encryption in transit, encrypted credentials, two-step sign-in for our team, and access only for the people who need it." },
];
