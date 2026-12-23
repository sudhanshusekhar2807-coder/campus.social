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

  const { id: questionId } = await context.params;
  const body = await request.json();
  const answerId = String(body.answerId ?? "").trim();

  const question = await queryOne<{ id: string; author_id: string }>(
    `SELECT id, author_id FROM questions WHERE id = $1`,
    [questionId]
  );
  if (!question) {
    return NextResponse.json({ error: "Question not found." }, { status: 404 });
  }
  if (
    question.author_id !== auth.user.id &&
    auth.user.role !== "TEACHER" &&
    auth.user.role !== "MODERATOR"
  ) {
    return NextResponse.json(
      { error: "Only the question author, a Teacher, or a Moderator can accept an answer." },
      { status: 403 }
    );
  }

  await queryOne(
    `UPDATE questions SET accepted_answer_id = $1, status = 'RESOLVED', updated_at = NOW() WHERE id = $2`,
    [answerId, questionId]
  );

  return NextResponse.json({ ok: true });
}
