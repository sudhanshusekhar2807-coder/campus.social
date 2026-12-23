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

  const { id: teamId } = await context.params;
  const team = await queryOne<{ id: string; owner_id: string; status: string; open_slots: number }>(
    `SELECT id, owner_id, status, open_slots FROM hackathon_teams WHERE id = $1`,
    [teamId]
  );

  if (!team || team.status !== "OPEN" || team.open_slots <= 0) {
    return NextResponse.json({ error: "This hackathon team is no longer accepting applications." }, { status: 400 });
  }
  if (team.owner_id === auth.user.id) {
    return NextResponse.json({ error: "You cannot apply to your own team listing." }, { status: 400 });
  }

  const body = await request.json();
  const roleApplied = String(body.roleApplied ?? "").trim();
  const portfolioUrl = String(body.portfolioUrl ?? "").trim() || null;
  const pitch = String(body.pitch ?? "").trim();

  if (!roleApplied || !pitch) {
    return NextResponse.json({ error: "Role and a short pitch are required." }, { status: 400 });
  }

  const application = await queryOne(
    `INSERT INTO hackathon_applications (team_id, applicant_id, role_applied, portfolio_url, pitch)
     VALUES ($1,$2,$3,$4,$5)
     ON CONFLICT (team_id, applicant_id) DO UPDATE
       SET role_applied = EXCLUDED.role_applied, portfolio_url = EXCLUDED.portfolio_url, pitch = EXCLUDED.pitch, status = 'PENDING'
     RETURNING *`,
    [teamId, auth.user.id, roleApplied, portfolioUrl, pitch]
  );

  return NextResponse.json({ application }, { status: 201 });
}
