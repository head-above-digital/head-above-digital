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
    notice = `Rebuilt from the website: ${r.added} added, ${r.updated} updated, ${r.unchanged} already up to date${r.research ? `; ${r.research} added from our research (${r.researchAssumed} assumed: confirm them on the question sheet)` : ""}${r.switchedOff ? `, ${r.switchedOff} other entries switched off` : ""}${r.templateRemoved || r.templateSwitchedOff ? `; removed ${r.templateRemoved} blank client-template question${r.templateRemoved === 1 ? "" : "s"} and switched off ${r.templateSwitchedOff} client-template entr${r.templateSwitchedOff === 1 ? "y" : "ies"}` : ""}${r.bookingQuestionsCleared ? "; cleared the trade booking questions (your playbook's questions are used instead)" : ""}${r.followup ? `; the follow-up agent got the same ${r.followup} entries` : ""}. Syncing to ElevenLabs now. Undo any change under History on the knowledge page.`;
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

/** Answer one row of the knowledge base question sheet: it becomes (or confirms) a knowledge entry. */
export async function answerQuestion(form: FormData) {
  const session = await requireAdmin();
  const answer = str(form, "answer").trim().slice(0, 4000);
  if (!answer) back("questions", { error: "Type an answer first" });
  const { houseReceptionist } = await import("@/lib/house-line");
  const { db } = await import("@/lib/db");
  const { recordKbChange } = await import("@/lib/kb-history");
  const { confirmedFields } = await import("@/lib/kb-review-rules");
  const { HOUSE_ANSWER_TAG } = await import("@/lib/house-knowledge-rules");
  const { looksLikeInstructions } = await import("@/lib/safety-rules");
  const house = await houseReceptionist();
  if (!house) back("questions", { error: "No company receptionist yet" });
  if (looksLikeInstructions(answer)) back("questions", { error: "Write the answer as a fact callers can be told (not an instruction to the receptionist); the Playbook is for instructions." });
  const by = { email: session.email, role: "ADMIN" };
  const itemId = str(form, "itemId");
  let title = "";
  if (itemId) {
    const item = await db.knowledgeItem.findFirst({ where: { id: itemId, receptionistId: house!.id } });
    if (!item) back("questions", { error: "That entry wasn't found: it may have been deleted" });
    const data = { ...confirmedFields(item!, { title: item!.title, content: answer }), updatedBy: session.email };
    await db.$transaction(async (tx) => {
      await tx.knowledgeItem.update({ where: { id: item!.id }, data });
      await recordKbChange(tx, { receptionistId: house!.id, itemId: item!.id, action: "update", before: item!, after: { ...item!, ...data }, by });
    });
    title = data.title;
  } else {
    title = str(form, "question").trim().slice(0, 200);
    if (!title) back("questions", { error: "Missing the question" });
    const data = { receptionistId: house!.id, category: "FAQ", title, content: answer, tags: HOUSE_ANSWER_TAG, isActive: true, updatedBy: session.email };
    await db.$transaction(async (tx) => {
      const item = await tx.knowledgeItem.create({ data });
      await recordKbChange(tx, { receptionistId: house!.id, itemId: item.id, action: "create", before: null, after: data, by });
    });
  }
  await markHouseDirty();
  back("questions", { notice: `Saved "${title}". Press Sync to ElevenLabs when you've answered the ones you want live.` });
}

/** Set or replace the admin PIN for Grace's admin mode (only a hash is kept). */
export async function saveAdminPin(form: FormData) {
  const session = await requireAdmin();
  const pin = str(form, "pin").trim();
  if (pin !== str(form, "confirm").trim()) back("admin", { error: "The two PINs don't match." });
  const { setAdminPin } = await import("@/lib/admin-mode");
  const problem = await setAdminPin(pin);
  if (problem) back("admin", { error: problem });
  const { houseReceptionist } = await import("@/lib/house-line");
  const { recordActivity } = await import("@/lib/outreach");
  const house = await houseReceptionist();
  if (house) await recordActivity({ accountId: house.accountId, type: "NOTE", source: "system", subject: "Admin PIN changed", body: `Changed by ${session.email}.` });
  back("admin", { notice: "Admin PIN saved. Call your line from your mobile to try it." });
}

export async function removeAdminPin() {
  await requireAdmin();
  const { clearAdminPin } = await import("@/lib/admin-mode");
  await clearAdminPin();
  back("admin", { notice: "Admin PIN removed. Admin mode is read-only until you set a new one." });
}
