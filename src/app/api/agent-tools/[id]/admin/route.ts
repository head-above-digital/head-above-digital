import { after, NextResponse } from "next/server";
import { authorizeRag } from "@/lib/rag-auth";
import { adminAction } from "@/lib/admin-mode";
import { AdminInputSchema } from "@/lib/admin-mode-rules";
import { redirectCall } from "@/lib/house-line";

export const maxDuration = 300; // demo research runs after the response

// ElevenLabs webhook tool "admin" (Grace only). The app checks that the live call is from an
// administrator's mobile (Twilio's record of the call, not the agent's word), and changes need the
// admin PIN keyed on this call. See src/lib/admin-mode-rules.ts.
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const r = await authorizeRag(req, id);
  if (!r) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!r.bookingAddsToCrm || r.agentType !== "inbound") return NextResponse.json({ error: "Not available for this receptionist" }, { status: 403 });
  const parsed = AdminInputSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ message: "Something was missing. Ask them to say it again." });
  try {
    const res = await adminAction(r, parsed.data);
    if (res.background) after(res.background);
    if (res.redirect) after(() => new Promise((ok) => setTimeout(ok, 1500)).then(() => redirectCall(parsed.data.call_sid, res.redirect!)).catch((e) => console.error("admin redirect", e)));
    return NextResponse.json({ message: res.message });
  } catch (err) {
    console.error("admin tool failed", err);
    return NextResponse.json({ message: "That didn't go through. Tell them, and suggest doing it in the CRM." });
  }
}
