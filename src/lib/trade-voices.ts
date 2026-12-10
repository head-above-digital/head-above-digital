import "server-only";
import { after } from "next/server";
import { deleteSetting, getSetting, setSetting } from "./settings";
import { allTradeVoiceSpecs, parseTradeVoices, suggestedVoiceFor, type SavedTradeVoice, type TradeVoiceMap, type TradeVoiceSpec } from "./trade-voices-rules";

// Designing trade voices in ElevenLabs (rules and prompts in trade-voices-rules.ts). Voices are
// designed from a text description, three previews come back, one is saved to the account's
// My Voices, and its ID is kept in the "voices.trade" setting.

const SAVED_KEY = "voices.trade";
const PREVIEWS_KEY = (key: string) => `voices.trade.previews.${key}`;
const JOB_KEY = "voices.trade.job";
const API = "https://api.elevenlabs.io/v1";
// Voice Design v3: the most natural previews. Small previews keep the stored copies light.
const DESIGN_MODEL = "eleven_ttv_v3";
const PREVIEW_FORMAT = "mp3_22050_32";

export type Preview = { generatedVoiceId: string; audioBase64: string; mediaType: string };
export type PendingPreviews = { at: string; description: string; previews: Preview[] };
export type BulkJob = { running: boolean; startedAt: string; finishedAt?: string; done: string[]; failed: { key: string; error: string }[] };

function apiKey(): string {
  const key = process.env.ELEVENLABS_API_KEY;
  if (!key) throw new Error("ELEVENLABS_API_KEY isn't set");
  return key;
}

async function elevenlabs<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${API}${path}`, { method: "POST", headers: { "xi-api-key": apiKey(), "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    const msg = (() => {
      try {
        const d = JSON.parse(detail) as { detail?: { message?: string } | string };
        return typeof d.detail === "string" ? d.detail : d.detail?.message;
      } catch {
        return null;
      }
    })();
    throw new Error(`ElevenLabs ${res.status}: ${msg || detail.slice(0, 200) || res.statusText}`);
  }
  return (await res.json()) as T;
}

export async function savedTradeVoices(): Promise<TradeVoiceMap> {
  return parseTradeVoices(await getSetting(SAVED_KEY).catch(() => null));
}

/** The saved trade voice for an account, if its trade has one. */
export async function suggestedVoice(account: { industry?: string | null; employees?: number | null }) {
  return suggestedVoiceFor(account, await savedTradeVoices());
}

function specFor(key: string): TradeVoiceSpec {
  const spec = allTradeVoiceSpecs().find((s) => s.key === key);
  if (!spec) throw new Error(`Unknown trade voice ${key}`);
  return spec;
}

/** Three previews from a description (the default for the trade, or an edited one). */
export async function designPreviews(key: string, description?: string): Promise<PendingPreviews> {
  const spec = specFor(key);
  const desc = (description?.trim() || spec.description).slice(0, 1000);
  if (desc.length < 20) throw new Error("The description needs at least 20 characters");
  const out = await elevenlabs<{ previews?: { audio_base_64?: string; generated_voice_id?: string; media_type?: string }[] }>(`/text-to-voice/design?output_format=${PREVIEW_FORMAT}`, {
    voice_description: desc,
    text: spec.sample,
    model_id: DESIGN_MODEL,
  });
  const previews = (out.previews ?? [])
    .filter((p) => p.generated_voice_id && p.audio_base_64)
    .map((p) => ({ generatedVoiceId: p.generated_voice_id!, audioBase64: p.audio_base_64!, mediaType: p.media_type || "audio/mpeg" }));
  if (!previews.length) throw new Error("ElevenLabs didn't return any previews");
  return { at: new Date().toISOString(), description: desc, previews };
}

export async function storePreviews(key: string, p: PendingPreviews) {
  await setSetting(PREVIEWS_KEY(key), JSON.stringify(p));
}

export async function pendingPreviews(key: string): Promise<PendingPreviews | null> {
  try {
    const p = JSON.parse((await getSetting(PREVIEWS_KEY(key))) ?? "null") as PendingPreviews | null;
    return p && Array.isArray(p.previews) ? p : null;
  } catch {
    return null;
  }
}

/** Save one preview to My Voices as this trade's voice (replaces the suggestion; the old voice stays in ElevenLabs). */
export async function keepPreview(key: string, generatedVoiceId: string, others: string[] = [], description?: string): Promise<SavedTradeVoice> {
  const spec = specFor(key);
  const created = await elevenlabs<{ voice_id?: string; preview_url?: string | null }>("/text-to-voice", {
    voice_name: spec.name,
    voice_description: (description || spec.description).slice(0, 1000),
    generated_voice_id: generatedVoiceId,
    labels: { trade: spec.specialty, style: spec.style, gender: spec.gender, made_by: "head-above-crm" },
    ...(others.length ? { played_not_selected_voice_ids: others } : {}),
  });
  if (!created.voice_id) throw new Error("ElevenLabs saved the voice but didn't return its ID");
  let previewUrl = created.preview_url ?? null;
  if (!previewUrl) {
    const v = await fetch(`${API}/voices/${created.voice_id}`, { headers: { "xi-api-key": apiKey() } }).then((r) => (r.ok ? r.json() : null)).catch(() => null) as { preview_url?: string | null } | null;
    previewUrl = v?.preview_url ?? null;
  }
  const saved: SavedTradeVoice = { voiceId: created.voice_id, previewUrl, savedAt: new Date().toISOString() };
  const all = await savedTradeVoices();
  all[key] = saved;
  await setSetting(SAVED_KEY, JSON.stringify(all));
  await deleteSetting(PREVIEWS_KEY(key));
  return saved;
}

/** Use an existing ElevenLabs voice ID for a trade (e.g. one picked by hand in ElevenLabs). */
export async function setTradeVoice(key: string, voiceId: string | null) {
  specFor(key);
  const all = await savedTradeVoices();
  if (!voiceId) delete all[key];
  else {
    const v = await fetch(`${API}/voices/${voiceId}`, { headers: { "xi-api-key": apiKey() } }).then((r) => (r.ok ? r.json() : null)).catch(() => null) as { preview_url?: string | null } | null;
    if (!v) throw new Error("That voice isn't in the ElevenLabs account (add it under My Voices first)");
    all[key] = { voiceId, previewUrl: v.preview_url ?? null, savedAt: new Date().toISOString() };
  }
  await setSetting(SAVED_KEY, JSON.stringify(all));
}

/** The saved voice for a trade and size, designing one (first preview kept) if there isn't one yet. */
export async function ensureTradeVoice(key: string): Promise<string> {
  const saved = await savedTradeVoices();
  if (saved[key]) return saved[key]!.voiceId;
  const p = await designPreviews(key);
  return (await keepPreview(key, p.previews[0]!.generatedVoiceId, p.previews.slice(1).map((x) => x.generatedVoiceId))).voiceId;
}

export async function bulkJob(): Promise<BulkJob | null> {
  try {
    return JSON.parse((await getSetting(JOB_KEY)) ?? "null") as BulkJob | null;
  } catch {
    return null;
  }
}

/**
 * Create every trade voice that doesn't have one yet, keeping the first preview of each (redesign
 * any of them afterwards). Runs in the background within the request's time limit; pressing it
 * again carries on with what's left.
 */
export async function startBulkCreate(): Promise<{ started: boolean; missing: number }> {
  const job = await bulkJob();
  if (job?.running && Date.now() - Date.parse(job.startedAt) < 6 * 60_000) return { started: false, missing: 0 };
  const saved = await savedTradeVoices();
  const missing = allTradeVoiceSpecs().filter((s) => !saved[s.key]);
  if (!missing.length) return { started: false, missing: 0 };
  const state: BulkJob = { running: true, startedAt: new Date().toISOString(), done: [], failed: [] };
  await setSetting(JOB_KEY, JSON.stringify(state));
  after(async () => {
    const deadline = Date.now() + 270_000;
    for (const spec of missing) {
      if (Date.now() > deadline) break;
      try {
        const p = await designPreviews(spec.key);
        await keepPreview(spec.key, p.previews[0]!.generatedVoiceId, p.previews.slice(1).map((x) => x.generatedVoiceId));
        state.done.push(spec.key);
      } catch (e) {
        state.failed.push({ key: spec.key, error: e instanceof Error ? e.message : String(e) });
        // A plan or key problem fails every voice the same way: stop early.
        if (/40[13]|quota|limit|slot/i.test(String(e))) break;
      }
      await setSetting(JOB_KEY, JSON.stringify(state));
    }
    await setSetting(JOB_KEY, JSON.stringify({ ...state, running: false, finishedAt: new Date().toISOString() }));
  });
  return { started: true, missing: missing.length };
}
