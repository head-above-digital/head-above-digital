import { after, NextResponse } from "next/server";
import { authorizeRag } from "@/lib/rag-auth";
import { redirectCall } from "@/lib/house-line";
import { requestTransfer } from "@/lib/transfer";

// ElevenLabs webhook tool "transfer_call": the agent asks to put the caller through. The app checks
// the live call and rings only the number saved on the receptionist.
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const r = await authorizeRag(req, id);
  if (!r) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = (await req.json().catch(() => ({}))) as { caller_name?: unknown; reason?: unknown; urgent?: unknown; call_sid?: unknown };
  const callSid = String(body.call_sid ?? "");
  try {
    const res = await requestTransfer(r, { callSid, name: body.caller_name, reason: body.reason, urgent: body.urgent === true || body.urgent === "true" });
    // A moment for the tool's answer to reach the agent before the call leaves it.
    if (res.redirect) after(() => new Promise((ok) => setTimeout(ok, 800)).then(() => redirectCall(callSid, res.redirect!)).catch((e) => console.error("transfer redirect", e)));
    return NextResponse.json({ message: res.message });
  } catch (err) {
    console.error("transfer failed", err);
    return NextResponse.json({ message: "That didn't work. Apologise, and take an urgent message instead." });
  }
}
