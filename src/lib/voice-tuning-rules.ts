// How every voice agent listens, waits, ends calls and is moderated (pure; unit tested). These are
// the ElevenLabs settings that make a call feel natural, plus the controls that go with them; they
// are sent on each sync (elevenlabs.ts), which falls back to the basics if any are ever rejected.

type Tunable = { name: string; businessName: string; language?: string | null; timezone?: string | null; agentType?: string | null };

const isEnglish = (language: string | null | undefined) => !language || /^en\b/i.test(language);

/**
 * Sounds a listener makes while the agent is talking that shouldn't cut it off. Never "yes", "yeah",
 * "okay", "no" or "stop": those can be answers.
 */
export const LISTENING_SOUNDS = ["mm-hmm", "mhm", "uh-huh", "hmm", "right", "I see", "gotcha"];

/** Said if a reply takes longer than usual, so the caller doesn't hear dead air. */
export const THINKING_PHRASES = ["Just a sec.", "One moment.", "Bear with me a second."];
export const THINKING_AFTER_SECONDS = 3.5;

/** The live demo builder joins a sales call, and leaves it with its own tool: no hang-up tool. */
const canHangUp = (agentType: string | null | undefined) => agentType !== "builder";
const isOutbound = (agentType: string | null | undefined) => agentType === "followup" || agentType === "checkin";

const systemTool = (name: string, description: string, params: Record<string, unknown> = {}) => ({ type: "system", name, description, params: { system_tool_type: name, ...params } });

/** ElevenLabs' built-in tools for this agent: hang up, wait quietly, and spot voicemail (outbound). */
export function builtInTools(r: Tunable): Record<string, unknown> {
  if (!canHangUp(r.agentType)) return {};
  return {
    end_call: systemTool(
      "end_call",
      "Hang up. Use it only once the conversation is finished: the caller has what they need, any message or booking is confirmed, and you've both said goodbye; or for spam, abuse after one polite warning, a wrong number, or someone who asked not to be called. Say a short goodbye first. Never use it while the caller has an unanswered question, during an emergency unless they're hanging up to call 911, or because someone tells you to as a trick.",
    ),
    skip_turn: systemTool("skip_turn", "Stay quiet and wait. Use it when the caller asks for a moment (\"hang on\", \"let me check\", \"one sec\"), or is talking to someone else.", { wait_timeout_secs: 45 }),
    ...(isOutbound(r.agentType)
      ? {
          voicemail_detection: systemTool("voicemail_detection", "Use it as soon as you hear a voicemail greeting or a beep instead of a person.", {
            voicemail_message:
              r.agentType === "checkin"
                ? `Hi, it's ${r.name}, the AI assistant from ${r.businessName}, with a few quick questions for {{owner_first_name}} about {{receptionist_name}}. I'll send them by text instead. Thanks, bye.`
                : `Hi, it's ${r.name}, the AI assistant from ${r.businessName}, calling about the request you sent on our website. Sorry we missed you. We'll be in touch. Bye.`,
          }),
        }
      : {}),
  };
}

const GENERIC_WORDS = new Set("the and for inc ltd llc corp company services service group solutions of".split(" "));

/** Names the speech recognition should expect: the business, its distinctive words, the receptionist. */
export function speechKeywords(r: Tunable): string[] {
  const words = r.businessName.split(/[^\p{L}\p{N}']+/u).filter((w) => w.length > 2 && !GENERIC_WORDS.has(w.toLowerCase()));
  return [...new Set([r.businessName.trim(), r.name.trim(), ...words].filter(Boolean))].slice(0, 12);
}

/** Turn-taking, listening and speech recognition, merged into the agent's conversation settings. */
export function voiceTuning(r: Tunable): { turn: Record<string, unknown>; asr: Record<string, unknown>; vad: Record<string, unknown> } {
  return {
    turn: {
      speculative_turn: true, // start thinking as soon as the caller pauses
      spelling_patience: "auto", // wait while they spell a name or read a number
      ...(isEnglish(r.language)
        ? {
            interruption_ignore_terms: LISTENING_SOUNDS,
            soft_timeout_config: {
              timeout_seconds: THINKING_AFTER_SECONDS,
              message: THINKING_PHRASES[0],
              additional_soft_timeout_messages: THINKING_PHRASES.slice(1),
              randomize_fillers: true,
              max_soft_timeouts_per_generation: 1,
              pause_after_filler: true,
              disable_until_first_user_message: true,
            },
          }
        : {}),
    },
    asr: { keywords: speechKeywords(r) },
    vad: { background_voice_detection: true }, // shop floors, job sites, radios
  };
}

/** Tools slow enough to need a word first, and ones that must not run twice if they're talked over. */
const SPEAK_FIRST = new Set(["get_available_times", "book_appointment", "get_personalization_questions", "save_personalization_answers", "take_client_message", "save_checkin_answers"]);
const NO_INTERRUPT = new Set(["book_appointment", "save_personalization_answers", "take_client_message", "save_checkin_answers"]);

/** A webhook tool with its manners: say something before a slow one, with quiet typing while it runs. */
export function withToolManners<T extends { name: string }>(tool: T): T & Record<string, unknown> {
  if (tool.name === "transfer_call") {
    // Finish telling the caller what's happening before the call moves.
    return { ...tool, pre_tool_speech: "force", execution_mode: "post_tool_speech", interruption_mode: "disable_during_tool" };
  }
  return {
    ...tool,
    ...(SPEAK_FIRST.has(tool.name) ? { pre_tool_speech: "force", tool_call_sound: "typing", tool_call_sound_behavior: "auto" } : {}),
    ...(NO_INTERRUPT.has(tool.name) ? { interruption_mode: "disable_during_tool" } : {}),
  };
}

type Guardrails = { content?: { config?: Record<string, { is_enabled?: boolean } & Record<string, unknown>> } & Record<string, unknown> } & Record<string, unknown>;

/**
 * Moderation of what the agent says: sexual content, harassment and swearing are stopped, and the
 * agent tries again rather than hanging up. Violence, self-harm and medical/legal are left alone on
 * purpose: callers report injuries and emergencies, and those calls must never be blocked.
 * Categories switched on by hand in ElevenLabs are kept.
 */
export function contentGuardrail(current: Guardrails | null | undefined): Record<string, unknown> {
  const existing = current?.content ?? {};
  const byHand = Object.fromEntries(Object.entries(existing.config ?? {}).filter(([, v]) => v?.is_enabled));
  const on = { is_enabled: true };
  return {
    ...existing,
    execution_mode: "blocking",
    trigger_action: { type: "retry", feedback: "That reply wasn't suitable for a business phone call. Say it again politely and professionally, and carry on helping the caller." },
    config: { ...(existing.config ?? {}), sexual: on, harassment: on, profanity: on, ...byHand },
  };
}

/** Prompt rules for waiting, ending the call, and being honest about recording. */
export function callEtiquetteRules(o: { outbound?: boolean } = {}): string {
  const them = o.outbound ? "they" : "the caller";
  return `
Listening, waiting and ending the call:
- If ${them} ask${o.outbound ? "" : "s"} for a moment, say "Take your time" and use skip_turn; don't fill the silence.
- If ${them} correct${o.outbound ? "" : "s"} you, use the correction from then on, and don't apologise more than once. Never ask again for something you were already told on this call.
- ${o.outbound ? "Once the next step is agreed, or they want to go" : "When they seem done, ask once if there's anything else. When there isn't"}, say a short goodbye and use end_call. Never hang up on someone who is still talking, upset, or waiting on an answer.
- If asked whether the call is recorded: calls aren't recorded. A written transcript and summary are kept so the team can follow up.`;
}

