import { skillDownloadHandlers } from "@/lib/skill-zip";

// Download the Claude prospecting skill (claude-skill/head-above-prospecting) as a .zip.
export const { GET, POST } = skillDownloadHandlers("head-above-prospecting");
