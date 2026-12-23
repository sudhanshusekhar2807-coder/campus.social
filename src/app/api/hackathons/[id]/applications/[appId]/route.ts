import { NextResponse } from "next/server";
import { withTransaction } from "@/lib/db";
import { requireVerifiedUser } from "@/lib/auth";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string; appId: string }> }
) {
  const auth = await requireVerifiedUser();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { id: teamId, appId } = await context.params;
  const body = await request.json();
  const decision = String(body.status ?? "").toUpperCase();

  if (decision !== "ACCEPTED" && decision !== "REJECTED") {
    return NextResponse.json({ error: "Status must be ACCEPTED or REJECTED." }, { status: 400 });
  }

  try {
    const result = await withTransaction(async (client) => {
      const teamRes = await client.query<{ owner_id: string; open_slots: number; status: string }>(
        `SELECT owner_id, open_slots, status FROM hackathon_teams WHERE id = $1 FOR UPDATE`,
        [teamId]
      );
      const team = teamRes.rows[0];
      if (!team) {
        return { error: "Team not found.", status: 404 };
      }
      if (team.owner_id !== auth.user.id && auth.user.role !== "MODERATOR") {
        return { error: "Only the team owner or a Moderator can review applications.", status: 403 };
      }

      const appRes = await client.query<{ status: string }>(
        `SELECT status FROM hackathon_applications WHERE id = $1 AND team_id = $2 FOR UPDATE`,
        [appId, teamId]
      );
      const existing = appRes.rows[0];
      if (!existing) {
        return { error: "Application not found.", status: 404 };
      }
      if (existing.status === decision) {
        return { ok: true };
      }

      if (decision === "ACCEPTED") {
        if (team.open_slots <= 0) {
          return { error: "No open slots remaining on this team.", status: 409 };
        }
        const nextSlots = team.open_slots - 1;
        await client.query(
          `UPDATE hackathon_teams SET open_slots = $1, status = CASE WHEN $1 = 0 THEN 'FILLED' ELSE status END WHERE id = $2`,
          [nextSlots, teamId]
        );
      } else if (existing.status === "ACCEPTED") {
        await client.query(
          `UPDATE hackathon_teams SET open_slots = open_slots + 1, status = 'OPEN' WHERE id = $1`,
          [teamId]
        );
      }

      await client.query(`UPDATE hackathon_applications SET status = $1 WHERE id = $2`, [
        decision,
        appId,
      ]);

      return { ok: true };
    });

    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Hackathon application update error:", err);
    return NextResponse.json({ error: "Failed to update application." }, { status: 500 });
  }
}
