// What a Google Calendar failure means and who fixes it (pure; unit tested).

/** Retry a failed client calendar after this long (a fixed problem clears without a reconnect). */
export const CALENDAR_RETRY_MINUTES = 10;

export type CalendarProblem = { kind: "setup" | "access" | "temporary"; message: string; fixUrl: string | null };

/**
 * "setup": our Google Cloud project (Calendar API off, quota): we fix it, not the client.
 * "access": the client revoked access or the token expired: they reconnect.
 * "temporary": anything else (Google hiccup): it's retried.
 */
export function calendarProblem(error: string | null | undefined): CalendarProblem | null {
  if (!error) return null;
  const project = /project (\d{6,})/.exec(error)?.[1] ?? null;
  if (/has not been used in project|is disabled|accessNotConfigured|SERVICE_DISABLED/i.test(error)) {
    return {
      kind: "setup",
      message: "The Google Calendar API is switched off in our Google Cloud project, so the client's calendar can't be read. Turn it on (link), and bookings go back to their calendar within 10 minutes. The client doesn't need to do anything.",
      fixUrl: `https://console.cloud.google.com/apis/library/calendar-json.googleapis.com${project ? `?project=${project}` : ""}`,
    };
  }
  if (/invalid_grant|revoked|unauthorized_client|invalid_client|401|insufficient.*scope|PERMISSION_DENIED/i.test(error)) {
    return { kind: "access", message: "Google no longer allows access to the client's calendar (access was removed or expired). They need to reconnect it: portal → Your setup → Connect Google Calendar.", fixUrl: null };
  }
  return { kind: "temporary", message: "Google Calendar didn't answer. It's retried automatically every 10 minutes.", fixUrl: null };
}

/** Try the client's calendar again? Always for a working one; a failed one after the retry wait. */
export function retryDue(lastError: string | null, lastErrorAt: Date | null, now = new Date()): boolean {
  if (!lastError) return true;
  if (calendarProblem(lastError)?.kind === "access") return false; // only a reconnect fixes that
  return !lastErrorAt || now.getTime() - lastErrorAt.getTime() >= CALENDAR_RETRY_MINUTES * 60_000;
}
