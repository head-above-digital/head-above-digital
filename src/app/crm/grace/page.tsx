import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { Badge, Empty, Field, PageHeader, Stat, StatusBadge } from "@/components/ui";
import { Flash } from "@/components/Flash";
import { KnowledgeBaseEditor } from "@/components/KnowledgeBaseEditor";
import { KbHistory } from "@/components/KbHistory";
import { kbHistory } from "@/lib/kb-history";
import { houseFollowupAgent, houseReceptionist } from "@/lib/house-line";
import { housePlaybook } from "@/lib/house-playbook";
import { parseObjections } from "@/lib/house-playbook-rules";
import { HOUSE_KB_TAG, questionSheet } from "@/lib/house-knowledge-rules";
import { HOUSE_RESEARCH, HOUSE_RESEARCH_DATE } from "@/lib/house-research";
import { profileReport } from "@/lib/demo-research-rules";
import { buildReceptionistPrompt } from "@/lib/rag";
import { demoLineConfig, formatPhone } from "@/lib/demo-line";
import { formatDate } from "@/lib/utils";
import { answerQuestion, rebuildKnowledge, removeAdminPin, resetPlaybook, saveAdminPin, savePlaybook, syncGrace } from "./actions";
import { hasAdminPin } from "@/lib/admin-mode";
import { toE164 } from "@/lib/twilio";
import { PIN_MAX, PIN_MIN } from "@/lib/admin-mode-rules";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

const TABS = [
  ["overview", "Overview"],
  ["playbook", "Playbook"],
  ["knowledge", "Knowledge"],
  ["questions", "Question sheet"],
  ["admin", "Admin by phone"],
  ["instructions", "Full instructions"],
] as const;
type Tab = (typeof TABS)[number][0];

// The company's own receptionist, with more control than a client's: how she sells and supports
// (the playbook), her knowledge rebuilt from the website, and the exact instructions she runs on.
export default async function GracePage({ searchParams }: { searchParams: Promise<{ tab?: string; notice?: string; error?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const tab: Tab = (TABS.map((t) => t[0]) as string[]).includes(sp.tab ?? "") ? (sp.tab as Tab) : "overview";
  const house = await houseReceptionist();
  if (!house) {
    return (
      <div className="max-w-3xl space-y-4">
        <PageHeader title="Head Above receptionist" />
        <Empty>No company receptionist yet. On your own receptionist&apos;s page, tick &quot;Add each booking to this CRM&quot;, or use Set up Grace on the <Link href="/crm/demo-line" className="underline">Demo line</Link> page.</Empty>
      </div>
    );
  }
  const returnTo = `/crm/grace?tab=${tab}`;
  const since = new Date(Date.now() - 30 * 86400_000);
  const [playbook, followup, checkin, config, knowledge, calls30, booked30, recent] = await Promise.all([
    housePlaybook(),
    houseFollowupAgent(),
    db.receptionist.findFirst({ where: { agentType: "checkin" }, select: { id: true, name: true, syncStatus: true } }),
    demoLineConfig(),
    db.knowledgeItem.findMany({ where: { receptionistId: house.id }, orderBy: [{ category: "asc" }, { title: "asc" }] }),
    db.callLog.count({ where: { receptionistId: house.id, startedAt: { gte: since } } }),
    db.callLog.count({ where: { receptionistId: house.id, startedAt: { gte: since }, outcome: "BOOKED" } }),
    db.callLog.findMany({ where: { receptionistId: house.id }, orderBy: { startedAt: "desc" }, take: 10, select: { id: true, startedAt: true, callerName: true, callerNumber: true, outcome: true, summary: true, durationSec: true } }),
  ]);
  const [pinSet, admins] = tab === "admin" ? await Promise.all([hasAdminPin(), db.user.findMany({ where: { role: "ADMIN", disabled: false }, select: { id: true, name: true, email: true, phone: true } })]) : [false, []];
  const adminPhones = admins.flatMap((a) => (a.phone ? [a.phone] : []));
  const adminChanges = tab === "admin" && adminPhones.length
    ? await db.ownerUpdate.findMany({ where: { byPhone: { in: adminPhones.map((p) => toE164(p)) } }, orderBy: { createdAt: "desc" }, take: 15, include: { receptionist: { select: { businessName: true } } } })
    : [];
  const active = knowledge.filter((k) => k.isActive);
  const fromWebsite = active.filter((k) => k.tags.includes(HOUSE_KB_TAG)).length;
  const sheet = questionSheet({ items: knowledge, ownerQuestions: HOUSE_RESEARCH.ownerQuestions });
  const SOURCE_LABEL = { assumed: "Grace is guessing", gap: "Blank", owner: "Question for you" } as const;

  return (
    <div className="max-w-5xl space-y-6">
      <PageHeader
        title={`${house.name}: Head Above receptionist`}
        subtitle={<span className="flex flex-wrap items-center gap-2">Answers {config.number ? <b>{formatPhone(config.number)}</b> : "the demo number"} for {house.businessName} · <StatusBadge status={house.syncStatus} />{house.lastSyncedAt ? <span className="text-xs text-slate-400">synced {formatDate(house.lastSyncedAt, true)}</span> : null}</span>}
        actions={<form action={syncGrace}><button className="btn">Sync to ElevenLabs</button></form>}
      />
      <Flash params={sp} />
      <nav className="flex flex-wrap gap-1 border-b border-slate-200">
        {TABS.map(([key, label]) => (
          <Link key={key} href={`/crm/grace?tab=${key}`} className={`rounded-t-lg px-4 py-2 text-sm ${tab === key ? "border border-b-white border-slate-200 bg-white font-semibold" : "text-slate-500 hover:text-slate-800"}`}>{label}</Link>
        ))}
      </nav>

      {tab === "overview" ? (
        <div className="space-y-6">
          <div className="grid gap-3 sm:grid-cols-4">
            <Stat label="Calls, last 30 days" value={calls30} />
            <Stat label="Demos and calls booked" value={booked30} sub="last 30 days" />
            <Stat label="Knowledge entries live" value={active.length} sub={`${fromWebsite} from the website`} />
            <Stat label="Unsynced changes" value={house.syncStatus === "SYNCED" ? "None" : "Yes"} sub={house.syncStatus === "SYNCED" ? undefined : "press Sync to put them live"} />
          </div>
          <div className="card space-y-2 text-sm">
            <h2>How {house.name} works</h2>
            <p className="text-slate-600">She answers your line 24/7. Callers are matched by phone number as new, prospect, client or team; prospects with a demo can open it, clients get support and change requests, and the team can open any demo. Her goals, questions, objection answers and per-caller notes are in the <Link href="/crm/grace?tab=playbook" className="underline">Playbook</Link>; what she knows about {house.businessName} is in <Link href="/crm/grace?tab=knowledge" className="underline">Knowledge</Link>. Safety rules (honesty about being AI, privacy, emergencies) are always added and can&apos;t be edited.</p>
            <ul className="grid gap-1 text-slate-600 sm:grid-cols-2">
              <li>Main goal: {playbook.mainGoal}</li>
              <li>Personalisation after booking: {playbook.personalize ? `on, up to ${playbook.personalizeMax} questions` : "off"}</li>
              <li>Objection answers: {parseObjections(playbook.objections).length}</li>
              <li>Live support hours: {playbook.supportHours}</li>
            </ul>
          </div>
          <div className="card space-y-2 text-sm">
            <h2>Settings shared with every receptionist</h2>
            <p className="text-slate-600">Voice, greeting, personality, booking calendar and hours, transfer number, call limits and test calls are on her standard settings page.</p>
            <div className="flex flex-wrap gap-2">
              <Link href={`/crm/receptionists/${house.id}`} className="btn-secondary">Voice, greeting, booking and calls</Link>
              {followup ? <Link href={`/crm/receptionists/${followup.id}`} className="btn-secondary">Follow-up agent (website form) <span className="ml-1"><StatusBadge status={followup.syncStatus} /></span></Link> : null}
              {checkin ? <Link href={`/crm/receptionists/${checkin.id}`} className="btn-secondary">Owner check-in agent</Link> : null}
              <Link href="/crm/demo-line" className="btn-secondary">Demo line</Link>
            </div>
          </div>
          <div className="card space-y-2">
            <h2>Recent calls</h2>
            {recent.length ? (
              <ul className="divide-y divide-slate-100 text-sm">
                {recent.map((c) => (
                  <li key={c.id} className="py-2">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500"><span>{formatDate(c.startedAt, true)}</span><span>{c.callerName || c.callerNumber || "Unknown caller"}</span><Badge>{c.outcome.replace(/_/g, " ").toLowerCase()}</Badge><span>{Math.round(c.durationSec / 6) / 10} min</span></div>
                    <div className="text-slate-700">{c.summary || "No summary yet."}</div>
                  </li>
                ))}
              </ul>
            ) : <Empty>No calls yet.</Empty>}
          </div>
        </div>
      ) : null}

      {tab === "playbook" ? (
        <form action={savePlaybook} className="space-y-4">
          <div className="card grid gap-3">
            <h2>Goal and pitch</h2>
            <Field label="Main goal (what a good call with a new caller ends in)"><textarea name="mainGoal" rows={2} defaultValue={playbook.mainGoal} className="input" maxLength={600} /></Field>
            <Field label="What we do, in a sentence or two (said when asked)"><textarea name="pitch" rows={3} defaultValue={playbook.pitch} className="input" maxLength={600} /></Field>
            <Field label="Questions before booking (one per line, asked one at a time)"><textarea name="qualifyQuestions" rows={3} defaultValue={playbook.qualifyQuestions} className="input" maxLength={2500} /></Field>
          </div>
          <div className="card grid gap-3">
            <h2>Objections</h2>
            <p className="text-xs text-slate-500">One per line: <code>What they say =&gt; how {house.name} answers</code>. She answers briefly in her own words, then offers the demo, and never argues.</p>
            <textarea name="objections" rows={6} defaultValue={playbook.objections} className="input font-mono text-xs" maxLength={2500} />
          </div>
          <div className="card grid gap-3 sm:grid-cols-2">
            <h2 className="sm:col-span-2">After a demo is booked</h2>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="personalize" defaultChecked={playbook.personalize} /> Offer the personalisation questions (fills their demo agent)</label>
            <Field label="Up to this many questions"><select name="personalizeMax" defaultValue={String(playbook.personalizeMax)} className="input w-24">{[1, 2, 3, 4, 5].map((n) => <option key={n}>{n}</option>)}</select></Field>
          </div>
          <div className="card grid gap-3 sm:grid-cols-2">
            <h2 className="sm:col-span-2">Notes for each kind of caller</h2>
            <p className="text-xs text-slate-500 sm:col-span-2">Added to how she handles each caller type (matched from their phone number). Leave blank for the standard handling.</p>
            <Field label="New callers"><textarea name="newCallerNotes" rows={3} defaultValue={playbook.newCallerNotes} className="input" maxLength={2500} /></Field>
            <Field label="Prospects (we've been in touch)"><textarea name="prospectNotes" rows={3} defaultValue={playbook.prospectNotes} className="input" maxLength={2500} /></Field>
            <Field label="Clients"><textarea name="clientNotes" rows={3} defaultValue={playbook.clientNotes} className="input" maxLength={2500} /></Field>
            <Field label="Our team"><textarea name="teamNotes" rows={3} defaultValue={playbook.teamNotes} className="input" maxLength={2500} /></Field>
          </div>
          <div className="card grid gap-3">
            <h2>Support and limits</h2>
            <Field label="Live support and meeting hours (said to clients)"><input name="supportHours" defaultValue={playbook.supportHours} className="input" maxLength={200} /></Field>
            <Field label="Never (one per line)"><textarea name="neverSay" rows={3} defaultValue={playbook.neverSay} className="input" maxLength={2500} /></Field>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button className="btn">Save playbook</button>
            <span className="text-xs text-slate-500">Saved changes go live when you press Sync to ElevenLabs. See exactly what she&apos;s told under Full instructions.</span>
          </div>
        </form>
      ) : null}
      {tab === "playbook" ? <form action={resetPlaybook}><button className="text-xs text-slate-500 underline">Reset the playbook to the defaults</button></form> : null}

      {tab === "knowledge" ? (
        <div className="space-y-6">
          <form action={rebuildKnowledge} className="card space-y-2 text-sm">
            <h2>Rebuild from the website and our research</h2>
            <p className="text-slate-600">Writes {house.name}&apos;s knowledge from the website&apos;s own content: the {"plan"} and prices, every FAQ answer, who it&apos;s for, what it connects to, how call data is handled, how the demo and setup work, and support hours (from the Playbook). Entries with the same title are updated; everything else you&apos;ve added stays. It also adds what the customer research found about {house.businessName} ({HOUSE_RESEARCH_DATE}), once each, with guesses marked (assumed) for you to confirm on the <Link href="/crm/grace?tab=questions" className="underline">Question sheet</Link>. It removes blank client-template questions too. Every change is in History below and can be undone. The follow-up agent gets the same entries, and both sync to ElevenLabs.</p>
            <label className="flex items-center gap-2"><input type="checkbox" name="switchOffOthers" /> Also switch off entries the rebuild doesn&apos;t write ({active.length - fromWebsite} live now). They stay in the list, switched off, so you can turn any back on.</label>
            <button className="btn">Rebuild knowledge</button>
          </form>
          <KnowledgeBaseEditor receptionistId={house.id} items={knowledge} returnTo={returnTo} />
          <KbHistory receptionistId={house.id} revisions={await kbHistory(house.id)} returnTo={returnTo} teamName="Team" />
        </div>
      ) : null}

      {tab === "questions" ? (
        <div className="space-y-6">
          <div className="card space-y-2 text-sm">
            <h2>Knowledge base question sheet</h2>
            <p className="text-slate-600">The same questions a customer answers after their research: what {house.name} is guessing (marked assumed), anything still blank, and the questions the research couldn&apos;t answer. Each answer saves as a knowledge entry (in History, undoable); press <b>Sync to ElevenLabs</b> when you&apos;re done. {sheet.length ? <>{sheet.length} to answer.</> : null}</p>
            <p className="text-xs text-slate-500">Prefer the client view? <a href={`/crm/receptionists/${house.id}/review`} target="_blank" className="underline">Open the review page</a> (the page customers get). <a href="/crm/grace/questions.csv" className="underline">Download as CSV</a> to fill in on paper.</p>
          </div>
          {sheet.length === 0 ? <Empty>Nothing to answer. Run Rebuild on the Knowledge tab after research changes.</Empty> : null}
          {sheet.map((row, i) => (
            <form key={`${row.itemId ?? row.question}`} action={answerQuestion} className="card space-y-2 text-sm">
              <div className="flex flex-wrap items-center gap-2"><span className="text-xs text-slate-400">{i + 1}.</span><b>{row.topic}</b><Badge className={row.source === "owner" ? "bg-sky-100 text-sky-800" : row.source === "gap" ? "bg-amber-100 text-amber-800" : "bg-slate-100 text-slate-700"}>{SOURCE_LABEL[row.source]}</Badge></div>
              <p>{row.question}</p>
              {row.current ? <p className="rounded-lg bg-slate-50 p-2 text-xs text-slate-600"><span className="font-semibold">What {house.name} says now:</span> {row.current}</p> : null}
              <input type="hidden" name="itemId" value={row.itemId ?? ""} />
              <input type="hidden" name="question" value={row.question} />
              <textarea name="answer" rows={2} required maxLength={4000} defaultValue={row.source === "assumed" ? row.current : ""} className="input" placeholder="What callers should be told" />
              <button className="btn-secondary">{row.source === "assumed" ? "Confirm or save the correction" : "Save answer"}</button>
            </form>
          ))}
          <details className="card text-sm">
            <summary className="cursor-pointer font-semibold">The research behind it ({HOUSE_RESEARCH_DATE})</summary>
            <pre className="mt-3 max-h-[60vh] overflow-auto whitespace-pre-wrap text-xs leading-relaxed">{profileReport(HOUSE_RESEARCH)}</pre>
          </details>
        </div>
      ) : null}

      {tab === "admin" ? (
        <div className="space-y-4">
          <div className="card space-y-2 text-sm">
            <h2>Admin mode on {house.name}</h2>
            <p className="text-slate-600">When an administrator calls {config.number ? formatPhone(config.number) : "the line"} from the mobile on their CRM login, {house.name} works for them instead of as a receptionist. Everyone else gets the normal receptionist. The app checks the real caller number with the phone company on every request; nothing a caller says can switch it on.</p>
            <ul className="list-disc space-y-1 pl-5 text-slate-600">
              <li><b>Without the PIN</b> (read-only): today&apos;s brief, what&apos;s waiting for approval, who&apos;s waiting for a call back, and the demo menu.</li>
              <li><b>With the PIN</b>, keyed on the phone before {house.name} answers (or when she asks): change {house.name} or any client&apos;s or prospect&apos;s receptionist, approve, reject or leave feedback on drafts and client requests, build a prospect&apos;s demo, have the follow-up agent call a lead back, and undo.</li>
              <li>Ask her to switch roles: briefing, Head Above account, approvals, setup agent, follow-up agent. Every change is read back first, logged on the account, and texted to you with &quot;Reply UNDO&quot;.</li>
              <li>Not by phone: billing, cancelling, deleting accounts and sending emails.</li>
            </ul>
            <p className="text-xs text-slate-500">The PIN is collected by the phone system, so it never reaches the AI or a transcript. Three wrong tries end the PIN prompt for that call; six wrong PINs in an hour lock it and text the administrators.</p>
          </div>
          <div className="card space-y-3 text-sm">
            <h2>Admin PIN</h2>
            <p>{pinSet ? <Badge className="bg-emerald-100 text-emerald-800">PIN set</Badge> : <Badge className="bg-amber-100 text-amber-800">No PIN: admin mode is read-only</Badge>}</p>
            <form action={saveAdminPin} className="flex flex-wrap items-end gap-3">
              <Field label={`${pinSet ? "New PIN" : "PIN"} (${PIN_MIN}-${PIN_MAX} digits)`}><input name="pin" type="password" inputMode="numeric" autoComplete="new-password" required minLength={PIN_MIN} maxLength={PIN_MAX} pattern="[0-9]*" className="input" /></Field>
              <Field label="Again"><input name="confirm" type="password" inputMode="numeric" autoComplete="new-password" required minLength={PIN_MIN} maxLength={PIN_MAX} pattern="[0-9]*" className="input" /></Field>
              <button className="btn">{pinSet ? "Change PIN" : "Set PIN"}</button>
            </form>
            {pinSet ? <form action={removeAdminPin}><button className="text-xs text-slate-500 underline">Remove the PIN (admin mode becomes read-only)</button></form> : null}
          </div>
          <div className="card space-y-2 text-sm">
            <h2>Who gets admin mode</h2>
            <ul className="space-y-1">
              {admins.map((a) => (
                <li key={a.id}>{a.name || a.email}: {a.phone ? <b>{formatPhone(a.phone)}</b> : <span className="text-amber-700">no mobile on their login, so no admin mode</span>}</li>
              ))}
            </ul>
            <p className="text-xs text-slate-500">Administrators only (not reps). Add a mobile number to a login in <Link href="/crm/settings" className="underline">Settings</Link>.</p>
          </div>
          <div className="card space-y-2 text-sm">
            <h2>Recent changes made by phone</h2>
            {adminChanges.length ? (
              <ul className="space-y-1">
                {adminChanges.map((c) => (
                  <li key={c.id}><span className="text-xs text-slate-400">{formatDate(c.createdAt, true)}</span> {c.receptionist.businessName}: {c.summary}{c.undoneAt ? <span className="text-xs text-slate-400"> (undone)</span> : null}</li>
                ))}
              </ul>
            ) : <p className="text-slate-500">None yet. Approvals, demo builds and follow-up calls are on each account&apos;s activity.</p>}
          </div>
        </div>
      ) : null}

      {tab === "instructions" ? (
        <div className="card space-y-2">
          <h2>Exactly what {house.name} is told</h2>
          <p className="text-xs text-slate-500">Built from her settings, the Playbook and the safety rules. Her knowledge is sent separately as documents she looks things up in. This is the saved version: changes go live when you press Sync.</p>
          <pre className="max-h-[70vh] overflow-auto whitespace-pre-wrap rounded-lg bg-slate-50 p-3 text-xs leading-relaxed">{buildReceptionistPrompt({ ...house, knowledge, housePlaybook: playbook })}</pre>
        </div>
      ) : null}
    </div>
  );
}
