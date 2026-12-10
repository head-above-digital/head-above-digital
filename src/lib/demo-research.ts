import "server-only";
import { db } from "./db";
import { recordKbChange } from "./kb-history";
import { recordActivity } from "./outreach";
import { cleanQuestions } from "./discovery-rules";
import { DEMO_RESEARCH_TAG, profileReport, profileToBranding, profileToKnowledge, profileToSettings, type DemoProfile } from "./demo-research-rules";

// Demo agent research (Research card on an account): deep research on the prospect that builds
// their demo agent, or refreshes an existing one. Rules live in demo-research-rules.ts.

// textTo/textName: a prospect who asked on the website to hear their business answered; they get
// the demo number and extension by text when it's built.
type Input = { receptionistId: string | null; createdById: string | null; googleUserId: string | null; bookingEnabled: boolean; agentName: string; textTo?: string; textName?: string };

/** Queue a run; the caller runs executeDemoResearch after responding. */
export async function startDemoResearch(accountId: string, o: Input): Promise<string> {
  const account = await db.account.findUniqueOrThrow({ where: { id: accountId }, select: { website: true, domain: true, name: true, city: true, state: true } });
  if (!account.website && !account.domain && !account.city) throw new Error("Add the prospect's website (or at least their city) first, so the research can find the right business");
  if (o.receptionistId) {
    const r = await db.receptionist.findFirst({ where: { id: o.receptionistId, accountId }, select: { lifecycle: true } });
    if (!r) throw new Error("That agent isn't on this account");
    if (r.lifecycle !== "demo") throw new Error("Demo agent research only updates demo agents, never a live client's agent");
  }
  const run = await db.researchRun.create({ data: { kind: "DEMO_RESEARCH", accountId, input: JSON.stringify(o) } });
  return run.id;
}

export async function executeDemoResearch(runId: string) {
  const run = await db.researchRun.findUniqueOrThrow({ where: { id: runId }, include: { account: true } });
  const o = JSON.parse(run.input) as Input;
  const account = run.account!;
  try {
    const { researchForDemoAgent } = await import("./ai");
    const website = account.website ?? (account.domain ? `https://${account.domain}` : null);
    const result = await researchForDemoAgent({
      businessName: account.name,
      website,
      location: [account.city, account.state].filter(Boolean).join(", "),
      industry: account.industry ?? "",
      notes: account.notes ?? "",
    });
    const profile = result.profile;
    const receptionistId = await buildAgent(account.id, o, profile);
    await db.researchRun.update({
      where: { id: runId },
      data: {
        status: "DONE",
        output: `${profileReport(profile)}\n\n---\n\n## Full research notes\n\n${result.text}`,
        resultJson: JSON.stringify({ receptionistId, profile }),
        model: result.model,
        tokensIn: result.tokensIn,
        tokensOut: result.tokensOut,
        finishedAt: new Date(),
      },
    });
    if (o.textTo) await textDemoReady(account.id, receptionistId, o).catch((e) => console.error("demo ready text", e));
  } catch (err) {
    console.error(`demo research ${runId} failed`, err);
    await db.researchRun.update({ where: { id: runId }, data: { status: "FAILED", error: (err as Error).message?.slice(0, 2000) ?? String(err), finishedAt: new Date() } });
    if (o.textTo) await demoBuildFailed(account.id, account.name, o, err).catch((e) => console.error("demo failed follow-up", e));
  }
}

/** Text the prospect how to hear their receptionist: the demo line and their extension. */
export async function textDemoReady(accountId: string, receptionistId: string, o: Pick<Input, "textTo" | "textName">): Promise<boolean> {
  const r = await db.receptionist.findUniqueOrThrow({ where: { id: receptionistId }, select: { name: true, businessName: true, demoExtension: true, elevenLabsAgentId: true } });
  const { demoLineConfig, formatPhone } = await import("./demo-line");
  const { number } = await demoLineConfig();
  if (!o.textTo || !number || !r.demoExtension || !r.elevenLabsAgentId) {
    await demoBuildFailed(accountId, r.businessName, o, new Error(!number ? "No demo line is set up" : "The demo agent isn't on the phone system yet"));
    return false;
  }
  const { demoReadyText } = await import("./demo-request-rules");
  const { sendSms } = await import("./twilio");
  await sendSms(o.textTo, demoReadyText({ firstName: o.textName ?? "", business: r.businessName, agent: r.name, number: formatPhone(number), extension: r.demoExtension }));
  await recordActivity({ accountId, type: "SMS", direction: "OUTBOUND", source: "system", subject: "Demo number texted", body: `Texted ${o.textTo}: call ${formatPhone(number)}, extension ${r.demoExtension}, to hear ${r.name} answer for ${r.businessName}.` });
  const { pushForAccount } = await import("./push");
  await pushForAccount(accountId, { category: "leads", title: `Demo ready: ${r.businessName}`, body: `${o.textName || "The prospect"} was texted the demo number. A good time to call them.`, tag: `lead:${accountId}` });
  return true;
}

/** The build didn't work: tell the prospect we'll call, and tell the team to finish it by hand. */
async function demoBuildFailed(accountId: string, business: string, o: Pick<Input, "textTo" | "textName">, err: unknown) {
  const { sendSms } = await import("./twilio");
  const { demoDelayedText } = await import("./demo-request-rules");
  if (o.textTo) await sendSms(o.textTo, demoDelayedText(o.textName ?? "", business)).catch((e) => console.error("demo delayed text", e));
  const { alertTeam } = await import("./call-guard");
  const { appUrl } = await import("./app-url");
  await alertTeam(`Website demo needs you: ${business}`, `The automatic demo build didn't finish (${String((err as Error)?.message ?? err).slice(0, 160)}). ${o.textName || "The prospect"} (${o.textTo}) was told we'll call. ${appUrl()}/crm/accounts/${accountId}`, { category: "leads", accountId, urgent: false });
}

/** Create the demo agent (or reuse the chosen one), load the research into it, and sync. */
async function buildAgent(accountId: string, o: Input, profile: DemoProfile): Promise<string> {
  let receptionistId = o.receptionistId;
  if (!receptionistId) {
    const { createDemoAgent } = await import("./demo-builder");
    const { receptionist } = await createDemoAgent(accountId, { name: o.agentName, createdById: o.createdById, googleUserId: o.googleUserId, bookingEnabled: o.bookingEnabled, skipKbDraft: true });
    receptionistId = receptionist.id;
  }
  const r = await db.receptionist.findUniqueOrThrow({ where: { id: receptionistId } });
  const by = { email: "demo research", role: "system" };
  let entries = profileToKnowledge(profile);
  await db.$transaction(async (tx) => {
    // A re-run replaces what the last research added; the team's own entries stay. Trade
    // playbook facts the template already added (same title) aren't added a second time.
    const kept = await tx.knowledgeItem.findMany({ where: { receptionistId: r.id, NOT: { tags: { contains: DEMO_RESEARCH_TAG } } }, select: { title: true } });
    const keptTitles = new Set(kept.map((k) => k.title.trim().toLowerCase()));
    entries = entries.filter((e) => !keptTitles.has(e.title.trim().toLowerCase()));
    const old = await tx.knowledgeItem.findMany({ where: { receptionistId: r.id, tags: { contains: DEMO_RESEARCH_TAG } } });
    for (const item of old) {
      await tx.knowledgeItem.delete({ where: { id: item.id } });
      await recordKbChange(tx, { receptionistId: r.id, itemId: item.id, action: "delete", before: item, after: null, by });
    }
    for (const e of entries) {
      const data = { receptionistId: r.id, ...e, updatedBy: "demo research" };
      const item = await tx.knowledgeItem.create({ data });
      await recordKbChange(tx, { receptionistId: r.id, itemId: item.id, action: "create", before: null, after: data, by });
    }
  });
  const { escalationRules, ...settings } = profileToSettings(profile, { agentName: r.name });
  await db.receptionist.update({ where: { id: r.id }, data: { ...settings, ...(escalationRules && !r.escalationRules?.trim() ? { escalationRules } : {}), businessName: profile.match === "confirmed" ? profile.business.name : r.businessName, syncStatus: "DIRTY" } });
  // Branded emails: logo, colour, sign-off and reply-to, from their website and the research
  // (only what's still blank, so nothing the client set is overwritten).
  {
    const acct = await db.account.findUnique({ where: { id: accountId }, select: { website: true, domain: true } });
    const site = acct?.website ?? acct?.domain ?? profile.business.website;
    const { fetchBrand } = await import("./brand-fetch");
    const found = site ? await fetchBrand(site).catch(() => ({ logoUrl: null, color: null })) : { logoUrl: null, color: null };
    const fresh = await db.receptionist.findUniqueOrThrow({ where: { id: r.id }, select: { brandLogoUrl: true, brandColor: true, emailSignOff: true, emailReplyTo: true } });
    const branding = profileToBranding(profile, found, fresh);
    if (Object.keys(branding).length) await db.receptionist.update({ where: { id: r.id }, data: branding });
  }
  // The owner questions become the questions asked on the phone after they book a demo.
  const questions = cleanQuestions(profile.ownerQuestions);
  if (questions.length) await db.account.update({ where: { id: accountId }, data: { discoveryQuestions: JSON.stringify(questions) } });

  const { syncReceptionist } = await import("./elevenlabs");
  let synced = true;
  await syncReceptionist(r.id).catch((e) => { synced = false; console.error("demo research sync", e); });
  const assumed = entries.filter((e) => e.tags.includes("assumed")).length;
  const { demoLineConfig, formatPhone } = await import("./demo-line");
  const { number } = await demoLineConfig();
  await recordActivity({
    accountId,
    type: "NOTE",
    source: "system",
    subject: o.receptionistId ? "Demo agent refreshed from research" : "Demo agent built from research",
    body: `${entries.length} knowledge entries from research (${assumed} assumed for their trade: confirm with the owner).${synced ? "" : " The ElevenLabs sync failed: open the agent and press Sync."} Call ${number ? formatPhone(number) : "the demo line"}, extension ${r.demoExtension}, to hear ${r.name} answer for ${r.businessName}.`,
    createdById: o.createdById,
  });
  return r.id;
}

// --- Knowledge base from the Claude skill --------------------------------------

/**
 * The Claude knowledge-base skill did the research on the user's own Claude plan; save it the way
 * the account page would (rules in kb-skill-rules.ts). No AI call happens here.
 */
export async function saveSkillProfile(
  intake: import("./kb-skill-rules").KbIntake,
  session: { sub: string; role: string },
): Promise<{ ok: true; mode: "refresh_demo" | "draft_live" | "new_demo"; runId: string; receptionistId: string; entries: number; assumed: number } | { ok: false; error: string }> {
  const { pickKbTarget } = await import("./kb-skill-rules");
  const { isClientStage } = await import("./constants");
  const account = await db.account.findUnique({
    where: { id: intake.accountId },
    select: { id: true, name: true, stage: true, receptionists: { select: { id: true, lifecycle: true, agentType: true, createdAt: true } } },
  });
  if (!account) return { ok: false, error: "Account not found" };
  const { OwnershipError, touchAccount } = await import("./team");
  try {
    await touchAccount(session as Parameters<typeof touchAccount>[0], account.id);
  } catch (err) {
    if (err instanceof OwnershipError) return { ok: false, error: err.message };
    throw err;
  }
  const target = pickKbTarget(account.receptionists, { isClient: isClientStage(account.stage), isAdmin: session.role === "ADMIN" });
  if (target.mode === "refused") return { ok: false, error: target.reason };

  const { profile } = intake;
  const output = `${profileReport(profile)}\n\n---\n\n## Full research notes\n\n_Researched in Claude with the knowledge-base skill (no API fees)._\n\n${intake.notes || "None sent."}`;
  const model = "Claude plan (skill)";

  if (target.mode === "draft_live") {
    // A live agent: entries arrive inactive and tagged for review, like "Draft from website".
    const entries = profileToKnowledge(profile);
    const run = await db.researchRun.create({ data: { kind: "KB_DRAFT", accountId: account.id, input: JSON.stringify({ receptionistId: target.receptionistId, source: "claude-skill" }) } });
    await db.knowledgeItem.createMany({
      data: entries.map((e) => ({ receptionistId: target.receptionistId, category: e.category, title: e.title, content: e.content, tags: "claude-draft", isActive: false, updatedBy: "claude" })),
    });
    await db.researchRun.update({ where: { id: run.id }, data: { status: "DONE", output, resultJson: JSON.stringify({ items: entries.length, receptionistId: target.receptionistId, profile }), model, tokensIn: 0, tokensOut: 0, finishedAt: new Date() } });
    await recordActivity({ accountId: account.id, type: "NOTE", source: "system", subject: "Knowledge base drafts from Claude", body: `${entries.length} draft entries from the Claude skill's research, waiting for review on the receptionist (inactive until approved).`, createdById: session.sub });
    return { ok: true, mode: "draft_live", runId: run.id, receptionistId: target.receptionistId, entries: entries.length, assumed: 0 };
  }

  const o: Input = { receptionistId: target.mode === "refresh_demo" ? target.receptionistId : null, createdById: session.sub, googleUserId: null, bookingEnabled: false, agentName: intake.agentName };
  // A new demo agent books into the rep's own calendar when it's connected, as the button does.
  if (!o.receptionistId) {
    const { googleConnection } = await import("./google");
    const mine = await googleConnection(session.sub).catch(() => ({ connected: false, calendar: false }));
    o.googleUserId = mine.connected ? session.sub : null;
    o.bookingEnabled = mine.calendar;
  }
  const run = await db.researchRun.create({ data: { kind: "DEMO_RESEARCH", accountId: account.id, input: JSON.stringify({ ...o, source: "claude-skill" }) } });
  try {
    const receptionistId = await buildAgent(account.id, o, profile);
    const entries = profileToKnowledge(profile);
    await db.researchRun.update({
      where: { id: run.id },
      data: { status: "DONE", output, resultJson: JSON.stringify({ receptionistId, profile }), model, tokensIn: 0, tokensOut: 0, finishedAt: new Date() },
    });
    return { ok: true, mode: target.mode, runId: run.id, receptionistId, entries: entries.length, assumed: entries.filter((e) => e.tags.includes("assumed")).length };
  } catch (err) {
    console.error(`skill knowledge base ${run.id} failed`, err);
    await db.researchRun.update({ where: { id: run.id }, data: { status: "FAILED", error: (err as Error).message?.slice(0, 2000) ?? String(err), finishedAt: new Date() } });
    return { ok: false, error: `Saving failed: ${(err as Error).message ?? err}` };
  }
}
