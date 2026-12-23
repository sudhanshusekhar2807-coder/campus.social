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
  const q = searchParams.get("q")?.trim().toLowerCase() ?? "";
  const subject = searchParams.get("subject")?.trim().toLowerCase() ?? "";

  const questions = await query(
    `SELECT qu.*,
            au.full_name AS author_name,
            au.role AS author_role,
            COALESCE(
              (SELECT json_agg(json_build_object(
                'id', a.id,
                'body', a.body,
                'faculty_endorsed', a.faculty_endorsed,
                'author_id', anu.id,
                'author_name', anu.full_name,
                'author_role', anu.role,
                'created_at', a.created_at,
                'score', COALESCE((SELECT SUM(av.value)::int FROM answer_votes av WHERE av.answer_id = a.id), 0),
                'my_vote', COALESCE((SELECT av.value::int FROM answer_votes av WHERE av.answer_id = a.id AND av.user_id = $1), 0)
              ) ORDER BY a.faculty_endorsed DESC, (a.id = qu.accepted_answer_id) DESC, a.created_at ASC)
               FROM answers a
               JOIN users anu ON anu.id = a.author_id
               WHERE a.question_id = qu.id AND a.status = 'ACTIVE'),
              '[]'::json
            ) AS answers
     FROM questions qu
     JOIN users au ON au.id = qu.author_id
     WHERE qu.status <> 'HIDDEN'
       AND ($2 = '' OR LOWER(qu.subject_tag) = $2)
       AND ($3 = '' OR LOWER(qu.title || ' ' || qu.body || ' ' || qu.subject_tag || ' ' || COALESCE(qu.course_code,'')) LIKE '%' || $3 || '%')
     ORDER BY qu.created_at DESC
     LIMIT 50`,
    [auth.user.id, subject, q]
  );

  return NextResponse.json({ questions });
}

export async function POST(request: Request) {
  const auth = await requireVerifiedUser();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = await request.json();
  const title = String(body.title ?? "").trim();
  const content = String(body.body ?? "").trim();
  const subjectTag = String(body.subjectTag ?? "").trim();
  const courseCode = String(body.courseCode ?? "").trim() || null;

  if (!title || !content || !subjectTag) {
    return NextResponse.json(
      { error: "Subject tag, question title, and details are required." },
      { status: 400 }
    );
  }

  const question = await queryOne(
    `INSERT INTO questions (author_id, subject_tag, course_code, title, body)
     VALUES ($1,$2,$3,$4,$5)
     RETURNING *`,
    [auth.user.id, subjectTag, courseCode, title, content]
  );

  return NextResponse.json({ question }, { status: 201 });
}
