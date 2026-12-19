"use client";

import Link from "next/link";
import { useState } from "react";

type NavItem = { href: string; label: string; exact?: boolean };
type NavGroup = { label: string; items: NavItem[] };

const adminGroups: NavGroup[] = [
  { label: "Schedule", items: [
    { href: "/admin/calendar", label: "Calendar" },
    { href: "/admin/meetings", label: "Gatherings & sessions" },
    { href: "/admin/live", label: "Live session oversight" },
  ]},
  { label: "People & Care", items: [
    { href: "/admin/users", label: "People & roles" },
    { href: "/admin/prayer-care", label: "Prayer care" },
    { href: "/admin/content", label: "Praise & testimonies" },
    { href: "/admin/marriage-journey", label: "Couple assignments" },
  ]},
  { label: "Ministries & Groups", items: [
    { href: "/admin/ministries", label: "Ministry operations" },
    { href: "/admin/studies/groups", label: "Study groups" },
  ]},
  { label: "Studies & Publishing", items: [
    { href: "/admin/studies", label: "Study publishing", exact: true },
    { href: "/admin/studies/log", label: "Study log" },
    { href: "/admin/creator", label: "Creator Studio" },
    { href: "/admin/library", label: "Resource library" },
  ]},
  { label: "Communication & Reports", items: [
    { href: "/admin/notifications", label: "Notifications" },
    { href: "/admin/feedback", label: "Feedback" },
    { href: "/admin/analytics", label: "Reports" },
  ]},
];

function HomeIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="m3.5 10.8 8.5-7 8.5 7" /><path d="M5.5 9.8v9.7h13V9.8" /><path d="M9.2 19.5v-5.2h5.6v5.2" /><path d="m12 6.5.7 1.5 1.6.2-1.2 1.1.3 1.6-1.4-.8-1.4.8.3-1.6-1.2-1.1 1.6-.2Z" />
  </svg>;
}

function MenuIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
    <path d="M4 7h16" /><path d="M4 12h16" /><path d="M4 17h10" /><circle cx="18" cy="17" r="2.2" /><path d="M18 13.8v1" />
  </svg>;
}

function SearchIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="10.8" cy="10.8" r="6.3" /><path d="m16 16 4.2 4.2" /><path d="M10.8 7.8v6" /><path d="M7.8 10.8h6" />
  </svg>;
}

function CloseIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
    <path d="m6 6 12 12" /><path d="m18 6-12 12" />
  </svg>;
}

export default function AdminHeaderActions({
  isAdmin,
  isSupervisor,
  canManageStudies,
  canManageMinistries,
  showOutreach = false,
}: {
  isAdmin: boolean;
  isSupervisor: boolean;
  canManageStudies: boolean;
  canManageMinistries: boolean;
  showOutreach?: boolean;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const groups: NavGroup[] = isAdmin
    ? adminGroups.map(group => group.label === "Communication & Reports" && showOutreach
        ? { ...group, items: [...group.items, { href: "/admin/outreach", label: "Social Media & Outreach" }] }
        : group)
    : [
        ...(canManageStudies ? [{ label: "Studies", items: [{ href: "/admin/studies", label: "Study publishing", exact: true }] }] : []),
        ...(isSupervisor ? [{ label: "Schedule", items: [{ href: "/admin/live", label: "Live session oversight" }] }] : []),
        ...(canManageMinistries ? [{ label: "Ministry", items: [{ href: "/admin/ministries", label: "Ministry operations" }] }] : []),
      ];
  const homeHref = isAdmin ? "/admin" : canManageStudies ? "/admin/studies" : "/admin/ministries";

  return (
    <div className="relative flex items-center gap-2">
      {isAdmin && <Link href="/admin/meetings#start-general-meeting" className="inline-flex min-h-12 items-center gap-2 rounded-full bg-[#536449] px-4 text-sm font-black text-white shadow-sm transition hover:bg-[#3f4d37]"><span aria-hidden="true" className="text-lg leading-none">＋</span><span>Start meeting</span></Link>}
      <Link href="/dashboard" className="inline-flex min-h-12 items-center rounded-full border border-[#d9d5cb] bg-white px-4 text-sm font-black text-[#33412d] shadow-sm transition hover:-translate-y-0.5 hover:bg-[#f7f5ef]">Member site</Link>
      <Link href={homeHref} aria-label="Admin home" className="flex h-12 w-12 items-center justify-center rounded-full border border-[#d9d5cb] bg-[#f7f5ef] text-[#536449] shadow-sm transition hover:-translate-y-0.5 hover:bg-white">
        <HomeIcon />
      </Link>
      <button type="button" aria-label="Open admin menu" aria-expanded={menuOpen} onClick={() => setMenuOpen((open) => !open)} className="flex h-12 w-12 items-center justify-center rounded-full border border-[#d9d5cb] bg-[#f7f5ef] text-[#536449] shadow-sm transition hover:-translate-y-0.5 hover:bg-white">
        {menuOpen ? <CloseIcon /> : <MenuIcon />}
      </button>
      <Link href="/admin/search" aria-label="Search admin records" className="flex h-12 w-12 items-center justify-center rounded-full border border-[#d9d5cb] bg-[#f7f5ef] text-[#536449] shadow-sm transition hover:-translate-y-0.5 hover:bg-white">
        <SearchIcon />
      </Link>
      {menuOpen && (
        <div className="absolute right-0 top-14 z-50 max-h-[calc(100dvh-6rem)] w-[min(22rem,calc(100vw-2rem))] overflow-y-auto rounded-2xl border border-[#d9d5cb] bg-[#fbfaf7] p-2 shadow-2xl">
          <div className="flex items-center justify-between px-3 py-2">
            <p className="text-xs font-black uppercase tracking-[0.16em] text-[#6b765d]">Admin menu</p>
            <button type="button" aria-label="Close admin menu" onClick={() => setMenuOpen(false)} className="rounded-full p-1 text-[#777a70] hover:bg-[#e9ece5]"><CloseIcon /></button>
          </div>
          <Link href={homeHref} onClick={() => setMenuOpen(false)} className="block rounded-xl bg-[#e9ece5] px-3 py-3 text-sm font-black text-[#33412d]">Home</Link>
          <div className="mt-2 space-y-2">
            {groups.map((group) => (
              <details key={group.label} className="overflow-hidden rounded-xl border border-[#e7e3db] bg-white/70">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-3 py-3 text-xs font-black uppercase tracking-[0.14em] text-[#777a70] [&::-webkit-details-marker]:hidden">
                  <span>{group.label}</span>
                  <span aria-hidden="true" className="text-base text-[#9a9d94]">⌄</span>
                </summary>
                <div className="border-t border-[#e7e3db] p-1.5">
                  {group.items.map((item) => (
                    <Link key={item.href} href={item.href} onClick={() => setMenuOpen(false)} className="block rounded-lg px-2.5 py-2.5 text-sm font-semibold text-[#41463e] hover:bg-[#e9ece5]">{item.label}</Link>
                  ))}
                </div>
              </details>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
