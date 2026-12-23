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

  const { id } = await context.params;
  const body = await request.json();
  const content = String(body.body ?? "").trim();
  if (!content) {
    return NextResponse.json({ error: "Answer cannot be empty." }, { status: 400 });
  }

  const isTeacherOrMod = auth.user.role === "TEACHER" || auth.user.role === "MODERATOR";
  const answer = await queryOne(
    `INSERT INTO answers (question_id, author_id, body, faculty_endorsed, endorsed_by)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING *`,
    [id, auth.user.id, content, isTeacherOrMod && auth.user.role === "TEACHER", auth.user.role === "TEACHER" ? auth.user.id : null]
  );

  return NextResponse.json({ answer }, { status: 201 });
}
