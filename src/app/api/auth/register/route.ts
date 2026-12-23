import crypto from "crypto";
import { NextResponse } from "next/server";
import { queryOne, withTransaction } from "@/lib/db";
import { hashPassword, isAllowedCollegeEmail } from "@/lib/auth";
import { sendVerificationCodeEmail } from "@/lib/mail";
import { ensureSeedData } from "@/lib/seed";

export async function POST(request: Request) {
  try {
    await ensureSeedData();
    const body = await request.json();

    const email = String(body.email ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");
    const fullName = String(body.fullName ?? "").trim();
    const requestedRole = String(body.role ?? "STUDENT").toUpperCase();
    const collegeIdNumber = String(body.collegeIdNumber ?? "").trim();
    const department = String(body.department ?? "").trim();
    const graduationYear = body.graduationYear ? Number(body.graduationYear) : null;
    const designation = String(body.designation ?? "").trim() || null;
    const bio = String(body.bio ?? "").trim() || null;
    const skills = Array.isArray(body.skills)
      ? body.skills.map((s: unknown) => String(s).trim()).filter(Boolean)
      : [];

    if (!email || !email.includes("@")) {
      return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
    }
    if (password.length < 8) {
      return NextResponse.json({ error: "Password must be at least 8 characters." }, { status: 400 });
    }
    if (!fullName || fullName.length < 2) {
      return NextResponse.json({ error: "Full name is required." }, { status: 400 });
    }
    if (!collegeIdNumber) {
      return NextResponse.json({ error: "College Roll Number / Employee ID is required." }, { status: 400 });
    }
    if (requestedRole !== "STUDENT" && requestedRole !== "TEACHER") {
      return NextResponse.json({ error: "Role must be STUDENT or TEACHER." }, { status: 400 });
    }

    const existing = await queryOne<{ id: string }>("SELECT id FROM users WHERE email = $1", [email]);
    if (existing) {
      return NextResponse.json({ error: "An account with this email already exists." }, { status: 409 });
    }

    const domainAllowed = isAllowedCollegeEmail(email);
    const verificationMethod =
      requestedRole === "STUDENT" && domainAllowed ? "EMAIL_DOMAIN" : "COLLEGE_ID_APPROVAL";

    const passwordHash = await hashPassword(password);
    const otpCode = String(crypto.randomInt(100000, 999999));
    const codeHash = crypto.createHash("sha256").update(otpCode).digest("hex");

    await withTransaction(async (client) => {
      const inserted = await client.query<{ id: string }>(
        `INSERT INTO users (
          email, password_hash, full_name, role, verification_status, verification_method,
          college_id_number, department, graduation_year, designation, bio, skills
        )
        VALUES ($1,$2,$3,$4,'PENDING',$5,$6,$7,$8,$9,$10,$11)
        RETURNING id`,
        [
          email,
          passwordHash,
          fullName,
          requestedRole,
          verificationMethod,
          collegeIdNumber,
          department || null,
          graduationYear,
          designation,
          bio,
          skills,
        ]
      );

      await client.query(
        `INSERT INTO email_verifications (user_id, code_hash, expires_at)
         VALUES ($1, $2, NOW() + INTERVAL '15 minutes')`,
        [inserted.rows[0].id, codeHash]
      );
    });

    const mailResult = await sendVerificationCodeEmail(email, fullName, otpCode);

    return NextResponse.json(
      {
        message: "Verification code sent to your email.",
        email,
        verificationMethod,
        requiresModeratorApproval: verificationMethod === "COLLEGE_ID_APPROVAL",
        devCodePreview:
          mailResult.sentVia === "console" && process.env.NODE_ENV !== "production"
            ? otpCode
            : undefined,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Register error:", err);
    return NextResponse.json({ error: "Registration failed. Please try again." }, { status: 500 });
  }
}
