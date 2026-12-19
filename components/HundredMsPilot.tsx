"use client";
import {useCallback,useEffect,useRef,useState} from "react";
import type {HMSPeer, HMSActions} from "@100mslive/hms-video-store";
import {parsePilotSummary,SYNTHETIC_SUMMARY} from "@/lib/lf-live/100ms-summary.mjs";
import styles from "./HundredMsPilot.module.css";

type SDK = typeof import("@100mslive/hms-video-store");
type Room = "main"|"breakout";
type Screen = {id:string;name:string;track:string};
type Snapshot = {peers:HMSPeer[];screens:Screen[];connected:boolean;mic:boolean;cam:boolean;share:boolean;status:string};
const EMPTY:Snapshot={peers:[],screens:[],connected:false,mic:false,cam:false,share:false,status:"Disconnected"};

function Video({actions,track,mirror=false}:{actions:HMSActions|null;track?:string;mirror?:boolean}) {
  const ref=useRef<HTMLVideoElement>(null);
  useEffect(()=>{
    const el=ref.current;
    if(!actions||!track||!el)return;
    let disposed=false;
    void Promise.resolve(actions.attachVideo(track,el)).then(()=>{if(disposed)void actions.detachVideo(track,el)}).catch(()=>{});
    return ()=>{disposed=true;void Promise.resolve(actions.detachVideo(track,el)).catch(()=>{})};
  },[actions,track]);
  return <video ref={ref} className={mirror?styles.mirror:""} autoPlay muted playsInline/>;
}
function SummaryReview(){
  const [draft,setDraft]=useState<ReturnType<typeof parsePilotSummary>|null>(null);
  const [approved,setApproved]=useState(false);
  const load=()=>{setDraft(parsePilotSummary(SYNTHETIC_SUMMARY));setApproved(false)};
  return <section className={styles.review}><h2>Meeting recap rehearsal</h2><p>Fictional data only. This rehearses the review step without recording or sending content to 100ms.</p>
  <button onClick={load}>Generate sample draft</button>
  {draft&&<><div className={styles.fields}>{(["overview","highlights","discussion","nextSteps"] as const).map((key,i)=><label key={key}>{["Overview","Highlights","Discussion","Next steps"][i]}<textarea maxLength={5000} value={draft[key]} onChange={e=>{setDraft({...draft,[key]:e.target.value});setApproved(false)}}/></label>)}</div><button disabled={!Object.values(draft).some(x=>x.trim())} onClick={()=>{setApproved(true)}}>Approve rehearsal draft</button><button onClick={()=>{setDraft(null);setApproved(false)}}>Discard</button><p role="status">{approved?"Reviewed locally. Nothing was published or saved.":"Private, editable draft. Verify Scripture, decisions and sensitive details."}</p></>}</section>
}
export default function HundredMsPilot({host,breakout,configured,expires}:{host:boolean;breakout:boolean;configured:boolean;expires:number}) {
  const engine=useRef<{sdk:SDK;store:ReturnType<InstanceType<SDK["HMSReactiveStore"]>["getStore"]>;actions:HMSActions;unsub:(()=>void)[]}|null>(null);
  const lock=useRef(false),deadline=useRef(0),mounted=useRef(true);
  const [snap,setSnap]=useState<Snapshot>(EMPTY),[room,setRoom]=useState<Room>("main"),[error,setError]=useState(""),[busy,setBusy]=useState(false),[view,setView]=useState<"gallery"|"recap">("gallery"),[ack,setAck]=useState(false),[expired,setExpired]=useState(false),[actions,setActions]=useState<HMSActions|null>(null);
  const leave=useCallback(async()=>{
    const current=engine.current;
    if(!current)return;
    await current.actions.leave(); if(mounted.current)setSnap(EMPTY)
  },[]);
  useEffect(()=>{
    mounted.current=true;
    const timer=setInterval(()=>{if(Date.now()>=expires||(deadline.current>0&&Date.now()>=deadline.current)){setExpired(true);void leave().catch(()=>{})}},1000);
    return ()=>{mounted.current=false;clearInterval(timer);const current=engine.current;engine.current=null;if(current){current.unsub.forEach(fn=>fn());void current.actions.leave().catch(()=>{})}};
  },[expires,leave]);
  const getEngine=async()=>{
    if(engine.current)return engine.current;
    const sdk=await import("@100mslive/hms-video-store");
    if(!mounted.current)throw new Error("Pilot closed.");
    const reactive=new sdk.HMSReactiveStore();
    reactive.triggerOnSubscribe();
    const store=reactive.getStore(),actions=reactive.getActions();
    const update=()=>{
      if(!mounted.current)return;
      const screens=store.getState(sdk.selectPeersScreenSharing).flatMap(peer=>{
        const track=store.getState(sdk.selectScreenShareByPeerID(peer.id));
        return track?[{id:peer.id,name:peer.name,track:track.id}]:[];
      });
      setSnap({peers:store.getState(sdk.selectPeers),screens,connected:Boolean(store.getState(sdk.selectIsConnectedToRoom)),mic:Boolean(store.getState(sdk.selectIsLocalAudioEnabled)),cam:Boolean(store.getState(sdk.selectIsLocalVideoEnabled)),share:Boolean(store.getState(sdk.selectIsLocalScreenShared)),status:String(store.getState(sdk.selectRoomState))});
    };
    const unsub=[store.subscribe(update,sdk.selectPeers),store.subscribe(update,sdk.selectPeersScreenSharing),store.subscribe(update,sdk.selectIsConnectedToRoom),store.subscribe(update,sdk.selectIsLocalAudioEnabled),store.subscribe(update,sdk.selectIsLocalVideoEnabled),store.subscribe(update,sdk.selectIsLocalScreenShared),store.subscribe(update,sdk.selectRoomState)];
    const next={sdk,store,actions,unsub};engine.current=next;setActions(actions);return next;
  };
  const changeRoom=async(target:Room)=>{
    if(lock.current||expired||!configured||!ack||Date.now()>=expires)return;
    lock.current=true;setBusy(true);setError("");
    try{
      const connection=await getEngine();
      if(snap.connected){await connection.actions.setLocalAudioEnabled(false);await connection.actions.setLocalVideoEnabled(false);if(snap.share)await connection.actions.setScreenShareEnabled(false);await connection.actions.leave()}
      const response=await fetch("/api/live/100ms-pilot/token",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({room:target})});
      if(!response.ok)throw new Error("Pilot access is unavailable or expired.");
      const {token,displayName}=await response.json();
      if(!mounted.current||Date.now()>=expires)throw new Error("Pilot closed.");
      if(!deadline.current)deadline.current=Math.min(Date.now()+15*60*1000,expires);
      await connection.actions.join({authToken:token,userName:displayName,settings:{isAudioMuted:true,isVideoMuted:true},rememberDeviceSelection:true});
      if(!mounted.current||Date.now()>=deadline.current){await connection.actions.leave();throw new Error("Pilot time limit reached.")}
      setRoom(target);
    }catch{setError("Connection or room switch failed. Check the room status and retry; leave if still connected.");try{await leave()}catch{}}
    finally{lock.current=false;if(mounted.current)setBusy(false)}
  };
  const control=async(fn:(a:HMSActions)=>Promise<unknown>)=>{if(lock.current||!actions||!snap.connected)return;lock.current=true;setBusy(true);setError("");try{await fn(actions)}catch{setError("Media control failed. Check browser permissions and try again.")}finally{lock.current=false;setBusy(false)}};
  const canJoin=configured&&ack&&!expired&&!busy;
  return <main className={styles.shell}>
  <header className={styles.header}><div><span className={styles.kicker}>L&amp;F Live · private test</span><h1>100ms pilot</h1></div><span className={styles.status}>{expired?"Test expired":snap.connected?room==="main"?"Main room":"Breakout":configured?"Not connected":"Provider not configured"}</span></header>
  <nav className={styles.nav}><button aria-pressed={view==="gallery"} onClick={()=>setView("gallery")}>Meeting</button>{host&&<button aria-pressed={view==="recap"} onClick={()=>setView("recap")}>Recap rehearsal</button>}</nav>
  {error&&<p role="alert" className={styles.notice}>{error}</p>}
  {view==="recap"&&host?<SummaryReview/>:<div className={styles.stage}>
    {!snap.connected?<section className={styles.lobby}><h2>Test room</h2><p>Use only fictional discussion and consenting internal testers. No real ministry content. Recording and transcription are not enabled by this pilot.</p><label className={styles.consent}><input type="checkbox" checked={ack} onChange={e=>setAck(e.target.checked)}/> I understand this is an isolated, 15-minute media test.</label><button disabled={!canJoin} onClick={()=>void changeRoom("main")}>{busy?"Connecting…":"Join main test room"}</button>{!configured&&<p>Waiting for a dedicated 100ms workspace and test room configuration.</p>}{expired&&<p>Ask the administrator to open a new approved window.</p>}</section>:<>
    {snap.screens.length>0&&<div className={styles.shared}><Video actions={actions} track={snap.screens[0].track}/><span>{snap.screens[0].name} · sharing screen</span></div>}
    <div className={styles.gallery}>{snap.peers.map(peer=><article className={styles.tile} key={peer.id}><div className={styles.avatar}>{peer.name.slice(0,1)}</div>{peer.videoTrack&&<Video actions={actions} track={peer.videoTrack} mirror={peer.isLocal}/>}<span>{peer.name}{peer.isLocal?" (you)":""}</span></article>)}</div>
    </>}
  </div>}
  <footer className={styles.controls}>
  {snap.connected&&<><button disabled={busy} aria-pressed={snap.mic} onClick={()=>void control(a=>a.setLocalAudioEnabled(!snap.mic))}>{snap.mic?"Mute":"Unmute"}</button><button disabled={busy} aria-pressed={snap.cam} onClick={()=>void control(a=>a.setLocalVideoEnabled(!snap.cam))}>{snap.cam?"Camera off":"Camera on"}</button>{host&&<button disabled={busy} onClick={()=>void control(a=>a.setScreenShareEnabled(!snap.share))}>{snap.share?"Stop sharing":"Share screen"}</button>}{breakout&&<button disabled={busy} onClick={()=>void changeRoom(room==="main"?"breakout":"main")}>{room==="main"?"Test breakout":"Return to main"}</button>}<button className={styles.leave} disabled={busy} onClick={()=>void control(async()=>{await leave()})}>Leave</button></>}
  <span aria-live="polite">{snap.status}</span></footer>
  </main>;
}
