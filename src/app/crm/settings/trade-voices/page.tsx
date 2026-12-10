import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { PageHeader } from "@/components/ui";
import { Flash } from "@/components/Flash";
import { allTradeVoiceSpecs, tradeVoiceLabel, VOICE_STYLE_LABELS } from "@/lib/trade-voices-rules";
import { bulkJob, pendingPreviews, savedTradeVoices } from "@/lib/trade-voices";
import { SPECIALTY_LABELS } from "@/lib/trade-playbooks";
import { formatDate } from "@/lib/utils";
import { buildSampleReceptionists, createAllTradeVoices, designTradeVoice, keepTradeVoice, setTradeVoiceId } from "./actions";
import { sampleJob, sampleStatuses } from "@/lib/sample-receptionists";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

export default async function TradeVoicesPage({ searchParams }: { searchParams: Promise<{ notice?: string; error?: string }> }) {
  await requireAdmin();
  const specs = allTradeVoiceSpecs();
  const [saved, job, pending, samples, sJob] = await Promise.all([savedTradeVoices(), bulkJob(), Promise.all(specs.map((s) => pendingPreviews(s.key))), sampleStatuses(), sampleJob()]);
  const samplesLeft = samples.filter((x) => !x.agentId).length;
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

      <div id="samples" className="card space-y-3 text-sm">
        <h2>Sample receptionists</h2>
        <p className="text-slate-600">One ready-to-call agent per trade and size, each for a made-up local company with its own hours, service area, pricing approach and team facts, built from the trade&apos;s template and knowledge and using that trade voice. Use them for demos (&quot;here&apos;s how it sounds for a plumber your size&quot;) or as a starting point. Each is a CRM account tagged <code>sample</code> at the Demo stage, so they never expire; call them through the demo line with the extension below.</p>
        {samplesLeft ? (
          <form action={buildSampleReceptionists} className="flex flex-wrap items-center gap-3">
            <button className="btn" disabled={Boolean(sJob?.running)}>{sJob?.running ? "Building…" : `Build the ${samplesLeft} sample receptionists`}</button>
            <span className="text-xs text-slate-500">Creates any missing trade voice first (first preview kept). Uses ElevenLabs credits.</span>
          </form>
        ) : null}
        {sJob ? (
          <p className="text-xs text-slate-500">
            {sJob.running ? "Building now" : `Last run ${formatDate(new Date(sJob.finishedAt ?? sJob.startedAt))}`}: {sJob.done.length} built{sJob.failed.length ? `, ${sJob.failed.length} failed (${sJob.failed.slice(0, 3).map((f) => `${f.key}: ${f.error}`).join("; ")})` : ""}.
          </p>
        ) : null}
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead><tr className="text-left text-slate-500"><th className="py-1 pr-2">Trade · size</th><th className="pr-2">Company</th><th className="pr-2">Receptionist</th><th className="pr-2">Ext.</th><th>Status</th></tr></thead>
            <tbody>
              {samples.map((x) => (
                <tr key={x.sample.key} className="border-t border-slate-100">
                  <td className="py-1 pr-2">{SPECIALTY_LABELS[x.sample.specialty]} · {VOICE_STYLE_LABELS[x.sample.style]}</td>
                  <td className="pr-2">{x.accountId ? <Link href={`/crm/accounts/${x.accountId}`} className="underline">{x.sample.company}</Link> : x.sample.company} <span className="text-slate-400">({x.sample.employees} people)</span></td>
                  <td className="pr-2">{x.receptionistId ? <Link href={`/crm/receptionists/${x.receptionistId}`} className="underline">{x.sample.receptionist}</Link> : x.sample.receptionist}</td>
                  <td className="pr-2">{x.extension ?? "—"}</td>
                  <td>{x.agentId ? <span className="text-emerald-700">Live</span> : x.receptionistId ? <span className="text-amber-700">Not synced</span> : <span className="text-slate-400">Not built</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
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
