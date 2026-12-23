import { NextResponse } from "next/server";
import { queryOne } from "@/lib/db";
import { requireVerifiedUser } from "@/lib/auth";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireVerifiedUser({ allowMuted: true });
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { id } = await context.params;
  const existing = await queryOne(
    `SELECT post_id FROM post_likes WHERE post_id = $1 AND user_id = $2`,
    [id, auth.user.id]
  );

  if (existing) {
    await queryOne(`DELETE FROM post_likes WHERE post_id = $1 AND user_id = $2`, [
      id,
      auth.user.id,
    ]);
    return NextResponse.json({ liked: false });
  }

  await queryOne(
    `INSERT INTO post_likes (post_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
    [id, auth.user.id]
  );
  return NextResponse.json({ liked: true });
}
