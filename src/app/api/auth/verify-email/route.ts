import crypto from "crypto";
import { NextResponse } from "next/server";
import { queryOne, withTransaction } from "@/lib/db";
import { setSessionCookie, signSessionToken, UserRole } from "@/lib/auth";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const email = String(body.email ?? "").trim().toLowerCase();
    const code = String(body.code ?? "").trim();

    if (!email || !code) {
      return NextResponse.json({ error: "Email and 6-digit verification code are required." }, { status: 400 });
    }

    const user = await queryOne<{
      id: string;
      email: string;
      full_name: string;
      role: UserRole;
      verification_method: string;
      verification_status: string;
    }>(
      `SELECT id, email, full_name, role, verification_method, verification_status
       FROM users WHERE email = $1`,
      [email]
    );

    if (!user) {
      return NextResponse.json({ error: "Account not found." }, { status: 404 });
    }

    const codeHash = crypto.createHash("sha256").update(code).digest("hex");
    const tokenRow = await queryOne<{ id: string }>(
      `SELECT id FROM email_verifications
       WHERE user_id = $1 AND code_hash = $2 AND used_at IS NULL AND expires_at > NOW()
       ORDER BY created_at DESC LIMIT 1`,
      [user.id, codeHash]
    );

    if (!tokenRow) {
      return NextResponse.json({ error: "Invalid or expired verification code." }, { status: 400 });
    }

    const autoVerify = user.role === "STUDENT" && user.verification_method === "EMAIL_DOMAIN";

    await withTransaction(async (client) => {
      await client.query(`UPDATE email_verifications SET used_at = NOW() WHERE id = $1`, [tokenRow.id]);
      if (autoVerify) {
        await client.query(
          `UPDATE users SET email_verified_at = NOW(), verification_status = 'VERIFIED', updated_at = NOW() WHERE id = $1`,
          [user.id]
        );
      } else {
        await client.query(`UPDATE users SET email_verified_at = NOW(), updated_at = NOW() WHERE id = $1`, [
          user.id,
        ]);
      }
    });

    if (autoVerify) {
      const jwt = await signSessionToken(user.id, user.role);
      await setSessionCookie(jwt);
      return NextResponse.json({
        verified: true,
        awaitingModeratorApproval: false,
        message: "College email verified! Welcome to CampusConnect Social.",
      });
    }

    return NextResponse.json({
      verified: false,
      awaitingModeratorApproval: true,
      message:
        "Email confirmed! A Moderator will verify your faculty status / college ID before activating participation.",
    });
  } catch (err) {
    console.error("Verify email error:", err);
    return NextResponse.json({ error: "Verification failed." }, { status: 500 });
  }
}
