// Errors that mean the page was opened before a deploy and its buttons point at the old version
// (pure; unit tested). Reloading the page fixes them.

const STALE = [/failed to find server action/i, /older or newer deployment/i, /server action.*not found/i, /unexpected response was received from the server/i, /loading chunk \S+ failed/i, /ChunkLoadError/i];

export function isStaleDeployError(e: { message?: string; name?: string } | null | undefined): boolean {
  const text = `${e?.name ?? ""} ${e?.message ?? ""}`;
  return STALE.some((p) => p.test(text));
}
