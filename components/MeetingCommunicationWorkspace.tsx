"use client";
import {useState} from "react";
import LiveFeedPanel from "./LiveFeedPanel";
import PrivateTeachingNotesPanel from "./PrivateTeachingNotesPanel";
import PersonalMeetingNotes from "./PersonalMeetingNotes";
import {MeetingRoomChat,MeetingDirectContact} from "./MeetingMessages";
type Tab="chat"|"personal"|"contact"|"facilitator"|"recap";
export default function MeetingCommunicationWorkspace({sessionId,host,slideKey,slideTitle,roomId}:{sessionId:string;host:boolean;slideKey:string;slideTitle:string;roomId:string|null}){
 const [tab,setTab]=useState<Tab>("chat");
 const tabs:Array<{id:Tab;label:string}>=[{id:"chat",label:"Chat"},{id:"personal",label:"My notes"},{id:"contact",label:"Contact facilitator"},...(host?[{id:"facilitator" as const,label:"Facilitator notes"}]:[]),{id:"recap",label:"Recap"}];
 const selected=tab==="facilitator"&&!host?"chat":tab;
 return <section className="min-w-0 bg-[#0c1b2c] p-3 text-white" aria-label="Meeting communication workspace">
 <div className="flex flex-wrap gap-1 border-b border-white/15 pb-3" aria-label="Communication views">{tabs.map(item=><button key={item.id} type="button" aria-pressed={selected===item.id} onClick={()=>setTab(item.id)} className={`rounded-lg px-3 py-2 text-xs font-bold ${selected===item.id?"bg-[#d9bd7d] text-[#07111f]":"bg-white/5 text-slate-200"}`}>{item.label}</button>)}</div>
 <div className="mt-3" hidden={selected!=="chat"}><MeetingRoomChat sessionId={sessionId} roomId={roomId} active={selected==="chat"}/><details className="mt-4 border-t border-white/15 pt-3"><summary className="cursor-pointer text-sm font-bold">Meeting-wide prompts, polls and resources</summary><LiveFeedPanel sessionId={sessionId} facilitator={host}/></details></div>
 <div className="mt-3" hidden={selected!=="personal"}><PersonalMeetingNotes key={sessionId} sessionId={sessionId}/></div>
 {host&&<div className="mt-3" hidden={selected!=="facilitator"}><PrivateTeachingNotesPanel sessionId={sessionId} slideKey={slideKey} slideTitle={slideTitle}/></div>}
 <div className="mt-3" hidden={selected!=="contact"}><MeetingDirectContact sessionId={sessionId} host={host} active={selected==="contact"}/></div>
 {selected==="recap"&&<p className="mt-3 text-sm text-slate-300">Meeting recaps are not enabled yet. Private notes will never be included automatically.</p>}
 </section>
}
