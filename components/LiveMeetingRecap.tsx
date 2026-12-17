"use client";

import { useEffect, useState } from "react";

export default function LiveMeetingRecap({ sessionId, facilitator }: { sessionId: string; facilitator: boolean }) {
  const [body, setBody] = useState(""); const [loading, setLoading] = useState(true); const [busy, setBusy] = useState(false); const [error, setError] = useState(""); const [saved, setSaved] = useState(false);
  useEffect(() => { let active = true; fetch(`/api/live/session/${sessionId}/communications?channel=recap`, { cache: "no-store" }).then(async (response) => { const result = await response.json(); if (!response.ok) throw new Error(result.error || "The recap could not be loaded."); if (active) setBody(result.recap?.body || ""); }).catch((reason) => { if (active) setError(reason instanceof Error ? reason.message : "The recap could not be loaded."); }).finally(() => { if (active) setLoading(false); }); return () => { active = false; }; }, [sessionId]);
  async function buildDraft() {
    if(!facilitator||busy)return;
    if(body.trim()&&!window.confirm("Append the shared material to your current recap draft?"))return;
    setBusy(true);setError("");setSaved(false);
    try {
      const response=await fetch(`/api/live/session/${sessionId}/communications?channel=recap&sources=shared`,{cache:"no-store"});
      const result=await response.json();
      if(!response.ok)throw Error(result.error||"Could not load shared materials.");
      const sources=(result.sources??[]) as Array<{post_type:string;title:string|null;body:string|null;scripture_reference:string|null}>;
      const clean=[...new Set(sources.map(source=>[source.scripture_reference,source.title,source.body].filter(Boolean).join("\n").trim()).filter(Boolean))];
      if(!clean.length){setError("No eligible shared materials. You can still write a recap.");return}
      const additions=clean.filter(block=>!body.includes(block)).join("\n\n");
      if(additions)setBody(current=>[current,"Shared during the meeting",additions].filter(Boolean).join("\n\n").slice(0,12000));
    }catch(reason){setError(reason instanceof Error?reason.message:"Could not prepare a draft.");}finally{setBusy(false)}
  }
  async function save() { if(!facilitator||!window.confirm("Share this recap with attendees? Check that it contains nothing private or sensitive."))return;setBusy(true); setError(""); setSaved(false); try { const response = await fetch(`/api/live/session/${sessionId}/communications`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ channel: "recap", body }) }); const result = await response.json(); if (!response.ok) throw new Error(result.error || "The recap could not be saved."); setSaved(true); } catch (reason) { setError(reason instanceof Error ? reason.message : "The recap could not be saved."); } finally { setBusy(false); } }
  return <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7"><div className="flex items-start justify-between gap-3"><div><p className="text-xs font-black uppercase tracking-widest text-blue-700">Meeting recap</p><h2 className="mt-2 text-2xl font-black text-slate-950">What we shared</h2><p className="mt-2 text-sm leading-6 text-slate-600">The facilitator can start from material already shared with the room. This never uses audio, chat, or private notes.</p></div><span aria-hidden="true">✦</span></div>{loading ? <p className="mt-5 text-sm text-slate-500">Loading recap…</p> : <><textarea value={body} onChange={(event) => setBody(event.target.value)} readOnly={!facilitator} maxLength={12000} rows={10} aria-label="Meeting recap" placeholder={facilitator ? "Share the main Scripture, themes, and next steps…" : "The facilitator has not shared a recap yet."} className="mt-5 w-full rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm leading-7 text-slate-800 read-only:resize-none"/>{facilitator && <div className="mt-3 flex flex-wrap items-center gap-2"><button type="button" disabled={busy} onClick={()=>void buildDraft()} className="rounded-xl border border-blue-800 px-4 py-3 text-sm font-bold text-blue-800 disabled:opacity-50">Build draft from shared material</button><span role="status" className="text-xs text-emerald-700">{saved ? "Recap saved for participants." : "Edits stay here until you share with attendees."}</span><button disabled={busy} onClick={() => void save()} className="rounded-xl bg-blue-800 px-4 py-3 text-sm font-black text-white disabled:opacity-50">{busy ? "Saving…" : "Review & share recap"}</button></div>}</>}{error && <p role="alert" className="mt-3 text-sm text-rose-700">{error}</p>}</section>;
}

