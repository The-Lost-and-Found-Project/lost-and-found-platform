"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

type NavigationItem = { href: string; label: string; icon: string; featured?: boolean };
type Role = "member" | "facilitator" | "supervisor" | "admin";

const memberItems: NavigationItem[] = [
  { href: "/dashboard", label: "Home", icon: "⌂" },
  { href: "/discover", label: "Find", icon: "⌕" },
  { href: "/prayer", label: "Prayer", icon: "♡", featured: true },
  { href: "/community", label: "Community", icon: "◎" },
  { href: "/more", label: "More", icon: "☰" },
];
const fullAdminItems: NavigationItem[] = [
  { href: "/admin", label: "Requests", icon: "▤" },
  { href: "/admin/analytics", label: "Analytics", icon: "⌁" },
  { href: "/admin/users", label: "Users", icon: "◉" },
  { href: "/admin/content", label: "Content", icon: "▦" },
  { href: "/dashboard", label: "App", icon: "⌂" },
];
const studyLeaderItems: NavigationItem[] = [
  { href: "/admin/studies", label: "Studies", icon: "▣" },
  { href: "/dashboard", label: "App", icon: "⌂" },
];

function isMemberSectionActive(pathname: string, href: string) {
  if (href === "/dashboard") return pathname === "/dashboard";
  if (href === "/discover") return ["/discover", "/library", "/studies", "/learn", "/memory", "/trivia", "/emmaus", "/auth/emmaus", "/ministries", "/events", "/mentoring", "/resources"].some(path => pathname === path || pathname.startsWith(`${path}/`));
  if (href === "/prayer") return pathname === "/prayer" || pathname.startsWith("/prayer/");
  if (href === "/community") return ["/community", "/praise", "/testimonies"].some(path => pathname === path || pathname.startsWith(`${path}/`));
  if (href === "/more") return ["/more", "/profile", "/settings", "/account", "/notifications", "/feedback", "/help", "/support"].some(path => pathname === path || pathname.startsWith(`${path}/`));
  return pathname === href || pathname.startsWith(`${href}/`);
}

export default function BottomNav() {
  const pathname = usePathname();
  const [role, setRole] = useState<Role | null>(null);
  useEffect(() => {
    let alive = true;
    fetch("/api/me/role").then(response => response.json()).then(data => {
      if (alive) setRole(data.role || "member");
    }).catch(() => {
      if (alive) setRole("member");
    });
    return () => { alive = false; };
  }, []);

  if (pathname === "/" || pathname === "/share" || pathname === "/login" || pathname === "/signup") return null;
  const inAdmin = pathname.startsWith("/admin");
  const items = !inAdmin
    ? memberItems
    : role === "admin"
      ? fullAdminItems
      : role === "facilitator" || role === "supervisor"
        ? studyLeaderItems
        : [{ href: "/dashboard", label: "App", icon: "⌂" }];

  return <nav aria-label={inAdmin ? "Administration" : "Primary"} className="fixed inset-x-0 bottom-0 z-[90] px-2 pt-2 sm:px-4" style={{ paddingBottom: "max(0.55rem, env(safe-area-inset-bottom))" }}>
    <div className={`mx-auto grid rounded-[1.6rem] border border-white/80 bg-white/88 p-1.5 shadow-[0_18px_55px_rgba(15,23,42,0.2)] backdrop-blur-2xl ${items.length === 2 ? "max-w-md grid-cols-2" : items.length === 1 ? "max-w-xs grid-cols-1" : inAdmin ? "max-w-3xl grid-cols-5" : "max-w-xl grid-cols-5"}`}>
      {items.map(item => {
        const active = inAdmin
          ? pathname === item.href || (item.href !== "/dashboard" && item.href !== "/admin" && pathname.startsWith(`${item.href}/`))
          : isMemberSectionActive(pathname, item.href);
        return <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined} className={`relative flex min-h-14 min-w-0 flex-col items-center justify-center rounded-[1.25rem] px-1 py-1.5 text-[10px] font-black transition sm:text-[11px] ${active ? "bg-slate-950 text-white shadow-lg" : "text-slate-500 hover:bg-slate-100 hover:text-slate-950"} ${item.featured && !active ? "text-blue-700" : ""}`}>
          <span className={`flex h-7 w-7 items-center justify-center rounded-full text-lg leading-none ${item.featured && !active ? "bg-blue-50" : ""}`}>{item.icon}</span>
          <span className="mt-0.5 truncate">{item.label}</span>
          {active && <span aria-hidden="true" className="absolute -bottom-0.5 h-1 w-5 rounded-full bg-blue-400" />}
        </Link>;
      })}
    </div>
  </nav>;
}
