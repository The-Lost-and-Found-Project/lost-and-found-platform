"use client";
import {useEffect,useState} from "react";
const fields=[["scripture","Scripture references",4000],["highlights","Teaching highlights",8000],["discussion","Discussion and reflection",5000],["resources","Shared resources",4000],["application","Putting Scripture into practice",5000],["nextSteps","Next steps",4000]] as const;
type Content=Record<(typeof fields)[number][0],string>;
type Recap={revision:number;status:"draft"|"published";content:Content};
export default function MeetingRecap({sessionId}:{sessionId:string}){
 const endpoint="/api/live/session/"+sessionId+"/recap";
 const [record,setRecord]=useState<Recap|null>(null),[content,setContent]=useState<Content|null>(null),[host,setHost]=useState(false),[ended,setEnded]=useState(false),[loaded,setLoaded]=useState(false),[busy,setBusy]=useState(false),[notice,setNotice]=useState("Loading recap…"),[attempt,setAttempt]=useState(0);
 useEffect(()=>{const controller=new AbortController();fetch(endpoint,{cache:"no-store",signal:controller.signal}).then(async response=>{const data=await response.json();if(!response.ok)throw Error(data.error);if(controller.signal.aborted)return;setRecord(data.recap);setContent(data.recap?.content??null);setHost(data.host===true);setEnded(data.ended===true);setLoaded(true);setNotice("");}).catch(e=>{if(!controller.signal.aborted)setNotice(e instanceof Error?e.message:"Recap unavailable.");});return()=>controller.abort()},[endpoint,attempt]);
 const dirty=!!content&&JSON.stringify(content)!==JSON.stringify(record?.content);
 useEffect(()=>{if(!dirty)return;const warn=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue=""};window.addEventListener("beforeunload",warn);return()=>window.removeEventListener("beforeunload",warn)},[dirty]);
 async function change(action:"save"|"publish"|"withdraw"){
  if(!host||!ended||!record||!content||busy)return;
  if(action==="publish"&&(dirty||!window.confirm("Share this saved recap with meeting attendees? Confirm that it contains no private conversations, notes or sensitive disclosures.")))return;
  if(action==="withdraw"&&!window.confirm("Remove participant access to this recap until you publish again?"))return;
  setBusy(true);setNotice("");
  try{const response=await fetch(endpoint,{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({action,revision:record.revision,content,confirmPublic:action==="publish"})});const data=await response.json();if(!response.ok)throw Error(data.error);setRecord(data.recap);setContent(data.recap.content);setNotice(action==="publish"?"Recap shared with meeting attendees.":action==="withdraw"?"Recap withdrawn.":"Draft saved privately.");}catch(e){setNotice(e instanceof Error?e.message:"Could not update recap.");}finally{setBusy(false)}
 }
 return <section className="space-y-3 min-w-0" aria-label="Meeting recap"><h3 className="font-bold">Meeting recap</h3>
 {!loaded&&<><p role="status" className="text-sm">{notice}</p><button type="button" onClick={()=>setAttempt(v=>v+1)} className="text-sm underline">Reload</button></>}
 {loaded&&!ended&&<p className="text-sm">The facilitator prepares the recap after the meeting ends. Look for it in Account → Meeting history.</p>}
 {loaded&&ended&&!record&&<p className="text-sm">The facilitator has not published a recap yet.</p>}
 {loaded&&ended&&record&&content&&<>
  <p className="text-xs">{record.status==="published"?"Published for attendees.":host?"Private draft. Only publish material appropriate for all attendees.":""}</p>
  {fields.map(([key,label,max])=>host&&record.status==="draft"?<label key={key} className="block text-sm font-semibold">{label}<textarea value={content[key]} maxLength={max} rows={3} disabled={busy} onChange={e=>setContent(old=>old?{...old,[key]:e.target.value}:old)} className="mt-1 w-full rounded-lg border border-white/20 bg-[#122238] p-2 text-sm text-white"/></label>:content[key]&&<article key={key} className="border-b border-white/15 pb-3"><h4 className="font-bold">{label}</h4><p className="whitespace-pre-wrap text-sm [overflow-wrap:anywhere]">{content[key]}</p></article>)}
  {host&&<div className="flex flex-wrap gap-2">{record.status==="draft"?<><button type="button" disabled={busy||(!dirty&&record.revision>0)} onClick={()=>void change("save")} className="rounded-lg bg-white/10 px-3 py-2 text-sm font-bold disabled:opacity-40">Save draft</button><button type="button" disabled={busy||dirty||record.revision===0||!Object.values(content).some(v=>v.trim())} onClick={()=>void change("publish")} className="rounded-lg bg-[#d9bd7d] px-3 py-2 text-sm font-bold text-[#07111f] disabled:opacity-40">Approve &amp; share</button></>:<button type="button" disabled={busy} onClick={()=>void change("withdraw")} className="rounded-lg border border-white/20 px-3 py-2 text-sm">Withdraw to edit</button>}</div>}
  <p role="status" className="text-xs">{dirty?"Unsaved changes. ":""}{notice}</p>
 </>}
 </section>
}
