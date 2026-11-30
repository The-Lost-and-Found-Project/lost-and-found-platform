"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

type AdminNavItem = { href: string; label: string; description: string; exact?: boolean };

const adminNav: AdminNavItem[] = [
  { href: "/admin", label: "Command Center", description: "Today’s priorities", exact: true },
  { href: "/admin/calendar", label: "Calendar", description: "Master and personal schedules" },
  { href: "/admin/meetings", label: "Meetings", description: "Live and upcoming sessions" },
  { href: "/admin/prayer-review", label: "Visitor Prayer Review", description: "Public visitor submissions" },
  { href: "/admin/content", label: "Praise & Testimonies", description: "Community content review" },
  { href: "/admin/users", label: "People & Leadership", description: "Members and roles" },
  { href: "/admin/studies", label: "Studies & Discipleship", description: "Studies and gatherings" },
  { href: "/admin/ministries", label: "Ministry Operations", description: "Events and publishing" },
  { href: "/admin/notifications", label: "Communication", description: "Announcements" },
  { href: "/admin/analytics", label: "Reports", description: "Trends and outcomes" },
  { href: "/admin/feedback", label: "Feedback", description: "Member input" },
  { href: "/admin/live", label: "Live Operations", description: "Streaming control" },
];

const studyPilotNav: AdminNavItem = { href: "/studies/discovery-pilot", label: "James study pilot", description: "Discussion-first live study" };

export default function AdminSectionNav({
  isAdmin,
  canManageStudies,
  showStudyPilot,
}: {
  isAdmin: boolean;
  canManageStudies: boolean;
  showStudyPilot: boolean;
}) {
  const pathname = usePathname();
  const visibleNav = isAdmin
    ? showStudyPilot ? [...adminNav, studyPilotNav] : adminNav
    : canManageStudies
      ? [...adminNav.filter((item) => item.href === "/admin/studies"), ...(showStudyPilot ? [studyPilotNav] : [])]
      : [];

  if (visibleNav.length === 0) return null;

  return (
    <nav aria-label="Administration sections">
      <p className="px-3 text-[10px] font-black uppercase tracking-[0.18em] text-slate-400">
        {isAdmin ? "Admin workspace" : "Study workspace"}
      </p>
      <div className="mt-2 grid gap-1 sm:grid-cols-2 lg:grid-cols-1">
        {visibleNav.map((item) => {
          const active = item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`group rounded-xl border px-3 py-3 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${active ? "border-slate-950 bg-slate-950 text-white shadow-sm" : "border-transparent text-slate-700 hover:border-slate-200 hover:bg-white"}`}
            >
              <span className="block text-sm font-black">{item.label}</span>
              <span className={`mt-0.5 block text-xs ${active ? "text-slate-300" : "text-slate-400 group-hover:text-slate-600"}`}>{item.description}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
