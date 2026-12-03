import Link from "next/link";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import { Empty, PageHeader, StageBadge } from "@/components/ui";
import { isClientStage } from "@/lib/constants";

export const dynamic = "force-dynamic";

// Open any client's portal as they see it (admins: every account with a receptionist; reps: the
// accounts they own, the same rule the portal itself enforces).
export default async function PortalsPage({ searchParams }: { searchParams: Promise<{ q?: string; all?: string }> }) {
  const session = await requireStaff();
  const sp = await searchParams;
  const q = (sp.q ?? "").trim();
  const accounts = await db.account.findMany({
    where: {
      receptionists: { some: { agentType: { in: ["inbound", "followup"] } } },
      ...(session.role === "ADMIN" ? {} : { ownerId: session.sub }),
      ...(q ? { name: { contains: q, mode: "insensitive" as const } } : {}),
    },
    select: {
      id: true, name: true, stage: true,
      users: { where: { role: "CLIENT", disabled: false }, select: { id: true } },
      receptionists: { where: { agentType: { in: ["inbound", "followup"] } }, select: { name: true, lifecycle: true, bookingAddsToCrm: true } },
    },
    orderBy: { name: "asc" },
  });
  const clients = accounts.filter((a) => isClientStage(a.stage));
  const others = accounts.filter((a) => !isClientStage(a.stage));
  const list = sp.all === "1" || q ? accounts : clients;
  return (
    <div className="max-w-4xl space-y-4">
      <PageHeader title="Client portals" subtitle="Open any account's portal exactly as the client sees it (you stay signed in as yourself; a banner shows it's a preview)." />
      <form className="flex flex-wrap gap-2">
        <input name="q" defaultValue={q} placeholder="Search accounts" className="input max-w-xs" aria-label="Search accounts" />
        <button className="btn-secondary">Search</button>
        {!q ? (sp.all === "1" ? <Link href="/crm/portals" className="btn-secondary hover:no-underline">Clients only</Link> : <Link href="/crm/portals?all=1" className="btn-secondary hover:no-underline">Show prospects and demos too ({others.length})</Link>) : null}
      </form>
      {list.length ? (
        <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
          {list.map((a) => (
            <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2"><Link href={`/crm/accounts/${a.id}`} className="font-semibold">{a.name}</Link><StageBadge stage={a.stage} /></div>
                <div className="text-xs text-slate-500">
                  {a.receptionists.map((r) => `${r.name}${r.bookingAddsToCrm ? " (our line)" : r.lifecycle === "demo" ? " (demo)" : ""}`).join(", ")} · {a.users.length ? `${a.users.length} client login${a.users.length === 1 ? "" : "s"}` : "no client login yet"}
                </div>
              </div>
              <a href={`/portal?account=${a.id}`} target="_blank" rel="noreferrer" className="btn hover:no-underline">Open portal ↗</a>
            </li>
          ))}
        </ul>
      ) : <Empty>{q ? "No accounts match." : "No clients with a receptionist yet. Show prospects and demos to open their portals."}</Empty>}
    </div>
  );
}
