import Link from "next/link";

const servingWays = [
  { title: "Welcome people", text: "Help create a warm, respectful first experience at a gathering or ministry event.", href: "/events", action: "See gatherings" },
  { title: "Serve a meal", text: "Cooking with Christ needs help with preparation, setup, hospitality, serving, and cleanup.", href: "/ministries/cooking-with-christ", action: "Explore Cooking with Christ" },
  { title: "Strengthen a ministry", text: "Use your gifts in prayer, study groups, mentoring, practical care, or behind-the-scenes support.", href: "/ministries", action: "Explore ministries" },
];

export default function VolunteerPage() {
  return <main className="lfp-page pb-24"><section className="bg-slate-950 text-white"><div className="lfp-shell py-14 sm:py-20"><p className="text-xs font-black uppercase tracking-[.2em] text-sky-300">Serve with L&amp;F</p><h1 className="mt-4 max-w-4xl text-4xl font-black tracking-[-.04em] sm:text-6xl">Put faith into motion.</h1><p className="mt-5 max-w-3xl text-lg leading-8 text-slate-300">Serving is one way we care for people and point them toward Christ. You do not need a title or special training to begin; start with a real need and a willing heart.</p><Link href="/login" className="lfp-button mt-7 bg-white text-slate-950">Open L&amp;F App</Link></div></section><section className="lfp-shell py-12 sm:py-16"><p className="lfp-eyebrow">Ways to serve</p><h2 className="mt-2 text-3xl font-black text-slate-950">Find a practical next step.</h2><div className="mt-6 grid gap-4 md:grid-cols-3">{servingWays.map((way)=><article key={way.title} className="lfp-card p-6"><h3 className="text-xl font-black text-slate-950">{way.title}</h3><p className="mt-3 min-h-20 leading-7 text-slate-600">{way.text}</p><Link href={way.href} className="mt-5 inline-flex font-black text-blue-700">{way.action} →</Link></article>)}</div><p className="mt-8 max-w-3xl text-sm leading-6 text-slate-500">Some serving roles require an application, training, or leadership approval. The ministry team can help you find the right place to start.</p></section></main>;
}
