import { describe, expect, it } from "vitest";
import { allTradeVoiceSpecs, parseTradeVoices, styleForBand, suggestedVoiceFor, tradeVoiceFor } from "@/lib/trade-voices-rules";
import { SPECIALTY_KEYS } from "@/lib/trade-playbooks";

describe("trade voices", () => {
  it("has a local and a front-desk voice for every trade, within ElevenLabs' limits", () => {
    const specs = allTradeVoiceSpecs();
    expect(specs).toHaveLength(SPECIALTY_KEYS.length * 2);
    expect(new Set(specs.map((s) => s.key)).size).toBe(specs.length);
    expect(new Set(specs.map((s) => s.name)).size).toBe(specs.length);
    for (const s of specs) {
      expect(s.description.length, s.key).toBeGreaterThanOrEqual(20);
      expect(s.description.length, s.key).toBeLessThanOrEqual(1000);
      expect(s.sample.length, s.key).toBeGreaterThanOrEqual(100);
      expect(s.sample.length, s.key).toBeLessThanOrEqual(1000);
      expect(s.description).toContain("Canadian");
      expect(s.tone.length).toBeGreaterThan(20);
    }
  });

  it("picks the voice by trade and size", () => {
    expect(styleForBand(null)).toBe("local");
    expect(styleForBand("small")).toBe("local");
    expect(styleForBand("mid")).toBe("office");
    expect(tradeVoiceFor({ industry: "Plumbing", employees: 2 }).key).toBe("plumbing:local");
    expect(tradeVoiceFor({ industry: "Plumbing", employees: 30 }).key).toBe("plumbing:office");
    expect(tradeVoiceFor({ industry: "Hair salon", employees: 12 }).key).toBe("salon_appointments:office");
    expect(tradeVoiceFor({ industry: null }).key).toBe("general:local");
  });

  it("suggests the saved voice, falling back to the trade's other size", () => {
    const saved = parseTradeVoices(JSON.stringify({ "plumbing:office": { voiceId: "abcdefghij1234567890", previewUrl: null, savedAt: "x" }, "bad": { voiceId: "no spaces allowed" } }));
    expect(Object.keys(saved)).toEqual(["plumbing:office"]);
    expect(suggestedVoiceFor({ industry: "Plumbing", employees: 1 }, saved)?.spec.key).toBe("plumbing:office");
    expect(suggestedVoiceFor({ industry: "Roofing" }, saved)).toBeNull();
    expect(parseTradeVoices("not json")).toEqual({});
  });
});
