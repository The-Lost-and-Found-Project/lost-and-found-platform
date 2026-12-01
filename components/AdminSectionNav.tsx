"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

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
      { href: "/admin/prayer-review", label: "Visitor prayer review" },
      { href: "/admin/content", label: "Praise & testimonies" },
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
      className={`block rounded-lg border-l-2 px-3 py-2 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#78856d] ${selected ? "border-[#536449] bg-[#e9ece5] text-[#33412d]" : "border-transparent text-[#55594f] hover:border-[#a9b09f] hover:bg-white/70 hover:text-[#242820]"}`}
    >
      <span className="block truncate">{item.label}</span>
    </Link>
  );
}

export default function AdminSectionNav({
  isAdmin,
  isSupervisor,
  canManageStudies,
  canManageMinistries,
}: {
  isAdmin: boolean;
  isSupervisor: boolean;
  canManageStudies: boolean;
  canManageMinistries: boolean;
}) {
  const pathname = usePathname();
  const groups: NavGroup[] = isAdmin
    ? adminGroups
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

  return (
    <nav aria-label={isAdmin ? "Admin work areas" : "Work areas"} className="max-h-[calc(100vh-2.5rem)] space-y-4 overflow-y-auto pr-1">
      {isAdmin && <form action="/admin/search" method="get" role="search" className="px-2">
        <label htmlFor="admin-quick-find" className="sr-only">Find an admin record</label>
        <div className="flex gap-1">
          <input id="admin-quick-find" name="q" type="search" placeholder="Find people, studies…" className="min-w-0 flex-1 rounded-lg border border-[#d9d5cb] bg-white px-3 py-2 text-sm text-[#242820] placeholder:text-[#8a8b82] focus:border-[#78856d] focus:outline-none focus:ring-2 focus:ring-[#78856d]/30" />
          <button className="rounded-lg bg-[#536449] px-3 py-2 text-xs font-black text-white hover:bg-[#3f4d37]">Find</button>
        </div>
      </form>}
      <div>
        <p className="px-3 text-[10px] font-black uppercase tracking-[0.18em] text-[#87897f]">Workspace</p>
        <div className="mt-1">
          <NavLink item={{ href: homeHref, label: isAdmin ? "Home" : "Workspace", exact: true }} pathname={pathname} />
        </div>
      </div>
      {groups.map((group) => {
        const items = group.items.map((item) => <NavLink key={item.href} item={item} pathname={pathname} />);
        const active = group.items.some((item) => isSelected(pathname, item));
        return (
          <div key={group.label}>
            <details className="group rounded-lg lg:hidden" open={active || undefined}>
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-3 py-2 text-[10px] font-black uppercase tracking-[0.13em] text-[#777a70] hover:text-[#40483a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#78856d] [&::-webkit-details-marker]:hidden">
                <span>{group.label}</span><span aria-hidden="true" className="text-[#a0a095] transition group-open:rotate-180">⌄</span>
              </summary>
              <div className="grid gap-0.5">{items}</div>
            </details>
            <section aria-label={group.label} className="hidden lg:block">
              <h2 className="px-3 py-1 text-[10px] font-black uppercase tracking-[0.13em] text-[#777a70]">{group.label}</h2>
              <div className="grid gap-0.5">{items}</div>
            </section>
          </div>
        );
      })}
    </nav>
  );
}
