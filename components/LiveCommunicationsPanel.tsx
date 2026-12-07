"use client";

import { useCallback, useEffect, useState } from "react";

type Message = { id: string; sender_user_id: string; recipient_user_id: string | null; body: string; created_at: string };
type Channel = "notes" | "room" | "facilitator";
type Person = { id: string; name: string };

export default function LiveCommunicationsPanel({ sessionId, facilitator }: { sessionId: string; facilitator: boolean }) {
  const [channel, setChannel] = useState<Channel>("room");
  const [notes, setNotes] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [people, setPeople] = useState<Person[]>([]);
  const [recipientUserId, setRecipientUserId] = useState("");
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);
  const base = `/api/live/session/${sessionId}/communications`;

  const loadNotes = useCallback(async () => {
    const response = await fetch(`${base}?channel=notes`, { cache: "no-store" });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Private notes could not be loaded.");
    setNotes(result.body || "");
    setError("");
  }, [base]);
  const loadMessages = useCallback(async () => {
    const response = await fetch(`${base}?channel=${channel}${channel === "facilitator" && facilitator && recipientUserId ? `&participantId=${encodeURIComponent(recipientUserId)}` : ""}`, { cache: "no-store" });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Messages could not be loaded.");
    setMessages(result.messages || []);
    setError("");
    if (Array.isArray(result.participants)) { setPeople(result.participants); if (!recipientUserId && result.participants[0]) setRecipientUserId(result.participants[0].id); }
  }, [base, channel, recipientUserId]);

  useEffect(() => {
    const load = channel === "notes" ? loadNotes : loadMessages;
    void load().catch((reason) => setError(reason instanceof Error ? reason.message : "Could not load this section."));
  }, [channel, refresh, loadMessages, loadNotes]);
  useEffect(() => {
    if (channel === "notes") return;
    const timer = setInterval(() => setRefresh((value) => value + 1), 5000);
    return () => clearInterval(timer);
  }, [channel]);

  async function saveNotes(value: string) {
    setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch(base, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ body: value }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Notes could not be saved.");
      setNotice("Saved privately to your account.");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Notes could not be saved."); }
    finally { setBusy(false); }
  }
  async function send(event: React.FormEvent) {
    event.preventDefault();
    if (!draft.trim()) return;
    setBusy(true); setError("");
    try {
      const response = await fetch(base, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ channel, body: draft, recipientUserId }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Message could not be sent.");
      setDraft(""); await loadMessages();
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Message could not be sent."); }
    finally { setBusy(false); }
  }

  return <section className="mt-3 rounded-2xl border border-white/10 bg-[#0c1b2c] p-4" aria-label="Meeting communications">
    <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Meeting communications">
      {(["room", "facilitator", "notes"] as Channel[]).map((item) => <button key={item} role="tab" aria-selected={channel === item} onClick={() => setChannel(item)} className={`rounded-full px-3 py-2 text-xs font-bold ${channel === item ? "bg-[#d9bd7d] text-[#07111f]" : "bg-white/5 text-slate-300"}`}>{item === "room" ? "Room chat" : item === "facilitator" ? facilitator ? "Participant messages" : "Message facilitator" : "My private notes"}</button>)}
    </div>
    {channel === "notes" ? <div className="mt-3"><p className="mb-2 text-xs text-slate-400">Only you can read these notes. They are saved to your account.</p><textarea value={notes} onChange={(event) => setNotes(event.target.value)} maxLength={20000} rows={6} aria-label="My private meeting notes" className="w-full rounded-xl border border-white/10 bg-[#07111f] p-3 text-sm leading-6 text-white" placeholder="Write a thought, prayer, or question to revisit later…"/><div className="mt-2 flex items-center justify-between"><span className="text-xs text-slate-500">{notice}</span><button disabled={busy} onClick={() => void saveNotes(notes)} className="rounded-lg bg-[#d9bd7d] px-4 py-2 text-xs font-black text-[#07111f] disabled:opacity-50">{busy ? "Saving…" : "Save notes"}</button></div></div> : <>{channel === "facilitator" && facilitator && <label className="mt-3 block text-xs font-bold text-slate-300">Private conversation with<select value={recipientUserId} onChange={(event) => setRecipientUserId(event.target.value)} className="mt-1 block w-full rounded-lg border border-white/10 bg-[#07111f] px-3 py-2 text-sm text-white">{people.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}</select></label>}<div className="mt-3 max-h-64 space-y-2 overflow-y-auto" aria-live="polite">{messages.map((message) => <article key={message.id} className="rounded-xl bg-white/[.04] p-3"><p className="whitespace-pre-wrap text-sm text-slate-100">{message.body}</p><time className="mt-1 block text-[10px] text-slate-500">{new Date(message.created_at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}{channel === "facilitator" && message.recipient_user_id ? " · private to facilitator" : ""}</time></article>)}{!messages.length && <p className="rounded-xl border border-dashed border-white/10 p-4 text-center text-xs text-slate-500">{channel === "room" ? "Start the room conversation." : "Your private facilitator conversation will appear here."}</p>}</div><form onSubmit={send} className="mt-3 flex gap-2"><label className="sr-only" htmlFor="live-message">{channel === "room" ? "Room message" : "Private message to facilitator"}</label><input id="live-message" value={draft} onChange={(event) => setDraft(event.target.value)} maxLength={4000} className="min-w-0 flex-1 rounded-xl border border-white/10 bg-[#07111f] px-3 py-2 text-sm text-white" placeholder={channel === "room" ? "Write to everyone in this meeting…" : facilitator ? "Reply privately to this participant…" : "Write privately to the facilitator…"}/><button disabled={busy || !draft.trim()} className="rounded-xl bg-[#d9bd7d] px-4 py-2 text-xs font-black text-[#07111f] disabled:opacity-50">Send</button></form></>}
    {error && <p role="alert" className="mt-2 text-xs text-rose-200">{error}</p>}
  </section>;
}
