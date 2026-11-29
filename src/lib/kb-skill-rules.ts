// Knowledge base from the Claude skill (pure; unit tested). The skill does the same research as the
// account page's "Demo agent research", but on the user's own Claude plan, and sends the finished
// profile here. These rules decide where it goes and check what was sent.
//
// Where it goes, the same way the app's buttons would:
// - The account has a demo agent: refresh it (what the last research added is replaced; the
//   team's own entries stay), as Demo agent research does.
// - No demo agent but a live receptionist: the entries land on it as inactive drafts for review,
//   as "Draft from website" does. Research never changes a live client's agent directly.
// - No agents: a new demo agent is built from the profile. On a client account only an
//   administrator may do that, as on the account page.

import { DemoProfileSchema, type DemoProfile } from "./demo-research-rules";

export type AgentRef = { id: string; lifecycle: string; agentType: string; createdAt: Date };

export type KbTarget =
  | { mode: "refresh_demo"; receptionistId: string }
  | { mode: "draft_live"; receptionistId: string }
  | { mode: "new_demo" }
  | { mode: "refused"; reason: string };

export function pickKbTarget(agents: AgentRef[], o: { isClient: boolean; isAdmin: boolean }): KbTarget {
  const inbound = agents.filter((a) => a.agentType !== "followup").sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  const demo = inbound.find((a) => a.lifecycle === "demo");
  if (demo) return { mode: "refresh_demo", receptionistId: demo.id };
  const live = inbound[0];
  if (live) return { mode: "draft_live", receptionistId: live.id };
  if (o.isClient && !o.isAdmin) return { mode: "refused", reason: "This account is a client: an administrator sets up its agents" };
  return { mode: "new_demo" };
}

export type KbIntake = { accountId: string; profile: DemoProfile; notes: string; agentName: string };

/** Check one account's profile from the skill. Returns the intake, or a message saying what to fix. */
export function parseKbIntake(body: unknown): KbIntake | string {
  if (!body || typeof body !== "object") return "Body must be a JSON object: { accountId, profile, notes }";
  const b = body as Record<string, unknown>;
  const accountId = typeof b.accountId === "string" ? b.accountId.trim() : "";
  if (!accountId) return "accountId is missing: look the account up first with find_accounts.py";
  const parsed = DemoProfileSchema.safeParse(b.profile);
  if (!parsed.success) {
    const issues = parsed.error.issues.slice(0, 6).map((i) => `profile.${i.path.join(".") || "(root)"}: ${i.message}`);
    return `The profile doesn't match the format. Fix: ${issues.join("; ")}`;
  }
  const notes = typeof b.notes === "string" ? b.notes.slice(0, 60_000) : "";
  const agentName = typeof b.agentName === "string" && b.agentName.trim() ? b.agentName.trim().slice(0, 40) : "Ava";
  return { accountId, profile: parsed.data, notes, agentName };
}

/** Lookup request from the skill: names (with an optional website or city to tell them apart). */
export type KbLookup = { name: string; website: string | null; city: string | null };

export function parseKbLookup(body: unknown): KbLookup[] | string {
  const list = Array.isArray((body as { accounts?: unknown })?.accounts) ? (body as { accounts: unknown[] }).accounts : null;
  if (!list) return "Body must be { accounts: [{ name, website?, city? }] }";
  if (list.length > 50) return "At most 50 accounts per lookup";
  const out: KbLookup[] = [];
  for (const x of list) {
    const r = (typeof x === "string" ? { name: x } : x) as Record<string, unknown>;
    const name = typeof r?.name === "string" ? r.name.trim() : "";
    const website = typeof r?.website === "string" && r.website.trim() ? r.website.trim() : null;
    if (!name && !website) continue;
    out.push({ name, website, city: typeof r?.city === "string" && r.city.trim() ? r.city.trim() : null });
  }
  return out.length ? out : "No account names to look up";
}
