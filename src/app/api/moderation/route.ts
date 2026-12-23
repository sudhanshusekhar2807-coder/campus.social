import { NextResponse } from "next/server";
import { query, withTransaction } from "@/lib/db";
import { requireVerifiedUser } from "@/lib/auth";

export async function GET() {
  const auth = await requireVerifiedUser({ roles: ["MODERATOR"], allowMuted: true });
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const [pendingUsers, allUsers, pendingClubs, openReports, auditLogs] = await Promise.all([
    query(
      `SELECT id, email, full_name, role, verification_status, verification_method, college_id_number, department, graduation_year, designation, email_verified_at, created_at
       FROM users
       WHERE verification_status = 'PENDING'
       ORDER BY created_at ASC`
    ),
    query(
      `SELECT id, email, full_name, role, verification_status, college_id_number, department, muted_until, created_at
       FROM users
       ORDER BY created_at DESC
       LIMIT 100`
    ),
    query(
      `SELECT c.*, cu.full_name AS creator_name
       FROM clubs c
       LEFT JOIN users cu ON cu.id = c.created_by
       WHERE c.approved = FALSE
       ORDER BY c.created_at ASC`
    ),
    query(
      `SELECT r.*, ru.full_name AS reporter_name
       FROM reports r
       JOIN users ru ON ru.id = r.reporter_id
       ORDER BY (r.status = 'OPEN') DESC, r.created_at DESC
       LIMIT 50`
    ),
    query(
      `SELECT l.*, au.full_name AS actor_name
       FROM moderation_audit_logs l
       LEFT JOIN users au ON au.id = l.actor_id
       ORDER BY l.created_at DESC
       LIMIT 40`
    ),
  ]);

  return NextResponse.json({
    pendingUsers,
    allUsers,
    pendingClubs,
    openReports,
    auditLogs,
  });
}

export async function PATCH(request: Request) {
  const auth = await requireVerifiedUser({ roles: ["MODERATOR"], allowMuted: true });
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = await request.json();
  const kind = String(body.kind ?? "");
  const targetId = String(body.targetId ?? "");
  const action = String(body.action ?? "");
  const note = String(body.note ?? "").trim() || null;

  if (!kind || !targetId || !action) {
    return NextResponse.json({ error: "kind, targetId, and action are required." }, { status: 400 });
  }

  await withTransaction(async (client) => {
    if (kind === "USER") {
      if (targetId === auth.user.id && (action === "SUSPEND" || action === "REJECT" || action === "MUTE_24H")) {
        throw new Error("Moderators cannot suspend or mute themselves.");
      }
      if (action === "APPROVE") {
        await client.query(
          `UPDATE users SET verification_status = 'VERIFIED', approved_by = $1, updated_at = NOW() WHERE id = $2`,
          [auth.user.id, targetId]
        );
      } else if (action === "REJECT") {
        await client.query(
          `UPDATE users SET verification_status = 'REJECTED', approved_by = $1, updated_at = NOW() WHERE id = $2`,
          [auth.user.id, targetId]
        );
      } else if (action === "SUSPEND") {
        await client.query(
          `UPDATE users SET verification_status = 'SUSPENDED', updated_at = NOW() WHERE id = $1`,
          [targetId]
        );
      } else if (action === "UNSUSPEND") {
        await client.query(
          `UPDATE users SET verification_status = 'VERIFIED', muted_until = NULL, updated_at = NOW() WHERE id = $1`,
          [targetId]
        );
      } else if (action === "MUTE_24H") {
        await client.query(
          `UPDATE users SET muted_until = NOW() + INTERVAL '24 hours', updated_at = NOW() WHERE id = $1`,
          [targetId]
        );
      } else if (action === "PROMOTE_MODERATOR") {
        await client.query(
          `UPDATE users SET role = 'MODERATOR', verification_status = 'VERIFIED', updated_at = NOW() WHERE id = $1`,
          [targetId]
        );
      }
    } else if (kind === "CLUB") {
      if (action === "APPROVE") {
        await client.query(`UPDATE clubs SET approved = TRUE WHERE id = $1`, [targetId]);
      } else if (action === "DELETE") {
        await client.query(`DELETE FROM clubs WHERE id = $1`, [targetId]);
      }
    } else if (kind === "REPORT") {
      const targetType = String(body.targetType ?? "");
      const contentId = String(body.contentId ?? "");
      if (action === "HIDE_CONTENT" && contentId) {
        if (targetType === "POST") await client.query(`UPDATE posts SET status = 'HIDDEN' WHERE id = $1`, [contentId]);
        if (targetType === "QUESTION") await client.query(`UPDATE questions SET status = 'HIDDEN' WHERE id = $1`, [contentId]);
        if (targetType === "ANSWER") await client.query(`UPDATE answers SET status = 'HIDDEN' WHERE id = $1`, [contentId]);
        if (targetType === "STUDY_GROUP") await client.query(`UPDATE study_groups SET status = 'HIDDEN' WHERE id = $1`, [contentId]);
        if (targetType === "HACKATHON_TEAM") await client.query(`UPDATE hackathon_teams SET status = 'HIDDEN' WHERE id = $1`, [contentId]);
        if (targetType === "CLUB_POST") await client.query(`UPDATE club_posts SET status = 'HIDDEN' WHERE id = $1`, [contentId]);
      }
      const nextStatus = action === "DISMISS" ? "DISMISSED" : "RESOLVED";
      await client.query(
        `UPDATE reports SET status = $1, resolution_note = $2, resolved_by = $3, resolved_at = NOW() WHERE id = $4`,
        [nextStatus, note, auth.user.id, targetId]
      );
    }

    await client.query(
      `INSERT INTO moderation_audit_logs (actor_id, action, target_type, target_id, note)
       VALUES ($1,$2,$3,$4,$5)`,
      [auth.user.id, action, kind, targetId, note]
    );
  });

  return NextResponse.json({ ok: true });
}
