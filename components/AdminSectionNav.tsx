"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

type NavItem = { href: string; label: string; exact?: boolean };
type NavGroup = { label: string; items: NavItem[] };

const adminGroups: NavGroup[] = [
  {
    label: "Schedule",
    items: [
      { href: "/admin/calendar", label: "Calendar" },
      { href: "/admin/meetings", label: "Gatherings & sessions" },
      { href: "/admin/live", label: "Live session oversight" },
    ],
  },
  {
    label: "People & Care",
    items: [
      { href: "/admin/users", label: "People & roles" },
      { href: "/admin/prayer-care", label: "Prayer care" },
      { href: "/admin/content", label: "Praise & Testimonies" },
      { href: "/admin/marriage-journey", label: "Couple assignments" },
    ],
  },
  {
    label: "Ministries & Groups",
    items: [
      { href: "/admin/ministries", label: "Ministry operations" },
      { href: "/admin/studies/groups", label: "Study groups" },
    ],
  },
  {
    label: "Studies & Publishing",
    items: [
      { href: "/admin/studies", label: "Study publishing", exact: true },
      { href: "/admin/studies/log", label: "Study log" },
      { href: "/admin/creator", label: "Creator Studio" },
      { href: "/admin/library", label: "Resource library" },
    ],
  },
  {
    label: "Communication & Reports",
    items: [
      { href: "/admin/notifications", label: "Notifications" },
      { href: "/admin/feedback", label: "Feedback" },
      { href: "/admin/analytics", label: "Reports" },
    ],
  },
];

function isSelected(pathname: string, item: NavItem) {
  return item.exact
    ? pathname === item.href
    : pathname === item.href || pathname.startsWith(`${item.href}/`);
}

function NavLink({ item, pathname }: { item: NavItem; pathname: string }) {
  const selected = isSelected(pathname, item);
  return (
    <Link
      href={item.href}
      aria-current={selected ? "page" : undefined}
      className={`block rounded-xl border-l-2 px-3 py-2.5 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#78856d] ${
        selected
          ? "border-[#536449] bg-[#e9ece5] text-[#33412d]"
          : "border-transparent text-[#55594f] hover:border-[#a9b09f] hover:bg-white/70 hover:text-[#242820]"
      }`}
    >
      <span className="block truncate">{item.label}</span>
    </Link>
  );
}

function GroupLabel({ group, pathname }: { group: NavGroup; pathname: string }) {
  const active = group.items.some((item) => isSelected(pathname, item));
  return { active };
}

export default function AdminSectionNav({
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
  const pathname = usePathname();
  const mobileMenuRef = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    if (mobileMenuRef.current) mobileMenuRef.current.open = false;
  }, [pathname]);

  const groups: NavGroup[] = isAdmin
    ? adminGroups.map(group => group.label === "Communication & Reports" && showOutreach
        ? { ...group, items: [...group.items, { href: "/admin/outreach", label: "Social Media & Outreach" }] }
        : group)
    : [
        ...(canManageStudies
          ? [{ label: "Studies", items: [{ href: "/admin/studies", label: "Study publishing", exact: true }] }]
          : []),
        ...(isSupervisor
          ? [{ label: "Schedule", items: [{ href: "/admin/live", label: "Live session oversight" }] }]
          : []),
        ...(canManageMinistries
          ? [{ label: "Ministry", items: [{ href: "/admin/ministries", label: "Ministry operations" }] }]
          : []),
      ];

  if (!isAdmin && groups.length === 0) return null;
  const homeHref = isAdmin ? "/admin" : canManageStudies ? "/admin/studies" : "/admin/ministries";
  const homeLabel = isAdmin ? "Home" : "Workspace";
  const currentItem = groups.flatMap((group) => group.items).find((item) => isSelected(pathname, item));
  const mobileWorkspaceItem = currentItem ?? { href: homeHref, label: homeLabel, exact: true };

  return (
    <nav aria-label={isAdmin ? "Admin work areas" : "Work areas"} className="space-y-2">
      {isAdmin && (
        <form action="/admin/search" method="get" role="search">
          <label htmlFor="admin-quick-find" className="sr-only">Find an admin record</label>
          <div className="flex gap-2">
            <input
              id="admin-quick-find"
              name="q"
              type="search"
              placeholder="Find people, studies…"
              className="min-w-0 flex-1 rounded-xl border border-[#d9d5cb] bg-white px-3 py-2.5 text-sm text-[#242820] placeholder:text-[#8a8b82] focus:border-[#78856d] focus:outline-none focus:ring-2 focus:ring-[#78856d]/30"
            />
            <button className="rounded-xl bg-[#536449] px-3.5 py-2.5 text-xs font-black text-white hover:bg-[#3f4d37]">Find</button>
          </div>
        </form>
      )}

      <div className="lg:hidden">
        <NavLink item={mobileWorkspaceItem} pathname={pathname} />
        <details ref={mobileMenuRef} className="mt-2 overflow-hidden rounded-xl border border-[#dedacf] bg-white/70">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-3 py-3 text-sm font-black text-[#41463e] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#78856d] [&::-webkit-details-marker]:hidden">
            <span>{isAdmin ? "Admin menu" : "Work areas"}</span>
            <span aria-hidden="true" className="text-[#8c9185]">⌄</span>
          </summary>
          <div className="space-y-2 border-t border-[#e7e3db] p-2">
            {groups.map((group) => {
              const { active } = GroupLabel({ group, pathname });
              return (
                <details key={group.label} className="overflow-hidden rounded-lg border border-[#e7e3db] bg-[#fbfaf7]" open={active || undefined}>
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-3 py-2.5 text-[11px] font-black uppercase tracking-[0.12em] text-[#777a70] [&::-webkit-details-marker]:hidden">
                    <span>{group.label}</span><span aria-hidden="true" className="text-[#a0a095]">⌄</span>
                  </summary>
                  <div className="grid gap-0.5 border-t border-[#e7e3db] p-1.5">
                    {group.items.map((item) => <NavLink key={item.href} item={item} pathname={pathname} />)}
                  </div>
                </details>
              );
            })}
          </div>
        </details>
      </div>

      <div className="hidden space-y-4 lg:block">
        <div>
          <p className="px-3 text-[10px] font-black uppercase tracking-[0.18em] text-[#87897f]">Workspace</p>
          <div className="mt-1"><NavLink item={{ href: homeHref, label: homeLabel, exact: true }} pathname={pathname} /></div>
        </div>
        {groups.map((group) => (
          <section key={group.label} aria-label={group.label}>
            <h2 className="px-3 py-1 text-[10px] font-black uppercase tracking-[0.13em] text-[#777a70]">{group.label}</h2>
            <div className="grid gap-0.5">{group.items.map((item) => <NavLink key={item.href} item={item} pathname={pathname} />)}</div>
          </section>
        ))}
      </div>
    </nav>
  );
}
