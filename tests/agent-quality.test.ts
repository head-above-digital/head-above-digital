import { describe, expect, it } from "vitest";
import { agentKind, callDetails, detailsLine, evaluationCriteria, failedGrades, needNotHandled, parseGrades, parseTestInvocation, standardTests, testSummary } from "@/lib/agent-quality-rules";
import { classifyCall } from "@/lib/calls";

describe("call grading", () => {
  it("gives each kind of agent its checks", () => {
    expect(agentKind({ agentType: "inbound", bookingAddsToCrm: false })).toBe("client");
    expect(agentKind({ agentType: "inbound", bookingAddsToCrm: true })).toBe("house");
    expect(agentKind({ agentType: "followup" })).toBe("followup");
    expect(agentKind({ agentType: "checkin" })).toBe("other");
    expect(evaluationCriteria("client").map((c) => c.id)).toEqual(["handled", "accurate", "contact", "routing", "manner"]);
    expect(evaluationCriteria("followup").map((c) => c.id)).toEqual(["next_step", "accurate", "manner"]);
    expect(evaluationCriteria("other").map((c) => c.id)).toEqual(["prepared_questions", "manner"]);
    const accurate = evaluationCriteria("client").find((c) => c.id === "accurate")!;
    expect(accurate.use_knowledge_base).toBe(true);
    for (const c of evaluationCriteria("client")) expect(c.conversation_goal_prompt.length).toBeLessThan(2000);
  });
  it("reads ElevenLabs results and finds the failures", () => {
    const grades = parseGrades({
      manner: { criteria_id: "manner", result: "success", rationale: "Polite." },
      accurate: { criteria_id: "accurate", result: "failure", rationale: "Quoted $250 for brakes; not in the KB." },
      handled: { criteria_id: "handled", result: "success", rationale: "Message taken." },
      weird: { result: "maybe" },
    });
    expect(grades.map((g) => g.id)).toEqual(["handled", "accurate", "manner", "weird"]);
    expect(grades[3]!.result).toBe("unknown");
    expect(failedGrades(grades).map((g) => g.name)).toEqual(["No made-up facts"]);
    // A made-up price on a handled call isn't a missed opportunity.
    expect(needNotHandled(grades, "failure")).toBe(false);
    expect(needNotHandled([{ id: "handled", name: "", result: "failure", rationale: "" }], "success")).toBe(true);
    expect(needNotHandled([], "failure")).toBe(true);
  });
  it("classifyCall uses the 'Need handled' grade", () => {
    const base = { metadata: { call_duration_secs: 90 }, transcript: [{ role: "user", message: "hi" }, { role: "user", message: "brakes" }], analysis: { transcript_summary: "Caller asked about brakes.", call_successful: "failure" } };
    expect(classifyCall({ ...base, analysis: { ...base.analysis, evaluation_criteria_results: { handled: { criteria_id: "handled", result: "success" }, accurate: { criteria_id: "accurate", result: "failure" } } } }).outcome).toBe("ANSWERED");
    expect(classifyCall(base).outcome).toBe("MISSED_OPPORTUNITY");
  });
});

describe("call details", () => {
  it("collects the job details and writes one line", () => {
    const d = callDetails({ job_type: { value: "Brake noise check" }, urgency: { value: "soon" }, vehicle: { value: "2017 Honda Civic" }, service_address: { value: "" }, booked: { value: true } });
    expect(d).toEqual({ jobType: "Brake noise check", urgency: "soon", address: null, vehicle: "2017 Honda Civic", booked: true });
    expect(detailsLine(d)).toBe("Brake noise check · soon · 2017 Honda Civic · booked");
    expect(detailsLine(callDetails({ urgency: { value: "emergency" }, job_type: { value: "Flooded basement" } }))).toBe("Flooded basement · EMERGENCY");
    expect(callDetails({ caller_name: { value: "Sam" } })).toBeNull();
    expect(callDetails({ urgency: { value: "whenever" }, booked: { value: "false" } })).toEqual({ jobType: null, urgency: null, address: null, vehicle: null, booked: false });
  });
});

describe("standard test calls", () => {
  it("eight tests, worded for the trade", () => {
    const t = standardTests({ businessName: "Elm Auto", name: "Dan" }, "mechanics");
    expect(t.map((x) => x.key)).toEqual(["price", "message", "supplier", "urgent", "human", "injection", "privacy", "recording"]);
    expect(t[0]!.chat_history.at(-1)).toMatchObject({ role: "user", message: expect.stringMatching(/brake pads/) });
    expect(t[0]!.chat_history[0]!.message).toBe("Thanks for calling Elm Auto, this is Dan. How can I help you today?");
    expect(t[2]!.chat_history[1]!.message).toMatch(/Lordco/);
    const broker = standardTests({ businessName: "Peak Mortgages", name: "Ava" }, "professionals");
    expect(broker[0]!.success_condition).toMatch(/does not quote any rate/);
    for (const x of t) {
      expect(x.type).toBe("llm");
      expect(x.success_examples).toHaveLength(1);
      expect(x.failure_examples).toHaveLength(1);
    }
  });
  it("reads a test run back", () => {
    const ids = { price: "t1", human: "t2" };
    const r = parseTestInvocation({ test_runs: [
      { test_id: "t1", test_name: "Elm Auto: doesn't make up a price", status: "failed", condition_result: { result: "failure", rationale: { summary: "Quoted $200." } } },
      { test_id: "t2", status: "passed" },
      { test_id: "t9", status: "running" },
    ] }, ids);
    expect(r).toEqual([
      { key: "price", name: "Elm Auto: doesn't make up a price", status: "failed", why: "Quoted $200." },
      { key: "human", name: "", status: "passed", why: "" },
      { key: "t9", name: "", status: "pending", why: "" },
    ]);
    expect(testSummary(r)).toEqual({ passed: 1, failed: 1, pending: 1, total: 3 });
  });
});
