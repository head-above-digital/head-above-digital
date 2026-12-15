import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { toCsv } from "@/lib/csv";
import { houseReceptionist } from "@/lib/house-line";
import { questionSheet } from "@/lib/house-knowledge-rules";
import { HOUSE_RESEARCH } from "@/lib/house-research";

export const dynamic = "force-dynamic";

// The knowledge base question sheet as a spreadsheet, to fill in away from the CRM.
export async function GET() {
  await requireAdmin();
  const house = await houseReceptionist();
  const items = house ? await db.knowledgeItem.findMany({ where: { receptionistId: house.id }, orderBy: [{ category: "asc" }, { title: "asc" }] }) : [];
  const rows = questionSheet({ items, ownerQuestions: HOUSE_RESEARCH.ownerQuestions });
  const label = { assumed: "Grace is guessing: confirm or correct", gap: "Blank", owner: "Question for you" } as const;
  const csv = toCsv([["#", "Topic", "Type", "Question", "What Grace says now", "Your answer"], ...rows.map((r, i) => [String(i + 1), r.topic, label[r.source], r.question, r.current, ""])]);
  return new Response(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="head-above-knowledge-questions.csv"' } });
}
