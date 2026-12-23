"use client";

import { useState } from "react";
import {
  Rocket,
  HelpCircle,
  Users,
  Code2,
  Building2,
  ShieldAlert,
  UserCircle2,
  LogOut,
  ShieldCheck,
} from "lucide-react";
import type { SessionUser } from "@/lib/auth";
import { RoleBadge } from "./RoleBadge";
import { FeedTab } from "./FeedTab";
import { QaTab } from "./QaTab";
import { GroupsTab } from "./GroupsTab";
import { HackathonsTab } from "./HackathonsTab";
import { ClubsTab } from "./ClubsTab";
import { ModeratorTab } from "./ModeratorTab";

type TabId = "feed" | "qa" | "groups" | "hackathons" | "clubs" | "profile" | "moderator";

export function SocialWorkspace({ initialUser }: { initialUser: SessionUser }) {
  const [user, setUser] = useState<SessionUser>(initialUser);
  const [tab, setTab] = useState<TabId>("feed");

  // Report modal state
  const [reportTarget, setReportTarget] = useState<{
    targetType: string;
    targetId: string;
    label: string;
  } | null>(null);
  const [reportReason, setReportReason] = useState("Off-topic / Spam");
  const [reportDetails, setReportDetails] = useState("");
  const [toast, setToast] = useState("");

  // Profile editor state
  const [bio, setBio] = useState(user.bio || "");
  const [department, setDepartment] = useState(user.department || "");
  const [skillsInput, setSkillsInput] = useState((user.skills || []).join(", "));
  const [githubUrl, setGithubUrl] = useState(user.github_url || "");
  const [linkedinUrl, setLinkedinUrl] = useState(user.linkedin_url || "");

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.reload();
  }

  async function submitReport(e: React.FormEvent) {
    e.preventDefault();
    if (!reportTarget) return;
    const res = await fetch("/api/reports", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        targetType: reportTarget.targetType,
        targetId: reportTarget.targetId,
        reason: reportReason,
        details: reportDetails,
      }),
    });
    if (res.ok) {
      setReportTarget(null);
      setReportDetails("");
      setToast("Report submitted to campus Moderators.");
      setTimeout(() => setToast(""), 4000);
    }
  }

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/auth/me", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        bio,
        department,
        skills: skillsInput
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        githubUrl,
        linkedinUrl,
      }),
    });
    const data = await res.json();
    if (res.ok && data.user) {
      setUser(data.user);
      setToast("Profile updated.");
      setTimeout(() => setToast(""), 3000);
    }
  }

  const navItems: { id: TabId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: "feed", label: "Projects & Wins", icon: Rocket },
    { id: "qa", label: "Academic Q&A", icon: HelpCircle },
    { id: "groups", label: "Study Groups", icon: Users },
    { id: "hackathons", label: "Hackathon Teams", icon: Code2 },
    { id: "clubs", label: "College Clubs", icon: Building2 },
    { id: "profile", label: "My Profile", icon: UserCircle2 },
  ];
  if (user.role === "MODERATOR") {
    navItems.push({ id: "moderator", label: "Moderator Console", icon: ShieldAlert });
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white font-bold">
              CS
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-slate-900">CampusConnect Social</span>
                <span className="hidden items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 sm:inline-flex">
                  <ShieldCheck className="h-3 w-3" /> Verified Campus
                </span>
              </div>
              <p className="text-xs text-slate-500">Private College Community</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <div className="text-xs font-semibold text-slate-900">{user.full_name}</div>
              <div className="text-[11px] text-slate-500">{user.department || user.email}</div>
            </div>
            <RoleBadge role={user.role} />
            <button
              onClick={logout}
              title="Sign Out"
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-6 sm:px-6 lg:flex-row">
        <aside className="w-full shrink-0 lg:w-56">
          <nav className="flex gap-1 overflow-x-auto rounded-2xl border border-slate-200 bg-white p-2 shadow-sm lg:flex-col">
            {navItems.map((item) => (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className={`flex shrink-0 items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
                  tab === item.id
                    ? "bg-indigo-600 text-white shadow-sm"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <item.icon className="h-4 w-4" />
                {item.label}
              </button>
            ))}
          </nav>
        </aside>

        <main className="min-w-0 flex-1 space-y-4">
          {toast && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800">
              {toast}
            </div>
          )}

          {tab === "feed" && (
            <FeedTab
              user={user}
              onReport={(targetType, targetId, label) =>
                setReportTarget({ targetType, targetId, label })
              }
            />
          )}
          {tab === "qa" && (
            <QaTab
              user={user}
              onReport={(targetType, targetId, label) =>
                setReportTarget({ targetType, targetId, label })
              }
            />
          )}
          {tab === "groups" && (
            <GroupsTab
              user={user}
              onReport={(targetType, targetId, label) =>
                setReportTarget({ targetType, targetId, label })
              }
            />
          )}
          {tab === "hackathons" && (
            <HackathonsTab
              user={user}
              onReport={(targetType, targetId, label) =>
                setReportTarget({ targetType, targetId, label })
              }
            />
          )}
          {tab === "clubs" && (
            <ClubsTab
              user={user}
              onReport={(targetType, targetId, label) =>
                setReportTarget({ targetType, targetId, label })
              }
            />
          )}
          {tab === "moderator" && user.role === "MODERATOR" && <ModeratorTab />}
          {tab === "profile" && (
            <form onSubmit={saveProfile} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
                <div>
                  <h2 className="text-base font-bold text-slate-900">{user.full_name}</h2>
                  <p className="text-xs text-slate-500">
                    {user.email} • College ID: {user.college_id_number || "N/A"}
                  </p>
                </div>
                <RoleBadge role={user.role} />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Department</label>
                <input
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Bio</label>
                <textarea
                  rows={3}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Skills (comma-separated)
                </label>
                <input
                  value={skillsInput}
                  onChange={(e) => setSkillsInput(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">GitHub URL</label>
                  <input
                    value={githubUrl}
                    onChange={(e) => setGithubUrl(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">LinkedIn URL</label>
                  <input
                    value={linkedinUrl}
                    onChange={(e) => setLinkedinUrl(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                Save Profile
              </button>
            </form>
          )}
        </main>
      </div>

      {reportTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form onSubmit={submitReport} className="w-full max-w-md space-y-3 rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="text-sm font-bold text-slate-900">Report to Campus Moderator</h3>
            <p className="text-xs text-slate-500">Item: {reportTarget.label}</p>
            <select
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="Off-topic / Spam">Off-topic / Spam</option>
              <option value="Harassment or Disrespect">Harassment or Disrespect</option>
              <option value="Academic Dishonesty">Academic Dishonesty</option>
              <option value="Misinformation">Misinformation</option>
            </select>
            <textarea
              rows={3}
              value={reportDetails}
              onChange={(e) => setReportDetails(e.target.value)}
              placeholder="Optional context for the Moderator..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReportTarget(null)}
                className="rounded-lg border border-slate-200 px-3.5 py-1.5 text-xs font-semibold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-rose-600 px-3.5 py-1.5 text-xs font-semibold text-white"
              >
                Submit Report
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
