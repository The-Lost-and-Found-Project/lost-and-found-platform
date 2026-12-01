"use client";

import { useCallback,useEffect,useRef,useState } from "react";

type SaveState="loading"|"ready"|"saving"|"saved"|"error";

async function writeNote(sessionId:string,slideKey:string,body:string){
 return fetch(`/api/live/session/${sessionId}/facilitator-notes`,{
  method:"PUT",
  headers:{"Content-Type":"application/json"},
  body:JSON.stringify({slideKey,body}),
  keepalive:true
 });
}

export default function PrivateTeachingNotesPanel({sessionId,slideKey,slideTitle}:{sessionId:string;slideKey:string;slideTitle:string}){
 const[body,setBody]=useState("");
 const[status,setStatus]=useState<SaveState>("loading");
 const[error,setError]=useState("");
 const[loaded,setLoaded]=useState(false);
 const[loadAttempt,setLoadAttempt]=useState(0);
 const bodyRef=useRef("");
 const savedBodyRef=useRef("");
 const statusRef=useRef<SaveState>("loading");
 const loadedRef=useRef(false);
 const updateStatus=useCallback((next:SaveState)=>{statusRef.current=next;setStatus(next)},[]);

 useEffect(()=>{
  let active=true;
  bodyRef.current="";
  savedBodyRef.current="";
  loadedRef.current=false;
  setLoaded(false);
  setBody("");
  setError("");
  updateStatus("loading");
  const query=new URLSearchParams({slideKey});
  fetch(`/api/live/session/${sessionId}/facilitator-notes?${query}`,{cache:"no-store"})
   .then(async response=>{
    const result=await response.json().catch(()=>({}));
    if(!response.ok)throw new Error(result.error||"Could not load your notes.");
    if(!active)return;
    const loaded=typeof result.body==="string"?result.body:"";
    bodyRef.current=loaded;
    savedBodyRef.current=loaded;
    loadedRef.current=true;
    setLoaded(true);
    setBody(loaded);
    updateStatus("ready");
   })
   .catch(reason=>{
    if(!active)return;
    setError(reason instanceof Error?reason.message:"Could not load your notes.");
    updateStatus("error");
   });
  return()=>{
   active=false;
   const draft=bodyRef.current;
   if(statusRef.current!=="loading"&&draft!==savedBodyRef.current){
    void writeNote(sessionId,slideKey,draft).catch(()=>{});
   }
  };
 },[sessionId,slideKey,loadAttempt,updateStatus]);

 useEffect(()=>{
  bodyRef.current=body;
 },[body]);

 useEffect(()=>{
  if(status==="loading"||status==="saving"||body===savedBodyRef.current)return;
  const timeout=setTimeout(async()=>{
   updateStatus("saving");
   setError("");
   try{
    const response=await writeNote(sessionId,slideKey,body);
    const result=await response.json().catch(()=>({}));
    if(!response.ok)throw new Error(result.error||"Could not save your notes.");
    savedBodyRef.current=body;
    updateStatus("saved");
   }catch(reason){
    setError(reason instanceof Error?reason.message:"Could not save your notes.");
    updateStatus("error");
   }
  },650);
  return()=>clearTimeout(timeout);
 },[body,sessionId,slideKey,status,updateStatus]);

 const retry=()=>{if(!loadedRef.current){setLoadAttempt(value=>value+1);return}updateStatus("ready")};
 return <section className="mt-4 rounded-2xl border border-emerald-300/20 bg-emerald-950/20 p-4 sm:p-5" aria-label="Private teaching notes">
  <div className="flex flex-wrap items-start justify-between gap-3">
   <div>
    <div className="flex items-center gap-2"><span aria-hidden="true">🔒</span><h3 className="font-serif text-xl font-bold text-white">My teaching notes</h3></div>
    <p className="mt-1 text-xs leading-5 text-emerald-100/70">Private to you. These notes are never posted to the shared stage or participant discussion.</p>
   </div>
   <span role="status" className="rounded-full bg-black/20 px-3 py-1 text-xs font-bold text-emerald-100/80">{status==="loading"?"Loading…":status==="saving"?"Saving…":status==="error"?"Not saved":"Saved privately"}</span>
  </div>
  <label htmlFor="lf-live-private-teaching-notes" className="mt-4 block text-xs font-black uppercase tracking-wider text-emerald-100/80">{slideTitle}</label>
  <textarea id="lf-live-private-teaching-notes" value={body} onChange={event=>{setBody(event.target.value);if(status==="error"&&loaded)retry()}} disabled={status==="loading"||!loaded} maxLength={20000} rows={7} placeholder="Write your notes for this slide: key points, context, questions to ask, or a transition to the next section…" className="mt-2 w-full resize-y rounded-xl border border-emerald-100/15 bg-[#07111f]/70 px-4 py-3 text-sm leading-6 text-white outline-none placeholder:text-slate-500 focus:border-emerald-300/50 disabled:opacity-60"/>
  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400"><span>Only your facilitator account can retrieve these notes.</span><span>{body.length.toLocaleString()} / 20,000</span></div>
  {status==="error"&&<div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-rose-500/10 p-3 text-sm text-rose-100"><span>{error||"Your latest changes are not saved yet."}</span><button type="button" onClick={retry} className="font-black underline">{loaded?"Retry save":"Retry load"}</button></div>}
 </section>;
}
