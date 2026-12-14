"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

type NavigationItem = { href: string; label: string; icon: string; featured?: boolean };
type Role = "member" | "facilitator" | "supervisor" | "admin";

const memberItems: NavigationItem[] = [
  { href: "/dashboard", label: "Home", icon: "home" },
  { href: "/auth/emmaus?next=/study/bible", label: "Bible", icon: "content" },
  { href: "/discover", label: "Explore", icon: "find" },
  { href: "/prayer", label: "Prayer", icon: "prayer", featured: true },
  { href: "/community", label: "Community", icon: "community" },
  { href: "/more", label: "More", icon: "more" },
];
const fullAdminItems: NavigationItem[] = [
  { href: "/admin", label: "Requests", icon: "requests" },
  { href: "/admin/analytics", label: "Analytics", icon: "analytics" },
  { href: "/admin/users", label: "Users", icon: "users" },
  { href: "/admin/content", label: "Content", icon: "content" },
  { href: "/dashboard", label: "App", icon: "home" },
];
const studyLeaderItems: NavigationItem[] = [
  { href: "/admin/studies", label: "Studies", icon: "content" },
  { href: "/dashboard", label: "App", icon: "home" },
];

function isMemberSectionActive(pathname: string, href: string) {
  if (href === "/dashboard") return pathname === "/dashboard";
  if (href.startsWith("/auth/emmaus")) return ["/emmaus", "/study", "/auth/emmaus"].some(path => pathname === path || pathname.startsWith(`${path}/`));
  if (href === "/discover") return ["/discover", "/library", "/studies", "/study-path", "/learn", "/memory", "/trivia", "/emmaus", "/auth/emmaus", "/ministries", "/events", "/mentoring", "/resources"].some(path => pathname === path || pathname.startsWith(`${path}/`));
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
        : [{ href: "/dashboard", label: "App", icon: "home" }];

  return <nav aria-label={inAdmin ? "Administration" : "Primary"} className={`fixed inset-x-0 bottom-0 z-[90] px-2 sm:px-4 ${inAdmin ? "pt-2" : "border-t border-slate-200/90 bg-white/94 pt-1.5 shadow-[0_-8px_30px_rgba(15,23,42,0.08)] backdrop-blur-xl"}`} style={{ paddingBottom: "max(0.55rem, env(safe-area-inset-bottom))" }}>
    <div className={`mx-auto grid ${inAdmin ? "rounded-[1.6rem] border border-white/80 bg-white/88 p-1.5 shadow-[0_18px_55px_rgba(15,23,42,0.2)] backdrop-blur-2xl" : ""} ${items.length === 2 ? "max-w-md grid-cols-2" : items.length === 1 ? "max-w-xs grid-cols-1" : inAdmin ? "max-w-3xl grid-cols-5" : "max-w-2xl grid-cols-6"}`}>
      {items.map(item => {
        const active = inAdmin
          ? pathname === item.href || (item.href!=="/dashboard"&&item.href!=="/admin" && pathname.startsWith(`${item.href}/`))
          : isMemberSectionActive(pathname, item.href);
        return <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined} className={`relative flex min-h-14 min-w-0 flex-col items-center justify-center px-1 py-1.5 text-[10px] transition sm:text-[11px] ${inAdmin ? "rounded-[1.25rem] font-black" : "font-bold"} ${active ? inAdmin ? "bg-slate-950 text-white shadow-lg" : "text-blue-800" : inAdmin ? "text-slate-500 hover:bg-slate-100 hover:text-slate-950" : "text-slate-500 hover:text-slate-950"} ${item.featured && !active ? "text-blue-700" : ""}`}>
          <span className="flex h-7 w-7 items-center justify-center"><NavIcon name={item.icon}/></span>
          <span className="mt-0.5 truncate">{item.label}</span>
          {active && <span aria-hidden="true" className={`absolute h-0.5 rounded-full ${inAdmin ? "-bottom-0.5 w-5 bg-blue-400" : "-top-1.5 w-9 bg-blue-700"}`} />}
        </Link>;
      })}
    </div>
  </nav>;
}

function NavIcon({name}:{name:string}) {
  const common={viewBox:"0 0 24 24",fill:"none",stroke:"currentColor",strokeWidth:"1.8",strokeLinecap:"round" as const,strokeLinejoin:"round" as const,"aria-hidden":true as const,className:"h-[18px] w-[18px]"};
  switch(name){
    case "home": return <svg {...common}><path d="m3.5 10 8.5-7 8.5 7v10a1 1 0 0 1-1 1h-5.2v-7h-4.6v7H4.5a1 1 0 0 1-1-1z"/></svg>;
    case "find": return <svg {...common}><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 5 5"/></svg>;
    case "prayer": return <svg {...common}><path d="M12 20.2s-7.8-4.6-7.8-10.1A4.2 4.2 0 0 1 12 7.4a4.2 4.2 0 0 1 7.8 2.7c0 5.5-7.8 10.1-7.8 10.1Z"/><path d="M12 7.4v9.8M8.7 11.2h6.6"/></svg>;
    case "community": return <svg {...common}><circle cx="9" cy="8" r="3"/><path d="M3 20v-1.2a6 6 0 0 1 12 0V20z"/><path d="M16 5.3a3 3 0 0 1 0 5.8M18 14a5 5 0 0 1 3 4.6V20h-3"/></svg>;
    case "more": return <svg {...common}><path d="M4 6h16M4 12h16M4 18h16"/></svg>;
    case "requests": return <svg {...common}><path d="M5 4h14v16H5zM8 8h8M8 12h8M8 16h5"/></svg>;
    case "analytics": return <svg {...common}><path d="M4 19V5M4 19h16M8 15l3-4 3 2 5-7"/></svg>;
    case "users": return <svg {...common}><circle cx="9" cy="8" r="3"/><path d="M3.5 20v-1a5.5 5.5 0 0 1 11 0v1M16 5.5a3 3 0 0 1 0 5.8M18 14a5 5 0 0 1 2.5 4.4v1"/></svg>;
    case "content": return <svg {...common}><path d="M5 3h14v18H5zM8 7h8M8 11h8M8 15h5"/></svg>;
    default: return <svg {...common}><path d="M4 4h16v16H4zM8 12h8"/></svg>;
  }
}
