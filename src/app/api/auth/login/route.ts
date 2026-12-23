import { NextResponse } from "next/server";
import { queryOne } from "@/lib/db";
import { setSessionCookie, signSessionToken, UserRole, verifyPassword } from "@/lib/auth";
import { ensureSeedData } from "@/lib/seed";

export async function POST(request: Request) {
  try {
    await ensureSeedData();
    const body = await request.json();
    const email = String(body.email ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");

    if (!email || !password) {
      return NextResponse.json({ error: "Email and password are required." }, { status: 400 });
    }

    const user = await queryOne<{
      id: string;
      email: string;
      password_hash: string;
      full_name: string;
      role: UserRole;
      verification_status: string;
      verification_method: string;
      email_verified_at: string | null;
    }>(
      `SELECT id, email, password_hash, full_name, role, verification_status, verification_method, email_verified_at
       FROM users WHERE email = $1`,
      [email]
    );

    if (!user || !(await verifyPassword(password, user.password_hash))) {
      return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
    }

    if (user.verification_status === "PENDING") {
      if (!user.email_verified_at) {
        return NextResponse.json(
          {
            error: "Please verify your email OTP code before signing in.",
            needsOtp: true,
            email: user.email,
          },
          { status: 403 }
        );
      }
      return NextResponse.json(
        { error: "Your account is awaiting Moderator verification of your college credentials." },
        { status: 403 }
      );
    }

    if (user.verification_status !== "VERIFIED") {
      return NextResponse.json(
        { error: `Account is currently ${user.verification_status.toLowerCase()} and cannot access CampusConnect Social.` },
        { status: 403 }
      );
    }

    const token = await signSessionToken(user.id, user.role);
    await setSessionCookie(token);

    return NextResponse.json({
      user: {
        id: user.id,
        email: user.email,
        full_name: user.full_name,
        role: user.role,
      },
    });
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json({ error: "Sign in failed." }, { status: 500 });
  }
}
