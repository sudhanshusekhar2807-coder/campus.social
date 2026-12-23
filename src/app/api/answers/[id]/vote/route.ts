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

  const { id: answerId } = await context.params;
  const body = await request.json();
  const value = Number(body.value) === -1 ? -1 : 1;

  const existing = await queryOne<{ value: number }>(
    `SELECT value FROM answer_votes WHERE answer_id = $1 AND user_id = $2`,
    [answerId, auth.user.id]
  );

  if (existing && existing.value === value) {
    await queryOne(`DELETE FROM answer_votes WHERE answer_id = $1 AND user_id = $2`, [
      answerId,
      auth.user.id,
    ]);
    return NextResponse.json({ myVote: 0 });
  }

  await queryOne(
    `INSERT INTO answer_votes (answer_id, user_id, value)
     VALUES ($1, $2, $3)
     ON CONFLICT (answer_id, user_id) DO UPDATE SET value = EXCLUDED.value`,
    [answerId, auth.user.id, value]
  );

  return NextResponse.json({ myVote: value });
}
