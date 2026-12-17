"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type Message = { id: string; sender_user_id: string; recipient_user_id: string | null; body: string; created_at: string; mine: boolean; senderName: string };
type Channel = "notes" | "room" | "facilitator";
type Person = { id: string; name: string };

export default function LiveCommunicationsPanel({ sessionId, facilitator, roomId, onActivity, chatJump }: { sessionId: string; facilitator: boolean; roomId: string|null; onActivity?: (message:string)=>void; chatJump?:{channel:"room"|"private";index:number}|null }) {
  const [channel, setChannel] = useState<Channel>("room");
  const [facilitatorName,setFacilitatorName]=useState("Facilitator");
  const [unread,setUnread]=useState({room:0,privateChat:0});
  const seen=useRef<{room:Set<string>|null;privateChat:Set<string>|null}>({room:null,privateChat:null});
  const [notes, setNotes] = useState("");
  const [savedNotes,setSavedNotes]=useState<string|null>(null);
  const autosaveAttempt=useRef<string|null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [people, setPeople] = useState<Person[]>([]);
  const [recipientUserId, setRecipientUserId] = useState("");
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);
  const base = `/api/live/session/${sessionId}/communications`;

  useEffect(()=>{
    let pending=false;
    const controller=new AbortController();
    seen.current={room:null,privateChat:null};setUnread({room:0,privateChat:0});
    async function check(){
      if(pending||document.visibilityState==="hidden"||controller.signal.aborted)return;
      pending=true;
      try{
        const response=await fetch(base+"?channel=alerts",{cache:"no-store",signal:controller.signal});
        if(!response.ok||controller.signal.aborted)return;
        const data=await response.json();
        if(controller.signal.aborted)return;
        for(const key of ["room","privateChat"] as const){
          if(!Array.isArray(data[key])){seen.current[key]=null;continue}
          const ids:string[]=data[key].filter((id:unknown):id is string=>typeof id==="string");
          const previous=seen.current[key];
          seen.current[key]=new Set(ids);
          if(!previous)continue;
          const count=ids.filter(id=>!previous.has(id)).length;
          if(count){
            setUnread(current=>({...current,[key]:Math.min(100,current[key]+count)}));
            onActivity?.(key==="room"?"New room chat message":"New private chat message");
          }
        }
      }catch{/* Leave the prior badge in place on temporary network errors. */}finally{pending=false}
    }
    void check();
    const timer=window.setInterval(()=>void check(),6000);
    const onVisible=()=>void check();
    document.addEventListener("visibilitychange",onVisible);
    return()=>{controller.abort();window.clearInterval(timer);document.removeEventListener("visibilitychange",onVisible)};
  },[base,roomId,onActivity]);

  function selectChannel(next:Channel){
    if(next!==channel){setMessages([]);setChannel(next);setDraft("");}
    if(next==="room"||next==="facilitator"){const key=next==="room"?"room":"privateChat";setUnread(current=>({...current,[key]:0}));}
  }
  useEffect(()=>{
    if(!chatJump)return;
    const next=chatJump.channel==="room"?"room":"facilitator";
    setMessages([]);setDraft("");setChannel(next);setRefresh(value=>value+1);
    setUnread(current=>({...current,[next==="room"?"room":"privateChat"]:0}));
  },[chatJump]);
  const loadNotes = useCallback(async () => {
    const response = await fetch(`${base}?channel=notes`, { cache: "no-store" });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Private notes could not be loaded.");
    setNotes(result.body || "");setSavedNotes(result.body||"");
    setError("");
  }, [base]);
  const loadMessages = useCallback(async (signal?:AbortSignal) => {
    const response = await fetch(`${base}?channel=${channel}${channel === "facilitator" && facilitator && recipientUserId ? `&participantId=${encodeURIComponent(recipientUserId)}` : ""}`, { cache: "no-store", signal });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Messages could not be loaded.");
    if(signal?.aborted)return;
    setMessages(result.messages || []);
    if(typeof result.facilitatorName==="string")setFacilitatorName(result.facilitatorName);
    setError("");
    if (Array.isArray(result.participants)) { setPeople(result.participants); if (!recipientUserId && result.participants[0]) setRecipientUserId(result.participants[0].id); }
  }, [base, channel, facilitator, recipientUserId]);

  useEffect(() => {
    const controller=new AbortController();
    if(channel!=="notes"&&refresh===0)setMessages([]);
    if(channel==="notes"&&savedNotes!==null)return;
    if(channel==="room"&&roomId){setMessages([]);setError("");return}
    const load = channel === "notes" ? loadNotes : () => loadMessages(controller.signal);
    void load().catch((reason) => {if(!controller.signal.aborted)setError(reason instanceof Error ? reason.message : "Could not load this section.")});
    return()=>controller.abort();
  }, [channel, refresh, loadMessages, loadNotes, roomId, savedNotes]);
  useEffect(() => {
    if (channel === "notes" || (channel==="room"&&roomId)) return;
    const timer = setInterval(() => setRefresh((value) => value + 1), 5000);
    return () => clearInterval(timer);
  }, [channel,roomId]);

  const saveNotes=useCallback(async(value:string)=>{
    setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch(base, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ body: value }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Notes could not be saved.");
      setSavedNotes(value);setNotice("Saved privately to your account.");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Notes could not be saved."); }
    finally { setBusy(false); }
  },[base]);
  const notesDirty=savedNotes!==null&&savedNotes!==notes;
  useEffect(()=>{
    if(!notesDirty||busy||autosaveAttempt.current===notes)return;
    const timer=window.setTimeout(()=>{autosaveAttempt.current=notes;void saveNotes(notes)},900);
    return()=>window.clearTimeout(timer);
  },[notes,notesDirty,busy,saveNotes]);
  useEffect(()=>{
    if(!notesDirty)return;
    const warn=(event:BeforeUnloadEvent)=>{event.preventDefault();event.returnValue=""};
    window.addEventListener("beforeunload",warn);return()=>window.removeEventListener("beforeunload",warn);
  },[notesDirty]);
  async function send(event: React.FormEvent) {
    event.preventDefault();
    if (!draft.trim()||busy||(channel==="room"&&roomId)) return;
    setBusy(true); setError("");
    try {
      const response = await fetch(base, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ channel, body: draft, recipientUserId }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Message could not be sent.");
      setDraft(""); setRefresh(value=>value+1);
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Message could not be sent."); }
    finally { setBusy(false); }
  }

  return <section className="mt-3 rounded-2xl border border-white/10 bg-[#0c1b2c] p-4" aria-label="Meeting communications">
    <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Meeting communications">
      {(["room", "facilitator", "notes"] as Channel[]).map((item) => <button key={item} role="tab" aria-selected={channel === item} onClick={() => {if(item===channel||!draft.trim()||window.confirm("Switch chat and discard this unsent message?"))selectChannel(item)}} className={`rounded-full px-3 py-2 text-xs font-bold ${channel === item ? "bg-[#d9bd7d] text-[#07111f]" : "bg-white/5 text-slate-300"}`}>{item === "room" ? "Room chat" : item === "facilitator" ? "Private chat" : "My private notes"}{item!=="notes"&&unread[item==="room"?"room":"privateChat"]>0&&<span className="ml-1 rounded-full bg-amber-200 px-1.5 text-[#07111f]" aria-label="New messages">{unread[item==="room"?"room":"privateChat"]>99?"99+":unread[item==="room"?"room":"privateChat"]}</span>}</button>)}
    </div>
    {channel === "notes" ? <div className="mt-3"><p className="mb-2 text-xs text-slate-400">Only you can read these notes. Changes are saved privately to your account.</p><textarea value={notes} disabled={savedNotes===null} onChange={(event) => setNotes(event.target.value)} maxLength={20000} rows={6} aria-label="My private meeting notes" className="w-full rounded-xl border border-white/10 bg-[#07111f] p-3 text-sm leading-6 text-white" placeholder="Write a thought, prayer, or question to revisit later…"/><div className="mt-2 flex items-center justify-between"><span className="text-xs text-slate-500">{notice}</span><button disabled={busy||savedNotes===null} onClick={() => void saveNotes(notes)} className="rounded-lg bg-[#d9bd7d] px-4 py-2 text-xs font-black text-[#07111f] disabled:opacity-50">{busy ? "Saving…" : "Save notes"}</button></div></div> : channel==="room"&&roomId?<p className="mt-3 text-xs text-slate-300">Main-room chat is unavailable in a breakout room.</p>:<>{channel === "facilitator" && facilitator && <label className="mt-3 block text-xs font-bold text-slate-300">Private conversation with<select value={recipientUserId} onChange={(event) => {setMessages([]);setDraft("");setRecipientUserId(event.target.value)}} className="mt-1 block w-full rounded-lg border border-white/10 bg-[#07111f] px-3 py-2 text-sm text-white">{people.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}</select></label>}{channel==="facilitator"&&<p className="mt-3 text-xs text-slate-300">{facilitator?"Only you and the selected participant can read this conversation.":`Private conversation with ${facilitatorName}. Only the two of you can read it.`}</p>}<div className="mt-3 max-h-64 space-y-2 overflow-y-auto" aria-label="Messages">{messages.map((message) => <article key={message.id} className="rounded-xl bg-white/[.04] p-3"><strong className="text-xs text-[#f0d79e]">{message.mine?"You":message.senderName||"Meeting participant"}</strong><p className="whitespace-pre-wrap text-sm text-slate-100">{message.body}</p><time className="mt-1 block text-[10px] text-slate-500">{new Date(message.created_at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</time></article>)}{!messages.length && <p className="rounded-xl border border-dashed border-white/10 p-4 text-center text-xs text-slate-500">{channel === "room" ? "Start the room conversation." : "Your private facilitator conversation will appear here."}</p>}</div><form onSubmit={send} className="mt-3 flex gap-2"><label className="sr-only" htmlFor="live-message">{channel === "room" ? "Room message" : "Private message to facilitator"}</label><input id="live-message" value={draft} onChange={(event) => setDraft(event.target.value)} maxLength={4000} className="min-w-0 flex-1 rounded-xl border border-white/10 bg-[#07111f] px-3 py-2 text-sm text-white" placeholder={channel === "room" ? "Write to everyone in this meeting…" : facilitator ? "Reply privately to this participant…" : "Write privately to the facilitator…"}/><button disabled={busy || !draft.trim()} className="rounded-xl bg-[#d9bd7d] px-4 py-2 text-xs font-black text-[#07111f] disabled:opacity-50">Send</button></form></>}
    {error && <p role="alert" className="mt-2 text-xs text-rose-200">{error}</p>}
  </section>;
}

