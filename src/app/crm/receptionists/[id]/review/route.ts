import { NextResponse } from "next/server";
import { apiSession } from "@/lib/auth";
import { canAccessReceptionist } from "@/lib/access";
import { ownReviewLink } from "@/lib/kb-review";

// Open the client knowledge-base review page for this agent yourself (the same page a client
// gets by email or text), using your own review link.
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await apiSession("STAFF");
  if (!session) return NextResponse.redirect(new URL(`/login?next=/crm/receptionists/${id}/review`, req.url));
  if (!(await canAccessReceptionist(session, id))) return NextResponse.redirect(new URL(`/crm/receptionists?error=${encodeURIComponent("You can't open that receptionist")}`, req.url));
  const token = await ownReviewLink(id, session.email);
  return NextResponse.redirect(new URL(`/review/${token}`, req.url));
}
