import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { sessionFromApiToken } from "@/lib/api-tokens";
import { healthBoard } from "@/lib/client-health";
import { BRIEF_TIMEZONE, dayRange, minutesWarnings } from "@/lib/agent-brief-rules";

export const dynamic = "force-dynamic";

// Read-only morning brief for the scheduled Claude agent. Authorised by a Claude skill key
// (CRM → Settings → Claude skills) sent as `Authorization: Bearer had_…`. Changes nothing.
export async function GET(req: Request) {
  const session = await sessionFromApiToken(req, "prospects");
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const now = new Date();
  const today = dayRange(now);
  const dayAgo = new Date(now.getTime() - 86_400_000);
  const weekAgo = new Date(now.getTime() - 7 * 86_400_000);

  const [board, bookingsToday, newLeads, needsReview, syncProblems, failedResearch, followUpsDue] = await Promise.all([
    healthBoard(null, now),
    db.booking.findMany({
      where: { start: { gte: today.start, lt: today.end }, status: { not: "CANCELLED" } },
      select: { start: true, title: true, customerName: true, status: true, receptionist: { select: { businessName: true, bookingAddsToCrm: true } } },
      orderBy: { start: "asc" },
      take: 50,
    }),
    db.prospectLead.findMany({
      where: { status: "NEW", createdAt: { gte: dayAgo } },
      select: { name: true, industry: true, city: true, region: true, score: true },
      orderBy: { score: "desc" },
      take: 20,
    }),
    db.account.findMany({ where: { needsReview: true }, select: { id: true, name: true, reviewReason: true, stage: true }, take: 20 }),
    db.receptionist.findMany({
      where: { lifecycle: "production", syncStatus: { in: ["FAILED", "DIRTY"] } },
      select: { id: true, name: true, businessName: true, syncStatus: true },
      take: 30,
    }),
    db.researchRun.findMany({ where: { status: "FAILED", createdAt: { gte: weekAgo } }, select: { kind: true, error: true, createdAt: true, account: { select: { name: true } } }, take: 10, orderBy: { createdAt: "desc" } }),
    db.account.findMany({ where: { nextFollowUpAt: { lt: today.end } }, select: { name: true, stage: true, nextFollowUpAt: true }, orderBy: { nextFollowUpAt: "asc" }, take: 20 }),
  ]);

  return NextResponse.json({
    generatedAt: now.toISOString(),
    date: today.date,
    timezone: BRIEF_TIMEZONE,
    totals: board.totals,
    lineCheckAt: board.lineCheckAt,
    clientsNeedingAttention: board.rows
      .filter((r) => r.status === "attention" || r.status === "watch")
      .map((r) => ({ account: r.account, status: r.status, reasons: r.reasons, topQuestion: r.topQuestion, openQuestions: r.openQuestions, unhandledLeads: r.unhandledLeads })),
    minutesWarnings: minutesWarnings(board.rows.map((r) => ({ account: r.account, minutesMonth: r.stats.minutesMonth, includedMinutes: r.includedMinutes }))),
    bookingsToday: bookingsToday.map((b) => ({
      start: b.start.toISOString(),
      title: b.title,
      customer: b.customerName,
      status: b.status,
      business: b.receptionist.businessName,
      ourDemo: b.receptionist.bookingAddsToCrm,
    })),
    newResearchedLeads: newLeads,
    accountsNeedingReview: needsReview,
    followUpsDue: followUpsDue.map((a) => ({ ...a, nextFollowUpAt: a.nextFollowUpAt?.toISOString() ?? null })),
    syncProblems,
    failedResearch: failedResearch.map((r) => ({ kind: r.kind, account: r.account?.name ?? null, error: (r.error ?? "").slice(0, 200), at: r.createdAt.toISOString() })),
  });
}
