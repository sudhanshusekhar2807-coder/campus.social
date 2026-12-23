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

  const { id: clubId } = await context.params;
  const club = await queryOne<{ id: string; lead_user_id: string | null; approved: boolean }>(
    `SELECT id, lead_user_id, approved FROM clubs WHERE id = $1`,
    [clubId]
  );

  if (!club || !club.approved) {
    return NextResponse.json({ error: "Club not found or not yet approved." }, { status: 404 });
  }

  if (
    club.lead_user_id !== auth.user.id &&
    auth.user.role !== "TEACHER" &&
    auth.user.role !== "MODERATOR"
  ) {
    return NextResponse.json(
      { error: "Only the Club Lead, a Teacher, or a Moderator can publish club announcements." },
      { status: 403 }
    );
  }

  const body = await request.json();
  const title = String(body.title ?? "").trim();
  const content = String(body.body ?? "").trim();
  const eventDate = String(body.eventDate ?? "").trim() || null;
  const eventLocation = String(body.eventLocation ?? "").trim() || null;

  if (!title || !content) {
    return NextResponse.json({ error: "Title and announcement text are required." }, { status: 400 });
  }

  const post = await queryOne(
    `INSERT INTO club_posts (club_id, author_id, title, body, event_date, event_location)
     VALUES ($1,$2,$3,$4,$5,$6)
     RETURNING *`,
    [clubId, auth.user.id, title, content, eventDate, eventLocation]
  );

  return NextResponse.json({ post }, { status: 201 });
}
