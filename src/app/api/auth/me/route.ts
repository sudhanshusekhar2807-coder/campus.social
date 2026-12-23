import { NextResponse } from "next/server";
import { queryOne } from "@/lib/db";
import { getSessionUser, requireVerifiedUser } from "@/lib/auth";
import { ensureSeedData } from "@/lib/seed";

export async function GET() {
  await ensureSeedData();
  const user = await getSessionUser();
  if (!user || user.verification_status !== "VERIFIED") {
    return NextResponse.json({ user: null }, { status: 200 });
  }
  return NextResponse.json({ user });
}

export async function PATCH(request: Request) {
  const auth = await requireVerifiedUser({ allowMuted: true });
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = await request.json();
  const bio = typeof body.bio === "string" ? body.bio.trim() : auth.user.bio;
  const department = typeof body.department === "string" ? body.department.trim() : auth.user.department;
  const githubUrl = typeof body.githubUrl === "string" ? body.githubUrl.trim() || null : auth.user.github_url;
  const linkedinUrl = typeof body.linkedinUrl === "string" ? body.linkedinUrl.trim() || null : auth.user.linkedin_url;
  const skills = Array.isArray(body.skills)
    ? body.skills.map((s: unknown) => String(s).trim()).filter(Boolean)
    : auth.user.skills;

  const updated = await queryOne(
    `UPDATE users
     SET bio = $1, department = $2, github_url = $3, linkedin_url = $4, skills = $5, updated_at = NOW()
     WHERE id = $6
     RETURNING id, email, full_name, role, verification_status, college_id_number, department, graduation_year, designation, bio, skills, github_url, linkedin_url`,
    [bio, department, githubUrl, linkedinUrl, skills, auth.user.id]
  );

  return NextResponse.json({ user: updated });
}
