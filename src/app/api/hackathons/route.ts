import { NextResponse } from "next/server";
import { query, queryOne } from "@/lib/db";
import { requireVerifiedUser } from "@/lib/auth";
import { ensureSeedData } from "@/lib/seed";

export async function GET() {
  await ensureSeedData();
  const auth = await requireVerifiedUser({ allowMuted: true });
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const teams = await query(
    `SELECT ht.*,
            ou.full_name AS owner_name,
            ou.department AS owner_department,
            ou.role AS owner_role,
            (SELECT ha.status FROM hackathon_applications ha WHERE ha.team_id = ht.id AND ha.applicant_id = $1) AS my_application_status,
            CASE
              WHEN ht.owner_id = $1 OR $2 = 'MODERATOR' THEN COALESCE(
                (SELECT json_agg(json_build_object(
                  'id', ha.id,
                  'applicant_id', apu.id,
                  'applicant_name', apu.full_name,
                  'applicant_department', apu.department,
                  'role_applied', ha.role_applied,
                  'portfolio_url', ha.portfolio_url,
                  'pitch', ha.pitch,
                  'status', ha.status,
                  'created_at', ha.created_at
                ) ORDER BY ha.created_at DESC)
                 FROM hackathon_applications ha
                 JOIN users apu ON apu.id = ha.applicant_id
                 WHERE ha.team_id = ht.id),
                '[]'::json
              )
              ELSE '[]'::json
            END AS applications
     FROM hackathon_teams ht
     JOIN users ou ON ou.id = ht.owner_id
     WHERE ht.status <> 'HIDDEN'
     ORDER BY ht.created_at DESC`,
    [auth.user.id, auth.user.role]
  );

  return NextResponse.json({ teams });
}

export async function POST(request: Request) {
  const auth = await requireVerifiedUser();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = await request.json();
  const hackathonName = String(body.hackathonName ?? "").trim();
  const projectIdea = String(body.projectIdea ?? "").trim();
  const modeRaw = String(body.mode ?? "HYBRID").toUpperCase();
  const mode = modeRaw === "ONLINE" || modeRaw === "OFFLINE" ? modeRaw : "HYBRID";
  const neededRoles = String(body.neededRoles ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const neededSkills = String(body.neededSkills ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const totalSlots = Math.min(Math.max(Number(body.totalSlots) || 4, 2), 10);
  const openSlots = Math.min(Math.max(Number(body.openSlots) || totalSlots - 1, 1), totalSlots - 1);
  const deadline = String(body.deadline ?? "").trim() || null;

  if (!hackathonName || !projectIdea || neededRoles.length === 0) {
    return NextResponse.json(
      { error: "Hackathon name, project idea, and at least one needed role are required." },
      { status: 400 }
    );
  }

  const team = await queryOne(
    `INSERT INTO hackathon_teams (owner_id, hackathon_name, project_idea, mode, needed_roles, needed_skills, total_slots, open_slots, deadline)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
     RETURNING *`,
    [auth.user.id, hackathonName, projectIdea, mode, neededRoles, neededSkills, totalSlots, openSlots, deadline]
  );

  return NextResponse.json({ team }, { status: 201 });
}
