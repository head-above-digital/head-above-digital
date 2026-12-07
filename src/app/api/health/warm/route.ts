import { db } from "@/lib/db";
import { cachedHouseReceptionist } from "@/lib/answer-path";
import { verifySharedSecret } from "@/lib/webhook-verify";
import { inWarmHours } from "@/lib/warm-hours";

export const preferredRegion = "iad1";
export const dynamic = "force-dynamic";

/** The ping must carry a secret: Vercel Cron sends `Authorization: Bearer CRON_SECRET`; an external pinger can send `x-warm: WARM_TOKEN`. */
function authorized(req: Request): boolean {
  const cron = process.env.CRON_SECRET;
  const warm = process.env.WARM_TOKEN;
  if (!cron && !warm) return true; // local development
  const bearer = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? null;
  return verifySharedSecret(bearer, cron) || verifySharedSecret(req.headers.get("x-warm"), warm);
}

// Warm-up ping (vercel.json cron, every 4 minutes): keeps a server instance running and the database
// awake during business hours, so the first call after a quiet spell doesn't wait for either to
// start. Does one tiny query and fills Grace's cache. Outside business hours it does nothing, so the
// database can sleep.
export async function GET(req: Request) {
  if (!authorized(req)) return new Response("Forbidden", { status: 403 });
  if (!inWarmHours(new Date())) {
    return Response.json({ ok: true, skipped: "outside warm hours" }, { headers: { "Cache-Control": "no-store" } });
  }
  const started = Date.now();
  try {
    await db.$queryRaw`SELECT 1`;
    await cachedHouseReceptionist();
    return Response.json({ ok: true, ms: Date.now() - started }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    console.warn("warm ping: database not reachable", err);
    return Response.json({ ok: false, ms: Date.now() - started }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
