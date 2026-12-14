"use client";
import { useEffect, useState } from "react";
import { isStaleDeployError } from "@/lib/stale-deploy-rules";

const RELOAD_KEY = "dp_reloaded_after_update";

/**
 * What a page shows when something breaks in the browser. If the site was updated while the page
 * was open (its buttons point at the old version), reload once by itself; otherwise say what
 * happened and offer to try again.
 */
export function ErrorScreen({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const stale = isStaleDeployError(error);
  const [reloading, setReloading] = useState(false);
  useEffect(() => {
    console.error(error);
    if (!stale) return;
    let already = false;
    try {
      already = sessionStorage.getItem(RELOAD_KEY) === location.pathname;
      sessionStorage.setItem(RELOAD_KEY, location.pathname);
    } catch {}
    if (!already) {
      setReloading(true);
      location.reload();
    }
  }, [error, stale]);
  useEffect(() => {
    // A page that loads fine clears the guard, so the next update can reload again.
    const t = setTimeout(() => { try { sessionStorage.removeItem(RELOAD_KEY); } catch {} }, 10_000);
    return () => clearTimeout(t);
  }, []);
  return (
    <div className="mx-auto my-16 max-w-md space-y-3 rounded-xl border border-slate-200 bg-white p-6 text-sm">
      <h2 className="text-lg font-semibold">{stale ? "The site was just updated" : "Something went wrong"}</h2>
      <p className="text-slate-600">
        {stale
          ? reloading ? "Reloading the page so it uses the new version. Your last click may not have gone through: please do it again." : "This page was opened before the update. Reload it and try again."
          : "That didn't work. Nothing else was changed. Try again, or reload the page."}
      </p>
      {error.digest ? <p className="text-xs text-slate-400">Reference: {error.digest}</p> : null}
      <div className="flex gap-2">
        {stale ? null : <button className="btn-secondary" onClick={() => reset()}>Try again</button>}
        <button className="btn" onClick={() => location.reload()}>Reload the page</button>
      </div>
    </div>
  );
}
