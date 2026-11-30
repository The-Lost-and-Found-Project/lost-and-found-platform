"use client";

import Link from "next/link";

type AdminModule = { href: string; title: string; description: string; icon: string };
type AdminStats = { openPrayerRequests: number; moderationAttention: number; answeredPrayers: number; notificationIssues: number };

export default function AdminCommandCenter({ modules, stats }: { modules: AdminModule[]; stats: AdminStats }) {
  const signals = [
    { label: "Visitor prayer review", value: stats.openPrayerRequests, href: "/admin/prayer-review", action: "View public submissions", tone: stats.openPrayerRequests > 0 ? "text-[#9a6b21]" : "text-[#30352d]" },
    { label: "Community review", value: stats.moderationAttention, href: "/admin/content", action: "Review praise and testimonies", tone: stats.moderationAttention > 0 ? "text-[#9a5147]" : "text-[#30352d]" },
    { label: "Notification delivery issues", value: stats.notificationIssues, href: "/admin/notifications", action: "Check delivery", tone: stats.notificationIssues > 0 ? "text-[#9a6b21]" : "text-[#30352d]" },
    { label: "Answered prayers", value: stats.answeredPrayers, href: "/admin/analytics", action: "View outcomes", tone: "text-[#30352d]" },
  ];

  return (
    <section className="space-y-9" aria-labelledby="admin-tools-heading">
      <header className="border-b border-[#dedacf] pb-6">
        <p className="text-[10px] font-black uppercase tracking-[0.2em] text-[#6b765d]">Today at L&amp;F</p>
        <h1 id="admin-tools-heading" className="mt-2 text-3xl font-black tracking-tight text-[#20241f] sm:text-4xl">Ministry operations</h1>
        <p className="mt-3 max-w-2xl text-base leading-7 text-[#62645c]">A clear place to see what needs attention and choose where to serve.</p>
      </header>

      <section className="overflow-hidden border-y border-[#dedacf]" aria-labelledby="signals-heading">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#dedacf] py-4">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.18em] text-[#6b765d]">Priority signals</p>
            <h2 id="signals-heading" className="mt-1 text-xl font-black text-[#20241f]">Needs attention</h2>
          </div>
          <Link href="/help/manual/admin" className="text-sm font-bold text-[#536449] hover:text-[#35432e]">Open admin guide →</Link>
        </div>
        <div className="divide-y divide-[#e7e3db]">
          {signals.map((signal) => (
            <Link key={signal.label} href={signal.href} className="flex flex-wrap items-center gap-4 py-4 transition hover:bg-white/60">
              <span className={`w-12 text-2xl font-black ${signal.tone}`}>{signal.value}</span>
              <span className="min-w-40 flex-1">
                <span className="block font-bold text-[#30352d]">{signal.label}</span>
                <span className="mt-0.5 block text-sm text-[#77786f]">{signal.action}</span>
              </span>
              <span className="font-bold text-[#6b765d]" aria-hidden="true">→</span>
            </Link>
          ))}
        </div>
      </section>

      <section aria-labelledby="workspaces-heading">
        <div className="border-b border-[#dedacf] pb-3">
          <p className="text-[10px] font-black uppercase tracking-[0.18em] text-[#6b765d]">Workspaces</p>
          <h2 id="workspaces-heading" className="mt-1 text-xl font-black text-[#20241f]">Choose a place to work</h2>
        </div>
        <div className="divide-y divide-[#e7e3db] border-b border-[#dedacf]">
          {modules.map((module) => (
            <Link key={module.href} href={module.href} className="group flex items-center gap-4 py-4 transition hover:bg-white/60">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#e9ece5] text-lg text-[#536449]" aria-hidden="true">{module.icon}</span>
              <span className="min-w-0 flex-1">
                <span className="block font-bold text-[#30352d] group-hover:text-[#536449]">{module.title}</span>
                <span className="mt-1 block text-sm leading-5 text-[#77786f]">{module.description}</span>
              </span>
              <span className="shrink-0 font-bold text-[#6b765d]" aria-hidden="true">→</span>
            </Link>
          ))}
        </div>
      </section>
    </section>
  );
}
