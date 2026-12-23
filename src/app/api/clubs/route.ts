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

  const clubs = await query(
    `SELECT c.*,
            lu.full_name AS lead_name,
            (SELECT COUNT(*)::int FROM club_followers cf WHERE cf.club_id = c.id) AS follower_count,
            EXISTS(SELECT 1 FROM club_followers cf WHERE cf.club_id = c.id AND cf.user_id = $1) AS is_following,
            COALESCE(
              (SELECT json_agg(json_build_object(
                'id', cp.id,
                'title', cp.title,
                'body', cp.body,
                'event_date', cp.event_date,
                'event_location', cp.event_location,
                'created_at', cp.created_at,
                'author_name', cpu.full_name
              ) ORDER BY cp.created_at DESC)
               FROM club_posts cp
               JOIN users cpu ON cpu.id = cp.author_id
               WHERE cp.club_id = c.id AND cp.status = 'ACTIVE'),
              '[]'::json
            ) AS posts
     FROM clubs c
     LEFT JOIN users lu ON lu.id = c.lead_user_id
     WHERE c.approved = TRUE OR $2 = 'MODERATOR' OR c.created_by = $1
     ORDER BY c.approved DESC, c.created_at DESC`,
    [auth.user.id, auth.user.role]
  );

  return NextResponse.json({ clubs });
}

export async function POST(request: Request) {
  const auth = await requireVerifiedUser();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = await request.json();
  const name = String(body.name ?? "").trim();
  const category = String(body.category ?? "Technical").trim();
  const description = String(body.description ?? "").trim();
  const facultyAdvisor = String(body.facultyAdvisor ?? "").trim() || null;

  if (!name || !description) {
    return NextResponse.json({ error: "Club name and description are required." }, { status: 400 });
  }

  const slugBase = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  const slug = `${slugBase}-${Math.random().toString(36).slice(2, 6)}`;
  const approved = auth.user.role === "MODERATOR";

  const club = await withTransaction(async (client) => {
    const res = await client.query(
      `INSERT INTO clubs (slug, name, category, description, faculty_advisor, lead_user_id, approved, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$6)
       RETURNING *`,
      [slug, name, category, description, facultyAdvisor, auth.user.id, approved]
    );
    await client.query(
      `INSERT INTO club_followers (club_id, user_id, club_role) VALUES ($1,$2,'LEAD')`,
      [res.rows[0].id, auth.user.id]
    );
    return res.rows[0];
  });

  return NextResponse.json(
    {
      club,
      message: approved
        ? "Official club created."
        : "Club request submitted and awaiting Moderator approval.",
    },
    { status: 201 }
  );
}
