import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import { queryOne } from "./db";

export type UserRole = "STUDENT" | "TEACHER" | "MODERATOR";
export type VerificationStatus = "PENDING" | "VERIFIED" | "REJECTED" | "SUSPENDED";

export interface SessionUser {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  verification_status: VerificationStatus;
  verification_method: string;
  college_id_number: string | null;
  department: string | null;
  graduation_year: number | null;
  designation: string | null;
  bio: string | null;
  skills: string[];
  github_url: string | null;
  linkedin_url: string | null;
  muted_until: string | null;
  email_verified_at: string | null;
}

const COOKIE_NAME = "cc_social_session";

function getJwtSecret(): Uint8Array {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("JWT_SECRET must be set in production.");
    }
    return new TextEncoder().encode("dev-only-campusconnect-social-secret-change-me");
  }
  return new TextEncoder().encode(secret);
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export async function signSessionToken(userId: string, role: UserRole): Promise<string> {
  return new SignJWT({ sub: userId, role })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getJwtSecret());
}

export async function setSessionCookie(token: string): Promise<void> {
  const store = await cookies();
  store.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.VERCEL === "1" || process.env.COOKIE_SECURE === "true",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const store = await cookies();
  store.delete(COOKIE_NAME);
}

export async function getSessionUser(): Promise<SessionUser | null> {
  try {
    const store = await cookies();
    const token = store.get(COOKIE_NAME)?.value;
    if (!token) return null;

    const { payload } = await jwtVerify(token, getJwtSecret());
    const userId = payload.sub;
    if (!userId) return null;

    const user = await queryOne<SessionUser>(
      `SELECT id, email, full_name, role, verification_status, verification_method,
              college_id_number, department, graduation_year, designation, bio,
              skills, github_url, linkedin_url, muted_until, email_verified_at
       FROM users
       WHERE id = $1`,
      [userId]
    );
    return user;
  } catch {
    return null;
  }
}

export function isUserMuted(user: SessionUser): boolean {
  if (!user.muted_until) return false;
  return new Date(user.muted_until).getTime() > Date.now();
}

export async function requireVerifiedUser(options?: {
  allowMuted?: boolean;
  roles?: UserRole[];
}): Promise<{ user: SessionUser } | { error: string; status: number }> {
  const user = await getSessionUser();
  if (!user) {
    return { error: "Sign in with a verified college account to continue.", status: 401 };
  }
  if (user.verification_status !== "VERIFIED") {
    return {
      error:
        user.verification_status === "PENDING"
          ? "Your college account is awaiting verification before you can participate."
          : "Your account is not active for community participation.",
      status: 403,
    };
  }
  if (options?.roles && !options.roles.includes(user.role)) {
    return { error: "You do not have permission for this action.", status: 403 };
  }
  if (!options?.allowMuted && isUserMuted(user)) {
    return {
      error: `Your posting privileges are temporarily muted until ${new Date(
        user.muted_until!
      ).toLocaleString()}.`,
      status: 403,
    };
  }
  return { user };
}

export function isAllowedCollegeEmail(email: string): boolean {
  const normalized = email.trim().toLowerCase();
  const domain = normalized.split("@")[1] ?? "";
  if (!domain) return false;

  const raw = process.env.ALLOWED_EMAIL_DOMAINS ?? "spnrecararia.ac.in,.ac.in,.edu";
  const entries = raw
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);

  return entries.some((entry) => {
    if (entry.startsWith(".")) {
      return domain.endsWith(entry);
    }
    return domain === entry || domain.endsWith(`.${entry}`);
  });
}
