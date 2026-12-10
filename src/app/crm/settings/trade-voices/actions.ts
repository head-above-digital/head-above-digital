"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { unstable_rethrow } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { str } from "@/lib/utils";

// Trade voices (administrators): design previews, keep one, or create every missing voice.

const PAGE = "/crm/settings/trade-voices";

function back(params: Record<string, string>, anchor = ""): never {
  revalidatePath(PAGE);
  redirect(`${PAGE}?${new URLSearchParams(params).toString()}${anchor ? `#${anchor}` : ""}`);
}

const msg = (e: unknown) => (e instanceof Error ? e.message : String(e));

export async function designTradeVoice(key: string, form: FormData) {
  await requireAdmin();
  const { designPreviews, storePreviews } = await import("@/lib/trade-voices");
  let error: string | null = null;
  try {
    await storePreviews(key, await designPreviews(key, str(form, "description")));
  } catch (e) {
    unstable_rethrow(e);
    error = msg(e);
  }
  back(error ? { error: `Couldn't design the voice: ${error}` } : { notice: "Three previews are ready: listen and keep one" }, key);
}

export async function keepTradeVoice(key: string, form: FormData) {
  await requireAdmin();
  const { keepPreview, pendingPreviews } = await import("@/lib/trade-voices");
  const picked = str(form, "generatedVoiceId");
  let error: string | null = null;
  try {
    const pending = await pendingPreviews(key);
    if (!pending?.previews.some((p) => p.generatedVoiceId === picked)) throw new Error("Those previews have expired: design them again");
    await keepPreview(key, picked, pending.previews.map((p) => p.generatedVoiceId).filter((id) => id !== picked), pending.description);
  } catch (e) {
    unstable_rethrow(e);
    error = msg(e);
  }
  back(error ? { error: `Couldn't save the voice: ${error}` } : { notice: "Saved to ElevenLabs (My Voices) and suggested for new receptionists in this trade" }, key);
}

export async function setTradeVoiceId(key: string, form: FormData) {
  await requireAdmin();
  const { setTradeVoice } = await import("@/lib/trade-voices");
  const id = str(form, "voiceId").trim();
  let error: string | null = null;
  try {
    if (id && !/^[A-Za-z0-9]{10,40}$/.test(id)) throw new Error("That isn't an ElevenLabs voice ID");
    await setTradeVoice(key, id || null);
  } catch (e) {
    unstable_rethrow(e);
    error = msg(e);
  }
  back(error ? { error } : { notice: id ? "Voice set" : "Suggestion removed (the voice stays in ElevenLabs)" }, key);
}

export async function createAllTradeVoices() {
  await requireAdmin();
  const { startBulkCreate } = await import("@/lib/trade-voices");
  const r = await startBulkCreate();
  back(r.started ? { notice: `Creating ${r.missing} voices in the background (about 10–20 seconds each). Refresh to see progress.` } : { notice: r.missing ? "Already creating voices: refresh to see progress" : "Every trade already has a voice" });
}

export async function buildSampleReceptionists() {
  await requireAdmin();
  const { startSampleBuild } = await import("@/lib/sample-receptionists");
  const r = await startSampleBuild();
  back(r.started ? { notice: `Building ${r.todo} sample receptionists in the background (voice, agent and knowledge, about 30 seconds each). Refresh to see progress; press again if some are left after 5 minutes.` } : { notice: r.todo ? "Already building: refresh to see progress" : "Every sample receptionist is already live" }, "samples");
}
