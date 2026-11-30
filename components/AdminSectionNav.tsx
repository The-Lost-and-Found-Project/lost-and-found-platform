"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

type AdminNavItem = { href: string; label: string; description: string; exact?: boolean };
type AdminNavGroup = { title: string; items: AdminNavItem[] };

const adminGroups: AdminNavGroup[] = [
  { title: "Start here", items: [
    { href: "/admin", label: "Command Center", description: "Today’s priorities", exact: true },
  ] },
  { title: "Schedule & live", items: [
    { href: "/admin/calendar", label: "Calendar", description: "Master and personal schedules" },
    { href: "/admin/meetings", label: "Meetings", description: "Live and upcoming sessions" },
    { href: "/admin/live", label: "Live Operations", description: "Streaming control" },
  ] },
  { title: "People & care", items: [
    { href: "/admin/users", label: "People & Leadership", description: "Members and roles" },
    { href: "/admin/applications", label: "Applications", description: "Review requests to join or serve" },
    { href: "/admin/prayer-review", label: "Visitor Prayer Review", description: "Public visitor submissions" },
    { href: "/admin/content", label: "Praise & Testimonies", description: "Community content review" },
    { href: "/admin/marriage-journey", label: "Marriage Assignments", description: "Couple journey assignments" },
  ] },
  { title: "Studies & ministry", items: [
    { href: "/admin/studies", label: "Studies & Discipleship", description: "Studies and gatherings" },
    { href: "/admin/ministries", label: "Ministry Operations", description: "Events and publishing" },
    { href: "/admin/creator", label: "Creator Studio", description: "Create ministry resources" },
    { href: "/admin/library", label: "Content Library", description: "Manage approved resources" },
  ] },
  { title: "Communication & reports", items: [
    { href: "/admin/notifications", label: "Communication", description: "Announcements" },
    { href: "/admin/feedback", label: "Feedback", description: "Member input" },
    { href: "/admin/analytics", label: "Reports", description: "Trends and outcomes" },
  ] },
];

const studyNav: AdminNavItem[] = [
  { href: "/admin/studies", label: "Study workspace", description: "Manage studies, groups, and live sessions" },
];
const studyPilotNav: AdminNavItem = { href: "/studies/discovery-pilot", label: "James study pilot", description: "Discussion-first live study" };

function isActive(pathname: string, item: AdminNavItem) {
  return item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
}

function NavLink({ item, active }: { item: AdminNavItem; active: boolean }) {
  return <Link href={item.href} aria-current={active ? "page" : undefined} className={`group block rounded-xl border px-3 py-2.5 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${active ? "border-slate-950 bg-slate-950 text-white shadow-sm" : "border-transparent text-slate-700 hover:border-slate-200 hover:bg-white"}`}>
    <span className="block text-sm font-black">{item.label}</span>
    <span className={`mt-0.5 block text-xs leading-5 ${active ? "text-slate-300" : "text-slate-400 group-hover:text-slate-600"}`}>{item.description}</span>
  </Link>;
}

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
  if (isAdmin) {
    return <nav aria-label="Administration sections" className="space-y-2">
      <p className="px-3 text-[10px] font-black uppercase tracking-[0.18em] text-slate-400">Admin workspace</p>
      {adminGroups.map(group => {
        const active = group.items.some(item => isActive(pathname, item)) || (group.title === "Studies & ministry" && showStudyPilot && pathname === studyPilotNav.href);
        const items = group.title === "Studies & ministry" && showStudyPilot ? [...group.items, studyPilotNav] : group.items;
        return <details key={group.title} open={active} className="group rounded-2xl border border-slate-200 bg-white/70 p-2 open:bg-white">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-sm font-black text-slate-800 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 [&::-webkit-details-marker]:hidden">
            <span>{group.title}</span><span aria-hidden="true" className="text-slate-400 transition group-open:rotate-180">⌄</span>
          </summary>
          <div className="grid gap-1 px-1 pb-1 pt-1">{items.map(item => <NavLink key={item.href} item={item} active={isActive(pathname, item)} />)}</div>
        </details>;
      })}
    </nav>;
  }

  const visibleNav = canManageStudies ? [...studyNav, ...(showStudyPilot ? [studyPilotNav] : [])] : [];
  if (visibleNav.length === 0) return null;
  return <nav aria-label="Study workspace sections">
    <p className="px-3 text-[10px] font-black uppercase tracking-[0.18em] text-slate-400">Study workspace</p>
    <div className="mt-2 grid gap-1">{visibleNav.map(item => <NavLink key={item.href} item={item} active={isActive(pathname, item)} />)}</div>
  </nav>;
}
