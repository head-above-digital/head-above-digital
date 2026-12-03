import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { kbSkillSession } from "@/lib/kb-skill-auth";
import { parseKbLookup } from "@/lib/kb-skill-rules";
import { normalizeDomain } from "@/lib/utils";
import { appUrl } from "@/lib/app-url";

// The knowledge-base skill looks up the accounts it was asked to build, and gets what the app's
// research starts from: website, location, industry and the account's notes.
// Body: { accounts: [{ name, website?, city? }] }
const select = {
  id: true, name: true, website: true, domain: true, city: true, state: true, industry: true, stage: true, notes: true, ownerId: true,
  receptionists: { select: { id: true, name: true, lifecycle: true, agentType: true, _count: { select: { knowledge: true } } } },
} as const;

export async function POST(req: Request) {
  const session = await kbSkillSession(req);
  if (!session) return NextResponse.json({ error: "Unauthorized: the key is missing, wrong or revoked (CRM → Settings → Claude skills), or you're not signed in." }, { status: 401 });
  const lookups = parseKbLookup(await req.json().catch(() => null));
  if (typeof lookups === "string") return NextResponse.json({ error: lookups }, { status: 400 });
  const base = appUrl() || new URL(req.url).origin;
  const results = [];
  for (const l of lookups) {
    const domain = normalizeDomain(l.website);
    let found = domain ? await db.account.findMany({ where: { domain }, select, take: 1 }) : [];
    if (!found.length && l.name) {
      found = await db.account.findMany({
        where: { name: { contains: l.name, mode: "insensitive" }, ...(l.city ? { city: { contains: l.city, mode: "insensitive" } } : {}) },
        select, take: 4, orderBy: { updatedAt: "desc" },
      });
      if (!found.length && l.city) found = await db.account.findMany({ where: { name: { contains: l.name, mode: "insensitive" } }, select, take: 4, orderBy: { updatedAt: "desc" } });
    }
    results.push({
      asked: l.name || l.website,
      matches: found.map((a) => ({
        accountId: a.id,
        name: a.name,
        website: a.website ?? (a.domain ? `https://${a.domain}` : null),
        location: [a.city, a.state].filter(Boolean).join(", ") || null,
        industry: a.industry,
        stage: a.stage,
        ownedByOther: Boolean(a.ownerId && a.ownerId !== session.sub && session.role !== "ADMIN"),
        notes: (a.notes ?? "").slice(0, 1500),
        agents: a.receptionists.filter((r) => r.agentType !== "followup").map((r) => ({ name: r.name, lifecycle: r.lifecycle, knowledgeItems: r._count.knowledge })),
        url: `${base}/crm/accounts/${a.id}`,
      })),
    });
  }
  return NextResponse.json({ results });
}
