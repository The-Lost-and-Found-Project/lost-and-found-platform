"use client";
import {useEffect,useState} from "react";
const fields=[["scripture","Scripture references",4000],["highlights","Teaching highlights and announcements",8000],["discussion","Discussion prompts and reflection",5000],["resources","Shared resources",4000],["application","Putting Scripture into practice",5000],["nextSteps","Next steps",4000]] as const;
type Content=Record<(typeof fields)[number][0],string>;
type Source={id:string;post_type:string;title:string;body:string;scripture_reference:string|null};
type Recap={revision:number;status:"draft"|"published";content:Content};
export default function MeetingRecap({sessionId}:{sessionId:string}){
 const endpoint="/api/live/session/"+sessionId+"/recap";
 const [record,setRecord]=useState<Recap|null>(null),[content,setContent]=useState<Content|null>(null),[host,setHost]=useState(false),[ended,setEnded]=useState(false),[loaded,setLoaded]=useState(false),[busy,setBusy]=useState(false),[notice,setNotice]=useState("Loading recap…"),[attempt,setAttempt]=useState(0),[notificationPending,setNotificationPending]=useState(false);
 useEffect(()=>{const controller=new AbortController();fetch(endpoint,{cache:"no-store",signal:controller.signal}).then(async response=>{const data=await response.json();if(!response.ok)throw Error(data.error);if(controller.signal.aborted)return;setRecord(data.recap);setContent(data.recap?.content??null);setHost(data.host===true);setEnded(data.ended===true);setNotificationPending(data.notificationPending===true);setLoaded(true);setNotice(data.autoDraft?.status==="prepared"?"Automatic draft ready from shared meeting materials. Spoken discussion was not transcribed."+(data.autoDraft.omitted?" Some material exceeded the field limits; review the source list.":""):data.autoDraft?.status==="unavailable"?"Shared materials could not be loaded. Retry below or prepare your own recap.":data.autoDraft?.status==="empty"?"No eligible shared material was found. Add the discussion and next steps below.":"");}).catch(e=>{if(!controller.signal.aborted)setNotice(e instanceof Error?e.message:"Recap unavailable.");});return()=>controller.abort()},[endpoint,attempt]);
 const [sources,setSources]=useState<Source[]>([]),[sourcesLoaded,setSourcesLoaded]=useState(false);
 async function loadSources(){setBusy(true);setNotice("");try{const response=await fetch(endpoint+"?sources=shared",{cache:"no-store"});const data=await response.json();if(!response.ok)throw Error(data.error);setSources(data.sources??[]);setSourcesLoaded(true);}catch(e){setNotice(e instanceof Error?e.message:"Unable to load shared materials.");}finally{setBusy(false)}}
 function addSource(source:Source){if(!content||record?.status!=="draft")return;const key=source.post_type==="scripture"?"scripture":source.post_type==="resource"?"resources":source.post_type==="question"?"discussion":"highlights";const text=[source.scripture_reference,source.title,source.body].filter(Boolean).join("\n");const next=[content[key],text].filter(Boolean).join("\n\n");const limit=fields.find(f=>f[0]===key)?.[2]??0;if(next.length>limit){setNotice("This material exceeds the field limit; copy only the relevant portion.");return}setContent({...content,[key]:next});setNotice("Added to draft. Review for sensitive information before saving.");}
 function addSharedDraft(){
  if(!content||record?.status!=="draft"||!sources.length)return;
  const draft={...content};
  for(const source of sources.slice().reverse()){
   const key=source.post_type==="scripture"?"scripture":source.post_type==="resource"?"resources":source.post_type==="question"?"discussion":"highlights";
   const text=[source.scripture_reference,source.title,source.body].filter(Boolean).join("\n").trim();
   const limit=fields.find(field=>field[0]===key)?.[2]??0;
   if(text&&!draft[key].includes(text)){const next=[draft[key],text].filter(Boolean).join("\n\n");if(next.length<=limit)draft[key]=next}
  }
  setContent(draft);setNotice("Draft prepared from shared material only. Review and edit before saving or sharing.");
 }
 const dirty=!!content&&JSON.stringify(content)!==JSON.stringify(record?.content);
 useEffect(()=>{if(!dirty)return;const warn=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue=""};window.addEventListener("beforeunload",warn);return()=>window.removeEventListener("beforeunload",warn)},[dirty]);
 async function change(action:"save"|"publish"|"withdraw"|"notify"){
  if(!host||!ended||!record||!content||busy)return;
  if(action==="publish"&&(dirty||!window.confirm("Share this saved recap with meeting attendees? Confirm that it contains no private conversations, notes or sensitive disclosures.")))return;
  if(action==="withdraw"&&!window.confirm("Remove participant access to this recap until you publish again?"))return;
  setBusy(true);setNotice("");
  try{const response=await fetch(endpoint,{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({action,revision:record.revision,content,confirmPublic:action==="publish"})});const data=await response.json();if(!response.ok)throw Error(data.error);setRecord(data.recap);setContent(data.recap.content);setNotificationPending(data.notificationPending===true);setNotice(action==="publish"?"Recap shared with meeting attendees.":action==="withdraw"?"Recap withdrawn.":action==="notify"?"Attendee notifications are up to date.":"Draft saved privately.");}catch(e){setNotice(e instanceof Error?e.message:"Could not update recap.");}finally{setBusy(false)}
 }
 return <section className="space-y-3 min-w-0" aria-label="Meeting recap"><h3 className="font-bold">Meeting recap</h3>
 {!loaded&&<><p role="status" className="text-sm">{notice}</p><button type="button" onClick={()=>setAttempt(v=>v+1)} className="text-sm underline">Reload</button></>}
 {loaded&&!ended&&<p className="text-sm">The facilitator prepares the recap after the meeting ends. Look for it in Account → Meeting history.</p>}
 {loaded&&ended&&!record&&<p className="text-sm">The facilitator has not published a recap yet.</p>}
 {loaded&&ended&&record&&content&&<>
  <p className="text-xs">{record.status==="published"?"Published for attendees.":host?"Private draft. Review and add key discussion points, approved prayer requests, and follow-up actions before publishing.":""}</p>
  {host&&record.status==="draft"&&<details className="rounded-lg border border-white/15 p-3"><summary className="cursor-pointer text-sm font-bold">Reuse shared meeting material</summary><p className="mt-2 text-xs">The initial private draft uses your published Scripture, resources, discussion prompts and announcements. Spoken conversation, private chat and notes are excluded. Review the draft and add anything missing for privacy and accuracy.</p><button type="button" disabled={busy} onClick={()=>void loadSources()} className="my-2 text-sm font-bold underline">{sourcesLoaded?"Refresh shared materials":"Load shared materials"}</button>{sourcesLoaded&&!sources.length&&<p className="text-xs">No eligible published material found.</p>}{sourcesLoaded&&sources.length>0&&<button type="button" disabled={busy} onClick={addSharedDraft} className="mx-2 my-2 text-sm font-bold underline">Add missing shared material</button>}{sources.map(source=><article key={source.id} className="border-t border-white/15 py-2"><strong className="text-sm">{source.title}</strong><p className="text-xs whitespace-pre-wrap [overflow-wrap:anywhere]">{source.scripture_reference}</p><p className="text-xs whitespace-pre-wrap [overflow-wrap:anywhere]">{source.body}</p><button type="button" disabled={busy} onClick={()=>addSource(source)} className="mt-1 text-xs font-bold underline">Add to draft</button></article>)}</details>}
  {fields.map(([key,label,max])=>host&&record.status==="draft"?<label key={key} className="block text-sm font-semibold">{label}<textarea value={content[key]} maxLength={max} rows={3} disabled={busy} onChange={e=>setContent(old=>old?{...old,[key]:e.target.value}:old)} className="mt-1 w-full rounded-lg border border-white/20 bg-[#122238] p-2 text-sm text-white"/></label>:content[key]&&<article key={key} className="border-b border-white/15 pb-3"><h4 className="font-bold">{label}</h4><p className="whitespace-pre-wrap text-sm [overflow-wrap:anywhere]">{content[key]}</p></article>)}
  {host&&<div className="flex flex-wrap gap-2">{record.status==="draft"?<><button type="button" disabled={busy||(!dirty&&record.revision>0)} onClick={()=>void change("save")} className="rounded-lg bg-white/10 px-3 py-2 text-sm font-bold disabled:opacity-40">Save draft</button><button type="button" disabled={busy||dirty||record.revision===0||!Object.values(content).some(v=>v.trim())} onClick={()=>void change("publish")} className="rounded-lg bg-[#d9bd7d] px-3 py-2 text-sm font-bold text-[#07111f] disabled:opacity-40">Approve &amp; share</button></>:<><button type="button" disabled={busy} onClick={()=>void change("withdraw")} className="rounded-lg border border-white/20 px-3 py-2 text-sm">Withdraw to edit</button>{notificationPending&&<button type="button" disabled={busy} onClick={()=>void change("notify")} className="rounded-lg bg-amber-200 px-3 py-2 text-sm font-bold text-[#07111f]">Retry attendee alerts</button>}</>}</div>}
  <p role="status" className="text-xs">{dirty?"Unsaved changes. ":""}{notice}</p>
 </>}
 </section>
}

