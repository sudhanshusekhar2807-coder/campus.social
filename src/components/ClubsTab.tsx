"use client";

import { useEffect, useState, useCallback } from "react";
import { Building2, Users, Calendar, MapPin, Bell, Flag } from "lucide-react";
import type { SessionUser } from "@/lib/auth";

interface ClubPost {
  id: string;
  title: string;
  body: string;
  event_date: string | null;
  event_location: string | null;
  author_name: string;
  created_at: string;
}

interface Club {
  id: string;
  slug: string;
  name: string;
  category: string;
  description: string;
  faculty_advisor: string | null;
  lead_user_id: string | null;
  lead_name: string | null;
  approved: boolean;
  follower_count: number;
  is_following: boolean;
  posts: ClubPost[];
}

export function ClubsTab({
  user,
  onReport,
}: {
  user: SessionUser;
  onReport: (targetType: string, targetId: string, label: string) => void;
}) {
  const [clubs, setClubs] = useState<Club[]>([]);
  const [showRequest, setShowRequest] = useState(false);
  const [name, setName] = useState("");
  const [category, setCategory] = useState("Technical");
  const [description, setDescription] = useState("");
  const [facultyAdvisor, setFacultyAdvisor] = useState("");
  const [postingClubId, setPostingClubId] = useState<string | null>(null);
  const [postTitle, setPostTitle] = useState("");
  const [postBody, setPostBody] = useState("");
  const [eventLocation, setEventLocation] = useState("");
  const [feedback, setFeedback] = useState("");

  const loadClubs = useCallback(async () => {
    const res = await fetch("/api/clubs");
    const data = await res.json();
    if (res.ok) setClubs(data.clubs || []);
  }, []);

  useEffect(() => {
    loadClubs();
  }, [loadClubs]);

  async function submitClub(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/clubs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, category, description, facultyAdvisor }),
    });
    const data = await res.json();
    if (res.ok) {
      setFeedback(data.message);
      setName("");
      setDescription("");
      setFacultyAdvisor("");
      setShowRequest(false);
      await loadClubs();
    }
  }

  async function toggleFollow(clubId: string) {
    await fetch(`/api/clubs/${clubId}/follow`, { method: "POST" });
    await loadClubs();
  }

  async function publishClubPost(e: React.FormEvent, clubId: string) {
    e.preventDefault();
    const res = await fetch(`/api/clubs/${clubId}/posts`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: postTitle, body: postBody, eventLocation }),
    });
    if (res.ok) {
      setPostingClubId(null);
      setPostTitle("");
      setPostBody("");
      setEventLocation("");
      await loadClubs();
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div>
          <h2 className="text-base font-bold text-slate-900">College Clubs &amp; Societies</h2>
          <p className="text-xs text-slate-500">
            Follow official campus clubs for announcements, workshops, and upcoming events.
          </p>
        </div>
        <button
          onClick={() => setShowRequest((v) => !v)}
          className="rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
        >
          {showRequest ? "Cancel" : user.role === "MODERATOR" ? "+ Create Club" : "+ Propose Club"}
        </button>
      </div>

      {feedback && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-800">
          {feedback}
        </div>
      )}

      {showRequest && (
        <form onSubmit={submitClub} className="space-y-3 rounded-2xl border border-indigo-200 bg-white p-5 shadow-sm">
          <div className="grid gap-2 sm:grid-cols-2">
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Club name"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="Technical">Technical</option>
              <option value="Hardware">Hardware &amp; Robotics</option>
              <option value="Innovation">Innovation &amp; E-Cell</option>
              <option value="Cultural">Cultural &amp; Literary</option>
              <option value="Sports">Sports</option>
            </select>
          </div>
          <textarea
            required
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Club mission, activities, and regular meetups..."
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            value={facultyAdvisor}
            onChange={(e) => setFacultyAdvisor(e.target.value)}
            placeholder="Faculty advisor name (optional)"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <div className="flex justify-end">
            <button type="submit" className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white">
              {user.role === "MODERATOR" ? "Publish Club" : "Submit for Moderator Approval"}
            </button>
          </div>
        </form>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        {clubs.map((c) => {
          const canPost =
            c.approved &&
            (c.lead_user_id === user.id || user.role === "TEACHER" || user.role === "MODERATOR");

          return (
            <div key={c.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="mb-2 flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-md bg-indigo-50 px-2 py-0.5 text-xs font-semibold text-indigo-700">
                      <Building2 className="h-3 w-3" /> {c.category}
                    </span>
                    {!c.approved && (
                      <span className="rounded-md bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">
                        Pending Moderator Approval
                      </span>
                    )}
                  </div>
                  <h3 className="mt-1.5 text-base font-bold text-slate-900">{c.name}</h3>
                </div>
                <button
                  onClick={() => toggleFollow(c.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    c.is_following
                      ? "border border-indigo-200 bg-indigo-50 text-indigo-700"
                      : "bg-slate-900 text-white hover:bg-slate-800"
                  }`}
                >
                  <Bell className="h-3.5 w-3.5" />
                  {c.is_following ? "Following" : "Follow"}
                </button>
              </div>

              <p className="text-sm text-slate-700">{c.description}</p>

              <div className="mt-3 flex flex-wrap gap-3 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1">
                  <Users className="h-3.5 w-3.5" /> {c.follower_count} followers
                </span>
                {c.lead_name && <span>Lead: {c.lead_name}</span>}
                {c.faculty_advisor && <span>Advisor: {c.faculty_advisor}</span>}
              </div>

              {canPost && (
                <div className="mt-3">
                  {postingClubId === c.id ? (
                    <form
                      onSubmit={(e) => publishClubPost(e, c.id)}
                      className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3"
                    >
                      <input
                        required
                        value={postTitle}
                        onChange={(e) => setPostTitle(e.target.value)}
                        placeholder="Announcement or event title"
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                      />
                      <textarea
                        required
                        rows={2}
                        value={postBody}
                        onChange={(e) => setPostBody(e.target.value)}
                        placeholder="Details..."
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                      />
                      <input
                        value={eventLocation}
                        onChange={(e) => setEventLocation(e.target.value)}
                        placeholder="Venue / Link (optional)"
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                      />
                      <div className="flex gap-2">
                        <button type="submit" className="rounded bg-indigo-600 px-3 py-1 text-xs font-semibold text-white">
                          Publish
                        </button>
                        <button
                          type="button"
                          onClick={() => setPostingClubId(null)}
                          className="rounded border border-slate-300 bg-white px-3 py-1 text-xs text-slate-600"
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  ) : (
                    <button
                      onClick={() => setPostingClubId(c.id)}
                      className="text-xs font-semibold text-indigo-600 hover:underline"
                    >
                      + Post Club Announcement
                    </button>
                  )}
                </div>
              )}

              <div className="mt-4 space-y-2 border-t border-slate-100 pt-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Club Updates &amp; Events
                </p>
                {c.posts?.length === 0 ? (
                  <p className="text-xs text-slate-400">No announcements yet.</p>
                ) : (
                  c.posts.map((p) => (
                    <div key={p.id} className="rounded-xl bg-slate-50 p-3 text-xs">
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-bold text-slate-900">{p.title}</span>
                        <button
                          onClick={() => onReport("CLUB_POST", p.id, p.title)}
                          className="text-slate-400 hover:text-rose-600"
                        >
                          <Flag className="h-3 w-3" />
                        </button>
                      </div>
                      <p className="mt-1 text-slate-700">{p.body}</p>
                      {(p.event_date || p.event_location) && (
                        <div className="mt-1.5 flex flex-wrap gap-3 text-[11px] text-slate-500">
                          {p.event_date && (
                            <span className="inline-flex items-center gap-1">
                              <Calendar className="h-3 w-3" /> {new Date(p.event_date).toLocaleDateString()}
                            </span>
                          )}
                          {p.event_location && (
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="h-3 w-3" /> {p.event_location}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
