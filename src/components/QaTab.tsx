"use client";

import { useEffect, useState, useCallback } from "react";
import { CheckCircle2, Award, ThumbsUp, ThumbsDown, Search, Flag } from "lucide-react";
import { RoleBadge } from "./RoleBadge";
import type { SessionUser } from "@/lib/auth";

interface Answer {
  id: string;
  body: string;
  faculty_endorsed: boolean;
  author_name: string;
  author_role: string;
  score: number;
  my_vote: number;
}

interface Question {
  id: string;
  author_id: string;
  subject_tag: string;
  course_code: string | null;
  title: string;
  body: string;
  accepted_answer_id: string | null;
  status: string;
  author_name: string;
  author_role: string;
  answers: Answer[];
}

export function QaTab({
  user,
  onReport,
}: {
  user: SessionUser;
  onReport: (targetType: string, targetId: string, label: string) => void;
}) {
  const [questions, setQuestions] = useState<Question[]>([]);
  const [search, setSearch] = useState("");
  const [showAsk, setShowAsk] = useState(false);
  const [subjectTag, setSubjectTag] = useState("");
  const [courseCode, setCourseCode] = useState("");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [answerDrafts, setAnswerDrafts] = useState<Record<string, string>>({});
  const [error, setError] = useState("");

  const loadQuestions = useCallback(async () => {
    const params = new URLSearchParams();
    if (search.trim()) params.set("q", search.trim());
    const res = await fetch(`/api/questions?${params.toString()}`);
    const data = await res.json();
    if (res.ok) setQuestions(data.questions || []);
  }, [search]);

  useEffect(() => {
    loadQuestions();
  }, [loadQuestions]);

  async function askQuestion(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const res = await fetch("/api/questions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ subjectTag, courseCode, title, body }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Could not post question.");
      return;
    }
    setSubjectTag("");
    setCourseCode("");
    setTitle("");
    setBody("");
    setShowAsk(false);
    await loadQuestions();
  }

  async function postAnswer(questionId: string) {
    const text = (answerDrafts[questionId] || "").trim();
    if (!text) return;
    const res = await fetch(`/api/questions/${questionId}/answers`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ body: text }),
    });
    if (res.ok) {
      setAnswerDrafts((prev) => ({ ...prev, [questionId]: "" }));
      await loadQuestions();
    }
  }

  async function voteAnswer(answerId: string, value: 1 | -1) {
    await fetch(`/api/answers/${answerId}/vote`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ value }),
    });
    await loadQuestions();
  }

  async function acceptAnswer(questionId: string, answerId: string) {
    await fetch(`/api/questions/${questionId}/accept`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ answerId }),
    });
    await loadQuestions();
  }

  async function endorseAnswer(answerId: string) {
    await fetch(`/api/answers/${answerId}/endorse`, { method: "POST" });
    await loadQuestions();
  }

  const canEndorse = user.role === "TEACHER" || user.role === "MODERATOR";

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-bold text-slate-900">Academic Q&amp;A</h2>
          <p className="text-xs text-slate-500">
            Ask subject doubts, earn upvotes, and get verified Faculty Endorsed explanations.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-56">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search subject or topic..."
              className="w-full rounded-lg border border-slate-200 py-1.5 pl-8 pr-3 text-sm outline-none focus:border-indigo-500"
            />
          </div>
          <button
            onClick={() => setShowAsk((v) => !v)}
            className="rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            {showAsk ? "Cancel" : "+ Ask Question"}
          </button>
        </div>
      </div>

      {showAsk && (
        <form onSubmit={askQuestion} className="space-y-3 rounded-2xl border border-indigo-200 bg-white p-5 shadow-sm">
          {error && <p className="text-xs text-rose-600">{error}</p>}
          <div className="grid gap-2 sm:grid-cols-2">
            <input
              required
              value={subjectTag}
              onChange={(e) => setSubjectTag(e.target.value)}
              placeholder="Subject (e.g. DBMS, OS, DSA)"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              value={courseCode}
              onChange={(e) => setCourseCode(e.target.value)}
              placeholder="Course code (optional, e.g. CS-501)"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Clear academic question title"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <textarea
            required
            rows={3}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Explain what you've already tried or where you're stuck..."
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <div className="flex justify-end">
            <button
              type="submit"
              className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              Post Question
            </button>
          </div>
        </form>
      )}

      <div className="space-y-4">
        {questions.map((q) => {
          const canAccept = q.author_id === user.id || canEndorse;
          return (
            <div key={q.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-md bg-indigo-50 px-2.5 py-0.5 text-xs font-bold text-indigo-700">
                    {q.subject_tag}
                  </span>
                  {q.course_code && (
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs text-slate-600">
                      {q.course_code}
                    </span>
                  )}
                  <span className="text-xs font-medium text-slate-600">by {q.author_name}</span>
                  <RoleBadge role={q.author_role} />
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      q.status === "RESOLVED"
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    {q.status === "RESOLVED" ? "Resolved" : "Open"}
                  </span>
                  <button
                    onClick={() => onReport("QUESTION", q.id, q.title)}
                    className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-rose-600"
                  >
                    <Flag className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <h3 className="text-base font-bold text-slate-900">{q.title}</h3>
              <p className="mt-1.5 whitespace-pre-line text-sm text-slate-700">{q.body}</p>

              <div className="mt-4 space-y-2.5 border-t border-slate-100 pt-3">
                {q.answers?.map((ans) => {
                  const isAccepted = q.accepted_answer_id === ans.id;
                  return (
                    <div
                      key={ans.id}
                      className={`rounded-xl border p-3.5 text-sm ${
                        ans.faculty_endorsed
                          ? "border-emerald-300 bg-emerald-50/50"
                          : isAccepted
                          ? "border-indigo-300 bg-indigo-50/40"
                          : "border-slate-200 bg-slate-50"
                      }`}
                    >
                      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-bold text-slate-900">{ans.author_name}</span>
                          <RoleBadge role={ans.author_role} />
                          {ans.faculty_endorsed && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2 py-0.5 text-[11px] font-semibold text-white">
                              <Award className="h-3 w-3" /> Faculty Endorsed
                            </span>
                          )}
                          {isAccepted && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-indigo-600 px-2 py-0.5 text-[11px] font-semibold text-white">
                              <CheckCircle2 className="h-3 w-3" /> Accepted
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => voteAnswer(ans.id, 1)}
                            className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-xs ${
                              ans.my_vote === 1 ? "bg-indigo-100 text-indigo-700 font-bold" : "text-slate-500 hover:bg-slate-200"
                            }`}
                          >
                            <ThumbsUp className="h-3.5 w-3.5" /> {ans.score}
                          </button>
                          <button
                            onClick={() => voteAnswer(ans.id, -1)}
                            className={`rounded px-1.5 py-0.5 text-xs ${
                              ans.my_vote === -1 ? "bg-rose-100 text-rose-700" : "text-slate-500 hover:bg-slate-200"
                            }`}
                          >
                            <ThumbsDown className="h-3.5 w-3.5" />
                          </button>
                          {canAccept && !isAccepted && (
                            <button
                              onClick={() => acceptAnswer(q.id, ans.id)}
                              className="rounded border border-indigo-200 bg-white px-2 py-0.5 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-50"
                            >
                              Mark Accepted
                            </button>
                          )}
                          {canEndorse && (
                            <button
                              onClick={() => endorseAnswer(ans.id)}
                              className="rounded border border-emerald-300 bg-white px-2 py-0.5 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-50"
                            >
                              {ans.faculty_endorsed ? "Unendorse" : "Endorse"}
                            </button>
                          )}
                        </div>
                      </div>
                      <p className="whitespace-pre-line text-slate-800">{ans.body}</p>
                    </div>
                  );
                })}

                <div className="flex gap-2 pt-1">
                  <input
                    value={answerDrafts[q.id] || ""}
                    onChange={(e) => setAnswerDrafts((prev) => ({ ...prev, [q.id]: e.target.value }))}
                    placeholder="Write a clear explanation or solution..."
                    className="flex-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs outline-none focus:border-indigo-500"
                  />
                  <button
                    onClick={() => postAnswer(q.id)}
                    className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                  >
                    Answer
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
