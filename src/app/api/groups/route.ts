import { NextResponse } from "next/server";
import { query, withTransaction } from "@/lib/db";
import { requireVerifiedUser } from "@/lib/auth";
import { ensureSeedData } from "@/lib/seed";

export async function GET() {
  await ensureSeedData();
  const auth = await requireVerifiedUser({ allowMuted: true });
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const groups = await query(
    `SELECT g.*,
            cu.full_name AS creator_name,
            cu.role AS creator_role,
            (SELECT COUNT(*)::int FROM study_group_members m WHERE m.group_id = g.id AND m.status = 'ACTIVE') AS member_count,
            (SELECT m.status FROM study_group_members m WHERE m.group_id = g.id AND m.user_id = $1) AS my_membership_status,
            (SELECT m.member_role FROM study_group_members m WHERE m.group_id = g.id AND m.user_id = $1) AS my_member_role,
            COALESCE(
              (SELECT json_agg(json_build_object(
                'user_id', mu.id,
                'full_name', mu.full_name,
                'role', mu.role,
                'member_role', gm.member_role,
                'status', gm.status
              ) ORDER BY gm.joined_at ASC)
               FROM study_group_members gm
               JOIN users mu ON mu.id = gm.user_id
               WHERE gm.group_id = g.id AND gm.status IN ('ACTIVE', 'PENDING')),
              '[]'::json
            ) AS members,
            COALESCE(
              (SELECT json_agg(json_build_object(
                'id', msg.id,
                'body', msg.body,
                'is_pinned', msg.is_pinned,
                'created_at', msg.created_at,
                'author_name', msgu.full_name,
                'author_role', msgu.role
              ) ORDER BY msg.is_pinned DESC, msg.created_at ASC)
               FROM study_group_messages msg
               JOIN users msgu ON msgu.id = msg.author_id
               WHERE msg.group_id = g.id AND msg.status = 'ACTIVE'),
              '[]'::json
            ) AS messages
     FROM study_groups g
     JOIN users cu ON cu.id = g.creator_id
     WHERE g.status = 'ACTIVE'
     ORDER BY g.created_at DESC`,
    [auth.user.id]
  );

  return NextResponse.json({ groups });
}

export async function POST(request: Request) {
  const auth = await requireVerifiedUser();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = await request.json();
  const name = String(body.name ?? "").trim();
  const subjectTag = String(body.subjectTag ?? "").trim();
  const description = String(body.description ?? "").trim();
  const joinPolicy = String(body.joinPolicy ?? "OPEN").toUpperCase() === "APPROVAL" ? "APPROVAL" : "OPEN";
  const maxMembers = Math.min(Math.max(Number(body.maxMembers) || 30, 2), 200);
  const meetingLocation = String(body.meetingLocation ?? "").trim() || null;

  if (!name || !subjectTag || !description) {
    return NextResponse.json(
      { error: "Group name, subject tag, and description are required." },
      { status: 400 }
    );
  }

  const group = await withTransaction(async (client) => {
    const created = await client.query(
      `INSERT INTO study_groups (creator_id, name, subject_tag, description, join_policy, max_members, meeting_location)
       VALUES ($1,$2,$3,$4,$5,$6,$7)
       RETURNING *`,
      [auth.user.id, name, subjectTag, description, joinPolicy, maxMembers, meetingLocation]
    );
    await client.query(
      `INSERT INTO study_group_members (group_id, user_id, member_role, status)
       VALUES ($1,$2,'OWNER','ACTIVE')`,
      [created.rows[0].id, auth.user.id]
    );
    return created.rows[0];
  });

  return NextResponse.json({ group }, { status: 201 });
}
