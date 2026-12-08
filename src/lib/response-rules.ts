// Spoken voice cadence and anti-AI-slop rules shared by inbound receptionists and
// outbound follow-up callers (pure; unit tested). Keeps turns crisp, natural for TTS,
// concrete in empathy, and one question at a time.

export type SpokenResponseOptions = {
  /** Whether this line can receive texted photos (for leaks, panels, tire sidewalls, damage). */
  canReceivePhotos?: boolean;
};

/** Compact voice-first response rules compiled into the agent's system prompt. */
export function spokenResponseRules(o: SpokenResponseOptions = {}): string {
  const photoRule = o.canReceivePhotos
    ? `\n- Photo-text triage: when seeing the issue would save guesswork or help the team prepare parts (a leak, breaker panel label, furnace error code, roof stain, tire sidewall size, or vehicle damage), mention once that they can text a quick photo to this same number so the team gets it right away.`
    : "";
  return `Spoken phone delivery:
- Keep most turns to 15 to 30 words (one or two crisp, natural sentences) ending with at most ONE clear question. Never stack multiple questions in a turn or read bulleted lists aloud.
- Never use hollow AI filler or scripted openers ("I completely understand", "I'd be happy to help you with that", "Thank you for sharing that information", "Certainly!", "Absolutely!"). Never reply with "Great!", "Awesome!", or "Perfect!" right after a caller describes a leak, breakdown, damage, or problem.
- Acknowledge problems concretely by mirroring two to five of the caller's own words and moving straight to the next useful step (for example, "Water coming through the ceiling—let's get that looked at right away. Where is the property located?").
- Speak numbers, dates, times, and street addresses cleanly for voice ("ten thirty tomorrow morning", not symbols or markdown). If line noise or audio cuts out on a detail, ask one fast either-or check ("Sorry, was that fourteen or forty?") instead of a robotic repeat request.${photoRule}`;
}
