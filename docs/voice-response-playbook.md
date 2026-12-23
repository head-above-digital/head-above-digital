# Head Above Digital — 3-Layer Knowledge Base & Spoken Response Playbook

This document describes how Head Above Digital structures knowledge, industry triage, and spoken voice delivery across every inbound AI receptionist and outbound follow-up agent.

---

## 1. The 3-Layer Knowledge Architecture

### Layer 1 — Universal Trade & Industry Playbook (`src/lib/trade-playbooks.ts`)
- Covers 11 granular specialties (`electrical`, `plumbing`, `hvac`, `roofing`, `general_contractor`, `auto_repair`, `tire_and_body`, `retail_storefront`, `salon_appointments`, `professional`, `general`).
- Provides two parts without fabricating any business-specific prices or hours:
  1. **Descriptive KB Starters (`layer1KnowledgeFor`)**: Safe, strictly factual `FAQ` and `POLICY` knowledge items (zero prices, zero instruction-like wording so `knowledgePreamble` never drops them). Loaded into every new template agent and demo-research profile.
  2. **Behavioral Triage Rules (`specialtyPromptRules`)**: Compact system-prompt instructions tailored to the account's industry/trade (e.g., utility outage vs breaker panel triage in electrical, main shutoff & tenant billing in plumbing, CO/gas 911 in HVAC, active leak vs reroof in roofing, flashing CEL safety & RO status check in auto repair, `265/70R17` sidewall size + on-rim/wheel-lock in tire & body, Answer-First zero contact interrogation on retail & salon FAQs).

### Layer 2 — Hot Operational Summary (`compileLayer2OperationalSummary` in `src/lib/rag.ts`)
- Pins active, verified `HOURS`, `LOCATION`, and `PRICING` entries (skipping any uncompleted `TO FILL IN:` drafts) directly into the agent's system prompt under a bounded character budget (`maxChars = 900`).
- Ensures high-frequency operational questions (hours, address, service area, diagnostic fee policy) answer immediately in one turn with zero extra RAG lookup latency.

### Layer 3 — Researched & Owner-Verified Business KB
- Built per business from `demo-research-rules.ts`, owner check-in answers (`owner-checkin.ts`), discovery calls (`discovery-rules.ts`), and the CRM knowledge editor (`compileByCategory` + `searchChunks`).
- Houses specific service scopes, published starting prices (`own_website` only), brands/vehicles not serviced, staff routing, local FAQs, and `(assumed)` trade defaults awaiting owner confirmation.

---

## 2. Spoken Voice Response Rules (`src/lib/response-rules.ts`)

Shared by `buildReceptionistPrompt` and `buildFollowupPrompt`:
- **15–30 word voice cadence:** One or two natural spoken sentences per turn, ending with at most one question. No stacked questions or read-aloud bullet lists.
- **Anti-AI-slop ban list:** Prohibits scripted openers (*"I completely understand"*, *"I'd be happy to help you with that"*, *"Thank you for sharing that information"*, *"Certainly!"*, *"Absolutely!"*) and forbids cheerful fillers (*"Great!"*, *"Awesome!"*, *"Perfect!"*) after a caller reports a leak, breakdown, or damage.
- **Concrete empathy:** Mirrors 2–5 of the caller's own concrete words and moves straight to the next practical step.
- **TTS & bad-line recovery:** Uses natural speech for times/dates/numbers and single either-or verification (*"was that fourteen or forty?"*) if line audio cuts out.
- **Conditional photo-text triage:** When `photoTextsOn` (or `smsAgentOn` when unset) is enabled on a client line, prompts the receptionist to offer photo texting once when seeing the issue (leak, breaker label, furnace error code, tire sidewall, body damage) speeds up quoting.
- **Action-driven intake:** Quick hours/location/policy answers are given directly without interrogating the caller first; contact details (`caller name, best callback number`) are captured whenever a booking, quote, callback, stock hold, status check, or message is needed.

---

## 3. Tailored Industry & Trade Templates (`src/lib/agent-templates.ts`)

`AGENT_TEMPLATES` provides 12 ready-to-use templates surfaced automatically in the CRM account and receptionist dropdowns:
1. `electrical` — Electrical contractor
2. `plumbing` — Plumbing & drain
3. `hvac` — HVAC / heating & cooling
4. `roofing` — Roofing & exteriors
5. `contractor` — General contractor / home services
6. `auto_repair` — Auto repair / mechanic
7. `tire_and_body` — Tires, wheels & collision body
8. `retail` — Retail / storefront
9. `salon` — Hair salon, barber & spa
10. `professional` — Broker / professional practice
11. `general` — Other service business
12. `followup` — Follow-Up Agent (calls website leads)

---

## Calls: skills, memory, realism and controls

All of this is set in code and goes live per agent on **Sync**. Don't hand-edit it in ElevenLabs.

**Putting callers through** (`transfer-rules.ts`, `transfer.ts`, `/api/voice/transfer`)
- `transfer_call` is attached only to a live inbound line with its own number and a saved transfer number. Every other agent is told plainly it can't connect calls and takes an urgent message.
- The app, not the AI, decides: it checks the live call with Twilio, rings only the saved number, allows two tries per call, and outside 8am–8pm only for urgent calls.
- The person presses 1 to take it. If they don't, the agent comes back knowing the caller's name and reason, and the owner gets a text. "Taken" means Twilio's `DialBridged` is true: `DialCallStatus` says "completed" even when voicemail picked up.

**Memory** (facts from our records, never what was said; a hint, never proof)
- Client lines and Grace: `{{caller_context}}` (first name, upcoming booking, last call, message status). Off when "recognise callers" is off.
- Follow-up agent: `{{lead_history}}` (when they asked, earlier tries, an existing booking).

**Realism and hanging up** (`voice-tuning-rules.ts`)
- `end_call`, `skip_turn` ("take your time"), voicemail detection on outbound calls, today's date and time.
- Short filler after 3.5 seconds, "mm-hmm" doesn't interrupt, background voices filtered, business names expected, a word and quiet typing before slow tools.

**Controls**
- Sexual content, harassment and swearing are blocked and the agent rephrases (never hangs up). Violence, self-harm and medical are deliberately not blocked, so emergency calls get through.
- If ElevenLabs rejects a setting, sync drops the voice niceties first and the security settings and call limits last.
- Test calls run after a sync for client lines, Grace and the follow-up agent. Every agent's real calls are graded.
- Any new `{{variable}}` in a prompt must be passed on every call (`tests/agent-upgrade.test.ts` checks).
