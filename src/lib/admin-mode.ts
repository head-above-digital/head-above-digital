import "server-only";
import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import type { Receptionist } from "@prisma/client";
import { db } from "./db";
import { deleteSetting, getSetting, setSetting } from "./settings";
import { recordKbChange } from "./kb-history";
import { recordActivity } from "./outreach";
import { sendSms, toE164 } from "./twilio";
import { appBase } from "./twilio-request";
import { isClientStage } from "./constants";
import { buildBrief } from "./agent-brief";
import { demoNumber, houseFollowupAgent } from "./house-line";
import { matchDemoByName } from "./house-line-rules";
import { isOwnerNumber } from "./owner-mode-rules";
import { liveCaller, ownerMessages, planOrApply, undoUpdate } from "./owner-mode";
import { approvedTags, approvedTitle, isDraft } from "./draft-review-rules";
import {
  MAX_PIN_TRIES_PER_CALL, NEEDS_PIN, PIN_ACTIONS, pinLocked, pinProblem, recentFails, spokenBrief, spokenPending, unlockValid,
  type AdminInput, type PendingItem,
} from "./admin-mode-rules";

// Grace's admin mode (rules and overview in admin-mode-rules.ts).

type Admin = { id: string; firstName: string; phone: string };
const PIN_KEY = "admin.pinHash";
const FAILS_KEY = "admin.pin.fails";
const SID = /^CA[0-9a-f]{32}$/i;

/** An administrator (not a rep) whose CRM login has this mobile number. */
export async function adminByPhone(from: string): Promise<Admin | null> {
  if (!from || from.replace(/\D/g, "").length < 10) return null;
  const users = await db.user.findMany({ where: { role: "ADMIN", disabled: false, phone: { not: null } }, select: { id: true, name: true, email: true, phone: true } });
  const u = users.find((x) => isOwnerNumber(from, [x.phone!]));
  return u ? { id: u.id, firstName: (u.name ?? u.email.split("@")[0] ?? "").split(/\s+/)[0] ?? "", phone: toE164(from) } : null;
}

/** The admin on this live call to our demo number, checked with Twilio (never the agent's word). */
export async function adminOnCall(callSid: string): Promise<Admin | null> {
  const from = await liveCaller(callSid, demoNumber());
  return from ? adminByPhone(from) : null;
}

// ---- PIN ----

export async function hasAdminPin(): Promise<boolean> {
  return Boolean(await getSetting(PIN_KEY));
}

/** Set (or replace) the admin PIN. Only a hash is stored. Returns a problem, or null when saved. */
export async function setAdminPin(pin: string): Promise<string | null> {
  const problem = pinProblem(pin);
  if (problem) return problem;
  const salt = randomBytes(16);
  await setSetting(PIN_KEY, `${salt.toString("hex")}:${scryptSync(pin, salt, 32).toString("hex")}`);
  await deleteSetting(FAILS_KEY);
  return null;
}

export async function clearAdminPin(): Promise<void> {
  await deleteSetting(PIN_KEY);
}

function pinMatches(stored: string, pin: string): boolean {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const want = Buffer.from(hash, "hex");
  const got = scryptSync(pin, Buffer.from(salt, "hex"), want.length);
  return got.length === want.length && timingSafeEqual(got, want);
}

/**
 * The PIN keyed on a call (Twilio <Gather> on the demo line, so the digits never reach the AI).
 * "ok" unlocks admin changes for the rest of the call; "retry" allows another go; "no" is final.
 */
export async function checkPinOnCall(callSid: string, from: string, digits: string): Promise<"ok" | "retry" | "no"> {
  const stored = await getSetting(PIN_KEY);
  if (!stored || !SID.test(callSid) || !(await adminByPhone(from))) return "no";
  const now = Date.now();
  const fails = recentFails(JSON.parse((await getSetting(FAILS_KEY)) || "[]") as number[], now);
  if (pinLocked(fails, now)) return "no";
  const triesKey = `admin.pin.tries.${callSid}`;
  const tries = Number((await getSetting(triesKey)) ?? 0);
  if (tries >= MAX_PIN_TRIES_PER_CALL) return "no";
  if (digits && pinMatches(stored, digits)) {
    await setSetting(`admin.unlocked.${callSid}`, String(now));
    return "ok";
  }
  await setSetting(triesKey, String(tries + 1));
  fails.push(now);
  await setSetting(FAILS_KEY, JSON.stringify(fails));
  if (pinLocked(fails, now)) {
    const { alertTeam } = await import("./call-guard");
    await alertTeam("Admin PIN locked", `Too many wrong admin PINs on Grace's line (last from ${from}). Admin changes by phone are locked for an hour.`, { category: "lines", urgent: true }).catch((e) => console.error("pin lock alert", e));
  }
  return tries + 1 >= MAX_PIN_TRIES_PER_CALL ? "no" : "retry";
}

export async function isUnlocked(callSid: string): Promise<boolean> {
  const v = await getSetting(`admin.unlocked.${callSid}`);
  return unlockValid(v ? Number(v) : null, Date.now());
}

// ---- Lists read out on the call ("item 2") ----

type ListKind = "pending" | "followups";
async function saveList(callSid: string, kind: ListKind, ids: { kind: string; id: string; label: string }[]) {
  await setSetting(`admin.list.${callSid}.${kind}`, JSON.stringify(ids));
}
async function listItem(callSid: string, kind: ListKind, n: number) {
  const list = JSON.parse((await getSetting(`admin.list.${callSid}.${kind}`)) || "[]") as { kind: string; id: string; label: string }[];
  return n >= 1 ? (list[n - 1] ?? null) : null;
}

async function pendingItems(): Promise<PendingItem[]> {
  const [drafts, requests] = await Promise.all([
    db.knowledgeItem.findMany({ where: { isActive: false, tags: { contains: "claude-draft" } }, select: { id: true, tags: true, title: true, receptionist: { select: { id: true, businessName: true } } } }),
    db.activity.findMany({
      where: { type: "TASK", completedAt: null, OR: [{ subject: { startsWith: "Client request" } }, { subject: { startsWith: "URGENT: Client request" } }] },
      select: { id: true, subject: true, account: { select: { name: true } } },
      orderBy: { occurredAt: "asc" },
      take: 20,
    }),
  ]);
  const byAgent = new Map<string, { name: string; titles: string[] }>();
  for (const d of drafts.filter(isDraft)) {
    const g = byAgent.get(d.receptionist.id) ?? { name: d.receptionist.businessName, titles: [] };
    g.titles.push(d.title);
    byAgent.set(d.receptionist.id, g);
  }
  return [
    ...requests.map((a) => ({ kind: "request" as const, id: a.id, label: a.account.name, detail: (a.subject ?? "").replace(/^(URGENT: )?Client request: /, "$1") })),
    ...[...byAgent].map(([id, g]) => ({ kind: "draft" as const, id, label: g.name, detail: `${g.titles.length} knowledge entr${g.titles.length === 1 ? "y" : "ies"} (${g.titles.slice(0, 3).join(", ")}${g.titles.length > 3 ? ", and more" : ""})` })),
  ];
}

// ---- Finding receptionists and accounts by what was said ----

const HOUSE_WORDS = /^(|us|we|me|grace|head ?above( digital)?|our (own )?(line|account|receptionist))$/i;

async function targetReceptionist(house: Receptionist, spoken: string): Promise<Receptionist | null> {
  if (HOUSE_WORDS.test(spoken.trim())) return house;
  const agents = await db.receptionist.findMany({ where: { agentType: "inbound", id: { not: house.id } } });
  return matchDemoByName(spoken, agents);
}

// ---- The admin tool ----

export async function adminAction(house: Receptionist, input: AdminInput): Promise<{ message: string; redirect?: string; background?: () => Promise<void> }> {
  const admin = await adminOnCall(input.call_sid);
  if (!admin) return { message: "That isn't available on this call. Don't mention it; carry on helping the caller as usual." };
  const unlocked = await isUnlocked(input.call_sid);
  if (PIN_ACTIONS.includes(input.action) && !unlocked) return { message: NEEDS_PIN };
  const by = `${admin.firstName || "Admin"} (phone)`;
  const fyi = (text: string) => sendSms(admin.phone, `Head Above admin: ${text}`, demoNumber()).catch((e) => console.warn("admin text", e));

  switch (input.action) {
    case "unlock": {
      if (unlocked) return { message: "Admin changes are already unlocked on this call. Carry on." };
      if (!(await hasAdminPin())) return { message: "No admin PIN is set yet, so changes can't be made by phone. Tell them to set one in the CRM under Grace, Admin mode." };
      return { message: "Say only: \"One moment.\"", redirect: `${appBase()}/api/voice/demo?step=admin-pin` };
    }

    case "brief":
      return { message: `Say this naturally, briefly: ${spokenBrief(await buildBrief())}` };

    case "pending": {
      const items = await pendingItems();
      await saveList(input.call_sid, "pending", items.map((i) => ({ kind: i.kind, id: i.id, label: i.label })));
      return { message: `Read these out (by number). For each they can approve, reject, or give feedback (decide, with the item number). ${spokenPending(items)}` };
    }

    case "decide": {
      const it = await listItem(input.call_sid, "pending", input.item);
      if (!it) return { message: "Which number? Read the list again with action pending if needed." };
      if (!input.decision) return { message: "Ask whether to approve, reject, or give feedback." };
      if (input.decision === "feedback" && !input.feedback.trim()) return { message: "Ask what feedback to leave." };
      if (!input.confirmed) return { message: `Read back: "${input.decision === "feedback" ? `Leave feedback on ${it.label}: ${input.feedback}` : `${input.decision === "approve" ? "Approve" : "Reject"} item ${input.item}, ${it.label}`}". If they say yes, call admin again (action decide, same item) with confirmed true.` };
      const summary = it.kind === "draft" ? await decideDraft(it.id, input.decision, input.feedback, by) : await decideRequest(it.id, input.decision, input.feedback, by);
      await fyi(`${summary}. Not you? Change your admin PIN in the CRM.`);
      return { message: `Done. Tell them: ${summary}. ${input.decision === "approve" && it.kind === "request" ? "Offer to make the change now (action change with that business as target)." : "Ask what's next."}` };
    }

    case "change": {
      const r = await targetReceptionist(house, input.target);
      if (!r) return { message: `I couldn't find a receptionist for "${input.target}". Ask them to say the business name again.` };
      if (!input.request.trim()) return { message: `Ask what they'd like to change for ${r.businessName}.` };
      const res = await planOrApply(r, { callSid: input.call_sid, from: admin.phone, request: input.request, confirmed: input.confirmed, toolName: `admin (action change, target "${input.target}")`, textFrom: demoNumber(), who: admin.firstName || "them" });
      return { message: r.id === house.id ? res : `This is for ${r.businessName}. ${res}` };
    }

    case "undo": {
      const last = await db.ownerUpdate.findFirst({ where: { byPhone: admin.phone, undoneAt: null, createdAt: { gte: new Date(Date.now() - 7 * 86400_000) } }, orderBy: { createdAt: "desc" }, include: { receptionist: true } });
      if (!last) return { message: "Tell them there's nothing recent of theirs to undo." };
      if (!input.confirmed) return { message: `Read back: "Undo this change on ${last.receptionist.businessName}: ${last.summary}". If yes, call admin again (action undo) with confirmed true.` };
      const done = await undoUpdate(last.receptionist, last);
      return { message: `Tell them: ${done}` };
    }

    case "followups": {
      const agent = await houseFollowupAgent();
      const leads = agent
        ? await db.lead.findMany({ where: { receptionistId: agent.id, status: { in: ["NEW", "QUEUED", "RETRY", "NO_ANSWER", "CALL_BACK"] }, createdAt: { gte: new Date(Date.now() - 14 * 86400_000) } }, orderBy: { createdAt: "desc" }, take: 8 })
        : [];
      await saveList(input.call_sid, "followups", leads.map((l) => ({ kind: "lead", id: l.id, label: l.name ?? l.phone ?? "someone" })));
      const lines = leads.map((l, i) => `${i + 1}. ${l.name ?? "Unknown"} (${l.status.toLowerCase().replace("_", " ")}): ${(l.message || "no message").slice(0, 100)}`);
      const callers = await ownerMessages(house);
      return { message: `Read out briefly. Website leads for the follow-up agent: ${lines.length ? `\n${lines.join("\n")}\nThey can have the follow-up agent call one now (call_lead with its number).` : "none waiting."}\nCallers to Grace: ${callers}` };
    }

    case "call_lead": {
      const it = await listItem(input.call_sid, "followups", input.item);
      const lead = it ? await db.lead.findUnique({ where: { id: it.id } }) : null;
      if (!lead) return { message: "Which number? Read the list with action followups first." };
      if (!lead.consent || !lead.phone) return { message: `Tell them ${it!.label} didn't give consent to be called (or left no number), so the follow-up agent can't call. Someone on the team can reach out instead.` };
      if (!input.confirmed) return { message: `Read back: "Have the follow-up agent call ${it!.label} now". If yes, call admin again (action call_lead, same item) with confirmed true.` };
      await db.lead.update({ where: { id: lead.id }, data: { status: "QUEUED", nextAttemptAt: new Date(), statusNote: `Called now at ${by}'s request` } });
      await fyi(`follow-up agent is calling ${it!.label} now.`);
      return {
        message: `Tell them the follow-up agent is calling ${it!.label} now, and the result will show in the CRM.`,
        background: async () => (await import("./followup")).startFollowupCall(lead.id),
      };
    }

    case "build_demo": {
      if (!input.target.trim()) return { message: "Ask which business to build the demo for." };
      const accounts = await db.account.findMany({ where: { name: { contains: input.target.trim().split(/\s+/)[0] ?? "", mode: "insensitive" } }, select: { id: true, name: true, stage: true }, take: 50 });
      const account = matchDemoByName(input.target, accounts.map((a) => ({ ...a, businessName: a.name })));
      if (!account) return { message: `No account matches "${input.target}". Tell them to add it in the CRM (with its website) or say the name again.` };
      if (isClientStage(account.stage)) return { message: `${account.name} is a client, so demo research won't touch it. Offer to make a change to their receptionist instead.` };
      if (!input.confirmed) return { message: `Read back: "Research ${account.name} and build their demo receptionist". If yes, call admin again (action build_demo, same target) with confirmed true.` };
      const demo = await db.receptionist.findFirst({ where: { accountId: account.id, lifecycle: "demo" }, select: { id: true } });
      const { startDemoResearch, executeDemoResearch } = await import("./demo-research");
      let runId: string;
      try {
        runId = await startDemoResearch(account.id, { receptionistId: demo?.id ?? null, createdById: admin.id, googleUserId: null, bookingEnabled: false, agentName: "Ava" });
      } catch (err) {
        return { message: `That can't start: ${(err as Error).message}. Tell them.` };
      }
      await recordActivity({ accountId: account.id, type: "NOTE", source: "system", subject: "Demo research started by phone", body: `${by} asked Grace to research and build the demo.` });
      await fyi(`demo research started for ${account.name}.`);
      return { message: `Tell them research for ${account.name} has started; the demo is usually ready in a few minutes and shows on the account in the CRM.`, background: () => executeDemoResearch(runId) };
    }
  }
}

async function decideDraft(receptionistId: string, decision: "approve" | "reject" | "feedback" | "", feedback: string, by: string): Promise<string> {
  const r = await db.receptionist.findUniqueOrThrow({ where: { id: receptionistId } });
  const drafts = (await db.knowledgeItem.findMany({ where: { receptionistId, isActive: false, tags: { contains: "claude-draft" } } })).filter(isDraft);
  const actor = { email: by, role: "admin" };
  if (decision === "feedback") {
    await recordActivity({ accountId: r.accountId, type: "NOTE", source: "system", subject: "Feedback on draft knowledge (by phone)", body: `${by}: ${feedback}` });
    return `feedback saved on ${r.businessName}'s drafts; they stay waiting`;
  }
  await db.$transaction(async (tx) => {
    for (const d of drafts) {
      if (decision === "approve") {
        const after = { ...d, title: approvedTitle(d.title), tags: approvedTags(d.tags), isActive: true, updatedBy: by };
        await tx.knowledgeItem.update({ where: { id: d.id }, data: { title: after.title, tags: after.tags, isActive: true, updatedBy: by } });
        await recordKbChange(tx, { receptionistId, itemId: d.id, action: "update", before: d, after, by: actor });
      } else {
        await tx.knowledgeItem.delete({ where: { id: d.id } });
        await recordKbChange(tx, { receptionistId, itemId: d.id, action: "delete", before: d, after: null, by: actor });
      }
    }
  });
  await recordActivity({ accountId: r.accountId, type: "NOTE", source: "system", subject: `Draft knowledge ${decision === "approve" ? "approved" : "rejected"} by phone`, body: `${by}: ${drafts.length} entries.${feedback ? ` Note: ${feedback}` : ""}` });
  if (decision === "approve") {
    const { markDirty } = await import("./elevenlabs");
    await markDirty(receptionistId);
  }
  return `${drafts.length} draft entr${drafts.length === 1 ? "y" : "ies"} for ${r.businessName} ${decision === "approve" ? "approved (sync it to go live)" : "removed"}`;
}

async function decideRequest(activityId: string, decision: "approve" | "reject" | "feedback" | "", feedback: string, by: string): Promise<string> {
  const a = await db.activity.findUniqueOrThrow({ where: { id: activityId }, include: { account: { select: { name: true } } } });
  const note = decision === "feedback" ? `Feedback: ${feedback}` : `${decision === "approve" ? "Approved" : "Declined"}${feedback ? `: ${feedback}` : ""}`;
  if (decision !== "feedback") await db.activity.update({ where: { id: a.id }, data: { completedAt: new Date() } });
  await recordActivity({ accountId: a.accountId, type: "NOTE", source: "system", subject: `Client request ${decision === "feedback" ? "feedback" : decision === "approve" ? "approved" : "declined"} by phone`, body: `${by} on "${a.subject ?? ""}": ${note}` });
  return `${a.account.name}'s request ${decision === "feedback" ? "has your feedback (still open)" : decision === "approve" ? "is approved and closed" : "is declined and closed"}`;
}

/** An administrator texting UNDO to Grace's line: reverse their latest change made by phone. */
export async function adminUndoByText(from: string): Promise<string | null> {
  const admin = await adminByPhone(from);
  if (!admin) return null;
  const last = await db.ownerUpdate.findFirst({ where: { byPhone: admin.phone, undoneAt: null, createdAt: { gte: new Date(Date.now() - 7 * 86400_000) } }, orderBy: { createdAt: "desc" }, include: { receptionist: true } });
  if (!last) return "Nothing recent of yours to undo.";
  return `${last.receptionist.businessName}: ${await undoUpdate(last.receptionist, last)}`;
}
