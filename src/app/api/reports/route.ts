import { NextResponse } from "next/server";
import { query, queryOne } from "@/lib/db";
import { requireVerifiedUser } from "@/lib/auth";

export async function GET() {
  const auth = await requireVerifiedUser({ roles: ["MODERATOR"], allowMuted: true });
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const reports = await query(
    `SELECT r.*, ru.full_name AS reporter_name, ru.email AS reporter_email
     FROM reports r
     JOIN users ru ON ru.id = r.reporter_id
     ORDER BY (r.status = 'OPEN') DESC, r.created_at DESC
     LIMIT 100`
  );
  return NextResponse.json({ reports });
}

export async function POST(request: Request) {
  const auth = await requireVerifiedUser({ allowMuted: true });
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = await request.json();
  const targetType = String(body.targetType ?? "").toUpperCase();
  const targetId = String(body.targetId ?? "").trim();
  const reason = String(body.reason ?? "").trim();
  const details = String(body.details ?? "").trim() || null;

  const allowedTypes = [
    "POST",
    "POST_COMMENT",
    "QUESTION",
    "ANSWER",
    "STUDY_GROUP",
    "GROUP_MESSAGE",
    "HACKATHON_TEAM",
    "CLUB_POST",
    "USER",
  ];
  if (!allowedTypes.includes(targetType) || !targetId || !reason) {
    return NextResponse.json({ error: "Target type, target ID, and reason are required." }, { status: 400 });
  }

  const report = await queryOne(
    `INSERT INTO reports (reporter_id, target_type, target_id, reason, details)
     VALUES ($1,$2,$3,$4,$5)
     RETURNING *`,
    [auth.user.id, targetType, targetId, reason, details]
  );

  return NextResponse.json({ report }, { status: 201 });
}
