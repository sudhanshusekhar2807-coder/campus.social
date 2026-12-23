"use client";

import { useEffect, useState, useCallback } from "react";
import { Heart, MessageSquare, ExternalLink, Flag, Rocket, Trophy, Search } from "lucide-react";
import { RoleBadge } from "./RoleBadge";
import type { SessionUser } from "@/lib/auth";

interface Comment {
  id: string;
  body: string;
  created_at: string;
  author_name: string;
  author_role: string;
}

interface Post {
  id: string;
  type: "PROJECT" | "ACHIEVEMENT";
  title: string;
  body: string;
  department: string | null;
  tags: string[];
  github_url: string | null;
  demo_url: string | null;
  achievement_level: string | null;
  author_name: string;
  author_role: string;
  like_count: number;
  liked_by_me: boolean;
  comments: Comment[];
  created_at: string;
}

export function FeedTab({
  user,
  onReport,
}: {
  user: SessionUser;
  onReport: (targetType: string, targetId: string, label: string) => void;
}) {
  const [posts, setPosts] = useState<Post[]>([]);
  const [filterType, setFilterType] = useState<"" | "PROJECT" | "ACHIEVEMENT">("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);

  // Form
  const [type, setType] = useState<"PROJECT" | "ACHIEVEMENT">("PROJECT");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [tags, setTags] = useState("");
  const [githubUrl, setGithubUrl] = useState("");
  const [demoUrl, setDemoUrl] = useState("");
  const [achievementLevel, setAchievementLevel] = useState("");
  const [commentInputs, setCommentInputs] = useState<Record<string, string>>({});
  const [error, setError] = useState("");

  const loadPosts = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filterType) params.set("type", filterType);
      if (search.trim()) params.set("q", search.trim());
      const res = await fetch(`/api/posts?${params.toString()}`);
      const data = await res.json();
      if (res.ok) setPosts(data.posts || []);
    } finally {
      setLoading(false);
    }
  }, [filterType, search]);

  useEffect(() => {
    loadPosts();
  }, [loadPosts]);

  async function createPost(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const res = await fetch("/api/posts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type,
        title,
        body,
        tags,
        githubUrl,
        demoUrl,
        achievementLevel,
        department: user.department,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Could not publish post.");
      return;
    }
    setTitle("");
    setBody("");
    setTags("");
    setGithubUrl("");
    setDemoUrl("");
    setAchievementLevel("");
    setShowCreate(false);
    await loadPosts();
  }

  async function toggleLike(postId: string) {
    await fetch(`/api/posts/${postId}/like`, { method: "POST" });
    await loadPosts();
  }

  async function addComment(postId: string) {
    const text = (commentInputs[postId] || "").trim();
    if (!text) return;
    const res = await fetch(`/api/posts/${postId}/comments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ body: text }),
    });
    if (res.ok) {
      setCommentInputs((prev) => ({ ...prev, [postId]: "" }));
      await loadPosts();
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          {[
            { val: "", label: "All Feed" },
            { val: "PROJECT", label: "Projects" },
            { val: "ACHIEVEMENT", label: "Achievements" },
          ].map((item) => (
            <button
              key={item.label}
              onClick={() => setFilterType(item.val as "" | "PROJECT" | "ACHIEVEMENT")}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                filterType === item.val
                  ? "bg-indigo-600 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-56">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search tags or titles..."
              className="w-full rounded-lg border border-slate-200 py-1.5 pl-8 pr-3 text-sm outline-none focus:border-indigo-500"
            />
          </div>
          <button
            onClick={() => setShowCreate((v) => !v)}
            className="rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            {showCreate ? "Cancel" : "+ Share Post"}
          </button>
        </div>
      </div>

      {showCreate && (
        <form onSubmit={createPost} className="space-y-3 rounded-2xl border border-indigo-200 bg-white p-5 shadow-sm">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setType("PROJECT")}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                type === "PROJECT" ? "border-indigo-600 bg-indigo-50 text-indigo-700" : "border-slate-200 text-slate-600"
              }`}
            >
              <Rocket className="h-3.5 w-3.5" /> Project Showcase
            </button>
            <button
              type="button"
              onClick={() => setType("ACHIEVEMENT")}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                type === "ACHIEVEMENT"
                  ? "border-amber-500 bg-amber-50 text-amber-800"
                  : "border-slate-200 text-slate-600"
              }`}
            >
              <Trophy className="h-3.5 w-3.5" /> Achievement
            </button>
          </div>
          {error && <p className="text-xs text-rose-600">{error}</p>}
          <input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={type === "PROJECT" ? "Project title" : "Achievement headline"}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <textarea
            required
            rows={3}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Share what you built, learned, or achieved..."
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <div className="grid gap-2 sm:grid-cols-2">
            <input
              value={tags}
              onChange={(e) => setTags(e.target.value)}
              placeholder="Tags (comma-separated, e.g. React, ML, IoT)"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            {type === "PROJECT" ? (
              <input
                value={githubUrl}
                onChange={(e) => setGithubUrl(e.target.value)}
                placeholder="GitHub repo URL (optional)"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            ) : (
              <input
                value={achievementLevel}
                onChange={(e) => setAchievementLevel(e.target.value)}
                placeholder="Category (e.g. Hackathon Winner, Paper, Placement)"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            )}
          </div>
          {type === "PROJECT" && (
            <input
              value={demoUrl}
              onChange={(e) => setDemoUrl(e.target.value)}
              placeholder="Live demo URL (optional)"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          )}
          <div className="flex justify-end">
            <button
              type="submit"
              className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              Publish to Campus
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Loading campus feed...
        </div>
      ) : posts.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          No posts match your filter yet.
        </div>
      ) : (
        <div className="space-y-4">
          {posts.map((post) => (
            <article key={post.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-slate-900">{post.author_name}</span>
                  <RoleBadge role={post.author_role} />
                  {post.department && <span className="text-xs text-slate-500">• {post.department}</span>}
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      post.type === "PROJECT"
                        ? "bg-indigo-50 text-indigo-700"
                        : "bg-amber-50 text-amber-800"
                    }`}
                  >
                    {post.type === "PROJECT" ? <Rocket className="h-3 w-3" /> : <Trophy className="h-3 w-3" />}
                    {post.achievement_level || (post.type === "PROJECT" ? "Project" : "Achievement")}
                  </span>
                  <button
                    onClick={() => onReport("POST", post.id, post.title)}
                    title="Report to Moderator"
                    className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-rose-600"
                  >
                    <Flag className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <h3 className="text-base font-bold text-slate-900">{post.title}</h3>
              <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-slate-700">{post.body}</p>

              {post.tags?.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {post.tags.map((tag) => (
                    <span key={tag} className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                      #{tag}
                    </span>
                  ))}
                </div>
              )}

              {(post.github_url || post.demo_url) && (
                <div className="mt-3 flex flex-wrap gap-3 text-xs font-semibold text-indigo-600">
                  {post.github_url && (
                    <a
                      href={post.github_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 hover:underline"
                    >
                      GitHub Repo <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                  {post.demo_url && (
                    <a
                      href={post.demo_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 hover:underline"
                    >
                      Live Demo <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              )}

              <div className="mt-4 flex items-center gap-4 border-t border-slate-100 pt-3">
                <button
                  onClick={() => toggleLike(post.id)}
                  className={`inline-flex items-center gap-1.5 text-xs font-semibold transition ${
                    post.liked_by_me ? "text-rose-600" : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  <Heart className={`h-4 w-4 ${post.liked_by_me ? "fill-rose-600" : ""}`} />
                  {post.like_count}
                </button>
                <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                  <MessageSquare className="h-4 w-4" />
                  {post.comments?.length || 0} comments
                </span>
              </div>

              <div className="mt-3 space-y-2">
                {post.comments?.map((c) => (
                  <div key={c.id} className="rounded-lg bg-slate-50 px-3 py-2 text-xs">
                    <div className="mb-0.5 flex items-center gap-1.5 font-semibold text-slate-800">
                      <span>{c.author_name}</span>
                      <RoleBadge role={c.author_role} />
                    </div>
                    <p className="text-slate-700">{c.body}</p>
                  </div>
                ))}

                <div className="flex gap-2 pt-1">
                  <input
                    value={commentInputs[post.id] || ""}
                    onChange={(e) =>
                      setCommentInputs((prev) => ({ ...prev, [post.id]: e.target.value }))
                    }
                    placeholder="Write a constructive comment..."
                    className="flex-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs outline-none focus:border-indigo-500"
                  />
                  <button
                    onClick={() => addComment(post.id)}
                    className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                  >
                    Reply
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
