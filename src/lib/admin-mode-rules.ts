// Grace's admin mode (pure; unit tested). An administrator calling Head Above Digital's own line
// from the mobile on their CRM login gets admin tools on Grace. The app checks the live call's real
// caller number on every tool call, and changes also need the admin PIN, keyed on the phone keypad
// before Grace picks up (Twilio collects it, so it never reaches the AI or a transcript).
//
// - Reading (no PIN): the morning brief, what's waiting for approval, who's waiting for a call back.
// - Changes (PIN): change any receptionist (Grace herself or a client's/prospect's), approve or
//   reject drafts and client requests or leave feedback, start a prospect's demo build, have the
//   follow-up agent call a lead back, and undo the latest change.
// Every change is read back first, logged on the account, and texted to the admin with "Reply UNDO".

import { z } from "zod";

export const PIN_MIN = 6;
export const PIN_MAX = 10;
export const MAX_PIN_TRIES_PER_CALL = 3;
/** Wrong PINs across all calls within the window before the PIN is locked (and admins are alerted). */
export const MAX_PIN_FAILS = 6;
export const PIN_FAIL_WINDOW_MS = 60 * 60 * 1000;
/** How long an unlock lasts (one call). */
export const UNLOCK_MS = 60 * 60 * 1000;

export const ADMIN_ACTIONS = ["brief", "pending", "decide", "change", "undo", "followups", "call_lead", "build_demo", "unlock"] as const;
export type AdminAction = (typeof ADMIN_ACTIONS)[number];
/** Actions that need the PIN. Reading never does. */
export const PIN_ACTIONS: AdminAction[] = ["decide", "change", "undo", "call_lead", "build_demo"];

export const AdminInputSchema = z.object({
  action: z.enum(ADMIN_ACTIONS),
  call_sid: z.string().default(""),
  target: z.string().max(200).default(""), // business name; empty = Head Above Digital (Grace)
  request: z.string().max(2000).default(""),
  confirmed: z.boolean().default(false),
  item: z.coerce.number().int().min(0).max(999).default(0), // the number read out by "pending" or "followups"
  decision: z.enum(["approve", "reject", "feedback", ""]).default(""),
  feedback: z.string().max(2000).default(""),
});
export type AdminInput = z.infer<typeof AdminInputSchema>;

/** Why a PIN can't be used, or null when it's fine. */
export function pinProblem(pin: string): string | null {
  if (!/^\d+$/.test(pin)) return "Use digits only.";
  if (pin.length < PIN_MIN || pin.length > PIN_MAX) return `Use ${PIN_MIN} to ${PIN_MAX} digits.`;
  if (/^(\d)\1+$/.test(pin)) return "Don't repeat one digit.";
  const seq = "01234567890123456789";
  const rev = "98765432109876543210";
  if (seq.includes(pin) || rev.includes(pin)) return "Don't use a run of digits like 123456.";
  return null;
}

/** Keep only the failures inside the window, then say whether the PIN is locked. */
export function recentFails(fails: number[], now: number): number[] {
  return fails.filter((t) => now - t < PIN_FAIL_WINDOW_MS);
}
export function pinLocked(fails: number[], now: number): boolean {
  return recentFails(fails, now).length >= MAX_PIN_FAILS;
}

export function unlockValid(unlockedAt: number | null, now: number): boolean {
  return unlockedAt !== null && now - unlockedAt >= 0 && now - unlockedAt < UNLOCK_MS;
}

export type PendingItem = { kind: "draft" | "request"; id: string; label: string; detail: string };

/** "Pending" read out by voice: numbered, short, with how many more there are. */
export function spokenPending(items: PendingItem[], max = 5): string {
  if (!items.length) return "Nothing is waiting for approval.";
  const lines = items.slice(0, max).map((it, i) => `${i + 1}. ${it.kind === "draft" ? "Draft for" : "Request from"} ${it.label}: ${it.detail}`);
  const more = items.length > max ? ` There are ${items.length - max} more after these.` : "";
  return `${items.length} waiting.${more}\n${lines.join("\n")}`;
}

type BriefLike = {
  date: string;
  totals: { clients: number; attention: number; watch: number; calls7: number; mrrCents: number };
  clientsNeedingAttention: { account: string; status: string; reasons: { text: string }[] }[];
  minutesWarnings: { account: string; share: number }[];
  bookingsToday: { start: string; customer: string; business: string; ourDemo: boolean }[];
  newResearchedLeads: unknown[];
  accountsNeedingReview: unknown[];
  followUpsDue: unknown[];
  syncProblems: { businessName: string; syncStatus: string }[];
  failedResearch: unknown[];
};

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;

/** The morning brief, short enough to say on a call. */
export function spokenBrief(b: BriefLike, tz = "America/Vancouver"): string {
  const time = (iso: string) => new Intl.DateTimeFormat("en-US", { timeZone: tz, hour: "numeric", minute: "2-digit" }).format(new Date(iso));
  const parts: string[] = [];
  const demos = b.bookingsToday.filter((x) => x.ourDemo);
  parts.push(demos.length ? `Today: ${plural(demos.length, "demo")}: ${demos.slice(0, 4).map((d) => `${d.customer} at ${time(d.start)}`).join(", ")}.` : "No demos booked today.");
  parts.push(`${plural(b.totals.clients, "live client")}, ${plural(b.totals.calls7, "call")} in the last 7 days.`);
  if (b.clientsNeedingAttention.length) {
    parts.push(`Needs you: ${b.clientsNeedingAttention.slice(0, 3).map((c) => `${c.account} (${c.reasons[0]?.text ?? c.status})`).join("; ")}.`);
  }
  if (b.minutesWarnings.length) parts.push(`Near their minutes: ${b.minutesWarnings.slice(0, 3).map((m) => `${m.account} at ${Math.round(m.share * 100)}%`).join(", ")}.`);
  const counts = [
    b.newResearchedLeads.length ? plural(b.newResearchedLeads.length, "new researched lead") : "",
    b.accountsNeedingReview.length ? plural(b.accountsNeedingReview.length, "account") + " to review" : "",
    b.followUpsDue.length ? plural(b.followUpsDue.length, "follow-up") + " due" : "",
    b.syncProblems.length ? plural(b.syncProblems.length, "receptionist") + " not synced" : "",
    b.failedResearch.length ? plural(b.failedResearch.length, "failed research run") : "",
  ].filter(Boolean);
  if (counts.length) parts.push(`Also: ${counts.join(", ")}.`);
  return parts.join(" ");
}

/** What the admin is told when a PIN action is tried while locked. */
export const NEEDS_PIN =
  "That needs the admin PIN. Ask if they'd like to enter it now; if yes, call admin with action unlock and say only \"One moment.\" (the call is moved to the keypad and comes back to you). Reading the brief, what's pending and who's waiting doesn't need it.";
