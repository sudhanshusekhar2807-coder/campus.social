"use client";

import { useEffect, useState, useCallback } from "react";
import { Code2, Calendar, Flag } from "lucide-react";
import { RoleBadge } from "./RoleBadge";
import type { SessionUser } from "@/lib/auth";

interface HackathonApplication {
  id: string;
  applicant_name: string;
  applicant_department: string | null;
  role_applied: string;
  portfolio_url: string | null;
  pitch: string;
  status: "PENDING" | "ACCEPTED" | "REJECTED";
}

interface HackathonTeam {
  id: string;
  owner_id: string;
  hackathon_name: string;
  project_idea: string;
  mode: string;
  needed_roles: string[];
  needed_skills: string[];
  total_slots: number;
  open_slots: number;
  deadline: string | null;
  status: string;
  owner_name: string;
  owner_department: string | null;
  owner_role: string;
  my_application_status: string | null;
  applications: HackathonApplication[];
}

export function HackathonsTab({
  user,
  onReport,
}: {
  user: SessionUser;
  onReport: (targetType: string, targetId: string, label: string) => void;
}) {
  const [teams, setTeams] = useState<HackathonTeam[]>([]);
  const [showCreate, setShowCreate] = useState(false);
  const [applyingTeamId, setApplyingTeamId] = useState<string | null>(null);

  // Create team form
  const [hackathonName, setHackathonName] = useState("");
  const [projectIdea, setProjectIdea] = useState("");
  const [mode, setMode] = useState("HYBRID");
  const [neededRoles, setNeededRoles] = useState("");
  const [neededSkills, setNeededSkills] = useState("");
  const [totalSlots, setTotalSlots] = useState("4");
  const [openSlots, setOpenSlots] = useState("2");
  const [deadline, setDeadline] = useState("");

  // Apply form
  const [roleApplied, setRoleApplied] = useState("");
  const [portfolioUrl, setPortfolioUrl] = useState("");
  const [pitch, setPitch] = useState("");
  const [error, setError] = useState("");

  const loadTeams = useCallback(async () => {
    const res = await fetch("/api/hackathons");
    const data = await res.json();
    if (res.ok) setTeams(data.teams || []);
  }, []);

  useEffect(() => {
    loadTeams();
  }, [loadTeams]);

  async function createTeam(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const res = await fetch("/api/hackathons", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        hackathonName,
        projectIdea,
        mode,
        neededRoles,
        neededSkills,
        totalSlots: Number(totalSlots),
        openSlots: Number(openSlots),
        deadline,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Failed to post team.");
      return;
    }
    setHackathonName("");
    setProjectIdea("");
    setNeededRoles("");
    setNeededSkills("");
    setShowCreate(false);
    await loadTeams();
  }

  async function submitApplication(e: React.FormEvent, teamId: string) {
    e.preventDefault();
    setError("");
    const res = await fetch(`/api/hackathons/${teamId}/apply`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ roleApplied, portfolioUrl, pitch }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Could not submit application.");
      return;
    }
    setApplyingTeamId(null);
    setRoleApplied("");
    setPortfolioUrl("");
    setPitch("");
    await loadTeams();
  }

  async function decideApplication(teamId: string, appId: string, status: "ACCEPTED" | "REJECTED") {
    await fetch(`/api/hackathons/${teamId}/applications/${appId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    await loadTeams();
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div>
          <h2 className="text-base font-bold text-slate-900">Hackathon Teammate Finder</h2>
          <p className="text-xs text-slate-500">
            Find designers, backend engineers, ML builders, and presenters across departments.
          </p>
        </div>
        <button
          onClick={() => setShowCreate((v) => !v)}
          className="rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
        >
          {showCreate ? "Cancel" : "+ Recruit Teammates"}
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700">
          {error}
        </div>
      )}

      {showCreate && (
        <form onSubmit={createTeam} className="space-y-3 rounded-2xl border border-indigo-200 bg-white p-5 shadow-sm">
          <div className="grid gap-2 sm:grid-cols-2">
            <input
              required
              value={hackathonName}
              onChange={(e) => setHackathonName(e.target.value)}
              placeholder="Hackathon name (e.g. SIH 2027)"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <select
              value={mode}
              onChange={(e) => setMode(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="HYBRID">Hybrid</option>
              <option value="ONLINE">Online</option>
              <option value="OFFLINE">Offline / On-Campus</option>
            </select>
          </div>
          <textarea
            required
            rows={2}
            value={projectIdea}
            onChange={(e) => setProjectIdea(e.target.value)}
            placeholder="Pitch your project idea or problem statement..."
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <div className="grid gap-2 sm:grid-cols-2">
            <input
              required
              value={neededRoles}
              onChange={(e) => setNeededRoles(e.target.value)}
              placeholder="Roles needed (e.g. Frontend, UI/UX, ML)"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              value={neededSkills}
              onChange={(e) => setNeededSkills(e.target.value)}
              placeholder="Skills (e.g. React, Python, Figma)"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="grid gap-2 sm:grid-cols-3">
            <input
              type="number"
              min={2}
              max={10}
              value={totalSlots}
              onChange={(e) => setTotalSlots(e.target.value)}
              placeholder="Team size"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="number"
              min={1}
              max={9}
              value={openSlots}
              onChange={(e) => setOpenSlots(e.target.value)}
              placeholder="Open slots"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="date"
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              Post Team Listing
            </button>
          </div>
        </form>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        {teams.map((t) => {
          const isOwner = t.owner_id === user.id || user.role === "MODERATOR";
          return (
            <div key={t.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="mb-2 flex items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-md bg-violet-50 px-2 py-0.5 text-xs font-bold text-violet-700">
                      <Code2 className="h-3.5 w-3.5" /> {t.hackathon_name}
                    </span>
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                      {t.mode}
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-center gap-2 text-xs text-slate-600">
                    <span>Lead: {t.owner_name}</span>
                    <RoleBadge role={t.owner_role} />
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      t.status === "OPEN" && t.open_slots > 0
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-slate-200 text-slate-700"
                    }`}
                  >
                    {t.open_slots} / {t.total_slots} slots open
                  </span>
                  <button
                    onClick={() => onReport("HACKATHON_TEAM", t.id, t.hackathon_name)}
                    className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-rose-600"
                  >
                    <Flag className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <p className="mt-2 text-sm text-slate-800">{t.project_idea}</p>

              <div className="mt-3 flex flex-wrap gap-1.5">
                {t.needed_roles?.map((r) => (
                  <span key={r} className="rounded-md bg-indigo-50 px-2 py-0.5 text-xs font-semibold text-indigo-700">
                    Need: {r}
                  </span>
                ))}
                {t.needed_skills?.map((s) => (
                  <span key={s} className="rounded-md bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
                    {s}
                  </span>
                ))}
              </div>

              {t.deadline && (
                <div className="mt-2 inline-flex items-center gap-1 text-xs text-slate-500">
                  <Calendar className="h-3.5 w-3.5" /> Deadline: {new Date(t.deadline).toLocaleDateString()}
                </div>
              )}

              {t.owner_id !== user.id && t.status === "OPEN" && t.open_slots > 0 && (
                <div className="mt-4 border-t border-slate-100 pt-3">
                  {t.my_application_status ? (
                    <span className="inline-block rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700">
                      Your Application: {t.my_application_status}
                    </span>
                  ) : applyingTeamId === t.id ? (
                    <form onSubmit={(e) => submitApplication(e, t.id)} className="space-y-2">
                      <input
                        required
                        value={roleApplied}
                        onChange={(e) => setRoleApplied(e.target.value)}
                        placeholder="Role you're applying for"
                        className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                      />
                      <input
                        value={portfolioUrl}
                        onChange={(e) => setPortfolioUrl(e.target.value)}
                        placeholder="GitHub / portfolio URL (optional)"
                        className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                      />
                      <textarea
                        required
                        rows={2}
                        value={pitch}
                        onChange={(e) => setPitch(e.target.value)}
                        placeholder="Short pitch about your experience..."
                        className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                      />
                      <div className="flex gap-2">
                        <button type="submit" className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white">
                          Send Application
                        </button>
                        <button
                          type="button"
                          onClick={() => setApplyingTeamId(null)}
                          className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-600"
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  ) : (
                    <button
                      onClick={() => setApplyingTeamId(t.id)}
                      className="rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                    >
                      Apply to Join Team
                    </button>
                  )}
                </div>
              )}

              {isOwner && t.applications?.length > 0 && (
                <div className="mt-4 space-y-2 border-t border-slate-100 pt-3">
                  <p className="text-xs font-bold text-slate-700">Applications ({t.applications.length})</p>
                  {t.applications.map((app) => (
                    <div key={app.id} className="rounded-lg bg-slate-50 p-2.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-900">
                          {app.applicant_name} • {app.role_applied}
                        </span>
                        <span className="font-semibold text-slate-600">{app.status}</span>
                      </div>
                      <p className="mt-1 text-slate-700">{app.pitch}</p>
                      {app.status === "PENDING" && (
                        <div className="mt-2 flex gap-2">
                          <button
                            onClick={() => decideApplication(t.id, app.id, "ACCEPTED")}
                            className="rounded bg-emerald-600 px-2.5 py-1 font-semibold text-white"
                          >
                            Accept
                          </button>
                          <button
                            onClick={() => decideApplication(t.id, app.id, "REJECTED")}
                            className="rounded bg-rose-600 px-2.5 py-1 font-semibold text-white"
                          >
                            Decline
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
