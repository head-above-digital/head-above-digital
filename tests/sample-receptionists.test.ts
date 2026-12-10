import { describe, expect, it } from "vitest";
import { allSampleCompanies } from "@/lib/sample-receptionists-rules";
import { specialtyFor } from "@/lib/trade-playbooks";
import { tradeVoiceFor, tradeVoiceSpec } from "@/lib/trade-voices-rules";
import { templateFor } from "@/lib/agent-templates";
import { looksLikeInstructions } from "@/lib/safety-rules";

describe("sample receptionists", () => {
  const all = allSampleCompanies();
  it("covers every trade voice once, with unique companies", () => {
    expect(all).toHaveLength(22);
    expect(new Set(all.map((s) => s.key)).size).toBe(22);
    expect(new Set(all.map((s) => s.company)).size).toBe(22);
  });
  it("resolves back to its own trade, size and voice through the account fields", () => {
    for (const s of all) {
      expect(specialtyFor(s.industry), s.company).toBe(s.specialty);
      expect(tradeVoiceFor({ industry: s.industry, employees: s.employees }).key, s.company).toBe(s.key);
    }
  });
  it("fills the template's fill-in entries and adds size facts that read as facts", () => {
    for (const s of all) {
      const titles = templateFor(s.industry).knowledge.filter((k) => !k.active).map((k) => k.title);
      for (const t of titles) expect(s.facts.some((f) => f.title === t), `${s.company}: ${t}`).toBe(true);
      expect(s.facts.length).toBeGreaterThanOrEqual(6);
      for (const f of s.facts) {
        expect(f.content).not.toMatch(/TO FILL IN/);
        expect(looksLikeInstructions(f.content), `${s.company}: ${f.title}`).toBe(false);
      }
    }
  });
  it("gives the receptionist a name to match the voice", () => {
    expect(new Set(all.map((s) => s.receptionist)).size).toBe(22);
    const female = new Set(["Ava", "Nora", "Leah", "Claire", "Maya", "Hannah", "Sophie", "Emma", "Chloe", "Olivia", "Ruby", "Jade", "Tessa", "Lily", "Paige", "Erin", "Kate", "Amy", "Zoe", "Ella", "Mia", "Rose"]);
    for (const s of all) expect(female.has(s.receptionist), s.company).toBe(tradeVoiceSpec(s.specialty, s.style).gender === "female");
  });
});
