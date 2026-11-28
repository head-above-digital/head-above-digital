import { skillDownloadHandlers } from "@/lib/skill-zip";

// Download the Claude knowledge-base skill (claude-skill/head-above-knowledge-base) as a .zip.
export const { GET, POST } = skillDownloadHandlers("head-above-knowledge-base");
