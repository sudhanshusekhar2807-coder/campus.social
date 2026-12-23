import { NextResponse } from "next/server";
import { queryOne } from "@/lib/db";
import { requireVerifiedUser } from "@/lib/auth";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireVerifiedUser({ allowMuted: true });
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { id: groupId } = await context.params;
  const body = await request.json().catch(() => ({}));
  const action = String(body.action ?? "toggle");

  const group = await queryOne<{
    id: string;
    creator_id: string;
    join_policy: string;
    max_members: number;
  }>(`SELECT id, creator_id, join_policy, max_members FROM study_groups WHERE id = $1 AND status = 'ACTIVE'`, [
    groupId,
  ]);

  if (!group) {
    return NextResponse.json({ error: "Study group not found." }, { status: 404 });
  }

  if (action === "approve" || action === "reject") {
    if (group.creator_id !== auth.user.id && auth.user.role !== "MODERATOR") {
      return NextResponse.json({ error: "Only the group owner or a Moderator can review join requests." }, { status: 403 });
    }
    const targetUserId = String(body.userId ?? "");
    const nextStatus = action === "approve" ? "ACTIVE" : "REMOVED";
    await queryOne(
      `UPDATE study_group_members SET status = $1 WHERE group_id = $2 AND user_id = $3`,
      [nextStatus, groupId, targetUserId]
    );
    return NextResponse.json({ status: nextStatus });
  }

  const existing = await queryOne<{ status: string; member_role: string }>(
    `SELECT status, member_role FROM study_group_members WHERE group_id = $1 AND user_id = $2`,
    [groupId, auth.user.id]
  );

  if (existing && (existing.status === "ACTIVE" || existing.status === "PENDING")) {
    if (existing.member_role === "OWNER") {
      return NextResponse.json({ error: "Group owners cannot leave their own group." }, { status: 400 });
    }
    await queryOne(`DELETE FROM study_group_members WHERE group_id = $1 AND user_id = $2`, [
      groupId,
      auth.user.id,
    ]);
    return NextResponse.json({ membershipStatus: null });
  }

  const countRow = await queryOne<{ count: string }>(
    `SELECT COUNT(*)::text AS count FROM study_group_members WHERE group_id = $1 AND status = 'ACTIVE'`,
    [groupId]
  );
  if (Number(countRow?.count ?? 0) >= group.max_members) {
    return NextResponse.json({ error: "This study group is already full." }, { status: 409 });
  }

  const nextStatus = group.join_policy === "APPROVAL" ? "PENDING" : "ACTIVE";
  await queryOne(
    `INSERT INTO study_group_members (group_id, user_id, member_role, status)
     VALUES ($1,$2,'MEMBER',$3)
     ON CONFLICT (group_id, user_id) DO UPDATE SET status = EXCLUDED.status, joined_at = NOW()`,
    [groupId, auth.user.id, nextStatus]
  );

  return NextResponse.json({ membershipStatus: nextStatus });
}
