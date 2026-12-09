"use client";

import { useState } from "react";
import { outreachDateKey, outreachMonthDays } from "@/lib/social-outreach/calendar.mjs";

type CalendarRecord = {id:string;status:string;content:{category:string;scheduledAt:string|null;facebook:boolean;instagram:boolean}};
const zone="America/New_York";
const labels:Record<string,string>={draft:"Draft",in_review:"In review",approved:"Approved",changes_requested:"Changes requested"};
export default function OutreachCalendar({records,onSelect,disabled}:{records:CalendarRecord[];onSelect:(id:string)=>void;disabled:boolean}){
 const [month,setMonth]=useState(()=>outreachDateKey(new Date().toISOString(),zone)?.slice(0,7)??"2026-12");
 const [day,setDay]=useState<string|null>(null);
 const [year,number]=month.split("-").map(Number);
 const days=outreachMonthDays(year,number);
 const entries=records.flatMap(record=>{const key=outreachDateKey(record.content.scheduledAt,zone);return key?[{record,key}]:[]});
 const current=entries.filter(entry=>day?entry.key===day:entry.key.startsWith(month)).sort((a,b)=>(a.record.content.scheduledAt??"").localeCompare(b.record.content.scheduledAt??""));
 function move(delta:number){const date=new Date(Date.UTC(year,number-1+delta,1));setMonth(date.toISOString().slice(0,7));setDay(null);}
 return <section className="space-y-3 border-b border-[#d9d5cb] pb-4">
   <div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="font-bold">Outreach calendar</h3><p className="text-xs text-[#55594f]">Eastern time · proposed dates only · loaded drafts</p></div>
    <div className="flex items-center gap-2 text-sm"><button type="button" aria-label="Previous month" onClick={()=>move(-1)} disabled={disabled||year===1970&&number===1} className="rounded border px-2 py-1">‹</button><strong>{new Intl.DateTimeFormat("en-US",{month:"long",year:"numeric",timeZone:"UTC"}).format(new Date(Date.UTC(year,number-1,1)))}</strong><button type="button" aria-label="Next month" onClick={()=>move(1)} disabled={disabled||year===9999&&number===12} className="rounded border px-2 py-1">›</button></div>
   </div>
   <div className="grid grid-cols-7 gap-1 text-center">
    {["Su","Mo","Tu","We","Th","Fr","Sa"].map(label=><span key={label} className="text-xs text-[#55594f]">{label}</span>)}
    {days.map((key,i)=>{const count=entries.filter(e=>e.key===key).length;return key?<button key={key} type="button" disabled={disabled} aria-pressed={day===key} aria-label={key+", "+count+" proposed posts"} onClick={()=>setDay(old=>old===key?null:key)} className={`min-h-11 rounded border text-xs ${day===key?"border-[#536449] bg-[#e9ece5]":"border-[#d9d5cb] bg-white"}`}><span className="block">{Number(key.slice(-2))}</span>{count>0&&<span className="block font-bold text-[#536449]">{count}</span>}</button>:<span key={"empty-"+i}/>})}
   </div>
   <div className="flex justify-between text-xs"><span>{day??"All proposed posts this month"}</span>{day&&<button type="button" onClick={()=>setDay(null)} className="underline">Show month</button>}</div>
   {current.length===0&&<p className="text-sm text-[#55594f]">No proposed posts in this view.</p>}
   {current.map(({record,key})=><button key={record.id} type="button" disabled={disabled} onClick={()=>onSelect(record.id)} className="block w-full rounded border border-[#d9d5cb] bg-white p-2 text-left text-sm"><strong>{record.content.category}</strong><span className="block text-xs">{key} · {new Intl.DateTimeFormat("en-US",{timeZone:zone,hour:"numeric",minute:"2-digit"}).format(new Date(record.content.scheduledAt!))} · {labels[record.status]??record.status} · {[record.content.facebook?"Facebook":null,record.content.instagram?"Instagram":null].filter(Boolean).join(" + ")}</span></button>)}
 </section>
}
