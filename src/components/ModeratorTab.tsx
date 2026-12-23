"use client";

import { useEffect, useState, useCallback } from "react";
import { ShieldAlert, UserCheck, Building2, ScrollText } from "lucide-react";
import { RoleBadge } from "./RoleBadge";

interface PendingUser {
  id: string;
  email: string;
  full_name: string;
  role: string;
  verification_method: string;
  college_id_number: string | null;
  department: string | null;
  email_verified_at: string | null;
}

interface AllUser {
  id: string;
  email: string;
  full_name: string;
  role: string;
  verification_status: string;
  college_id_number: string | null;
  department: string | null;
  muted_until: string | null;
}

interface PendingClub {
  id: string;
  name: string;
  category: string;
  description: string;
  creator_name: string | null;
}

interface ReportItem {
  id: string;
  target_type: string;
  target_id: string;
  reason: string;
  details: string | null;
  status: string;
  reporter_name: string;
}

interface AuditLog {
  id: string;
  actor_name: string | null;
  action: string;
  target_type: string;
  note: string | null;
  created_at: string;
}

export function ModeratorTab() {
  const [pendingUsers, setPendingUsers] = useState<PendingUser[]>([]);
  const [allUsers, setAllUsers] = useState<AllUser[]>([]);
  const [pendingClubs, setPendingClubs] = useState<PendingClub[]>([]);
  const [reports, setReports] = useState<ReportItem[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [statusMsg, setStatusMsg] = useState("");

  const loadModeration = useCallback(async () => {
    const res = await fetch("/api/moderation");
    const data = await res.json();
    if (res.ok) {
      setPendingUsers(data.pendingUsers || []);
      setAllUsers(data.allUsers || []);
      setPendingClubs(data.pendingClubs || []);
      setReports(data.openReports || []);
      setAuditLogs(data.auditLogs || []);
    }
  }, []);

  useEffect(() => {
    loadModeration();
  }, [loadModeration]);

  async function act(payload: Record<string, string>) {
    const res = await fetch("/api/moderation", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      setStatusMsg(`Action "${payload.action}" applied.`);
      await loadModeration();
    }
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-violet-200 bg-violet-50/70 p-4">
        <h2 className="flex items-center gap-2 text-base font-bold text-violet-950">
          <ShieldAlert className="h-5 w-5 text-violet-700" />
          Whole-Community Moderator Console
        </h2>
        <p className="mt-0.5 text-xs text-violet-800">
          Verify college IDs &amp; Teacher accounts, approve official clubs, resolve reports, and govern campus safety.
        </p>
      </div>

      {statusMsg && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-medium text-emerald-800">
          {statusMsg}
        </div>
      )}

      {/* Pending College Verifications */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900">
          <UserCheck className="h-4 w-4 text-indigo-600" />
          Pending Account Verifications ({pendingUsers.length})
        </h3>
        {pendingUsers.length === 0 ? (
          <p className="text-xs text-slate-500">No pending verifications.</p>
        ) : (
          <div className="space-y-2.5">
            {pendingUsers.map((u) => (
              <div key={u.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3 text-xs">
                <div>
                  <div className="flex items-center gap-2 font-bold text-slate-900">
                    <span>{u.full_name}</span>
                    <RoleBadge role={u.role} />
                  </div>
                  <p className="text-slate-600">
                    {u.email} • ID: <span className="font-mono">{u.college_id_number || "N/A"}</span> •{" "}
                    {u.department || "No dept"} • Email {u.email_verified_at ? "Confirmed" : "Unconfirmed"}
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => act({ kind: "USER", targetId: u.id, action: "APPROVE", note: "College ID verified" })}
                    className="rounded-lg bg-emerald-600 px-3 py-1.5 font-semibold text-white hover:bg-emerald-700"
                  >
                    Approve
                  </button>
                  <button
                    onClick={() => act({ kind: "USER", targetId: u.id, action: "REJECT", note: "Invalid college credentials" })}
                    className="rounded-lg bg-rose-600 px-3 py-1.5 font-semibold text-white hover:bg-rose-700"
                  >
                    Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Pending Club Approvals */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900">
          <Building2 className="h-4 w-4 text-indigo-600" />
          Pending Club Proposals ({pendingClubs.length})
        </h3>
        {pendingClubs.length === 0 ? (
          <p className="text-xs text-slate-500">No pending club requests.</p>
        ) : (
          <div className="space-y-2.5">
            {pendingClubs.map((c) => (
              <div key={c.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3 text-xs">
                <div>
                  <p className="font-bold text-slate-900">
                    {c.name} ({c.category})
                  </p>
                  <p className="text-slate-600">
                    {c.description} — Proposed by {c.creator_name}
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => act({ kind: "CLUB", targetId: c.id, action: "APPROVE", note: "Club approved" })}
                    className="rounded-lg bg-emerald-600 px-3 py-1.5 font-semibold text-white"
                  >
                    Approve Club
                  </button>
                  <button
                    onClick={() => act({ kind: "CLUB", targetId: c.id, action: "DELETE", note: "Club declined" })}
                    className="rounded-lg bg-rose-600 px-3 py-1.5 font-semibold text-white"
                  >
                    Decline
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Reports Queue */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h3 className="mb-3 text-sm font-bold text-slate-900">Community Reports ({reports.length})</h3>
        {reports.length === 0 ? (
          <p className="text-xs text-slate-500">No reports filed.</p>
        ) : (
          <div className="space-y-2.5">
            {reports.map((r) => (
              <div key={r.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3 text-xs">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-slate-100 px-2 py-0.5 font-mono font-semibold text-slate-700">
                      {r.target_type}
                    </span>
                    <span className="font-bold text-slate-900">{r.reason}</span>
                    <span className="rounded-full bg-amber-100 px-2 py-0.5 font-semibold text-amber-800">
                      {r.status}
                    </span>
                  </div>
                  <p className="mt-1 text-slate-600">
                    Reported by {r.reporter_name} {r.details ? `— "${r.details}"` : ""}
                  </p>
                </div>
                {r.status === "OPEN" && (
                  <div className="flex gap-2">
                    <button
                      onClick={() =>
                        act({
                          kind: "REPORT",
                          targetId: r.id,
                          targetType: r.target_type,
                          contentId: r.target_id,
                          action: "HIDE_CONTENT",
                          note: "Hidden by moderator",
                        })
                      }
                      className="rounded-lg bg-rose-600 px-3 py-1.5 font-semibold text-white"
                    >
                      Hide Content
                    </button>
                    <button
                      onClick={() =>
                        act({
                          kind: "REPORT",
                          targetId: r.id,
                          action: "DISMISS",
                          note: "No policy violation found",
                        })
                      }
                      className="rounded-lg border border-slate-300 px-3 py-1.5 font-semibold text-slate-700"
                    >
                      Dismiss
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Member Directory & Governance */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h3 className="mb-3 text-sm font-bold text-slate-900">Member Governance</h3>
        <div className="space-y-2">
          {allUsers.map((u) => (
            <div key={u.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 text-xs">
              <div>
                <div className="flex items-center gap-2 font-semibold text-slate-900">
                  <span>{u.full_name}</span>
                  <RoleBadge role={u.role} />
                  <span className="rounded bg-white px-2 py-0.5 text-[11px] font-medium text-slate-600">
                    {u.verification_status}
                  </span>
                </div>
                <p className="text-slate-500">{u.email}</p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {u.verification_status === "VERIFIED" && u.role !== "MODERATOR" && (
                  <>
                    <button
                      onClick={() => act({ kind: "USER", targetId: u.id, action: "MUTE_24H", note: "24h cooldown" })}
                      className="rounded border border-amber-300 bg-amber-50 px-2.5 py-1 font-semibold text-amber-800"
                    >
                      Mute 24h
                    </button>
                    <button
                      onClick={() => act({ kind: "USER", targetId: u.id, action: "SUSPEND", note: "Suspended by moderator" })}
                      className="rounded border border-rose-300 bg-rose-50 px-2.5 py-1 font-semibold text-rose-700"
                    >
                      Suspend
                    </button>
                    <button
                      onClick={() => act({ kind: "USER", targetId: u.id, action: "PROMOTE_MODERATOR", note: "Promoted to moderator" })}
                      className="rounded border border-violet-300 bg-violet-50 px-2.5 py-1 font-semibold text-violet-800"
                    >
                      Make Moderator
                    </button>
                  </>
                )}
                {u.verification_status === "SUSPENDED" && (
                  <button
                    onClick={() => act({ kind: "USER", targetId: u.id, action: "UNSUSPEND", note: "Reinstated" })}
                    className="rounded bg-emerald-600 px-2.5 py-1 font-semibold text-white"
                  >
                    Reinstate
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Audit Log */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900">
          <ScrollText className="h-4 w-4 text-slate-600" /> Recent Moderation Audit Log
        </h3>
        <div className="space-y-1.5 text-xs text-slate-600">
          {auditLogs.map((log) => (
            <div key={log.id} className="flex flex-wrap justify-between gap-2 border-b border-slate-100 pb-1.5">
              <span>
                <strong>{log.actor_name || "Moderator"}</strong> performed <code>{log.action}</code> on{" "}
                {log.target_type} {log.note ? `(${log.note})` : ""}
              </span>
              <span className="text-slate-400">{new Date(log.created_at).toLocaleString()}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
