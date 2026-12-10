"use client";
import {useCallback,useEffect,useRef,useState} from "react";
type Message={id:string;body:string;name?:string;createdAt:string;mine:boolean;unread?:boolean};
type Cursor={createdAt:string;id:string};
type Thread={id:string;name:string;unread:number};
const btn="rounded-lg bg-[#d9bd7d] px-3 py-2 text-xs font-bold text-[#07111f] disabled:opacity-50";
const mergeMessages=(older:Message[],newer:Message[])=>[...new Map([...older,...newer].map(m=>[m.id,m])).values()].sort((a,b)=>a.createdAt.localeCompare(b.createdAt)||a.id.localeCompare(b.id));
function Conversation({endpoint,kind,roomId=null,attendeeId=null,active=true,readOnly=false,onActivity}:{endpoint:string;kind:"room"|"private";roomId?:string|null;attendeeId?:string|null;active?:boolean;readOnly?:boolean;onActivity?:(message:string)=>void}){
 const [messages,setMessages]=useState<Message[]>([]),[draft,setDraft]=useState(""),[busy,setBusy]=useState(false),[ready,setReady]=useState(false),[notice,setNotice]=useState(""),[canModerate,setCanModerate]=useState(false),[cursor,setCursor]=useState<Cursor|null>(null),[hasMore,setHasMore]=useState(false),[loadingOlder,setLoadingOlder]=useState(false);
 const knownMessageIds=useRef<Set<string>|null>(null);
 const baseQuery=kind==="room"?"?room="+encodeURIComponent(roomId??"main"):attendeeId?"?attendee="+encodeURIComponent(attendeeId):"";
 const load=useCallback(async(signal?:AbortSignal,before?:Cursor|null)=>{try{
  const query=baseQuery+(before?"&":"?")+(before?"beforeCreatedAt="+encodeURIComponent(before.createdAt)+"&beforeId="+encodeURIComponent(before.id):"");
  const response=await fetch(endpoint+query,{cache:"no-store",signal});const data=await response.json();
  if(!response.ok)throw Error(data.error||"Conversation unavailable.");if(signal?.aborted)return;
  const page:Message[]=data.messages??[];
  if(!before&&knownMessageIds.current){const fresh=page.filter(message=>!knownMessageIds.current?.has(message.id)&&!message.mine);if(fresh.length)onActivity?.(fresh.length===1?"New room message":"New room messages")}
  knownMessageIds.current=new Set([...(knownMessageIds.current??[]),...page.map(message=>message.id)]);
  if(before){setMessages(current=>mergeMessages(page,current));setCursor(data.nextCursor??null);setHasMore(data.hasMore===true)}
  else {setMessages(current=>current.length&&hasMore?mergeMessages(current,page):page);if(!hasMore){setCursor(data.nextCursor??null);setHasMore(data.hasMore===true)}}
  setCanModerate(kind==="room"&&data.host===true);setReady(true);setNotice("");
 }catch(e){if(signal?.aborted)return;if(!ready){setMessages([]);setReady(false);setCanModerate(false)}setNotice(e instanceof Error?e.message:"Unable to load messages.");}},[endpoint,baseQuery,kind,hasMore,ready,onActivity]);
 useEffect(()=>{if(!active)return;const controller=new AbortController();const initial=window.setTimeout(()=>void load(controller.signal),0);const timer=window.setInterval(()=>void load(controller.signal),5000);return()=>{controller.abort();window.clearTimeout(initial);window.clearInterval(timer)}},[active,load]);
 async function send(read=false){
  if(busy||!ready||(!read&&!draft.trim()))return;setBusy(true);setNotice("");
  try{
   if(read){const ids=messages.filter(m=>m.unread).map(m=>m.id);for(let i=0;i<ids.length;i+=100){const response=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"read",attendeeId,ids:ids.slice(i,i+100)})});const data=await response.json();if(!response.ok)throw Error(data.error||"Could not mark messages as read.")}}
   else {const payload=kind==="room"?{body:draft,roomId}:{body:draft,attendeeId};const response=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});const data=await response.json();if(!response.ok)throw Error(data.error||"Request failed.");setDraft("")}
   await load();
  }catch(e){setNotice(e instanceof Error?e.message:"Request failed.");}finally{setBusy(false)}
 }
 async function remove(id:string){if(!canModerate||busy||!ready||!window.confirm("Remove this message from the room chat?"))return;setBusy(true);setNotice("");try{const response=await fetch(endpoint,{method:"DELETE",headers:{"Content-Type":"application/json"},body:JSON.stringify({id,roomId})});const data=await response.json();if(!response.ok)throw Error(data.error);await load();}catch(e){setNotice(e instanceof Error?e.message:"Could not remove message.");}finally{setBusy(false)}}
 return <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-1.5">
  <p className="shrink-0 text-[11px] leading-4 text-slate-300">{readOnly?"Host view · messages are visible here; join the room to participate.":kind==="room"?"Visible to authorized attendees in this room.":"Private between you and the assigned meeting facilitator. Not part of the room chat or recap."}</p>
  {hasMore&&<button type="button" disabled={busy||loadingOlder||!cursor} onClick={async()=>{if(!cursor)return;setLoadingOlder(true);await load(undefined,cursor);setLoadingOlder(false)}} className="self-center text-xs font-bold underline">{loadingOlder?"Loading…":"Load older messages"}</button>}
  <div className="min-h-0 flex-1 space-y-2 overflow-y-auto overscroll-contain rounded-lg border border-white/10 p-2" aria-label="Messages">
   {ready&&!messages.length&&<p className="text-sm text-slate-400">No messages yet.</p>}{!ready&&<p className="text-sm text-slate-400">Connecting to conversation…</p>}
   {messages.map(m=><article key={m.id} className="border-b border-white/10 pb-2"><div className="flex flex-wrap items-center justify-between gap-1 text-xs"><strong>{m.mine?"You":m.name??"Other participant"}{m.unread?" · New":""}</strong><span className="text-slate-400">{new Date(m.createdAt).toLocaleTimeString([],{hour:"numeric",minute:"2-digit"})}</span></div><p className="whitespace-pre-wrap text-sm [overflow-wrap:anywhere]">{m.body}</p>{canModerate&&!readOnly&&<button type="button" disabled={busy||!ready} onClick={()=>void remove(m.id)} className="mt-1 text-xs font-bold text-rose-200 underline">Remove message</button>}</article>)}
  </div>
  {kind==="private"&&messages.some(m=>m.unread)&&<button type="button" disabled={busy||!ready} onClick={()=>void send(true)} className="text-xs font-bold underline">Mark displayed messages as read</button>}
  {!readOnly&&<form onSubmit={e=>{e.preventDefault();void send()}} className="flex shrink-0 items-end gap-1"><label className="min-w-0 flex-1 text-xs font-bold">{kind==="private"?"Private message":"Message to this room"}<textarea value={draft} onChange={e=>setDraft(e.target.value)} disabled={busy||!ready} maxLength={2000} rows={2} className="mt-1 block w-full resize-none rounded-lg border border-white/15 bg-[#122238] p-2 text-sm text-white"/></label><button disabled={busy||!ready||!draft.trim()} className={btn+" shrink-0"}>{busy?"Working…":kind==="private"?"Send privately":"Send to room"}</button></form>}
  <p role="status" className="shrink-0 text-xs text-slate-300">{notice}</p>
 </div>
}
export function MeetingRoomChat({sessionId,roomId,active,readOnly=false,onActivity}:{sessionId:string;roomId:string|null;active:boolean;readOnly?:boolean;onActivity?:(message:string)=>void}){
 return <section className="flex min-h-0 flex-1 flex-col gap-1"><h3 className="shrink-0 text-xs font-bold">{roomId?"Breakout room chat":"Main room chat"}</h3><Conversation key={sessionId+":"+(roomId??"main")} endpoint={"/api/live/session/"+sessionId+"/room-chat"} kind="room" roomId={roomId} active={active} readOnly={readOnly} onActivity={onActivity}/></section>
}
export function MeetingDirectContact({sessionId,host,active}:{sessionId:string;host:boolean;active:boolean}){
 const endpoint="/api/live/session/"+sessionId+"/direct-contact";
 const [threads,setThreads]=useState<Thread[]>([]),[selected,setSelected]=useState<string|null>(null),[notice,setNotice]=useState(""),[cursor,setCursor]=useState<Cursor|null>(null),[hasMore,setHasMore]=useState(false),[loadingMore,setLoadingMore]=useState(false);
 const loadInbox=useCallback(async(signal?:AbortSignal,before?:Cursor|null)=>{try{const query=before?"?beforeCreatedAt="+encodeURIComponent(before.createdAt)+"&beforeId="+encodeURIComponent(before.id):"";const response=await fetch(endpoint+query,{cache:"no-store",signal});const data=await response.json();if(!response.ok)throw Error(data.error);if(!signal?.aborted){setThreads(current=>{const fresh:Thread[]=data.threads??[];const combined=before?[...current,...fresh]:current.length&&hasMore?[...fresh,...current.filter(t=>!fresh.some((n:Thread)=>n.id===t.id))]:fresh;return [...new Map(combined.map(t=>[t.id,t])).values()]});if(!hasMore||before){setCursor(data.nextCursor??null);setHasMore(data.hasMore===true)}setNotice(data.limited?"Unread counts reflect the most recent 500 messages.":"")}}catch{if(!signal?.aborted)setNotice("Unable to load participant inbox.")}},[endpoint,hasMore]);
 useEffect(()=>{if(!host||!active)return;const controller=new AbortController();void loadInbox(controller.signal);const timer=window.setInterval(()=>void loadInbox(controller.signal),5000);return()=>{controller.abort();window.clearInterval(timer)}},[loadInbox,host,active]);
 if(!host)return <Conversation endpoint={endpoint} kind="private" active={active}/>;
 return <section className="flex h-full min-h-0 flex-col gap-1.5"><h3 className="shrink-0 text-xs font-bold">Private participant inbox</h3><p className="text-xs text-slate-300">Reply to participants who have contacted you in this meeting.</p><label className="block text-xs">Conversation<select className="mt-1 w-full rounded-lg border border-white/15 bg-[#122238] p-2 text-sm" value={selected??""} onChange={e=>{if(window.confirm("Switch conversation? Any unsent message will be discarded."))setSelected(e.target.value||null)}}><option value="">Choose a participant</option>{threads.map(t=><option key={t.id} value={t.id}>{t.name}{t.unread?" · "+t.unread+" unread":""}</option>)}</select></label>{hasMore&&<button type="button" disabled={loadingMore||!cursor} onClick={async()=>{if(!cursor)return;setLoadingMore(true);await loadInbox(undefined,cursor);setLoadingMore(false)}} className="self-center text-xs font-bold underline">{loadingMore?"Loading…":"Load more conversations"}</button>}<p role="status" className="text-xs">{notice}</p>{selected&&threads.some(t=>t.id===selected)&&<Conversation key={selected} endpoint={endpoint} kind="private" attendeeId={selected} active={active}/>}</section>
}
