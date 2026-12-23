import "server-only";
import type { Receptionist } from "@prisma/client";
import { db } from "./db";
import { getSetting, setSetting } from "./settings";
import { toE164, twilioApi } from "./twilio";
import { appBase } from "./twilio-request";
import { cleanFirstName } from "./caller-memory-rules";
import { canTransferCalls, cleanReason, decideTransfer, missedTransferText, transferState, type TransferState } from "./transfer-rules";

// transfer_call (rules in transfer-rules.ts): checks the live call with Twilio, then moves it to
// /api/voice/transfer, which rings the receptionist's saved transfer number.

const key = (callSid: string) => `transfer.${callSid}`; // cleared daily (cleanupBuilderKeys)

export async function transferStateFor(callSid: string): Promise<TransferState> {
  return transferState(await getSetting(key(callSid)));
}

function localHour(tz: string, now: Date): number {
  try {
    return Number(new Intl.DateTimeFormat("en-US", { timeZone: tz, hour: "numeric", hourCycle: "h23" }).format(now));
  } catch {
    return 12; // an unreadable timezone doesn't block a transfer
  }
}

export async function requestTransfer(r: Receptionist, o: { callSid: string; name: unknown; reason: unknown; urgent: boolean }, now = new Date()): Promise<{ message: string; redirect: string | null }> {
  const refuse = { message: "This call can't be put through. Don't say you're transferring: take an urgent message instead.", redirect: null };
  if (!canTransferCalls(r) || !/^CA[0-9a-f]{32}$/i.test(o.callSid)) return refuse;
  // The call must be live, and to this receptionist's own number.
  const call = await twilioApi<{ status: string; to: string; from: string }>(`/Calls/${o.callSid}.json`).catch(() => null);
  const line = r.bookingAddsToCrm ? process.env.TWILIO_DEMO_NUMBER : r.businessNumber;
  if (!call || call.status !== "in-progress" || !line || toE164(call.to) !== toE164(line)) return refuse;
  const before = await transferStateFor(o.callSid);
  const d = decideTransfer({ escalationPhone: r.escalationPhone, from: call.from, tries: before.tries, urgent: o.urgent, localHour: localHour(r.timezone, now) });
  if (!d.ok) return { message: d.message, redirect: null };
  const state: TransferState = {
    tries: before.tries + 1,
    name: cleanFirstName(typeof o.name === "string" ? o.name : "") ?? before.name,
    reason: cleanReason(o.reason) || before.reason,
  };
  await setSetting(key(o.callSid), JSON.stringify(state));
  return { message: "The call is being moved now. Say nothing else.", redirect: `${appBase()}/api/voice/transfer?r=${encodeURIComponent(r.id)}` };
}

/** Text the person who missed the call, so nothing is lost even if the caller hangs up. */
export async function textMissedTransfer(receptionistId: string, from: string, state: TransferState): Promise<void> {
  const r = await db.receptionist.findUnique({ where: { id: receptionistId } });
  if (!r) return;
  const { alertOwner } = await import("./customer-texts");
  await alertOwner(r, missedTransferText({ businessName: r.businessName, from, name: state.name, reason: state.reason }));
}
