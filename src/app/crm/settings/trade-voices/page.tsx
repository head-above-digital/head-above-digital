import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { PageHeader } from "@/components/ui";
import { Flash } from "@/components/Flash";
import { allTradeVoiceSpecs, tradeVoiceLabel, VOICE_STYLE_LABELS } from "@/lib/trade-voices-rules";
import { bulkJob, pendingPreviews, savedTradeVoices } from "@/lib/trade-voices";
import { SPECIALTY_LABELS } from "@/lib/trade-playbooks";
import { formatDate } from "@/lib/utils";
import { createAllTradeVoices, designTradeVoice, keepTradeVoice, setTradeVoiceId } from "./actions";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

export default async function TradeVoicesPage({ searchParams }: { searchParams: Promise<{ notice?: string; error?: string }> }) {
  await requireAdmin();
  const specs = allTradeVoiceSpecs();
  const [saved, job, pending] = await Promise.all([savedTradeVoices(), bulkJob(), Promise.all(specs.map((s) => pendingPreviews(s.key)))]);
  const missing = specs.filter((s) => !saved[s.key]).length;

  return (
    <div className="max-w-4xl space-y-6">
      <PageHeader
        title="Trade voices"
        subtitle={`${specs.length - missing} of ${specs.length} designed · suggested when a receptionist is created for a business in that trade and size`}
        actions={<Link href="/crm/settings" className="btn-secondary">← Settings</Link>}
      />
      <Flash params={await searchParams} />

      <div className="card space-y-2 text-sm text-slate-600">
        <p>Each trade has two voices, designed in ElevenLabs from the description below: <b>{VOICE_STYLE_LABELS.local}</b> for a small owner-run business (relaxed, local, plain-spoken) and <b>{VOICE_STYLE_LABELS.office}</b> for a bigger one (polished and efficient). The size comes from the account&apos;s Employees field; unknown size gets the owner-run voice.</p>
        <p>A new receptionist gets its trade&apos;s voice automatically, and the voice appears as &quot;Suggested&quot; in the voice picker. Its personality line is matched to the voice too. Change any agent&apos;s voice on its page as before.</p>
        {missing ? (
          <form action={createAllTradeVoices} className="flex flex-wrap items-center gap-3 pt-1">
            <button className="btn" disabled={Boolean(job?.running)}>{job?.running ? "Creating…" : `Create the ${missing} missing voices`}</button>
            <span className="text-xs text-slate-500">Keeps the first preview of each (redesign any of them below). Uses ElevenLabs credits and one voice slot each.</span>
          </form>
        ) : null}
        {job ? (
          <p className="text-xs text-slate-500">
            {job.running ? "Creating now" : `Last run ${formatDate(new Date(job.finishedAt ?? job.startedAt))}`}: {job.done.length} created{job.failed.length ? `, ${job.failed.length} failed (${job.failed.slice(0, 3).map((f) => `${f.key}: ${f.error}`).join("; ")})` : ""}.
          </p>
        ) : null}
      </div>

      {specs.map((s, i) => {
        const v = saved[s.key];
        const p = pending[i];
        return (
          <div key={s.key} id={s.key} className="card space-y-2 text-sm">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2>{tradeVoiceLabel(s)}</h2>
              <span className="text-xs text-slate-500">{SPECIALTY_LABELS[s.specialty]} · {s.gender} · ElevenLabs name &quot;{s.name}&quot;</span>
            </div>
            {v ? (
              <div className="flex flex-wrap items-center gap-3 rounded-lg bg-emerald-50 p-2 text-xs">
                <span className="font-medium text-emerald-800">Saved</span>
                <code>{v.voiceId}</code>
                {v.previewUrl ? <audio controls preload="none" src={v.previewUrl} className="h-8" /> : <span className="text-slate-500">(preview in ElevenLabs)</span>}
              </div>
            ) : <div className="text-xs text-amber-700">Not designed yet.</div>}
            <form action={designTradeVoice.bind(null, s.key)} className="space-y-2">
              <label className="block text-xs text-slate-600">Voice description (the design prompt)
                <textarea name="description" rows={3} defaultValue={p?.description ?? s.description} className="input mt-1" maxLength={1000} />
              </label>
              <div className="text-xs text-slate-500">Sample line: &quot;{s.sample}&quot;</div>
              <div className="text-xs text-slate-500">Personality added to the agent: {s.tone}</div>
              <button className="btn-secondary">{v ? "Redesign (3 new previews)" : "Design 3 previews"}</button>
            </form>
            {p ? (
              <div className="space-y-2 rounded-lg border border-slate-200 p-2">
                <div className="text-xs font-medium">Previews ({formatDate(new Date(p.at))}): keep the one that sounds right</div>
                {p.previews.map((x, n) => (
                  <form key={x.generatedVoiceId} action={keepTradeVoice.bind(null, s.key)} className="flex flex-wrap items-center gap-3">
                    <span className="w-16 text-xs">Option {n + 1}</span>
                    <audio controls preload="none" src={`data:${x.mediaType};base64,${x.audioBase64}`} className="h-8" />
                    <input type="hidden" name="generatedVoiceId" value={x.generatedVoiceId} />
                    <button className="btn-secondary py-1 text-xs">Keep this one</button>
                  </form>
                ))}
              </div>
            ) : null}
            <details className="text-xs">
              <summary className="cursor-pointer text-slate-500">Use a voice already in ElevenLabs instead</summary>
              <form action={setTradeVoiceId.bind(null, s.key)} className="mt-2 flex flex-wrap items-center gap-2">
                <input name="voiceId" defaultValue={v?.voiceId ?? ""} placeholder="ElevenLabs voice ID (blank = no suggestion)" className="input w-80" />
                <button className="btn-secondary py-1 text-xs">Set</button>
              </form>
            </details>
          </div>
        );
      })}
    </div>
  );
}
