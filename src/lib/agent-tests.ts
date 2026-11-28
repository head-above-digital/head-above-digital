import "server-only";
import { db } from "./db";
import { el } from "./elevenlabs";
import { tradeFor } from "./discovery-rules";
import { agentKind, parseTestInvocation, standardTests, type TestRunState } from "./agent-quality-rules";
import { safeJson } from "./utils";

// The standard test calls (agent-quality-rules.ts) for each customer-facing receptionist: created
// or updated in ElevenLabs, run after a sync (at most every RERUN_MINUTES) or on demand, and the
// latest results kept on the receptionist for its page.

const RERUN_MINUTES = 30;

type Rec = { id: string; name: string; businessName: string; agentType: string; bookingAddsToCrm: boolean; elevenLabsAgentId: string | null; elevenLabsTestIds: string; testRun: string | null; accountId: string };

async function loadRec(receptionistId: string): Promise<Rec> {
  return db.receptionist.findUniqueOrThrow({
    where: { id: receptionistId },
    select: { id: true, name: true, businessName: true, agentType: true, bookingAddsToCrm: true, elevenLabsAgentId: true, elevenLabsTestIds: true, testRun: true, accountId: true },
  });
}

export function hasStandardTests(r: { agentType?: string | null; bookingAddsToCrm?: boolean | null }): boolean {
  return agentKind(r) === "client";
}

/** Create the receptionist's tests in ElevenLabs, or bring them up to date; returns {key: testId}. */
export async function ensureTests(r: Rec): Promise<Record<string, string>> {
  const account = await db.account.findUnique({ where: { id: r.accountId }, select: { industry: true } });
  const specs = standardTests(r, tradeFor(account?.industry));
  const ids = safeJson<Record<string, string>>(r.elevenLabsTestIds, {});
  for (const spec of specs) {
    const { key, ...body } = spec;
    const id = ids[key];
    if (id) {
      const ok = await el(`/agent-testing/${id}`, { method: "PUT", body: JSON.stringify(body) }).then(() => true, (e) => (/ 404 /.test(String(e)) ? false : Promise.reject(e)));
      if (ok) continue;
    }
    ids[key] = (await el<{ id: string }>("/agent-testing/create", { method: "POST", body: JSON.stringify(body) })).id;
  }
  await db.receptionist.update({ where: { id: r.id }, data: { elevenLabsTestIds: JSON.stringify(ids) } });
  return ids;
}

/**
 * Run the receptionist's test calls. After a sync (`force` false) only if the last run is older
 * than RERUN_MINUTES, so a burst of knowledge-base edits runs them once. Returns the run, or null.
 */
export async function runAgentTests(receptionistId: string, opts: { force?: boolean } = {}): Promise<TestRunState | null> {
  const r = await loadRec(receptionistId);
  if (!r.elevenLabsAgentId || !hasStandardTests(r)) return null;
  const last = safeJson<TestRunState | null>(r.testRun, null);
  if (!opts.force && last && Date.now() - new Date(last.at).getTime() < RERUN_MINUTES * 60_000) return null;
  const ids = await ensureTests(r);
  const inv = await el<{ id: string; test_runs?: Parameters<typeof parseTestInvocation>[0]["test_runs"] }>(`/agents/${r.elevenLabsAgentId}/run-tests`, {
    method: "POST",
    body: JSON.stringify({ tests: Object.values(ids).map((test_id) => ({ test_id })) }),
  });
  const state: TestRunState = { invocationId: inv.id, at: new Date().toISOString(), results: parseTestInvocation(inv, ids) };
  await db.receptionist.update({ where: { id: r.id }, data: { testRun: JSON.stringify(state) } });
  return state;
}

/** The latest run, refreshed from ElevenLabs while any test is still running. */
export async function latestTestRun(receptionistId: string): Promise<TestRunState | null> {
  const r = await loadRec(receptionistId);
  const state = safeJson<TestRunState | null>(r.testRun, null);
  if (!state) return null;
  const pending = !state.results.length || state.results.some((x) => x.status === "pending");
  if (!pending) return state;
  try {
    const inv = await el<Parameters<typeof parseTestInvocation>[0]>(`/test-invocations/${state.invocationId}`);
    const next: TestRunState = { ...state, results: parseTestInvocation(inv, safeJson(r.elevenLabsTestIds, {})) };
    await db.receptionist.update({ where: { id: r.id }, data: { testRun: JSON.stringify(next) } });
    return next;
  } catch (e) {
    console.warn("test run status", r.id, e);
    return state;
  }
}
