import { NextResponse } from "next/server";
import { queryOne } from "@/lib/db";
import { requireVerifiedUser } from "@/lib/auth";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireVerifiedUser();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { id: groupId } = await context.params;
  const membership = await queryOne<{ status: string }>(
    `SELECT status FROM study_group_members WHERE group_id = $1 AND user_id = $2`,
    [groupId, auth.user.id]
  );

  if ((!membership || membership.status !== "ACTIVE") && auth.user.role !== "MODERATOR") {
    return NextResponse.json({ error: "Join this study group before posting messages." }, { status: 403 });
  }

  const body = await request.json();
  const content = String(body.body ?? "").trim();
  const isPinned = Boolean(body.isPinned) && (auth.user.role === "TEACHER" || auth.user.role === "MODERATOR" || Boolean(membership));

  if (!content) {
    return NextResponse.json({ error: "Message cannot be empty." }, { status: 400 });
  }

  const msg = await queryOne(
    `INSERT INTO study_group_messages (group_id, author_id, body, is_pinned)
     VALUES ($1,$2,$3,$4)
     RETURNING *`,
    [groupId, auth.user.id, content, isPinned]
  );

  return NextResponse.json({ message: msg }, { status: 201 });
}
