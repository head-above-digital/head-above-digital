import { NextResponse } from "next/server";
import { kbSkillSession } from "@/lib/kb-skill-auth";
import { parseKbIntake } from "@/lib/kb-skill-rules";
import { appUrl } from "@/lib/app-url";

// The Claude knowledge-base skill sends one account's researched profile here. It is saved the
// same way as the account page's Demo agent research (rules in kb-skill-rules.ts), without an API
// call. Auth: a skill key (Bearer had_…) or the signed-in CRM session.
// Body: { accountId, profile: DemoProfile, notes?: string, agentName?: string }
export const maxDuration = 60;

export async function POST(req: Request) {
  const session = await kbSkillSession(req);
  if (!session) return NextResponse.json({ error: "Unauthorized: the key is missing, wrong or revoked (CRM → Settings → Claude skills), or you're not signed in." }, { status: 401 });
  const raw = await req.text();
  if (raw.length > 500_000) return NextResponse.json({ error: "Too large: send one account at a time, with notes under 60,000 characters." }, { status: 413 });
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "Body must be JSON" }, { status: 400 });
  }
  const intake = parseKbIntake(body);
  if (typeof intake === "string") return NextResponse.json({ error: intake }, { status: 400 });
  const { saveSkillProfile } = await import("@/lib/demo-research");
  const res = await saveSkillProfile(intake, session);
  if (!res.ok) return NextResponse.json({ error: res.error }, { status: 409 });
  const base = appUrl() || new URL(req.url).origin;
  return NextResponse.json({
    ...res,
    receptionist: `${base}/crm/receptionists/${res.receptionistId}`,
    research: `${base}/crm/research/${res.runId}`,
    account: `${base}/crm/accounts/${intake.accountId}`,
  });
}
