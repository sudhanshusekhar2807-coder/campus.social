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

  const { id: clubId } = await context.params;
  const existing = await queryOne(
    `SELECT club_id FROM club_followers WHERE club_id = $1 AND user_id = $2`,
    [clubId, auth.user.id]
  );

  if (existing) {
    await queryOne(`DELETE FROM club_followers WHERE club_id = $1 AND user_id = $2`, [
      clubId,
      auth.user.id,
    ]);
    return NextResponse.json({ following: false });
  }

  await queryOne(
    `INSERT INTO club_followers (club_id, user_id, club_role) VALUES ($1,$2,'FOLLOWER') ON CONFLICT DO NOTHING`,
    [clubId, auth.user.id]
  );
  return NextResponse.json({ following: true });
}
