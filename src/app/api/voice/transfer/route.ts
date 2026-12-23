import { after } from "next/server";
import { db } from "@/lib/db";
import { toAgent } from "@/lib/business-line";
import { graceAfterTransfer } from "@/lib/house-line";
import { dialableNumber, ringFirst, twiml } from "@/lib/twilio";
import { appBase, twilioParams, xml } from "@/lib/twilio-request";
import { textMissedTransfer, transferStateFor } from "@/lib/transfer";
import { canTransferCalls, dialTaken, TRANSFER_MAX_SECONDS, TRANSFER_RING_SECONDS } from "@/lib/transfer-rules";

// A live call the agent is putting through (transfer_call moved it here). Rings the receptionist's
// saved transfer number with "press 1 to answer"; if nobody takes it, the agent comes back.
export async function POST(req: Request) {
  const params = await twilioParams(req);
  if (params instanceof Response) return params;
  const url = new URL(req.url);
  const r = await db.receptionist.findUnique({ where: { id: url.searchParams.get("r") ?? "" } });
  if (!r) return xml(twiml("<Hangup/>"));
  const from = params.From ?? "";
  const to = params.To ?? "";
  const callSid = params.CallSid ?? "";
  const cell = r.escalationPhone ? dialableNumber(r.escalationPhone) : null;

  if (url.searchParams.get("step") !== "after" && cell && canTransferCalls(r)) {
    return xml(
      ringFirst({
        cell,
        seconds: TRANSFER_RING_SECONDS,
        maxSeconds: TRANSFER_MAX_SECONDS,
        callerId: /^\+[1-9]\d{7,14}$/.test(from) ? from : to,
        screenUrl: `${appBase()}/api/voice/business/screen?r=${r.id}`,
        action: `${appBase()}/api/voice/transfer?step=after&r=${r.id}`,
      }),
    );
  }
  if (dialTaken(params)) return xml(twiml("<Hangup/>"));

  const state = await transferStateFor(callSid);
  after(() => textMissedTransfer(r.id, from, state).catch((e) => console.error("missed transfer text", e)));
  return xml(r.bookingAddsToCrm ? await graceAfterTransfer(r, from, to, callSid, state) : await toAgent(r, from, to, callSid, { owner: null, callerContext: "", back: state }));
}
