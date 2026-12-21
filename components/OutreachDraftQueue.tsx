"use client";

import OutreachArtworkLibrary from "@/components/OutreachArtworkLibrary";
import { useState } from "react";
import { OUTREACH_CATEGORIES, validDesignReference } from "@/lib/social-outreach/workflow.mjs";

type Content = {category:string;facebook:boolean;instagram:boolean;facebookCaption:string;instagramCaption:string;scheduledAt:string|null;designReference?:string;artwork?:{id:string;sha256:string}};
type Handoff = {revision:number;approvedAt:string;destinations:{key:"facebook"|"instagram";caption:string}[];artworkPath:string|null;visualNeedsReview:boolean};
type Draft = {id:string;revision:number;status:string;content:Content;updatedAt:string};
const categories = OUTREACH_CATEGORIES;
const empty = ():Content => ({category:categories[0],facebook:true,instagram:true,facebookCaption:"",instagramCaption:"",scheduledAt:null});
const field="w-full min-w-0 rounded-lg border border-[#d9d5cb] bg-white px-3 py-2 text-sm";
const button="rounded-lg border border-[#d9d5cb] bg-white px-3 py-2 text-sm font-bold disabled:opacity-50";
const nextStep:Record<string,string> = {
 create:"Draft saved. Submit it for review when it’s ready.",
 edit:"Draft updated. Submit this version for review before handoff.",
 submit:"Draft submitted. An owner must approve it before handoff.",
 approve:"Draft approved. Open the handoff below to verify and copy it.",
 request_changes:"Changes requested. Edit the draft and submit it again.",
};
const statuses:Record<string,string>={draft:"Draft",in_review:"Awaiting review",approved:"Approved",changes_requested:"Changes requested"};

export default function OutreachDraftQueue({showArtwork=false}:{showArtwork?:boolean}){
 const [records,setRecords]=useState<Draft[]>([]);
 const [selected,setSelected]=useState<Draft|null>(null);
 const [content,setContent]=useState<Content>(empty);
 const [canApprove,setCanApprove]=useState(false);
 const [busy,setBusy]=useState(false);
 const [loaded,setLoaded]=useState(false);
 const [notice,setNotice]=useState("");
 const [artworkChoice,setArtworkChoice]=useState<string|null>(null);
 const [showLibrary,setShowLibrary]=useState(false);
 const [filter,setFilter]=useState("all");
 const [handoff,setHandoff]=useState<Handoff|null>(null);
 function select(record:Draft|null){
   setHandoff(null);setSelected(record);setContent(record?{...record.content}:empty());setArtworkChoice(record?.content.artwork?.id??null);
 }
 async function refresh(){
   if(hasUnsaved&&!window.confirm("Discard unsaved changes and refresh?"))return;
   setBusy(true);setNotice("");
   try{
     const res=await fetch("/api/admin/outreach/drafts",{cache:"no-store"});
     if(!res.ok)throw Error("Draft storage is unavailable.");
     const data=await res.json();
     setRecords(data.records);setCanApprove(data.canApprove===true);setLoaded(true);
     select(data.records.find((r:Draft)=>r.id===selected?.id)??null);
   }catch(e){setNotice(e instanceof Error?e.message:"Unable to load drafts.");}
   finally{setBusy(false);}
 }
 function change<K extends keyof Content>(key:K,value:Content[K]){setContent(old=>({...old,[key]:value}));}
 function snapshot():Content{
   return {category:content.category,facebook:content.facebook,instagram:content.instagram,facebookCaption:content.facebookCaption,instagramCaption:content.instagramCaption,designReference:content.designReference,scheduledAt:null};
 }
 const designReference=content.designReference??"";
 const invalidDesignReference=!validDesignReference(designReference);
 const dirty=selected!==null&&(artworkChoice!==(selected.content.artwork?.id??null)||(["category","facebook","instagram","facebookCaption","instagramCaption","designReference"] as const).some(key=>content[key]!==selected.content[key]));
 const hasUnsaved=selected?dirty:!!(artworkChoice||content.facebookCaption||content.instagramCaption||content.designReference||content.category!==categories[0]||!content.facebook||!content.instagram);
 function pick(record:Draft|null){if(!hasUnsaved||window.confirm("Discard unsaved changes?"))select(record);}
 const canPrepare=selected?.status==="approved"&&!dirty;
 async function getHandoff(){
   if(!selected||!canPrepare)throw Error("Save and approve the exact draft before preparing a handoff.");
   const query=new URLSearchParams({handoff:selected.id,revision:String(selected.revision)});
   const res=await fetch(`/api/admin/outreach/drafts?${query}`,{cache:"no-store"});
   const item=await res.json();
   if(!res.ok)throw Error(item.error==="artwork_not_available"?
     "The approved artwork is unavailable to this account. Check artwork access or send the draft back for review.":
     "The handoff is unavailable. Refresh the queue to verify this draft is still approved.");
   return item as Handoff;
 }
 async function prepareHandoff(){
   setBusy(true);setHandoff(null);setNotice("");
   try{setHandoff(await getHandoff());}
   catch(e){setNotice(e instanceof Error?e.message:"Unable to prepare the handoff.");}
   finally{setBusy(false);}
 }
 async function copyCaption(destination:"facebook"|"instagram"){
   setBusy(true);setNotice("");
   try{
     // Revalidate the approval immediately before placing any text on the clipboard.
     const ready=await getHandoff();setHandoff(ready);
     const item=ready.destinations.find(x=>x.key===destination);
     if(!item)throw Error("This destination is not in the approved draft.");
     try{await navigator.clipboard.writeText(item.caption);setNotice("Approved caption copied. Nothing was posted.");}
     catch{setNotice("Clipboard unavailable; copy the verified caption displayed here.");}
   }catch(e){setHandoff(null);setNotice(e instanceof Error?e.message:"Unable to verify approval.");}
   finally{setBusy(false);}
 }
 async function mutate(action:string){
   setBusy(true);setNotice("");
   try{
     const payload={action,id:selected?.id,expectedRevision:selected?.revision,
       ...(action==="create"||action==="edit"?{content:snapshot(),artworkId:artworkChoice}:{} )};
     const res=await fetch("/api/admin/outreach/drafts",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
     const data=await res.json();
     if(!res.ok)throw Error(data.error==="stale_revision"?"This draft changed elsewhere. Reload the queue before editing.":`Unable to complete action: ${data.error??"unknown error"}`);
     const record:Draft=data.record;
     setRecords(old=>[record,...old.filter(r=>r.id!==record.id)].slice(0,100));select(record);setNotice(nextStep[action]??"Saved. Nothing has been published.");
   }catch(e){setNotice(e instanceof Error?e.message:"Unable to save.");}
   finally{setBusy(false);}
 }
 return <section className="min-w-0 space-y-4">
   <header className="flex flex-wrap items-center justify-between gap-2">
     <div><h1 className="text-2xl font-black">Social Media &amp; Outreach</h1><p className="text-sm text-[#55594f]">Save drafts, review captions, and hand off approved copy to Meta. This app never posts or schedules anything.</p></div>
     <button type="button" className={button} disabled={busy} onClick={()=>void refresh()}>{loaded?"Refresh queue":"Load draft queue"}</button>
   </header>
   <div className="rounded-lg border border-[#d9d5cb] bg-white p-3 text-sm">
     <div className="flex flex-wrap gap-2">
       <a href="https://www.canva.com/planner" target="_blank" rel="noopener noreferrer" className={button}>Open Canva queue</a>
       <a href="https://business.facebook.com/" target="_blank" rel="noopener noreferrer" className={button}>Open Meta Business Suite</a>
     </div>
     <p className="mt-2 text-xs text-[#55594f]">Canva opens its live Content Planner in a new tab. L&amp;F does not read or sync Canva’s queue.</p>
   </div>
   {!loaded&&<p className="text-sm">Load the queue to create a draft or open one you already saved. L&amp;F won’t publish anything to Meta.</p>}
   {showArtwork&&<button type="button" className={button} aria-expanded={showLibrary} onClick={()=>setShowLibrary(!showLibrary)}>{showLibrary?"Hide artwork library":"Open artwork library"}</button>}
   {showArtwork&&showLibrary&&<OutreachArtworkLibrary staff onUse={loaded?item=>{setArtworkChoice(item.id);setShowLibrary(false);setNotice("Artwork selected. Save the draft to attach it.");}:undefined}/>}
   {loaded&&<>
   <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
     <div className="space-y-2 min-w-0">
       <div className="flex flex-wrap gap-2">
         <button type="button" className={button} disabled={busy} onClick={()=>pick(null)}>New draft</button>
         <select aria-label="Filter draft status" className={button} value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">All drafts</option>{Object.entries(statuses).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select>
       </div>
       <p className="text-xs text-[#55594f]">Showing up to 100 recently updated drafts.</p>
       {records.filter(r=>filter==="all"||r.status===filter).map(r=><button type="button" key={r.id} disabled={busy} onClick={()=>pick(r)} className={`block w-full rounded-lg border p-3 text-left text-sm [overflow-wrap:anywhere] ${selected?.id===r.id?"border-[#536449] bg-[#e9ece5]":"border-[#d9d5cb] bg-white"}`}>
         <strong>{r.content.category}</strong><span className="block text-xs">{statuses[r.status]??r.status} · revision {r.revision}</span><span className="block truncate">{r.content.facebookCaption||r.content.instagramCaption||"Untitled draft"}</span>
       </button>)}
       {records.length===0?<div className="space-y-2 rounded-lg border border-[#d9d5cb] bg-white p-3 text-sm">
         <h3 className="font-bold">No drafts yet</h3>
         <ol className="list-decimal space-y-1 pl-5">
           <li>Choose Facebook, Instagram, or both. Add a caption for each selected destination and save the draft.</li>
           <li>Submit the saved draft for review. An owner approves it.</li>
           <li>Open the approved draft and choose <strong>Verify approved handoff</strong>. Copy the caption and download artwork if it’s attached, then post from Business Suite.</li>
         </ol>
       </div>:!records.some(r=>filter==="all"||r.status===filter)&&<p className="text-sm">No drafts match this filter. Choose <strong>All drafts</strong> to see the rest of the queue.</p>}
     </div>
     <fieldset disabled={busy} className="min-w-0 space-y-3">
       <h3 className="font-bold">{selected?statuses[selected.status]:"New draft"}</h3>
       <label className="block text-sm">Category<select className={field} value={content.category} onChange={e=>change("category",e.target.value)}>{categories.map(c=><option key={c}>{c}</option>)}</select></label>
       <div className="flex flex-wrap gap-4 text-sm"><label><input type="checkbox" checked={content.facebook} onChange={e=>change("facebook",e.target.checked)}/> Facebook</label><label><input type="checkbox" checked={content.instagram} onChange={e=>change("instagram",e.target.checked)}/> Instagram</label></div>
       <label className="block text-sm">Facebook caption<textarea className={field} rows={4} value={content.facebookCaption} maxLength={63000} onChange={e=>change("facebookCaption",e.target.value)}/></label>
       <button type="button" className={button} onClick={()=>change("instagramCaption",content.facebookCaption)}>Use Facebook caption for Instagram</button>
       <label className="block text-sm">Instagram caption<textarea className={field} rows={4} value={content.instagramCaption} maxLength={2200} onChange={e=>change("instagramCaption",e.target.value)}/></label>
       <label className="block text-sm">Canva artwork reference<input className={field} type="url" maxLength={180} value={designReference} placeholder="https://canva.link/…" aria-invalid={invalidDesignReference} aria-describedby="outreach-artwork-help" onChange={e=>change("designReference",e.target.value===""?undefined:e.target.value)}/></label>
       <p id="outreach-artwork-help" className="text-xs">{invalidDesignReference?"Use a Canva share link or a Canva design link without tracking parameters.":"Optional. The draft saves the link, not the image. Check the exported artwork separately before posting."}</p>
       {designReference&&!invalidDesignReference&&<a href={designReference} target="_blank" rel="noopener noreferrer" className="inline-block text-sm underline">Open artwork in Canva (new tab)</a>}
       {showArtwork&&artworkChoice&&<p className="text-sm"><a className="underline" href={`/api/outreach/artwork/${artworkChoice}`} target="_blank" rel="noopener noreferrer">Preview selected library artwork</a> <button type="button" className={button} onClick={()=>setArtworkChoice(null)}>Remove from draft</button></p>}
       <details className="rounded border border-[#d9d5cb] bg-white p-3">
         <summary className="cursor-pointer text-sm font-bold">Caption previews and manual handoff</summary>
         <div className="mt-3 space-y-3">
           {!handoff||!canPrepare ? <>
             {content.facebook&&<div><strong className="text-xs">Facebook · The Lost and Found Project</strong><p className="whitespace-pre-wrap break-words text-sm [overflow-wrap:anywhere]">{content.facebookCaption||"No caption"}</p></div>}
             {content.instagram&&<div><strong className="text-xs">Instagram · @lostandfoundproject26</strong><p className="whitespace-pre-wrap break-words text-sm [overflow-wrap:anywhere]">{content.instagramCaption||"No caption"}</p></div>}
             {!canPrepare&&<p className="text-xs">{dirty?"Save your changes and get this version approved to unlock handoff.":"Handoff unlocks after a draft is saved, submitted, and approved."}</p>}
             <button type="button" className={button} disabled={!canPrepare} onClick={()=>void prepareHandoff()}>Verify approved handoff</button>
           </> : <>
             <p className="text-xs">Verified approved revision {handoff.revision}. Check the destination in Business Suite before you paste.</p>
             {handoff.destinations.map(item=><div key={item.key} className="space-y-1">
               <strong className="text-xs">{item.key==="facebook"?"Facebook · The Lost and Found Project":"Instagram · @lostandfoundproject26"}</strong>
               <p className="whitespace-pre-wrap break-words text-sm [overflow-wrap:anywhere]">{item.caption}</p>
               <button type="button" className={button} onClick={()=>void copyCaption(item.key)}>Copy approved {item.key==="facebook"?"Facebook":"Instagram"} caption</button>
             </div>)}
             {handoff.artworkPath&&<a className={button} href={handoff.artworkPath}>Download approved artwork</a>}
             {handoff.visualNeedsReview&&<p className="text-xs font-semibold">Caption only. Review and approve the exported visual separately before attaching it.</p>}
             <div><a href="https://business.facebook.com/" target="_blank" rel="noopener noreferrer" className={button}>Open Meta Business Suite</a></div>
           </>}
         </div>
       </details>
       <p className="text-xs">Editing an approved draft removes its approval. Use only public, licensed content. Verify the final exported artwork in Meta before posting.</p>
       <div className="flex flex-wrap gap-2">
         <button type="button" className={button} disabled={busy||invalidDesignReference||!!selected&&!dirty} onClick={()=>void mutate(selected?"edit":"create")}>Save draft</button>
         {selected&&["draft","changes_requested"].includes(selected.status)&&<button type="button" className={button} disabled={busy||dirty} onClick={()=>void mutate("submit")}>Submit for review</button>}
         {selected&&canApprove&&selected.status==="in_review"&&<button type="button" className={button} disabled={busy||dirty} onClick={()=>void mutate("approve")}>Approve draft</button>}
         {selected&&canApprove&&["in_review","approved"].includes(selected.status)&&<button type="button" className={button} disabled={busy||dirty} onClick={()=>void mutate("request_changes")}>Request changes</button>}
       </div>
     </fieldset>
   </div></>}
   <p aria-live="polite" className="text-sm text-[#536449]">{notice}</p>
 </section>;
}
