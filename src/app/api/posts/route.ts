import { NextResponse } from "next/server";
import { query, queryOne } from "@/lib/db";
import { requireVerifiedUser } from "@/lib/auth";
import { ensureSeedData } from "@/lib/seed";

export async function GET(request: Request) {
  await ensureSeedData();
  const auth = await requireVerifiedUser({ allowMuted: true });
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { searchParams } = new URL(request.url);
  const type = searchParams.get("type")?.toUpperCase();
  const q = searchParams.get("q")?.trim().toLowerCase() ?? "";

  const posts = await query(
    `SELECT p.*,
            u.full_name AS author_name,
            u.role AS author_role,
            u.department AS author_department,
            (SELECT COUNT(*)::int FROM post_likes pl WHERE pl.post_id = p.id) AS like_count,
            EXISTS(SELECT 1 FROM post_likes pl WHERE pl.post_id = p.id AND pl.user_id = $1) AS liked_by_me,
            COALESCE(
              (SELECT json_agg(json_build_object(
                'id', c.id,
                'body', c.body,
                'created_at', c.created_at,
                'author_id', cu.id,
                'author_name', cu.full_name,
                'author_role', cu.role
              ) ORDER BY c.created_at ASC)
               FROM post_comments c
               JOIN users cu ON cu.id = c.author_id
               WHERE c.post_id = p.id AND c.status = 'ACTIVE'),
              '[]'::json
            ) AS comments
     FROM posts p
     JOIN users u ON u.id = p.author_id
     WHERE p.status = 'ACTIVE'
       AND ($2 = '' OR p.type = $2)
       AND ($3 = '' OR LOWER(p.title || ' ' || p.body || ' ' || array_to_string(p.tags, ' ')) LIKE '%' || $3 || '%')
     ORDER BY p.created_at DESC
     LIMIT 50`,
    [auth.user.id, type === "PROJECT" || type === "ACHIEVEMENT" ? type : "", q]
  );

  return NextResponse.json({ posts });
}

export async function POST(request: Request) {
  const auth = await requireVerifiedUser();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = await request.json();
  const type = String(body.type ?? "PROJECT").toUpperCase();
  const title = String(body.title ?? "").trim();
  const content = String(body.body ?? "").trim();
  const department = String(body.department ?? auth.user.department ?? "").trim() || null;
  const githubUrl = String(body.githubUrl ?? "").trim() || null;
  const demoUrl = String(body.demoUrl ?? "").trim() || null;
  const achievementLevel = String(body.achievementLevel ?? "").trim() || null;
  const tags = Array.isArray(body.tags)
    ? body.tags.map((t: unknown) => String(t).trim()).filter(Boolean)
    : String(body.tags ?? "")
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);

  if (type !== "PROJECT" && type !== "ACHIEVEMENT") {
    return NextResponse.json({ error: "Type must be PROJECT or ACHIEVEMENT." }, { status: 400 });
  }
  if (!title || !content) {
    return NextResponse.json({ error: "Title and description are required." }, { status: 400 });
  }

  const created = await queryOne(
    `INSERT INTO posts (author_id, type, title, body, department, tags, github_url, demo_url, achievement_level)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
     RETURNING *`,
    [auth.user.id, type, title, content, department, tags, githubUrl, demoUrl, achievementLevel]
  );

  return NextResponse.json({ post: created }, { status: 201 });
}
