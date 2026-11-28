"use client";
import { useActionState, useEffect, useState } from "react";
import { createSkillKey, revokeSkillKey } from "@/app/crm/skill-actions";

type Key = { id: string; name: string; prefix: string; createdAt: string; lastUsedAt: string | null };
const day = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { dateStyle: "medium" });

/** Settings → Claude skills: make a key, download the skills with it built in, revoke keys. */
export function SkillKeysCard({ keys }: { keys: Key[] }) {
  const [state, action, making] = useActionState(createSkillKey, undefined);
  const phone = usePhoneSkill(state?.key);
  return (
    <div id="claude-skill" className="card space-y-3 text-sm">
      <div>
        <h2>Claude skills</h2>
        <p className="mt-1 text-slate-600">
          Do the research on your own Claude plan instead of the app&apos;s API, so there are no API fees. One key works for both skills.
        </p>
        <ul className="mt-1 list-disc space-y-1 pl-5 text-slate-600">
          <li><b>Prospecting:</b> <i>&ldquo;find 15 new auto repair shops in North Vancouver&rdquo;</i>. It finds them, researches each one the way the CRM&apos;s research does, and adds them here.</li>
          <li><b>Knowledge base:</b> <i>&ldquo;build the knowledge base for Shine 99, Coast Plumbing and Lonsdale Auto&rdquo;</i>. It does the same research as <b>Demo agent research</b> on the account page and saves it to each account&apos;s agent the same way.</li>
        </ul>
      </div>
      {state?.key ? (
        <div className="space-y-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3">
          <p className="font-semibold text-emerald-900">Your key is ready. Download the skills now: the key is built in and won&apos;t be shown again.</p>
          <div className="flex flex-wrap gap-2">
            <form method="post" action="/api/prospects/skill">
              <input type="hidden" name="key" value={state.key} />
              <button className="btn">Prospecting skill (.zip)</button>
            </form>
            <form method="post" action="/api/knowledge-base/skill">
              <input type="hidden" name="key" value={state.key} />
              <button className="btn">Knowledge-base skill (.zip)</button>
            </form>
          </div>
          <PhoneSkill {...phone} />
          <p className="font-semibold text-emerald-900">On a computer</p>
          <ol className="list-decimal space-y-1 pl-5 text-slate-700">
            <li>In Claude (claude.ai or the desktop app): <b>Settings → Capabilities</b>. Turn on code execution, then under <b>Skills</b> choose <b>Upload skill</b> and pick each .zip.</li>
            <li>So Claude can send results straight here, allow network access for code execution and add this site&apos;s domain. If you skip this, the prospecting skill gives you a file to bring in with <b>Prospecting → Import from Claude</b>, and the knowledge-base skill sends from a CRM tab in Chrome instead.</li>
            <li>Ask Claude to find prospects or build knowledge bases. In Claude Code or Cowork, unzip the folder into your skills folder instead.</li>
          </ol>
          <p className="text-xs text-slate-600"><b>To make your Claude usage go further:</b> pick Sonnet rather than Opus for prospecting, leave Research mode and extended thinking off, and do up to 10 businesses per chat. For more, start a new chat and say &ldquo;continue prospecting…&rdquo;: businesses already added are skipped.</p>
          <p className="text-xs text-slate-500">The skills act as you: anyone with the .zip can add accounts and agent knowledge to the CRM. Keep it to your own Claude account, and revoke the key below if it&apos;s ever shared.</p>
        </div>
      ) : (
        <form action={action} className="flex flex-wrap items-end gap-2">
          <label className="block"><span className="label">Name for the key</span><input name="name" className="input w-56" placeholder="e.g. My Claude (laptop)" maxLength={60} /></label>
          <button className="btn" disabled={making}>{making ? "Making…" : "Make a key and download the skills"}</button>
        </form>
      )}
      {state?.error ? <p className="text-red-700">{state.error}</p> : null}
      {keys.length ? (
        <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
          {keys.map((k) => (
            <li key={k.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
              <span><b>{k.name}</b> <code className="text-xs text-slate-500">{k.prefix}…</code><span className="block text-xs text-slate-500">Made {day(k.createdAt)} · {k.lastUsedAt ? `last used ${day(k.lastUsedAt)}` : "not used yet"}</span></span>
              <form action={revokeSkillKey.bind(null, k.id)}><button className="text-xs text-red-700 underline">Revoke</button></form>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

// The knowledge-base skill is one file, so it can be added from a phone: copy it (key built in),
// paste it into a Claude chat, and Claude saves it as a skill from the card it shows.
const PHONE_INTRO =
  "Save the skill below as a new skill for me, exactly as written, using your skill-proposal card (name: head-above-knowledge-base). Don't run it yet and don't repeat the key.\n\n";

function usePhoneSkill(key: string | undefined) {
  const [text, setText] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!key) return;
    const body = new FormData();
    body.set("key", key);
    fetch("/api/knowledge-base/skill?format=text", { method: "POST", body })
      .then(async (r) => (r.ok ? setText(PHONE_INTRO + (await r.text())) : setError("Couldn't load the skill text. Make a new key and try again.")))
      .catch(() => setError("Couldn't load the skill text. Make a new key and try again."));
  }, [key]);
  return { text, error };
}

function PhoneSkill({ text, error }: { text: string | null; error: string | null }) {
  const [copied, setCopied] = useState(false);
  if (error) return <p className="text-red-700">{error}</p>;
  if (!text) return <p className="text-slate-600">Getting the phone version ready…</p>;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };
  return (
    <div className="space-y-2 rounded-lg border border-emerald-200 bg-white p-3">
      <p className="font-semibold text-emerald-900">On your phone (knowledge-base skill)</p>
      <ol className="list-decimal space-y-1 pl-5 text-slate-700">
        <li>
          <button type="button" className="btn" onClick={copy}>{copied ? "Copied" : "Copy the skill for Claude"}</button>
        </li>
        <li>Open the Claude app, start a new chat, paste, and send.</li>
        <li>Claude shows a card with the skill: tap <b>Save</b>. Then ask: <i>&ldquo;build the knowledge base for Shine 99&rdquo;</i>.</li>
      </ol>
      <p className="text-xs text-slate-500">
        Code execution must be on in Claude&apos;s settings. So it can send straight here, also allow network access for code execution and add this site&apos;s domain.
        The pasted text includes your key, so use your own Claude account. If the button doesn&apos;t copy, select all in the box below and copy.
      </p>
      <textarea readOnly value={text} rows={3} className="input w-full font-mono text-xs" onFocus={(e) => e.currentTarget.select()} />
    </div>
  );
}
