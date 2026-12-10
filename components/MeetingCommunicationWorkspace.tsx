"use client";
import {useCallback,useEffect,useRef,useState} from "react";
import LiveFeedPanel from "./LiveFeedPanel";
import PrivateTeachingNotesPanel from "./PrivateTeachingNotesPanel";
import PersonalMeetingNotes from "./PersonalMeetingNotes";
import MeetingRecap from "./MeetingRecap";
import {MeetingRoomChat,MeetingDirectContact} from "./MeetingMessages";
type Tab="chat"|"personal"|"contact"|"facilitator"|"recap";
export default function MeetingCommunicationWorkspace({sessionId,host,slideKey,slideTitle,roomId,onActivity}:{sessionId:string;host:boolean;slideKey:string;slideTitle:string;roomId:string|null;onActivity?:(message:string)=>void}){
 const [tab,setTab]=useState<Tab>("chat");
 const [unread,setUnread]=useState<number|null>(null);
 const feedDetailsRef=useRef<HTMLDetailsElement|null>(null);
 const notifyChat=useCallback((message:string)=>{setTab("chat");onActivity?.(message)},[onActivity]);
 const notifyFeed=useCallback((message:string)=>{setTab("chat");if(feedDetailsRef.current)feedDetailsRef.current.open=true;onActivity?.(message)},[onActivity]);
 useEffect(()=>{
  const controller=new AbortController();let pending=false;
  async function refresh(){
   if(pending||document.visibilityState==="hidden"||controller.signal.aborted)return;
   pending=true;
   try{
    const response=await fetch("/api/live/session/"+sessionId+"/direct-contact?summary=unread",{cache:"no-store",signal:controller.signal});
    const data=await response.json();
    if(!controller.signal.aborted)setUnread(response.ok&&Number.isSafeInteger(data.unread)&&data.unread>=0?data.unread:null);
   }catch{if(!controller.signal.aborted)setUnread(null);}
   finally{pending=false;}
  }
  const initial=window.setTimeout(()=>void refresh(),0);
  const timer=window.setInterval(()=>void refresh(),10000);
  const visible=()=>void refresh();
  document.addEventListener("visibilitychange",visible);
  return()=>{controller.abort();window.clearTimeout(initial);window.clearInterval(timer);document.removeEventListener("visibilitychange",visible)};
 },[sessionId,host]);
 const tabs:Array<{id:Tab;label:string}>=[{id:"chat",label:"Chat"},{id:"personal",label:"My notes"},{id:"contact",label:host?"Private inbox":"Contact facilitator"},...(host?[{id:"facilitator" as const,label:"Facilitator notes"}]:[]),{id:"recap",label:"Recap"}];
 const selected=tab==="facilitator"&&!host?"chat":tab;
 return <section className="flex h-full min-h-0 min-w-0 flex-col bg-[#0c1b2c] p-2 text-white" aria-label="Meeting communication workspace">
 <div className="flex shrink-0 flex-wrap gap-1 border-b border-white/15 pb-2" aria-label="Communication views">{tabs.map(item=><button key={item.id} type="button" aria-pressed={selected===item.id} onClick={()=>setTab(item.id)} className={`rounded-lg px-2 py-1.5 text-xs font-bold ${selected===item.id?"bg-[#d9bd7d] text-[#07111f]":"bg-white/5 text-slate-200"}`}>{item.label}{item.id==="contact"&&unread!==null&&unread>0&&<span className="ml-1 inline-flex min-w-5 items-center justify-center rounded-full bg-amber-200 px-1.5 py-0.5 text-[10px] text-[#07111f]" aria-label={unread+" unread private messages"}>{unread>99?"99+":unread}</span>}</button>)}</div>
 <div className={selected==="chat"?"mt-1 flex min-h-0 flex-1 flex-col overflow-hidden":"hidden"} hidden={selected!=="chat"}><MeetingRoomChat sessionId={sessionId} roomId={roomId} active={selected==="chat"} onActivity={notifyChat}/><details ref={feedDetailsRef} className="mt-1 max-h-[40%] shrink-0 overflow-y-auto overscroll-contain border-t border-white/15 pt-1"><summary className="cursor-pointer text-xs font-bold">Meeting-wide prompts, polls and resources</summary><LiveFeedPanel sessionId={sessionId} facilitator={host} onActivity={notifyFeed}/></details></div>
 <div className="mt-2 min-h-0 flex-1 overflow-y-auto overscroll-contain" hidden={selected!=="personal"}><PersonalMeetingNotes key={sessionId} sessionId={sessionId}/></div>
 {host&&<div className="mt-2 min-h-0 flex-1 overflow-y-auto overscroll-contain" hidden={selected!=="facilitator"}><PrivateTeachingNotesPanel sessionId={sessionId} slideKey={slideKey} slideTitle={slideTitle}/></div>}
 <div className={selected==="contact"?"mt-1 flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain":"hidden"} hidden={selected!=="contact"}><MeetingDirectContact sessionId={sessionId} host={host} active={selected==="contact"}/></div>
 {selected==="recap"&&<div className="mt-2 min-h-0 flex-1 overflow-y-auto overscroll-contain"><MeetingRecap sessionId={sessionId}/></div>}
 </section>
}
