import "server-only";
import { randomBytes } from "node:crypto";
import { after } from "next/server";
import { db } from "./db";
import { recordKbChange } from "./kb-history";
import { getSetting, setSetting } from "./settings";
import { nextFreeExtension } from "./twilio";
import { AGENT_TEMPLATES, templateFor } from "./agent-templates";
import { allSampleCompanies, SAMPLE_TAG, type SampleCompany } from "./sample-receptionists-rules";
import { tradeVoiceSpec } from "./trade-voices-rules";

// Sample receptionists (companies and facts in sample-receptionists-rules.ts): one CRM account per
// made-up company, with a demo agent built from its trade template, its trade voice, and its size
// facts, then synced to ElevenLabs. Accounts sit at the DEMO stage, so the agents never expire.

const JOB_KEY = "samples.job";
const by = { email: "samples", role: "system" as const };

export type SampleJob = { running: boolean; startedAt: string; finishedAt?: string; done: string[]; failed: { key: string; error: string }[] };
export type SampleStatus = { sample: SampleCompany; accountId: string | null; receptionistId: string | null; agentId: string | null; extension: string | null; voiceMissing: boolean };

async function sampleAccounts() {
  return db.account.findMany({
    where: { tags: { contains: SAMPLE_TAG } },
    select: { id: true, name: true, receptionists: { where: { agentType: "inbound" }, select: { id: true, elevenLabsAgentId: true, demoExtension: true }, take: 1 } },
  });
}

export async function sampleStatuses(): Promise<SampleStatus[]> {
  const [accounts, { savedTradeVoices }] = await Promise.all([sampleAccounts(), import("./trade-voices")]);
  const saved = await savedTradeVoices();
  return allSampleCompanies().map((sample) => {
    const a = accounts.find((x) => x.name === sample.company);
    const r = a?.receptionists[0];
    return { sample, accountId: a?.id ?? null, receptionistId: r?.id ?? null, agentId: r?.elevenLabsAgentId ?? null, extension: r?.demoExtension ?? null, voiceMissing: !saved[sample.key] };
  });
}

export async function sampleJob(): Promise<SampleJob | null> {
  try {
    return JSON.parse((await getSetting(JOB_KEY)) ?? "null") as SampleJob | null;
  } catch {
    return null;
  }
}

/** The sample's account and receptionist in the CRM (created once; reused after that). */
async function buildSample(s: SampleCompany, voiceId: string): Promise<string> {
  const account =
    (await db.account.findFirst({ where: { name: s.company, tags: { contains: SAMPLE_TAG } }, select: { id: true } })) ??
    (await db.account.create({
      data: {
        name: s.company,
        industry: s.industry,
        employees: s.employees,
        city: s.city.replace(/, BC$/, ""),
        state: "BC",
        stage: "DEMO",
        source: "manual",
        tags: SAMPLE_TAG,
        notes: "Sample receptionist: a made-up company used for demos (CRM → Settings → Trade voices). Not a real prospect.",
      },
      select: { id: true },
    }));
  const existing = await db.receptionist.findFirst({ where: { accountId: account.id, agentType: "inbound" }, select: { id: true } });
  if (existing) return existing.id;

  const taken = await db.receptionist.findMany({ where: { demoExtension: { not: null } }, select: { demoExtension: true } });
  const t = templateFor(s.industry);
  const voice = tradeVoiceSpec(s.specialty, s.style);
  const r = await db.receptionist.create({
    data: {
      accountId: account.id,
      name: s.receptionist,
      businessName: s.company,
      timezone: "America/Vancouver",
      lifecycle: "demo",
      demoExtension: nextFreeExtension(taken.map((x) => x.demoExtension)),
      ragToken: randomBytes(24).toString("base64url"),
    },
  });
  const { applyTemplateToNew } = await import("./agent-template-apply");
  await applyTemplateToNew(r.id, t.key);
  const hours = s.facts.find((f) => f.category === "HOURS")?.content ?? "";
  await db.receptionist.update({
    where: { id: r.id },
    data: { voiceId, persona: `${AGENT_TEMPLATES[t.key].settings.persona} ${voice.tone}`, businessHours: hours },
  });

  // The sample's own facts: fill the template's "TO FILL IN" entries, add the size entries.
  const items = await db.knowledgeItem.findMany({ where: { receptionistId: r.id }, select: { id: true, category: true, title: true, content: true, isActive: true, tags: true } });
  await db.$transaction(async (tx) => {
    for (const f of s.facts) {
      const item = items.find((i) => i.title.toLowerCase() === f.title.toLowerCase());
      if (item) {
        const after = { ...item, content: f.content, isActive: true };
        await tx.knowledgeItem.update({ where: { id: item.id }, data: { content: f.content, isActive: true, updatedBy: by.email } });
        await recordKbChange(tx, { receptionistId: r.id, itemId: item.id, action: "update", before: item, after, by });
      } else {
        const data = { receptionistId: r.id, category: f.category, title: f.title, content: f.content, tags: SAMPLE_TAG, isActive: true, updatedBy: by.email };
        const created = await tx.knowledgeItem.create({ data });
        await recordKbChange(tx, { receptionistId: r.id, itemId: created.id, action: "create", before: null, after: data, by });
      }
    }
  });
  return r.id;
}

/**
 * Build every sample that isn't live in ElevenLabs yet: the CRM account and agent, then a sync.
 * A sample whose trade voice doesn't exist yet gets one designed first (first preview kept). Runs in the background within the
 * request's time limit; pressing it again carries on with what's left.
 */
export async function startSampleBuild(): Promise<{ started: boolean; todo: number }> {
  const job = await sampleJob();
  if (job?.running && Date.now() - Date.parse(job.startedAt) < 6 * 60_000) return { started: false, todo: 0 };
  const todo = (await sampleStatuses()).filter((x) => !x.agentId);
  if (!todo.length) return { started: false, todo: 0 };
  const state: SampleJob = { running: true, startedAt: new Date().toISOString(), done: [], failed: [] };
  await setSetting(JOB_KEY, JSON.stringify(state));
  after(async () => {
    const deadline = Date.now() + 270_000;
    const { syncReceptionist } = await import("./elevenlabs");
    const { ensureTradeVoice } = await import("./trade-voices");
    for (const x of todo) {
      if (Date.now() > deadline) break;
      try {
        const id = x.receptionistId ?? (await buildSample(x.sample, await ensureTradeVoice(x.sample.key)));
        await syncReceptionist(id);
        state.done.push(x.sample.key);
      } catch (e) {
        state.failed.push({ key: x.sample.key, error: e instanceof Error ? e.message : String(e) });
        if (/40[13]|quota|limit/i.test(String(e))) break;
      }
      await setSetting(JOB_KEY, JSON.stringify(state));
    }
    await setSetting(JOB_KEY, JSON.stringify({ ...state, running: false, finishedAt: new Date().toISOString() }));
  });
  return { started: true, todo: todo.length };
}
