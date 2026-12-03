import "server-only";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { apiSession } from "./auth";
import { db } from "./db";
import { hashToken } from "./api-tokens";
import { appUrl } from "./app-url";
import { makeZip } from "./zip";

// Download a Claude skill (claude-skill/<name>) as a .zip to upload to Claude. POST with a key just
// made in Settings builds it in (config.json, or {{API_KEY}} in a single-file skill); GET gives a
// copy without a key. POST ?format=text returns a single-file skill's SKILL.md, for phones.

async function files(dir: string, base = ""): Promise<{ name: string; data: Buffer }[]> {
  const out: { name: string; data: Buffer }[] = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    if (e.name.startsWith(".") || e.name === "__pycache__") continue;
    const rel = base ? `${base}/${e.name}` : e.name;
    if (e.isDirectory()) out.push(...(await files(path.join(dir, e.name), rel)));
    else out.push({ name: rel, data: await readFile(path.join(dir, e.name)) });
  }
  return out;
}

/** Fill {{APP_URL}} / {{API_KEY}} in a skill file. Without a key the placeholder stays, so the skill says it isn't set up. */
function fill(text: string, base: string, key: string | null) {
  return text.replaceAll("{{APP_URL}}", base).replaceAll("{{API_KEY}}", key ?? "{{API_KEY}}");
}

async function build(req: Request, skill: string, key: string | null) {
  const base = appUrl() || new URL(req.url).origin;
  const all = await files(path.join(process.cwd(), "claude-skill", skill));
  // Multi-file skills read config.json; single-file ones carry the address and key in SKILL.md.
  const usesConfig = all.some((f) => f.name === "config.json");
  const list = all.filter((f) => f.name !== "config.json").map((f) => (/\.(md|py|json|txt)$/.test(f.name) ? { name: f.name, data: Buffer.from(fill(f.data.toString("utf8"), base, key)) } : f));
  if (usesConfig) {
    const config = { appUrl: base, apiKey: key ?? "PASTE a key from CRM → Settings → Claude skills" };
    list.push({ name: "config.json", data: Buffer.from(JSON.stringify(config, null, 2) + "\n") });
  }
  const zip = makeZip(list.map((f) => ({ name: `${skill}/${f.name}`, data: f.data })));
  return new NextResponse(new Uint8Array(zip), {
    headers: { "Content-Type": "application/zip", "Content-Disposition": `attachment; filename="${skill}.zip"`, "Cache-Control": "no-store" },
  });
}

/** A single-file skill as text with the key filled in, for adding it from a phone (Claude saves it from a chat). */
async function text(req: Request, skill: string, key: string) {
  const base = appUrl() || new URL(req.url).origin;
  const md = await readFile(path.join(process.cwd(), "claude-skill", skill, "SKILL.md"), "utf8");
  return new NextResponse(fill(md, base, key), { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
}

export function skillDownloadHandlers(skill: string) {
  return {
    async GET(req: Request) {
      if (!(await apiSession("STAFF"))) return NextResponse.json({ error: "Sign in to the CRM first" }, { status: 401 });
      return build(req, skill, null);
    },
    async POST(req: Request) {
      const session = await apiSession("STAFF");
      if (!session) return NextResponse.json({ error: "Sign in to the CRM first" }, { status: 401 });
      const key = String((await req.formData().catch(() => null))?.get("key") ?? "");
      const asText = new URL(req.url).searchParams.get("format") === "text";
      // Only a live key of the signed-in person goes into the download.
      const ok = key && (await db.apiToken.findFirst({ where: { hash: hashToken(key), userId: session.sub, revokedAt: null } }));
      if (!ok) return NextResponse.json({ error: "That key isn't yours or was revoked. Make a new one in Settings." }, { status: 400 });
      return asText ? text(req, skill, key) : build(req, skill, key);
    },
  };
}
