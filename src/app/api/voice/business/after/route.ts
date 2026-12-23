import { db } from "@/lib/db";
import { toAgent } from "@/lib/business-line";
import { twiml } from "@/lib/twilio";
import { dialTaken } from "@/lib/transfer-rules";
import { twilioParams, xml } from "@/lib/twilio-request";

// <Dial action>: if the owner took the call we're done; otherwise (no answer, declined, or their
// voicemail picked up) the receptionist answers.
export async function POST(req: Request) {
  const params = await twilioParams(req);
  if (params instanceof Response) return params;
  if (dialTaken(params)) return xml(twiml("<Hangup/>"));
  const r = await db.receptionist.findUnique({ where: { id: new URL(req.url).searchParams.get("r") ?? "" } });
  if (!r) return xml(twiml("<Hangup/>"));
  return xml(await toAgent(r, params.From ?? "", params.To ?? "", params.CallSid ?? ""));
}
