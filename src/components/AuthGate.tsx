"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ShieldCheck,
  Rocket,
  HelpCircle,
  Users,
  Trophy,
  Code2,
  Building2,
  MailCheck,
  Lock,
} from "lucide-react";

export function AuthGate() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register" | "otp">("login");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  // Login state
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");

  // Register state
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"STUDENT" | "TEACHER">("STUDENT");
  const [collegeIdNumber, setCollegeIdNumber] = useState("");
  const [department, setDepartment] = useState("Computer Science");
  const [graduationYear, setGraduationYear] = useState("2027");
  const [designation, setDesignation] = useState("");

  // OTP state
  const [otpEmail, setOtpEmail] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [devPreviewCode, setDevPreviewCode] = useState("");

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    setInfo("");
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: loginEmail, password: loginPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.needsOtp) {
          setOtpEmail(data.email || loginEmail);
          setMode("otp");
        }
        setError(data.error || "Sign in failed.");
        return;
      }
      router.refresh();
      window.location.reload();
    } catch {
      setError("Network error while signing in.");
    } finally {
      setLoading(false);
    }
  }

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    setInfo("");
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          email,
          password,
          role,
          collegeIdNumber,
          department,
          graduationYear: role === "STUDENT" ? Number(graduationYear) : null,
          designation: role === "TEACHER" ? designation : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Registration failed.");
        return;
      }
      setOtpEmail(data.email);
      setDevPreviewCode(data.devCodePreview || "");
      setInfo(
        data.requiresModeratorApproval
          ? "Verification code sent! Note: Teacher accounts and non-domain emails also require Moderator approval after email verification."
          : "Verification code sent to your college email. Enter the 6-digit code below."
      );
      setMode("otp");
    } catch {
      setError("Network error during registration.");
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    setInfo("");
    try {
      const res = await fetch("/api/auth/verify-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: otpEmail, code: otpCode }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Verification failed.");
        return;
      }
      if (data.verified) {
        router.refresh();
        window.location.reload();
        return;
      }
      setInfo(data.message);
      setMode("login");
    } catch {
      setError("Network error while verifying code.");
    } finally {
      setLoading(false);
    }
  }

  function fillDemo(demoEmail: string) {
    setMode("login");
    setLoginEmail(demoEmail);
    setLoginPassword("Password@123");
    setError("");
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 text-white">
      <div className="mx-auto flex max-w-6xl flex-col gap-10 px-6 py-12 lg:flex-row lg:items-center lg:py-20">
        {/* Left column: Private campus value prop */}
        <div className="flex-1 space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-indigo-400/30 bg-indigo-500/15 px-3.5 py-1.5 text-xs font-medium text-indigo-200">
            <Lock className="h-3.5 w-3.5" />
            Verified College Community Only
          </div>
          <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
            CampusConnect <span className="text-indigo-400">Social</span>
          </h1>
          <p className="max-w-xl text-base leading-relaxed text-slate-300">
            A private, moderated campus network where verified <strong>Students</strong>,{" "}
            <strong>Teachers</strong>, and <strong>Moderators</strong> collaborate outside formal ERP portals.
          </p>

          <div className="grid gap-3 sm:grid-cols-2">
            {[
              { icon: Rocket, title: "Share Projects", desc: "Showcase builds, repos & live demos" },
              { icon: HelpCircle, title: "Academic Q&A", desc: "Peer answers + Faculty Endorsed solutions" },
              { icon: Users, title: "Study Groups", desc: "Course circles, notes & meetup plans" },
              { icon: Trophy, title: "Achievements", desc: "Celebrate wins, papers & placements" },
              { icon: Code2, title: "Hackathon Finder", desc: "Recruit teammates by role & tech stack" },
              { icon: Building2, title: "College Clubs", desc: "Follow official clubs & campus events" },
            ].map((item) => (
              <div
                key={item.title}
                className="flex items-start gap-3 rounded-xl border border-white/10 bg-white/5 p-3.5 backdrop-blur"
              >
                <item.icon className="mt-0.5 h-5 w-5 shrink-0 text-indigo-300" />
                <div>
                  <div className="text-sm font-semibold text-white">{item.title}</div>
                  <div className="text-xs text-slate-300">{item.desc}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right column: Auth card */}
        <div className="w-full max-w-md rounded-2xl border border-slate-200/20 bg-white p-6 text-slate-900 shadow-2xl sm:p-8">
          <div className="mb-6 flex rounded-lg bg-slate-100 p-1 text-sm font-medium">
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setError("");
              }}
              className={`flex-1 rounded-md py-2 transition ${
                mode === "login" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("register");
                setError("");
              }}
              className={`flex-1 rounded-md py-2 transition ${
                mode === "register" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Verify & Join
            </button>
          </div>

          {error && (
            <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
              {error}
            </div>
          )}
          {info && (
            <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-800">
              {info}
            </div>
          )}

          {mode === "login" && (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  College Email
                </label>
                <input
                  type="email"
                  required
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="student@spnrecararia.ac.in"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Password
                </label>
                <input
                  type="password"
                  required
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-lg bg-indigo-600 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-60"
              >
                {loading ? "Signing in..." : "Enter Private Campus"}
              </button>

              <div className="border-t border-slate-200 pt-4">
                <p className="mb-2 text-xs font-medium text-slate-500">Quick demo verified accounts:</p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => fillDemo("student@spnrecararia.ac.in")}
                    className="rounded-md border border-sky-200 bg-sky-50 px-2.5 py-1 text-xs font-medium text-sky-800 hover:bg-sky-100"
                  >
                    Student Demo
                  </button>
                  <button
                    type="button"
                    onClick={() => fillDemo("teacher@spnrecararia.ac.in")}
                    className="rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-800 hover:bg-emerald-100"
                  >
                    Teacher Demo
                  </button>
                  <button
                    type="button"
                    onClick={() => fillDemo("moderator@spnrecararia.ac.in")}
                    className="rounded-md border border-violet-200 bg-violet-50 px-2.5 py-1 text-xs font-medium text-violet-800 hover:bg-violet-100"
                  >
                    Moderator Demo
                  </button>
                </div>
              </div>
            </form>
          )}

          {mode === "register" && (
            <form onSubmit={handleRegister} className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setRole("STUDENT")}
                  className={`rounded-lg border py-2 text-xs font-semibold transition ${
                    role === "STUDENT"
                      ? "border-indigo-600 bg-indigo-50 text-indigo-700"
                      : "border-slate-200 text-slate-600"
                  }`}
                >
                  Student
                </button>
                <button
                  type="button"
                  onClick={() => setRole("TEACHER")}
                  className={`rounded-lg border py-2 text-xs font-semibold transition ${
                    role === "TEACHER"
                      ? "border-emerald-600 bg-emerald-50 text-emerald-700"
                      : "border-slate-200 text-slate-600"
                  }`}
                >
                  Teacher (Moderator Approval)
                </button>
              </div>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Full Name"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="College email (@spnrecararia.ac.in) or personal email"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  required
                  value={collegeIdNumber}
                  onChange={(e) => setCollegeIdNumber(e.target.value)}
                  placeholder={role === "STUDENT" ? "Roll No (e.g. 23CSE012)" : "Faculty ID"}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  required
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  placeholder="Department"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              {role === "STUDENT" ? (
                <input
                  type="number"
                  value={graduationYear}
                  onChange={(e) => setGraduationYear(e.target.value)}
                  placeholder="Graduation Year (e.g. 2027)"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              ) : (
                <input
                  type="text"
                  value={designation}
                  onChange={(e) => setDesignation(e.target.value)}
                  placeholder="Designation (e.g. Assistant Professor)"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              )}
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password (min 8 characters)"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <p className="text-xs text-slate-500">
                College email domains verify via OTP automatically; non-domain emails &amp; Teacher accounts verify email first and then await Moderator approval.
              </p>
              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-lg bg-indigo-600 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
              >
                {loading ? "Sending Verification Code..." : "Send Verification Code"}
              </button>
            </form>
          )}

          {mode === "otp" && (
            <form onSubmit={handleVerifyOtp} className="space-y-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                <MailCheck className="h-5 w-5 text-indigo-600" />
                Enter 6-Digit Email Code
              </div>
              <p className="text-xs text-slate-600">
                Sent to <span className="font-semibold">{otpEmail}</span>
              </p>
              {devPreviewCode && (
                <div className="rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-800">
                  Dev mode code preview: <span className="font-mono font-bold">{devPreviewCode}</span>
                </div>
              )}
              <input
                type="text"
                required
                maxLength={6}
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value)}
                placeholder="123456"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-center font-mono text-lg tracking-widest"
              />
              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-lg bg-emerald-600 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                {loading ? "Verifying..." : "Verify College Account"}
              </button>
              <button
                type="button"
                onClick={() => setMode("login")}
                className="w-full text-xs font-medium text-slate-500 hover:text-slate-800"
              >
                Back to Sign In
              </button>
            </form>
          )}

          <div className="mt-5 flex items-center justify-center gap-1.5 text-xs text-slate-400">
            <ShieldCheck className="h-3.5 w-3.5" />
            Protected private campus space
          </div>
        </div>
      </div>
    </div>
  );
}
