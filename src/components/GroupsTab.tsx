"use client";

import { useEffect, useState, useCallback } from "react";
import { Users, MapPin, Pin, Flag } from "lucide-react";
import { RoleBadge } from "./RoleBadge";
import type { SessionUser } from "@/lib/auth";

interface GroupMember {
  user_id: string;
  full_name: string;
  role: string;
  member_role: string;
  status: string;
}

interface GroupMessage {
  id: string;
  body: string;
  is_pinned: boolean;
  author_name: string;
  author_role: string;
  created_at: string;
}

interface StudyGroup {
  id: string;
  creator_id: string;
  name: string;
  subject_tag: string;
  description: string;
  join_policy: "OPEN" | "APPROVAL";
  max_members: number;
  meeting_location: string | null;
  creator_name: string;
  member_count: number;
  my_membership_status: string | null;
  my_member_role: string | null;
  members: GroupMember[];
  messages: GroupMessage[];
}

export function GroupsTab({
  user,
  onReport,
}: {
  user: SessionUser;
  onReport: (targetType: string, targetId: string, label: string) => void;
}) {
  const [groups, setGroups] = useState<StudyGroup[]>([]);
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState("");
  const [subjectTag, setSubjectTag] = useState("");
  const [description, setDescription] = useState("");
  const [joinPolicy, setJoinPolicy] = useState<"OPEN" | "APPROVAL">("OPEN");
  const [meetingLocation, setMeetingLocation] = useState("");
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [error, setError] = useState("");

  const loadGroups = useCallback(async () => {
    const res = await fetch("/api/groups");
    const data = await res.json();
    if (res.ok) setGroups(data.groups || []);
  }, []);

  useEffect(() => {
    loadGroups();
  }, [loadGroups]);

  async function createGroup(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const res = await fetch("/api/groups", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, subjectTag, description, joinPolicy, meetingLocation }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Could not create group.");
      return;
    }
    setName("");
    setSubjectTag("");
    setDescription("");
    setMeetingLocation("");
    setShowCreate(false);
    await loadGroups();
  }

  async function toggleMembership(groupId: string) {
    await fetch(`/api/groups/${groupId}/join`, { method: "POST", body: JSON.stringify({ action: "toggle" }) });
    await loadGroups();
  }

  async function reviewMember(groupId: string, userId: string, action: "approve" | "reject") {
    await fetch(`/api/groups/${groupId}/join`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, userId }),
    });
    await loadGroups();
  }

  async function postMessage(groupId: string) {
    const text = (drafts[groupId] || "").trim();
    if (!text) return;
    const res = await fetch(`/api/groups/${groupId}/messages`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ body: text }),
    });
    if (res.ok) {
      setDrafts((prev) => ({ ...prev, [groupId]: "" }));
      await loadGroups();
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div>
          <h2 className="text-base font-bold text-slate-900">Study Groups</h2>
          <p className="text-xs text-slate-500">
            Join exam prep circles, coding cohorts, and subject study rooms.
          </p>
        </div>
        <button
          onClick={() => setShowCreate((v) => !v)}
          className="rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
        >
          {showCreate ? "Cancel" : "+ Create Study Group"}
        </button>
      </div>

      {showCreate && (
        <form onSubmit={createGroup} className="space-y-3 rounded-2xl border border-indigo-200 bg-white p-5 shadow-sm">
          {error && <p className="text-xs text-rose-600">{error}</p>}
          <div className="grid gap-2 sm:grid-cols-2">
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Group name (e.g. Gate CSE Prep)"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              required
              value={subjectTag}
              onChange={(e) => setSubjectTag(e.target.value)}
              placeholder="Topic / Subject"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <textarea
            required
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Goals, weekly schedule, and syllabus focus..."
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <div className="grid gap-2 sm:grid-cols-2">
            <select
              value={joinPolicy}
              onChange={(e) => setJoinPolicy(e.target.value as "OPEN" | "APPROVAL")}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="OPEN">Open Join (any verified student/teacher)</option>
              <option value="APPROVAL">Owner Approval Required</option>
            </select>
            <input
              value={meetingLocation}
              onChange={(e) => setMeetingLocation(e.target.value)}
              placeholder="Location / link (e.g. Library Room 2 or Discord)"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              Create Group
            </button>
          </div>
        </form>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        {groups.map((g) => {
          const isOwner = g.creator_id === user.id || user.role === "MODERATOR";
          const isMember = g.my_membership_status === "ACTIVE";
          const pendingMembers = g.members?.filter((m) => m.status === "PENDING") || [];

          return (
            <div key={g.id} className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div>
                <div className="mb-2 flex items-start justify-between gap-2">
                  <div>
                    <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-xs font-semibold text-indigo-700">
                      {g.subject_tag}
                    </span>
                    <h3 className="mt-1.5 text-base font-bold text-slate-900">{g.name}</h3>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {g.my_member_role !== "OWNER" && (
                      <button
                        onClick={() => toggleMembership(g.id)}
                        className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                          isMember
                            ? "border border-slate-300 text-slate-700 hover:bg-slate-100"
                            : g.my_membership_status === "PENDING"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-indigo-600 text-white hover:bg-indigo-700"
                        }`}
                      >
                        {isMember
                          ? "Leave"
                          : g.my_membership_status === "PENDING"
                          ? "Pending Approval"
                          : g.join_policy === "APPROVAL"
                          ? "Request Join"
                          : "Join Group"}
                      </button>
                    )}
                    <button
                      onClick={() => onReport("STUDY_GROUP", g.id, g.name)}
                      className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-rose-600"
                    >
                      <Flag className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <p className="text-sm text-slate-700">{g.description}</p>

                <div className="mt-3 flex flex-wrap gap-3 text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1">
                    <Users className="h-3.5 w-3.5" /> {g.member_count}/{g.max_members} members
                  </span>
                  {g.meeting_location && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5" /> {g.meeting_location}
                    </span>
                  )}
                </div>

                {isOwner && pendingMembers.length > 0 && (
                  <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3">
                    <p className="mb-2 text-xs font-bold text-amber-900">Pending Join Requests</p>
                    <div className="space-y-1.5">
                      {pendingMembers.map((pm) => (
                        <div key={pm.user_id} className="flex items-center justify-between text-xs">
                          <span className="font-medium text-slate-800">{pm.full_name}</span>
                          <div className="flex gap-1.5">
                            <button
                              onClick={() => reviewMember(g.id, pm.user_id, "approve")}
                              className="rounded bg-emerald-600 px-2 py-0.5 font-semibold text-white"
                            >
                              Approve
                            </button>
                            <button
                              onClick={() => reviewMember(g.id, pm.user_id, "reject")}
                              className="rounded bg-rose-600 px-2 py-0.5 font-semibold text-white"
                            >
                              Decline
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="mt-4 space-y-2 border-t border-slate-100 pt-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Group Board</p>
                  <div className="max-h-44 space-y-1.5 overflow-y-auto">
                    {g.messages?.length === 0 ? (
                      <p className="text-xs text-slate-400">No group notes yet.</p>
                    ) : (
                      g.messages.map((m) => (
                        <div
                          key={m.id}
                          className={`rounded-lg px-3 py-2 text-xs ${
                            m.is_pinned ? "border border-indigo-200 bg-indigo-50/70" : "bg-slate-50"
                          }`}
                        >
                          <div className="mb-0.5 flex items-center gap-1.5 font-semibold text-slate-800">
                            {m.is_pinned && <Pin className="h-3 w-3 text-indigo-600" />}
                            <span>{m.author_name}</span>
                            <RoleBadge role={m.author_role} />
                          </div>
                          <p className="text-slate-700">{m.body}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>

              {(isMember || user.role === "MODERATOR") && (
                <div className="mt-3 flex gap-2">
                  <input
                    value={drafts[g.id] || ""}
                    onChange={(e) => setDrafts((prev) => ({ ...prev, [g.id]: e.target.value }))}
                    placeholder="Share notes, links, or meetup updates..."
                    className="flex-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs outline-none focus:border-indigo-500"
                  />
                  <button
                    onClick={() => postMessage(g.id)}
                    className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                  >
                    Send
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
