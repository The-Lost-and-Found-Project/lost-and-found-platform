"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { bimahHomeHref } from "@/lib/bimah-links";

type Destination = { href: string; label: string; description: string; keywords: string };
type Section = { title: string; destinations: Destination[] };

const sections: Section[] = [
  { title: "Scripture & studies", destinations: [
    { href: "/studies", label: "Bible studies", description: "Find a study to read, discuss, and apply.", keywords: "bible scripture group study lessons" },
    { href: bimahHomeHref(), label: "Bimah app", description: "Open the Bimah home screen for Scripture reading and deeper study.", keywords: "read bible verses word study companion" },
    { href: "/learn", label: "Learning Lab", description: "Practice Bible knowledge and study skills.", keywords: "trivia context geography language observation" },
    { href: "/learn/assessments", label: "Spiritual gifts & relationship quizzes", description: "Take a private spiritual gifts or relationship reflection.", keywords: "spiritual gifts love language assessment quiz test personal reflections" },
    { href: "/memory", label: "Memory verses", description: "Practice and review Scripture you are learning.", keywords: "memorize recall review" },
    { href: "/resources", label: "Resources", description: "Browse Scripture-centered resources and ministry help.", keywords: "resource materials teaching help" },
    { href: "/library?type=devotional", label: "Devotionals", description: "Choose a short Scripture-centered daily reflection.", keywords: "daily devotional quiet time reset" },
  ] },
  { title: "Prayer & care", destinations: [
    { href: "/prayer", label: "Prayer", description: "Share a request or pray for someone in the community.", keywords: "request pray needs intercession" },
    { href: "/prayer/my-requests", label: "My prayer journey", description: "Return to requests you have shared and record what happened next.", keywords: "my prayer history answered" },
    { href: "/directory", label: "Care resources", description: "Find practical support and trusted resources.", keywords: "help support crisis care" },
  ] },
  { title: "People & gatherings", destinations: [
    { href: "/community", label: "Community", description: "See prayer, praise, testimony, and encouragement.", keywords: "people feed posts encouragement" },
    { href: "/ministries", label: "Ministry spaces", description: "Find a ministry and the people connected to it.", keywords: "Forge Hearth Foundry groups" },
    { href: "/events", label: "Gatherings", description: "Find upcoming gatherings and respond to invitations.", keywords: "calendar meetings RSVP live" },
    { href: "/testimonies", label: "Stories of faith", description: "Read how God is at work in people’s lives.", keywords: "testimony stories praise" },
  ] },
  { title: "Your account", destinations: [
    { href: "/more", label: "Profile & preferences", description: "Manage your profile, privacy, notifications, and account.", keywords: "me profile settings account password alerts" },
    { href: "/support", label: "Help & support", description: "Get help using the app or tell us what needs attention.", keywords: "feedback contact support" },
  ] },
];

const categories = [
  { href: "/studies", label: "Scripture & studies", note: "Read, study, and grow in God’s Word.", icon: "book" },
  { href: "/prayer", label: "Prayer & care", note: "Find prayer support and care in the journey.", icon: "prayer" },
  { href: "/community", label: "People & gatherings", note: "Connect with others and find a place to belong.", icon: "people" },
  { href: "/more", label: "My account", note: "Update your profile and preferences.", icon: "person" },
];

export default function FindDirectory() {
  const [query, setQuery] = useState("");
  const normalized = query.trim().toLocaleLowerCase();
  const results = useMemo(() => sections.map(section => ({
    ...section,
    destinations: section.destinations.filter(item => `${item.label} ${item.description} ${item.keywords}`.toLocaleLowerCase().includes(normalized)),
  })).filter(section => section.destinations.length > 0), [normalized]);
  const resultCount = results.reduce((sum, section) => sum + section.destinations.length, 0);

  return <>
    <label htmlFor="destination-search" className="sr-only">Search places and tools in the app</label>
    <div className="relative mt-7 max-w-3xl">
      <span aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-xl text-slate-400">⌕</span>
      <input id="destination-search" type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Search studies, prayer, gatherings…" className="w-full rounded-2xl border border-slate-300 bg-white py-4 pl-12 pr-4 text-base font-semibold text-slate-950 shadow-sm outline-none placeholder:font-medium placeholder:text-slate-400 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100" />
      {normalized && <p aria-live="polite" className="mt-2 text-sm font-semibold text-slate-500">{resultCount ? `${resultCount} ${resultCount === 1 ? "place" : "places"} found` : "No matches. Try a broader word, such as “study” or “prayer.”"}</p>}
    </div>
    {!normalized && <nav aria-label="Learning shortcuts" className="mt-5 flex flex-wrap gap-2">
      <Link href="/learn" className="lfp-button border border-blue-200 bg-blue-50 text-blue-900">Learning Lab <span aria-hidden="true">→</span></Link>
      <Link href="/learn/assessments" className="lfp-button border border-blue-200 bg-blue-50 text-blue-900">Spiritual gifts &amp; relationship quizzes <span aria-hidden="true">→</span></Link>
    </nav>}
    {!normalized ? <div className="mt-7 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {categories.map(category => <Link key={category.label} href={category.href} className="group flex min-h-36 items-start gap-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-blue-50 text-blue-700"><CategoryIcon name={category.icon}/></span>
        <span className="min-w-0 flex-1"><span className="flex items-center justify-between gap-2"><span className="font-black text-slate-950">{category.label}</span><span aria-hidden="true" className="text-blue-700 transition group-hover:translate-x-1">→</span></span><span className="mt-2 block text-sm leading-6 text-slate-600">{category.note}</span></span>
      </Link>)}
    </div> : <div className="mt-7 space-y-7">
      {results.map(section => <section key={section.title} aria-label={section.title}>
        <h2 className="text-lg font-black tracking-tight text-slate-950">{section.title}</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {section.destinations.map(item => <Link key={item.href} href={item.href} className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-blue-200 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600">
            <span className="flex items-center justify-between gap-3"><span className="text-base font-black text-slate-950">{item.label}</span><span aria-hidden="true" className="text-blue-700 transition group-hover:translate-x-1">→</span></span>
            <span className="mt-2 block text-sm leading-6 text-slate-600">{item.description}</span>
          </Link>)}
        </div>
      </section>)}
    </div>}
  </>;
}

function CategoryIcon({ name }: { name: string }) {
  const common={viewBox:"0 0 24 24",fill:"none",stroke:"currentColor",strokeWidth:"1.8",strokeLinecap:"round" as const,strokeLinejoin:"round" as const,"aria-hidden":true as const,className:"h-6 w-6"};
  if(name==="book")return <svg {...common}><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v17H6.5A2.5 2.5 0 0 0 4 22z"/><path d="M4 5.5v14A2.5 2.5 0 0 1 6.5 17H20"/></svg>;
  if(name==="prayer")return <svg {...common}><path d="M12 20.2s-7.8-4.6-7.8-10.1A4.2 4.2 0 0 1 12 7.4a4.2 4.2 0 0 1 7.8 2.7c0 5.5-7.8 10.1-7.8 10.1Z"/><path d="M12 7.4v9.8M8.7 11.2h6.6"/></svg>;
  if(name==="people")return <svg {...common}><circle cx="9" cy="8" r="3"/><path d="M3 20v-1.2a6 6 0 0 1 12 0V20zM16 5.5a3 3 0 0 1 0 5.8M18 14a5 5 0 0 1 3 4.6V20h-3"/></svg>;
  return <svg {...common}><circle cx="12" cy="8" r="3.5"/><path d="M4.5 21v-1.5a7.5 7.5 0 0 1 15 0V21z"/></svg>;
}
