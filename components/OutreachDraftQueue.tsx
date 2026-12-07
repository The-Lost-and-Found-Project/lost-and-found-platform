"use client";

import { useState } from "react";

type Content = {category:string;facebook:boolean;instagram:boolean;facebookCaption:string;instagramCaption:string;scheduledAt:string|null};
type Draft = {id:string;revision:number;status:string;content:Content;updatedAt:string};
const categories = ["Scripture & encouragement","Biblical teaching","Prayer encouragement","Marriage & relationships","Public ministry announcement","Bimah resources"];
const empty = ():Content => ({category:categories[0],facebook:true,instagram:true,facebookCaption:"",instagramCaption:"",scheduledAt:null});
const field="w-full min-w-0 rounded-lg border border-[#d9d5cb] bg-white px-3 py-2 text-sm";
const button="rounded-lg border border-[#d9d5cb] bg-white px-3 py-2 text-sm font-bold disabled:opacity-50";
const statuses:Record<string,string>={draft:"Draft",in_review:"Awaiting review",approved:"Approved",changes_requested:"Changes requested"};

function localInput(value:string|null){
 const d=value?new Date(value):null;
 return d&&Number.isFinite(d.getTime())?new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16):"";
}

export default function OutreachDraftQueue(){
 const [records,setRecords]=useState<Draft[]>([]);
 const [selected,setSelected]=useState<Draft|null>(null);
 const [content,setContent]=useState<Content>(empty);
 const [time,setTime]=useState("");
 const [canApprove,setCanApprove]=useState(false);
 const [busy,setBusy]=useState(false);
 const [loaded,setLoaded]=useState(false);
 const [notice,setNotice]=useState("");
 const [filter,setFilter]=useState("all");
 function select(record:Draft|null){
   setSelected(record);setContent(record?{...record.content}:empty());
   setTime(localInput(record?.content.scheduledAt ?? null));
 }
 async function refresh(){
   setBusy(true);setNotice("");
   try{
     const res=await fetch("/api/admin/outreach/drafts",{cache:"no-store"});
     if(!res.ok)throw Error("Draft storage is unavailable.");
     const data=await res.json();
     setRecords(data.records);setCanApprove(data.canApprove===true);setLoaded(true);
   }catch(e){setNotice(e instanceof Error?e.message:"Unable to load drafts.");}
   finally{setBusy(false);}
 }
 function change<K extends keyof Content>(key:K,value:Content[K]){setContent(old=>({...old,[key]:value}));}
 function snapshot():Content{
   return {...content,scheduledAt:time?new Date(time).toISOString():null};
 }
 const dirty=selected!==null&&((["category","facebook","instagram","facebookCaption","instagramCaption"] as const).some(key=>content[key]!==selected.content[key])||
    time!==localInput(selected.content.scheduledAt));
 async function mutate(action:string){
   setBusy(true);setNotice("");
   try{
     const payload={action,id:selected?.id,expectedRevision:selected?.revision,
       ...(action==="create"||action==="edit"?{content:snapshot()}:{} )};
     const res=await fetch("/api/admin/outreach/drafts",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
     const data=await res.json();
     if(!res.ok)throw Error(data.error==="stale_revision"?"This draft changed elsewhere. Reload the queue before editing.":`Unable to complete action: ${data.error??"unknown error"}`);
     const record:Draft=data.record;
     setRecords(old=>[record,...old.filter(r=>r.id!==record.id)].slice(0,100));select(record);setNotice("Saved. Nothing has been published.");
   }catch(e){setNotice(e instanceof Error?e.message:"Unable to save.");}
   finally{setBusy(false);}
 }
 return <section className="mt-8 space-y-4 border-t border-[#d9d5cb] pt-5">
   <header className="flex flex-wrap items-center justify-between gap-2">
     <div><h2 className="text-xl font-black">Drafts &amp; review queue</h2><p className="text-sm text-[#55594f]">Internal approvals only. Scheduling does not send posts.</p></div>
     <button type="button" className={button} disabled={busy} onClick={()=>void refresh()}>{loaded?"Refresh queue":"Load draft queue"}</button>
   </header>
   {loaded&&<div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
     <div className="space-y-2 min-w-0">
       <div className="flex flex-wrap gap-2">
         <button type="button" className={button} disabled={busy} onClick={()=>select(null)}>New draft</button>
         <select aria-label="Filter draft status" className={button} value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">All drafts</option>{Object.entries(statuses).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select>
       </div>
       <p className="text-xs text-[#55594f]">Showing up to 100 recently updated drafts.</p>
       {records.filter(r=>filter==="all"||r.status===filter).map(r=><button type="button" key={r.id} disabled={busy} onClick={()=>select(r)} className={`block w-full rounded-lg border p-3 text-left text-sm [overflow-wrap:anywhere] ${selected?.id===r.id?"border-[#536449] bg-[#e9ece5]":"border-[#d9d5cb] bg-white"}`}>
         <strong>{r.content.category}</strong><span className="block text-xs">{statuses[r.status]??r.status} · revision {r.revision}</span><span className="block truncate">{r.content.facebookCaption||r.content.instagramCaption||"Untitled draft"}</span>
         {r.content.scheduledAt&&<span className="block text-xs">Proposed: {new Date(r.content.scheduledAt).toLocaleString()}</span>}
       </button>)}
       {!records.some(r=>filter==="all"||r.status===filter)&&<p className="text-sm">No matching drafts.</p>}
     </div>
     <div className="min-w-0 space-y-3">
       <h3 className="font-bold">{selected?statuses[selected.status]:"New draft"}</h3>
       <label className="block text-sm">Category<select className={field} value={content.category} onChange={e=>change("category",e.target.value)}>{categories.map(c=><option key={c}>{c}</option>)}</select></label>
       <div className="flex flex-wrap gap-4 text-sm"><label><input type="checkbox" checked={content.facebook} onChange={e=>change("facebook",e.target.checked)}/> Facebook</label><label><input type="checkbox" checked={content.instagram} onChange={e=>change("instagram",e.target.checked)}/> Instagram</label></div>
       <label className="block text-sm">Facebook caption<textarea className={field} rows={4} value={content.facebookCaption} maxLength={63000} onChange={e=>change("facebookCaption",e.target.value)}/></label>
       <label className="block text-sm">Instagram caption<textarea className={field} rows={4} value={content.instagramCaption} maxLength={2200} onChange={e=>change("instagramCaption",e.target.value)}/></label>
       <label className="block text-sm">Proposed publishing time (your local timezone)<input type="datetime-local" className={field} value={time} onChange={e=>setTime(e.target.value)}/></label>
       <p className="text-xs">Editing an approved draft removes its approval. Use only public, licensed content. Media must be approved separately before future publishing.</p>
       <div className="flex flex-wrap gap-2">
         <button type="button" className={button} disabled={busy||!!selected&&!dirty} onClick={()=>void mutate(selected?"edit":"create")}>Save draft</button>
         {selected&&["draft","changes_requested"].includes(selected.status)&&<button type="button" className={button} disabled={busy||dirty} onClick={()=>void mutate("submit")}>Submit for review</button>}
         {selected&&canApprove&&selected.status==="in_review"&&<button type="button" className={button} disabled={busy||dirty} onClick={()=>void mutate("approve")}>Approve draft</button>}
         {selected&&canApprove&&["in_review","approved"].includes(selected.status)&&<button type="button" className={button} disabled={busy||dirty} onClick={()=>void mutate("request_changes")}>Request changes</button>}
       </div>
     </div>
   </div>}
   <p aria-live="polite" className="text-sm text-[#536449]">{notice}</p>
 </section>;
}
