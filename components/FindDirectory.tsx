"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

type Destination = { href: string; label: string; description: string; keywords: string };
type Section = { title: string; destinations: Destination[] };

const standardSections: Section[] = [
  { title: "Scripture & learning", destinations: [
    { href: "/studies", label: "Bible studies", description: "Find a study to read, discuss, and apply.", keywords: "bible scripture group study lessons" },
    { href: "/auth/emmaus?next=/study", label: "Emmaus Bible reader", description: "Read Scripture and explore a passage in depth.", keywords: "read bible verses word study companion" },
    { href: "/learn", label: "Learning Lab", description: "Practice Bible knowledge and study skills.", keywords: "trivia context geography language observation" },
    { href: "/memory", label: "Memory verses", description: "Practice and review Scripture you are learning.", keywords: "memorize recall review" },
    { href: "/resources", label: "Resources hub", description: "Browse Scripture-centered resources and ministry next steps.", keywords: "resource materials teaching help" },
    { href: "/library?type=devotional", label: "Devotionals", description: "Choose a short Scripture-centered daily reflection.", keywords: "daily devotional quiet time reset" },
  ] },
  { title: "Prayer & care", destinations: [
    { href: "/prayer", label: "Prayer", description: "Share a request or pray for someone in the community.", keywords: "request pray needs intercession" },
    { href: "/prayer/my-requests", label: "My prayer requests", description: "Return to requests you have shared.", keywords: "my prayer history answered" },
  ] },
  { title: "People & gatherings", destinations: [
    { href: "/community", label: "Community", description: "See prayer, praise, testimony, and encouragement.", keywords: "people feed posts encouragement" },
    { href: "/ministries", label: "Ministry spaces", description: "Find a ministry and the people connected to it.", keywords: "Forge Hearth Foundry groups" },
    { href: "/events", label: "Gatherings & events", description: "Find upcoming gatherings and respond to invitations.", keywords: "calendar meetings RSVP live" },
    { href: "/testimonies", label: "Stories of faith", description: "Read how God is at work in people’s lives.", keywords: "testimony stories praise" },
  ] },
  { title: "Your account", destinations: [
    { href: "/dashboard", label: "Home", description: "Continue your next step and see what is coming up.", keywords: "my path dashboard home" },
    { href: "/more", label: "Profile & account", description: "Manage your profile, preferences, privacy, and security.", keywords: "me profile settings account password" },
    { href: "/notifications", label: "Notifications", description: "Review ministry updates and important alerts.", keywords: "alerts messages notices" },
    { href: "/support", label: "Help & support", description: "Get help using the app or tell us what needs attention.", keywords: "feedback contact support" },
  ] },
];

export default function FindDirectory({ isStudyLeader, isAdmin, showStudyPilot }: { isStudyLeader: boolean; isAdmin: boolean; showStudyPilot: boolean }) {
  const [query, setQuery] = useState("");
  const sections = useMemo(() => {
    const all = [...standardSections];
    if (isStudyLeader) all.push({ title: "Study leadership", destinations: [
      ...(showStudyPilot ? [{ href: "/studies/discovery-pilot", label: "James study pilot", description: "Open the discussion-first facilitator guide.", keywords: "james bible pilot facilitator discussion" }] : []),
      { href: "/admin/studies", label: "Study workspace", description: "Manage studies, groups, and live sessions.", keywords: "facilitator supervisor groups studies" },
    ] });
    if (isAdmin) all.push({ title: "Ministry leadership", destinations: [
      { href: "/admin", label: "Administration", description: "Open ministry operations and member care tools.", keywords: "admin requests people roles reports" },
      { href: "/studio", label: "L&F Studio", description: "Open ministry operations, content, and stewardship.", keywords: "studio creator content giving" },
    ] });
    const normalized = query.trim().toLocaleLowerCase();
    if (!normalized) return all;
    return all.map(section => ({ ...section, destinations: section.destinations.filter(item => `${item.label} ${item.description} ${item.keywords}`.toLocaleLowerCase().includes(normalized)) })).filter(section => section.destinations.length > 0);
  }, [isAdmin, isStudyLeader, query, showStudyPilot]);

  const resultCount = sections.reduce((sum, section) => sum + section.destinations.length, 0);
  return <>
    <label htmlFor="destination-search" className="sr-only">Search places and tools in the app</label>
    <div className="relative mt-7 max-w-3xl">
      <span aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-xl text-slate-400">⌕</span>
      <input id="destination-search" type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Search studies, prayer, events, settings…" className="w-full rounded-2xl border border-slate-300 bg-white py-4 pl-12 pr-4 text-base font-semibold text-slate-950 shadow-sm outline-none placeholder:font-medium placeholder:text-slate-400 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100" />
      {query && <p aria-live="polite" className="mt-2 text-sm font-semibold text-slate-500">{resultCount ? `${resultCount} ${resultCount === 1 ? "place" : "places"} found` : "No matches. Try a broader word, such as “study” or “prayer.”"}</p>}
    </div>
    <div className="mt-9 space-y-9">
      {sections.map(section => <section key={section.title} aria-label={section.title}>
        <h2 className="text-xl font-black tracking-tight text-slate-950">{section.title}</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {section.destinations.map(item => <Link key={item.href} href={item.href} className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500">
            <span className="flex items-center justify-between gap-3"><span className="text-base font-black text-slate-950">{item.label}</span><span aria-hidden="true" className="text-indigo-600 transition group-hover:translate-x-1">→</span></span>
            <span className="mt-2 block text-sm leading-6 text-slate-600">{item.description}</span>
          </Link>)}
        </div>
      </section>)}
    </div>
  </>;
}
