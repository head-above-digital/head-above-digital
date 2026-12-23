# Backlog

Ideas designed or discussed but not started. Ask for any item by its name ("build the Business Line add-on").
Estimates are rough. Newest additions at the top of each section.

## Product

### Business Line add-on
One local number that rings the client's team first and falls back to the AI receptionist.
- Modes: team first (default, ~20s ring), AI first with transfer, by hours, AI only.
- "Press 1 to accept" on staff phones so a cell's voicemail can't swallow the call.
- One call history in the portal (AI and staff-answered calls); staff minutes metered, warning at 75%.
- Backup: if the AI side is down, ring the owner's cell.
- Later: "Call" button in the CRM and Android app that calls out showing the business number; texts from the same number (US needs 10DLC registration).
- Suggested price: CA$39/mo (US$29) incl. 500 staff-answered minutes, CA$0.05/min over; optional CA$99 to port their number. Contract: they own the number; released within 5 business days on cancel.
- Twilio cost (approx.): number ~US$1.15–1.50/mo; staff-answered calls ~US$0.02–0.03/min.
- Estimate: 1–1.5 weeks (billing, line settings, routing, logging, setup); call-out +2–3 days.
- Must ship with: backup to owner's cell and uptime alerts.

### Backup-to-cell routing (any line)
If ElevenLabs or the app is down, ring the owner's cell instead of failing. Part of Business Line, can ship on its own first.

### Jobber and Housecall Pro integration
- Phase 1 (~2 weeks): connect (Jobber OAuth, Housecall Pro API key), look up the caller by phone during the call, create the client and a Request/Lead after the call.
- Phase 2 (~1–2 weeks): booking into their schedule, job status lookups.
- Needs: a Jobber Developer Center account and test account. Unpublished Jobber apps are limited to 5 accounts until Jobber's app review. Housecall Pro API likely needs the MAX plan.
- Default: create a request only, never a scheduled job.

### Voice agents: next steps
- **Live rule checks**: a second AI checks each reply before it's spoken (claims to be human, promises a discount). Adds a delay to every reply, so measure it on a test agent first. Today the prompt, test calls and grading cover this.
- **Other languages**: detect the caller's language and switch voice. Needs a greeting and voice per language.
- **More than one person to transfer to**: departments or an on-call rotation (today: one number per line).

## Agents (scheduled Claude sessions)
Running: morning brief (daily 6:47am) and weekly growth loop (Sundays 7:41pm), enabled from Jan 10, 2027.

- **Demo prep**: the night before a demo, check the prospect's demo line and write a one-page call sheet. *Recommended next.*
- **Transcript review / call quality**: weekly, read each client's transcripts and open questions; draft knowledge-base fixes for approval (never edits live); send the owner "questions your callers asked this week" with one-tap answers; flag angry callers and missed emergencies. Strips caller personal details. Needs a read-only endpoint. Best once 3+ clients are live.
- **Client success**: weekly, flag clients going quiet or near their minutes; draft check-ins and upgrade offers.
- **Onboarding**: after a deal closes, drive setup (scrape, knowledge base, question sheet, test calls, forwarding) and report only blockers.
- **Monthly client report writer**: plain-English monthly value email per client. Could combine with client success into one monthly run.
- **Content and SEO**: weekly trade guide plus Google Business posts.
- **Finance watcher**: monthly Stripe and costs review; failed payments, profit per client.
- **Engineering on-call**: overnight look at Vercel errors and failed syncs; fixes on a branch for approval. Once 10+ live clients.
- **Competitor watch**: monthly check of ReplyFirst, Ask Benny and Smith.ai.

Not planned: outbound calling or texting of prospects by an agent; agents changing a live receptionist without approval.
