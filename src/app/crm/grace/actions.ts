"use server";
import { revalidatePath } from "next/cache";
import { redirect, unstable_rethrow } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { str } from "@/lib/utils";

// The company receptionist's own page (administrators): playbook, knowledge rebuild and sync.

const PAGE = "/crm/grace";
const msg = (e: unknown) => (e instanceof Error ? e.message : String(e));

function back(tab: string, params: Record<string, string>): never {
  revalidatePath(PAGE);
  redirect(`${PAGE}?${new URLSearchParams({ tab, ...params }).toString()}`);
}

async function markHouseDirty() {
  const { houseReceptionist } = await import("@/lib/house-line");
  const { markDirty } = await import("@/lib/elevenlabs");
  const house = await houseReceptionist();
  if (house) await markDirty(house.id);
}

export async function savePlaybook(form: FormData) {
  await requireAdmin();
  const { saveHousePlaybook } = await import("@/lib/house-playbook");
  await saveHousePlaybook({
    pitch: str(form, "pitch"),
    mainGoal: str(form, "mainGoal"),
    qualifyQuestions: str(form, "qualifyQuestions"),
    objections: str(form, "objections"),
    personalize: form.get("personalize") === "on",
    personalizeMax: Number(str(form, "personalizeMax")) || 5,
    newCallerNotes: str(form, "newCallerNotes"),
    prospectNotes: str(form, "prospectNotes"),
    clientNotes: str(form, "clientNotes"),
    teamNotes: str(form, "teamNotes"),
    supportHours: str(form, "supportHours"),
    neverSay: str(form, "neverSay"),
  });
  await markHouseDirty();
  back("playbook", { notice: "Playbook saved. Press Sync to ElevenLabs to put it live." });
}

export async function resetPlaybook() {
  await requireAdmin();
  const { saveHousePlaybook } = await import("@/lib/house-playbook");
  const { DEFAULT_PLAYBOOK } = await import("@/lib/house-playbook-rules");
  await saveHousePlaybook(DEFAULT_PLAYBOOK);
  await markHouseDirty();
  back("playbook", { notice: "Playbook reset to the defaults. Press Sync to ElevenLabs to put it live." });
}

export async function rebuildKnowledge(form: FormData) {
  const session = await requireAdmin();
  let notice = "";
  try {
    const { rebuildHouseKnowledge } = await import("@/lib/house-knowledge");
    const r = await rebuildHouseKnowledge({ by: session.email, switchOffOthers: form.get("switchOffOthers") === "on" });
    notice = `Rebuilt from the website: ${r.added} added, ${r.updated} updated, ${r.unchanged} already up to date${r.switchedOff ? `, ${r.switchedOff} other entries switched off` : ""}${r.templateRemoved || r.templateSwitchedOff ? `; removed ${r.templateRemoved} blank client-template question${r.templateRemoved === 1 ? "" : "s"} and switched off ${r.templateSwitchedOff} client-template entr${r.templateSwitchedOff === 1 ? "y" : "ies"}` : ""}${r.bookingQuestionsCleared ? "; cleared the trade booking questions (your playbook's questions are used instead)" : ""}${r.followup ? `; the follow-up agent got the same ${r.followup} entries` : ""}. Syncing to ElevenLabs now. Undo any change under History on the knowledge page.`;
  } catch (e) {
    unstable_rethrow(e);
    back("knowledge", { error: msg(e) });
  }
  back("knowledge", { notice });
}

export async function syncGrace() {
  await requireAdmin();
  let notice = "";
  try {
    const { houseReceptionist } = await import("@/lib/house-line");
    const { syncReceptionist } = await import("@/lib/elevenlabs");
    const house = await houseReceptionist();
    if (!house) throw new Error("No company receptionist yet");
    const r = await syncReceptionist(house.id);
    notice = `Synced to ElevenLabs (${r.docs} knowledge documents)`;
  } catch (e) {
    unstable_rethrow(e);
    back("overview", { error: msg(e) });
  }
  back("overview", { notice });
}
