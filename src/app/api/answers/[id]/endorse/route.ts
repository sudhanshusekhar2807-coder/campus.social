import { NextResponse } from "next/server";
import { queryOne } from "@/lib/db";
import { requireVerifiedUser } from "@/lib/auth";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireVerifiedUser({ roles: ["TEACHER", "MODERATOR"] });
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { id: answerId } = await context.params;
  const updated = await queryOne<{ faculty_endorsed: boolean }>(
    `UPDATE answers
     SET faculty_endorsed = NOT faculty_endorsed,
         endorsed_by = CASE WHEN faculty_endorsed THEN NULL ELSE $2 END
     WHERE id = $1
     RETURNING faculty_endorsed`,
    [answerId, auth.user.id]
  );

  if (!updated) {
    return NextResponse.json({ error: "Answer not found." }, { status: 404 });
  }

  return NextResponse.json({ facultyEndorsed: updated.faculty_endorsed });
}
