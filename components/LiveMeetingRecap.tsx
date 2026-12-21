"use client";

import { useEffect, useState } from "react";
import { buildSharedRecap, formatLegacySharedRecap } from "@/lib/lf-live/recap-draft.mjs";

export default function LiveMeetingRecap({ sessionId, facilitator }: { sessionId: string; facilitator: boolean }) {
  const [body, setBody] = useState("");
  const [initialBody, setInitialBody] = useState("");
  const [loading, setLoading] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [published, setPublished] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/live/session/${sessionId}/communications?channel=recap`, { cache: "no-store", signal: controller.signal })
      .then(async response => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "The recap could not be loaded.");
        if (controller.signal.aborted) return;
        const existing = result.recap?.body || "";
        const suggestion = facilitator && !result.recap ? result.suggestedDraft || "" : "";
        setBody(existing || suggestion);
        setInitialBody(existing);
        setPublished(Boolean(result.recap)); setLoaded(true);
        if (facilitator && !result.recap) {
          setNotice(result.autoDraft?.status === "prepared" ? "Automatic draft ready from shared meeting materials. Spoken discussion was not transcribed." + (result.autoDraft.moreSourcesAvailable ? " Only the 50 most recent shared items were considered. Review earlier meeting materials separately." : "") + (result.autoDraft.omitted ? " Some material exceeded the length limit; review the original meeting materials." : "")
            : result.autoDraft?.status === "unavailable" ? "Shared materials could not be loaded. Try again or write a recap."
            : "No eligible shared materials were found. Add your own recap below.");
        }
      }).catch(reason => { if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : "The recap could not be loaded."); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [sessionId, facilitator, attempt]);

  const dirty = facilitator && body !== initialBody;
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  async function buildDraft() {
    if (!facilitator || busy) return;
    if (body.trim() && !window.confirm("Append shared material that is not already in your recap? Your edits will be kept.")) return;
    setBusy(true); setError("");
    try {
      const response = await fetch(`/api/live/session/${sessionId}/communications?channel=recap&sources=shared`, {cache:"no-store"});
      const result = await response.json();
      if (!response.ok) throw Error(result.error || "Could not load shared materials.");
      const capNotice = result.moreSourcesAvailable ? " Only the 50 most recent shared items were checked. Review earlier meeting materials separately." : "";
      const sources = (result.sources ?? []) as Parameters<typeof buildSharedRecap>[0];
      const missing = sources.filter(source => !Object.values(buildSharedRecap([source]).content).some(value => value && body.includes(value)));
      const draft = buildSharedRecap(missing);
      const additions = formatLegacySharedRecap(draft).body;
      if (!additions) { setNotice("No missing eligible material among the items checked. You can still edit your recap." + capNotice); return; }
      if (body.includes(additions)) { setNotice("The shared-material draft is already in your recap." + capNotice); return; }
      const next = [body, additions].filter(Boolean).join("\n\n");
      if (next.length > 12000) { setNotice("The material exceeds the recap limit. Shorten your draft before appending."); return; }
      setBody(next);
      setNotice("Shared materials added. Review for sensitive information before sharing." + capNotice);
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not prepare a draft."); }
    finally { setBusy(false); }
  }

  async function save() {
    if (!facilitator || busy || !body.trim() || !window.confirm("Share this recap with attendees? Check that it contains nothing private or sensitive.")) return;
    setBusy(true); setError("");
    try {
      const response = await fetch(`/api/live/session/${sessionId}/communications`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ channel: "recap", body })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "The recap could not be saved.");
      setInitialBody(body); setPublished(true); setNotice("Recap shared with participants.");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "The recap could not be saved."); }
    finally { setBusy(false); }
  }

  return <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
    <h2 className="text-2xl font-black text-slate-950">Meeting recap</h2>
    <p className="mt-2 text-sm leading-6 text-slate-600">{facilitator ? "Review the automatic draft, edit the discussion, takeaways and next steps, then approve it for attendees. Only host-published meeting materials are included automatically; private messages, notes and audio are excluded." : "Your facilitator shares the approved recap here."}</p>
    {loading ? <p className="mt-5 text-sm text-slate-500">Loading recap…</p> : !loaded ? <button type="button" onClick={()=>{setLoading(true);setError("");setAttempt(value=>value+1)}} className="mt-4 rounded-xl border px-4 py-3 text-sm font-bold">Retry loading recap</button> : <>
      {facilitator && notice && <p className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700" role="status">{notice}</p>}
      <textarea value={body} onChange={event => setBody(event.target.value)} readOnly={!facilitator} disabled={busy} maxLength={12000} rows={12} aria-label="Meeting recap" placeholder={facilitator ? "Add the main Scripture, discussion, prayer requests approved for sharing, and next steps…" : "The facilitator has not shared a recap yet."} className="mt-4 w-full rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm leading-7 text-slate-800 read-only:resize-none"/>
      {facilitator && <div className="mt-3 flex flex-wrap items-center gap-2">
        <button type="button" disabled={busy} onClick={() => void buildDraft()} className="rounded-xl border border-blue-800 px-4 py-3 text-sm font-bold text-blue-800 disabled:opacity-50">Add shared materials</button>
        <button type="button" disabled={busy || !body.trim() || (published && !dirty)} onClick={() => void save()} className="rounded-xl bg-blue-800 px-4 py-3 text-sm font-black text-white disabled:opacity-50">{busy ? "Working…" : published ? "Approve & update shared recap" : "Approve & share recap"}</button>
        <span role="status" className="text-xs text-slate-600">{dirty ? "Unpublished edits. Share only when ready." : published ? "Shared with attendees." : "Only you can see this draft until you share."}</span>
      </div>}
    </>}
    {error && <p role="alert" className="mt-3 text-sm text-rose-700">{error}</p>}
  </section>;
}
