"use client";

import { useState } from "react";
import { validateOutreachCaptions } from "@/lib/social-outreach/policy.mjs";

const categories = ["Scripture & encouragement", "Biblical teaching", "Prayer encouragement", "Marriage & relationships", "Public ministry announcement", "Bimah resources"] as const;
const field = "w-full min-w-0 rounded-lg border border-[#d9d5cb] bg-white px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#78856d]";

export default function SocialOutreachComposer() {
  const [facebook, setFacebook] = useState(true);
  const [instagram, setInstagram] = useState(true);
  const [category, setCategory] = useState<string>(categories[0]);
  const [caption, setCaption] = useState("");
  const [customize, setCustomize] = useState(false);
  const [instagramCaption, setInstagramCaption] = useState("");
  const [message, setMessage] = useState("");
  const igText = customize ? instagramCaption : caption;
  const ready = validateOutreachCaptions({ facebook, instagram, facebookCaption: caption, instagramCaption: igText }).ok;

  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setMessage("Caption copied. Nothing has been published.");
    } catch {
      setMessage("Clipboard unavailable. Select and copy the caption manually.");
    }
  }

  return (
    <section className="min-w-0 space-y-5 pb-16">
      <header className="space-y-2 border-b border-[#d9d5cb] pb-4">
        <p className="text-xs font-bold uppercase tracking-widest text-[#536449]">Communication &amp; reports</p>
        <h1 className="text-2xl font-black tracking-tight sm:text-3xl">Social Media &amp; Outreach</h1>
        <p className="text-sm text-[#55594f]">Prepare public ministry content for Facebook and Instagram.</p>
      </header>
      <div role="status" className="rounded-lg border border-[#d9d5cb] bg-[#fbfaf7] p-3 text-sm">
        <strong>Manual handoff only.</strong> Direct publishing is disabled pending Meta developer authorization. Captions are temporary and are not saved after leaving this page.
      </div>
      <div className="grid min-w-0 gap-5 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-4">
          <fieldset className="space-y-2 border-b border-[#d9d5cb] pb-4">
            <legend className="mb-2 text-sm font-bold">Intended destinations</legend>
            <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={facebook} onChange={e=>setFacebook(e.target.checked)} /><span className="min-w-0 break-words">Facebook · The Lost and Found Project</span></label>
            <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={instagram} onChange={e=>setInstagram(e.target.checked)} /><span className="min-w-0 break-words">Instagram · @lostandfoundproject26</span></label>
            <p className="text-xs text-[#55594f]">These are intended destinations, not verified API connections. Never use a personal or Rare of Breed account.</p>
          </fieldset>
          <label className="block space-y-1 text-sm font-bold">Category<select className={field} value={category} onChange={e=>setCategory(e.target.value)}>{categories.map(item=><option key={item}>{item}</option>)}</select></label>
          <label className="block space-y-1 text-sm font-bold">Caption<textarea className={field} rows={7} value={caption} onChange={e=>{setCaption(e.target.value);setMessage("");}} placeholder="Write a public, Scripture-centered message." /></label>
          {instagram && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={customize} onChange={e=>{setCustomize(e.target.checked);if(e.target.checked)setInstagramCaption(caption);}} /> Customize Instagram caption</label>}
          {instagram && customize && <label className="block space-y-1 text-sm font-bold">Instagram caption<textarea className={field} rows={5} value={instagramCaption} onChange={e=>{setInstagramCaption(e.target.value);setMessage("");}} /></label>}
          {instagram && <p className="text-xs text-[#55594f]">{igText.length}/2200 Instagram characters. Add approved photos or video in Meta Business Suite.</p>}
          <p className="text-sm text-[#55594f]">Use only public information and licensed Scripture. Do not include private prayer requests, counseling details or member information.</p>
          <div className="flex flex-wrap gap-2">
            {facebook && <button type="button" disabled={!ready} onClick={()=>void copy(caption)} className="rounded-lg bg-[#536449] px-3 py-2 text-sm font-bold text-white disabled:opacity-50">Copy Facebook caption</button>}
            {instagram && <button type="button" disabled={!ready} onClick={()=>void copy(igText)} className="rounded-lg bg-[#536449] px-3 py-2 text-sm font-bold text-white disabled:opacity-50">Copy Instagram caption</button>}
            <a href="https://business.facebook.com/" target="_blank" rel="noopener noreferrer" className="rounded-lg border border-[#d9d5cb] bg-white px-3 py-2 text-sm font-bold">Open Meta Business Suite</a>
          </div>
          <p aria-live="polite" className="text-sm text-[#536449]">{message}</p>
        </div>
        <aside className="min-w-0 space-y-3">
          <h2 className="text-lg font-bold">Caption previews</h2>
          {!facebook && !instagram && <p className="text-sm">Select a destination to see its preview.</p>}
          {facebook && <Preview name="Facebook" account="The Lost and Found Project" caption={caption}/>}
          {instagram && <Preview name="Instagram" account="@lostandfoundproject26" caption={igText}/>}
        </aside>
      </div>
    </section>
  );
}

function Preview({ name, account, caption }: { name: string; account: string; caption: string }) {
  return <section className="min-w-0 rounded-lg border border-[#d9d5cb] bg-white p-4">
    <p className="text-xs font-bold uppercase tracking-wide text-[#536449]">{name}</p>
    <h3 className="mt-1 break-words text-sm font-bold">{account}</h3>
    <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-6 [overflow-wrap:anywhere]">{caption || "Your caption will appear here."}</p>
  </section>;
}
