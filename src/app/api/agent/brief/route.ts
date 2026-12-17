import { NextResponse } from "next/server";
import { sessionFromApiToken } from "@/lib/api-tokens";
import { buildBrief } from "@/lib/agent-brief";

export const dynamic = "force-dynamic";

// Read-only morning brief for the scheduled Claude agent. Authorised by a Claude skill key
// (CRM → Settings → Claude skills) sent as `Authorization: Bearer had_…`. Changes nothing.
export async function GET(req: Request) {
  const session = await sessionFromApiToken(req, "prospects");
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json(await buildBrief());
}
