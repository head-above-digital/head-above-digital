# Warm-up ping (faster answers after a quiet spell)

When no one has called for a few minutes, two things go to sleep: the Vercel server instance and
the Neon database (the free plan suspends it after about 5 minutes idle). The next caller waits
for both to wake before the agent answers, often an extra second or more.

Vercel Cron (see `vercel.json`) calls `/api/health/warm` every 4 minutes. Vercel sends the
`CRON_SECRET` with each call, so the route refuses anyone else. Outside business hours (Mon–Sat,
7am–7pm Vancouver time) the route does nothing, so the database can sleep. Each ping in hours runs
one tiny database query and fills Grace's cache, keeping both awake.

Nothing to set up: it needs the `CRON_SECRET` that the other cron jobs already use. To change the
hours, set `WARM_TZ`, `WARM_START_HOUR`, `WARM_END_HOUR` or `WARM_DAYS` (0 is Sunday) in Vercel.
An external pinger can still be used by setting `WARM_TOKEN` in Vercel and sending it as the
`x-warm` header.

(This replaced a Cloudflare Worker in Dec 2026, once the business moved to Vercel Pro, which
allows frequent cron jobs.)

## Database hours (important on the Neon free plan)

Keeping the database awake uses Neon compute hours. The free plan has a monthly allowance, so the
worker only pings in business hours (Mon–Sat 7am–7pm Pacific by default: roughly 310 hours a month at
the smallest compute size). Check **Neon → Project → Usage** a week after turning it on. If it's
running close to the allowance, shorten `WARM_START_HOUR`/`WARM_END_HOUR` or drop Saturday. Once
there are about 10 paying clients, a paid Neon plan with "scale to zero" turned off removes the
database wake-up entirely, and the ping then only keeps Vercel warm.

Without `WARM_TOKEN` set in Vercel the route answers anyone (it only runs `SELECT 1`), so set it.

## Only once someone pays

The warm-up only keeps the database awake once at least one client has an active, trialing or
past-due subscription. Until then it keeps the Vercel instance warm but leaves the database alone so
it can sleep. It re-checks every 3 hours, so warming starts on its own within about 3 hours of the
first client subscribing. Override with the `WARM_DB` environment variable: `always` or `never`.
