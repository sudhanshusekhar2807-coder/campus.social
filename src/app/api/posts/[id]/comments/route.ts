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
    return NextResponse.json({ error: "Comment cannot be empty." }, { status: 400 });
  }

  const comment = await queryOne(
    `INSERT INTO post_comments (post_id, author_id, body)
     VALUES ($1, $2, $3)
     RETURNING *`,
    [id, auth.user.id, content]
  );

  return NextResponse.json({ comment }, { status: 201 });
}
