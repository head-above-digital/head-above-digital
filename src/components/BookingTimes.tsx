"use client";
import { useEffect, useMemo, useState } from "react";
import { isValidTimezone, timezoneLabel, timezoneOptions } from "@/lib/timezones";

// The public booking page's time picker: open times shown in the visitor's own time zone (from
// their browser), which they can change. The times themselves are exact moments, so changing the
// zone only changes how they're shown; the booking is the same.

type Props = { slots: string[]; businessTz: string; maxDays?: number };

function parts(iso: string, tz: string) {
  const d = new Date(iso);
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
  const dayLabel = new Intl.DateTimeFormat("en-US", { timeZone: tz, weekday: "long", month: "long", day: "numeric" }).format(d);
  const time = new Intl.DateTimeFormat("en-US", { timeZone: tz, hour: "numeric", minute: "2-digit" }).format(d);
  return { day, dayLabel, time };
}

export function BookingTimes({ slots, businessTz, maxDays = 10 }: Props) {
  const [tz, setTz] = useState(businessTz);
  const [picked, setPicked] = useState<string>("");
  const [detected, setDetected] = useState<string | null>(null);

  // Start in the visitor's own time zone.
  useEffect(() => {
    try {
      const mine = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (isValidTimezone(mine)) {
        setDetected(mine);
        setTz(mine);
      }
    } catch {
      // keep the business's time zone
    }
  }, []);

  const days = useMemo(() => {
    const byDay = new Map<string, { label: string; times: { iso: string; time: string }[] }>();
    for (const iso of slots) {
      const p = parts(iso, tz);
      const entry = byDay.get(p.day) ?? { label: p.dayLabel, times: [] };
      entry.times.push({ iso, time: p.time });
      byDay.set(p.day, entry);
    }
    return [...byDay.values()].slice(0, maxDays);
  }, [slots, tz, maxDays]);

  const options = timezoneOptions(tz);
  const withDetected = detected && !options.some((o) => o.tz === detected) ? [{ tz: detected, label: timezoneLabel(detected) }, ...options] : options;

  return (
    <fieldset className="space-y-4">
      <legend className="mb-2 text-lg font-semibold">Pick a time</legend>
      <input type="hidden" name="tz" value={tz} />
      <div className="flex flex-wrap items-center gap-2 rounded-xl bg-white px-4 py-3 text-sm">
        <label htmlFor="booking-tz" className="font-semibold">Times shown in</label>
        <select id="booking-tz" value={tz} onChange={(e) => setTz(e.target.value)} className="rounded-lg border border-[#6B5A43] bg-white px-2 py-1">
          {withDetected.map((o) => <option key={o.tz} value={o.tz}>{o.label}{o.tz === detected ? " · your time zone" : ""}</option>)}
        </select>
        {tz !== businessTz ? <span className="text-xs text-[#6B5A43]">The business is on {timezoneLabel(businessTz)} time.</span> : null}
      </div>
      {days.map((d) => (
        <div key={d.label}>
          <div className="mb-2 text-sm font-semibold">{d.label}</div>
          <div className="flex flex-wrap gap-2">
            {d.times.map((t) => (
              <label key={t.iso} className="cursor-pointer">
                <input type="radio" name="slot" value={t.iso} required checked={picked === t.iso} onChange={() => setPicked(t.iso)} className="peer sr-only" />
                <span className="inline-block rounded-lg border-2 border-[#1F3B2D] bg-white px-3 py-2 text-sm font-semibold peer-checked:bg-[#1F3B2D] peer-checked:text-[#EFE6D4] peer-focus-visible:ring-2 peer-focus-visible:ring-[#D8B47A]">{t.time}</span>
              </label>
            ))}
          </div>
        </div>
      ))}
    </fieldset>
  );
}
