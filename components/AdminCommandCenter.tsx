"use client";

import Link from "next/link";

type AdminStats = { openPrayerRequests: number; moderationAttention: number; answeredPrayers: number; notificationIssues: number };
type ScheduleItem = { id: string; title: string; startsAt: string; href: string; kind: string; context?: string };

function scheduleDate(value: string) {
  const date = new Date(value);
  return {
    day: new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "America/New_York" }).format(date),
    time: new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone: "America/New_York" }).format(date),
  };
}

export default function AdminCommandCenter({ upcomingSchedule, stats }: { upcomingSchedule: ScheduleItem[]; stats: AdminStats }) {
  const signals = [
    { label: "Visitor prayer review", value: stats.openPrayerRequests, href: "/admin/prayer-review", action: "Review public submissions", tone: stats.openPrayerRequests > 0 ? "text-[#9a6b21]" : "text-[#30352d]" },
    { label: "Community review", value: stats.moderationAttention, href: "/admin/content", action: "Review praise and testimonies", tone: stats.moderationAttention > 0 ? "text-[#9a5147]" : "text-[#30352d]" },
    { label: "Notification delivery issues", value: stats.notificationIssues, href: "/admin/notifications", action: "Check delivery", tone: stats.notificationIssues > 0 ? "text-[#9a6b21]" : "text-[#30352d]" },
  ];

  return (
    <section className="space-y-9" aria-labelledby="admin-tools-heading">
      <header className="border-b border-[#dedacf] pb-6">
        <p className="text-[10px] font-black uppercase tracking-[0.2em] text-[#6b765d]">Today at L&amp;F</p>
        <h1 id="admin-tools-heading" className="mt-2 text-3xl font-black tracking-tight text-[#20241f] sm:text-4xl">Ministry operations</h1>
        <p className="mt-3 max-w-2xl text-base leading-7 text-[#62645c]">A clear place to see what needs attention and what is coming up.</p>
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

      <section aria-labelledby="schedule-heading">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#dedacf] pb-3">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.18em] text-[#6b765d]">Ministry calendar</p>
            <h2 id="schedule-heading" className="mt-1 text-xl font-black text-[#20241f]">Coming up</h2>
          </div>
          <Link href="/admin/calendar" className="text-sm font-bold text-[#536449] hover:text-[#35432e]">Open calendar →</Link>
        </div>
        {upcomingSchedule.length > 0 ? (
          <ul className="divide-y divide-[#e7e3db] border-b border-[#dedacf]">
            {upcomingSchedule.map((item) => {
              const date = scheduleDate(item.startsAt);
              return <li key={item.id}>
                <Link href={item.href} className="flex flex-wrap items-center gap-x-5 gap-y-1 py-4 transition hover:bg-white/60">
                  <time dateTime={item.startsAt} className="w-32 shrink-0 text-sm font-bold text-[#686a61]">{date.day} · {date.time}</time>
                  <span className="min-w-40 flex-1 font-bold text-[#30352d]">{item.title}</span>
                  <span className="text-xs font-semibold capitalize text-[#77786f]">{item.kind}</span>
                  {item.context ? <span className="text-xs font-semibold text-[#77786f]">{item.context}</span> : null}
                  <span className="font-bold text-[#6b765d]" aria-hidden="true">→</span>
                </Link>
              </li>;
            })}
          </ul>
        ) : (
          <div className="border-b border-[#dedacf] py-5">
            <p className="font-bold text-[#30352d]">Nothing scheduled yet</p>
            <p className="mt-1 text-sm text-[#77786f]">Use the calendar to plan gatherings, studies, and ministry events.</p>
          </div>
        )}
      </section>

      <section className="flex flex-wrap items-center justify-between gap-3 border-y border-[#dedacf] py-4" aria-label="Prayer outcomes">
        <div>
          <p className="text-[10px] font-black uppercase tracking-[0.18em] text-[#6b765d]">Prayer outcomes</p>
          <p className="mt-1 text-sm text-[#62645c]">Answered prayers shared by the community</p>
        </div>
        <Link href="/admin/analytics" className="inline-flex items-center gap-3 rounded-full bg-[#e9ece5] px-4 py-2 text-sm font-black text-[#33412d] hover:bg-[#dfe4d9]">
          <span className="text-lg">{stats.answeredPrayers}</span><span>View outcomes →</span>
        </Link>
      </section>
    </section>
  );
}
