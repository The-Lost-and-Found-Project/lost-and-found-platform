"use client";

import Link from "next/link";
import { useState } from "react";
import { bimahScriptureHref } from "@/lib/bimah-links";

type Slide = {
  title?: string;
  body?: string;
  scripture?: string;
  discussion?: string;
  journal?: string;
};

export default function StudyViewer({
  slides,
  scriptureRefs,
  meetingUrl,
  downloadUrl,
}: {
  slides: Slide[];
  scriptureRefs?: string[];
  meetingUrl?: string | null;
  downloadUrl?: string | null;
}) {
  const [index, setIndex] = useState(0);
  const [zoom, setZoom] = useState(100);
  const slide = slides[index] || {
    title: "Study materials are being prepared.",
    body: "Check back soon.",
  };
  const scriptureReference = slide.scripture || scriptureRefs?.[0];
  const scriptureHref = bimahScriptureHref(scriptureReference);

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_18rem]">
      <section className="overflow-hidden border border-slate-200 bg-slate-50 text-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3">
          <p className="text-xs font-black uppercase tracking-[.15em] text-blue-800">Study presentation</p>
          <div className="flex items-center gap-2" aria-label="Slide text size">
            <button type="button" onClick={() => setZoom(Math.max(75, zoom - 10))} className="min-h-10 min-w-10 border border-slate-200 px-3 font-bold text-slate-700 hover:bg-blue-50" aria-label="Decrease text size">−</button>
            <span className="min-w-12 text-center text-sm font-bold text-slate-600">{zoom}%</span>
            <button type="button" onClick={() => setZoom(Math.min(150, zoom + 10))} className="min-h-10 min-w-10 border border-slate-200 px-3 font-bold text-slate-700 hover:bg-blue-50" aria-label="Increase text size">+</button>
          </div>
        </div>

        <div className="flex min-h-[28rem] items-center justify-center overflow-auto p-4 sm:p-8">
          <article style={{ fontSize: `${zoom}%` }} className="w-full max-w-4xl border-l-4 border-blue-700 bg-white px-5 py-7 sm:px-10 sm:py-12">
            <p className="text-xs font-black uppercase tracking-[.18em] text-blue-800">The Lost &amp; Found Project · Bible Study</p>
            <h2 className="mt-4 text-3xl font-black tracking-tight text-slate-950 sm:text-5xl">{slide.title}</h2>
            {slide.scripture && <p className="mt-5 font-black text-blue-800">{slide.scripture}</p>}
            {slide.body && <p className="mt-5 whitespace-pre-line text-lg leading-8 text-slate-700">{slide.body}</p>}
            {slide.discussion && <div className="mt-7 border-t border-blue-100 pt-5"><p className="text-xs font-black uppercase tracking-widest text-blue-800">Discuss</p><p className="mt-2 font-bold leading-7 text-slate-800">{slide.discussion}</p></div>}
            {slide.journal && <div className="mt-5 border-t border-amber-200 pt-5"><p className="text-xs font-black uppercase tracking-widest text-amber-800">Journal</p><p className="mt-2 font-bold leading-7 text-slate-800">{slide.journal}</p></div>}
          </article>
        </div>

        <div className="flex items-center justify-between border-t border-slate-200 bg-white p-4">
          <button type="button" disabled={index === 0} onClick={() => setIndex(index - 1)} className="min-h-11 px-3 font-bold text-slate-600 hover:text-blue-800 disabled:opacity-40">← Previous</button>
          <span className="text-sm font-bold text-slate-500">{Math.min(index + 1, slides.length || 1)} / {slides.length || 1}</span>
          <button type="button" disabled={index >= slides.length - 1} onClick={() => setIndex(index + 1)} className="min-h-11 px-3 font-black text-blue-800 hover:text-blue-950 disabled:opacity-40">Next →</button>
        </div>
      </section>

      <aside className="space-y-7">
        <section className="border-b border-slate-200 pb-6">
          <h3 className="text-lg font-black text-slate-950">Study tools</h3>
          <div className="mt-3 grid gap-1">
            {meetingUrl && <a href={meetingUrl} target="_blank" rel="noreferrer" className="border-b border-slate-200 py-3 font-bold text-blue-800 hover:text-blue-950">Join live study →</a>}
            {scriptureHref && <Link href={scriptureHref} className="border-b border-slate-200 py-3 font-bold text-blue-800 hover:text-blue-950">Read {scriptureReference} in Bimah →</Link>}
            {downloadUrl && <a href={downloadUrl} target="_blank" rel="noreferrer" className="border-b border-slate-200 py-3 font-bold text-blue-800 hover:text-blue-950">Download resources ↓</a>}
          </div>
        </section>

        <section>
          <h3 className="text-lg font-black text-slate-950">In this study</h3>
          <nav aria-label="Study sections" className="mt-3">
            {slides.map((item, itemIndex) => (
              <button
                type="button"
                key={itemIndex}
                aria-current={itemIndex === index ? "step" : undefined}
                onClick={() => setIndex(itemIndex)}
                className={`block w-full border-b border-slate-200 py-3 pl-3 text-left text-sm font-bold transition-colors ${itemIndex === index ? "border-l-2 border-l-blue-700 bg-blue-50/70 text-blue-900" : "border-l-2 border-l-transparent text-slate-700 hover:bg-slate-50 hover:text-blue-900"}`}
              >
                <span className="mr-2 text-xs font-black text-slate-400">{itemIndex + 1}.</span>{item.title || "Study point"}
              </button>
            ))}
          </nav>
        </section>
      </aside>
    </div>
  );
}
