import "server-only";
import { apiSession } from "./auth";
import type { SessionPayload } from "./session";
import { sessionFromApiToken } from "./api-tokens";

/**
 * Who a knowledge-base skill request acts as: a skill key (`Authorization: Bearer had_…`, the same
 * keys the prospecting skill uses) or the signed-in CRM session (posting from a CRM tab in Chrome).
 */
export async function kbSkillSession(req: Request): Promise<SessionPayload | null> {
  if (req.headers.get("authorization")) return sessionFromApiToken(req, "prospects");
  return apiSession("STAFF");
}
