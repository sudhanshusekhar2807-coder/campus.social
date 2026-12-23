import { ShieldCheck, GraduationCap, BookOpenCheck } from "lucide-react";

export function RoleBadge({ role }: { role: "STUDENT" | "TEACHER" | "MODERATOR" | string }) {
  if (role === "MODERATOR") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-violet-100 px-2.5 py-0.5 text-xs font-semibold text-violet-800">
        <ShieldCheck className="h-3.5 w-3.5" />
        Moderator
      </span>
    );
  }
  if (role === "TEACHER") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
        <BookOpenCheck className="h-3.5 w-3.5" />
        Teacher
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-sky-100 px-2.5 py-0.5 text-xs font-semibold text-sky-800">
      <GraduationCap className="h-3.5 w-3.5" />
      Student
    </span>
  );
}
