import "server-only";
import { after } from "next/server";
import { db } from "./db";
import { companyName } from "./brand";
import { recordKbChange } from "./kb-history";
import { houseFollowupAgent, houseReceptionist } from "./house-line";
import { housePlaybook } from "./house-playbook";
import { baseTitle, houseKnowledge, houseResearchEntries, HOUSE_KB_TAG, isClientStarter, isTemplateBookingQuestions } from "./house-knowledge-rules";
import { HOUSE_RESEARCH } from "./house-research";

/** Research titles already added once: never re-added, so an entry you confirmed, edited or deleted stays that way. */
const RESEARCH_APPLIED = "house.research.applied";

// Rebuilding the company receptionist's knowledge from the website (entries in
// house-knowledge-rules.ts). Entries are matched by title: changed ones are updated, missing ones
// added, and every change is in the knowledge history (undo any of it). Optionally switches off
// the entries the rebuild didn't write. The follow-up agent gets the same website entries.

export type RebuildResult = { added: number; updated: number; unchanged: number; switchedOff: number; followup: number; research: number; researchAssumed: number; templateRemoved: number; templateSwitchedOff: number; bookingQuestionsCleared: boolean };

const withTag = (tags: string) => (tags.split(",").map((t) => t.trim()).includes(HOUSE_KB_TAG) ? tags : [tags, HOUSE_KB_TAG].filter(Boolean).join(","));

export async function rebuildHouseKnowledge(o: { by: string; switchOffOthers: boolean }): Promise<RebuildResult> {
  const house = await houseReceptionist();
  if (!house) throw new Error("No company receptionist yet: tick \"Add each booking to this CRM\" on your own receptionist first");
  const [company, playbook] = await Promise.all([companyName(), housePlaybook()]);
  const entries = houseKnowledge({ company, receptionist: house.name, supportHours: playbook.supportHours });
  const by = { email: o.by, role: "ADMIN" };
  const res: RebuildResult = { added: 0, updated: 0, unchanged: 0, switchedOff: 0, followup: 0, research: 0, researchAssumed: 0, templateRemoved: 0, templateSwitchedOff: 0, bookingQuestionsCleared: false };
  const written = new Set<string>();

  await db.$transaction(async (tx) => {
    // One rebuild at a time (a double click would otherwise add everything twice); read the
    // entries only once the lock is held.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('house-kb-rebuild'))`;
    const items = await tx.knowledgeItem.findMany({ where: { receptionistId: house.id } });
    for (const e of entries) {
      const item = items.find((i) => i.title.trim().toLowerCase() === e.title.toLowerCase());
      if (item) written.add(item.id);
      if (item && item.content === e.content && item.category === e.category && item.isActive) {
        res.unchanged++;
        continue;
      }
      const data = { category: e.category, title: e.title, content: e.content, tags: withTag(item?.tags ?? ""), isActive: true, updatedBy: o.by };
      if (item) {
        await tx.knowledgeItem.update({ where: { id: item.id }, data });
        await recordKbChange(tx, { receptionistId: house.id, itemId: item.id, action: "update", before: item, after: data, by });
        res.updated++;
      } else {
        const created = await tx.knowledgeItem.create({ data: { ...data, receptionistId: house.id } });
        await recordKbChange(tx, { receptionistId: house.id, itemId: created.id, action: "create", before: null, after: data, by });
        res.added++;
      }
    }
    // Our own research, added the way a customer's is: each entry once (then it's yours to confirm,
    // edit or delete), never over the website entries.
    const appliedRow = await tx.setting.findUnique({ where: { key: RESEARCH_APPLIED } });
    const applied = new Set<string>(appliedRow ? (JSON.parse(appliedRow.value) as string[]) : []);
    for (const e of houseResearchEntries(HOUSE_RESEARCH, entries.map((x) => x.title))) {
      const key = baseTitle(e.title);
      const existing = items.find((i) => baseTitle(i.title) === key);
      if (existing) written.add(existing.id);
      if (applied.has(key) || existing) {
        applied.add(key);
        continue;
      }
      const data = { category: e.category, title: e.title, content: e.content, tags: e.tags, isActive: true, updatedBy: "research" };
      const created = await tx.knowledgeItem.create({ data: { ...data, receptionistId: house.id } });
      await recordKbChange(tx, { receptionistId: house.id, itemId: created.id, action: "create", before: null, after: data, by });
      written.add(created.id);
      applied.add(key);
      res.research++;
      if (e.assumed) res.researchAssumed++;
    }
    await tx.setting.upsert({ where: { key: RESEARCH_APPLIED }, create: { key: RESEARCH_APPLIED, value: JSON.stringify([...applied]) }, update: { value: JSON.stringify([...applied]) } });

    // Client-template leftovers (questions for a trade answering its own customers): blank
    // TO FILL IN entries are deleted and untouched starters switched off. All undoable in History.
    const cleared = new Set<string>();
    for (const item of items.filter((i) => !written.has(i.id))) {
      const kind = isClientStarter(item);
      if (kind === "blank") {
        await tx.knowledgeItem.delete({ where: { id: item.id } });
        await recordKbChange(tx, { receptionistId: house.id, itemId: item.id, action: "delete", before: item, after: null, by });
        res.templateRemoved++;
        cleared.add(item.id);
      } else if (kind === "starter" && item.isActive) {
        const data = { isActive: false, updatedBy: o.by };
        await tx.knowledgeItem.update({ where: { id: item.id }, data });
        await recordKbChange(tx, { receptionistId: house.id, itemId: item.id, action: "update", before: item, after: { ...item, ...data }, by });
        res.templateSwitchedOff++;
        cleared.add(item.id);
      }
    }
    if (isTemplateBookingQuestions(house.bookingQuestions)) {
      await tx.receptionist.update({ where: { id: house.id }, data: { bookingQuestions: "" } });
      res.bookingQuestionsCleared = true;
    }
    if (o.switchOffOthers) {
      // Answers from the question sheet and the review page are kept.
      for (const item of items.filter((i) => i.isActive && !written.has(i.id) && !cleared.has(i.id) && !/\b(house-answer|client-reviewed)\b/.test(i.tags))) {
        const data = { isActive: false, updatedBy: o.by };
        await tx.knowledgeItem.update({ where: { id: item.id }, data });
        await recordKbChange(tx, { receptionistId: house.id, itemId: item.id, action: "update", before: item, after: { ...item, ...data }, by });
        res.switchedOff++;
      }
    }
  }, { timeout: 30_000 });

  // The follow-up agent answers from the same website facts.
  const followup = await houseFollowupAgent();
  if (followup) {
    // Unconfirmed guesses stay on Grace until you confirm them.
    const fresh = await db.knowledgeItem.findMany({ where: { receptionistId: house.id, isActive: true, tags: { contains: HOUSE_KB_TAG }, NOT: { tags: { contains: "assumed" } } } });
    await db.$transaction([
      db.knowledgeItem.deleteMany({ where: { receptionistId: followup.id, tags: { contains: HOUSE_KB_TAG } } }),
      db.knowledgeItem.createMany({ data: fresh.map((k) => ({ receptionistId: followup.id, category: k.category, title: k.title, content: k.content, tags: k.tags, isActive: true, updatedBy: `copied from ${house.name}` })) }),
    ]);
    res.followup = fresh.length;
  }

  const ids = [house.id, ...(followup ? [followup.id] : [])];
  await db.receptionist.updateMany({ where: { id: { in: ids }, syncStatus: "SYNCED" }, data: { syncStatus: "DIRTY" } });
  after(async () => {
    const { syncReceptionist } = await import("./elevenlabs");
    for (const id of ids) {
      const r = await db.receptionist.findUnique({ where: { id }, select: { elevenLabsAgentId: true } });
      if (r?.elevenLabsAgentId) await syncReceptionist(id).catch((e) => console.error("house kb sync", id, e));
    }
  });
  return res;
}
