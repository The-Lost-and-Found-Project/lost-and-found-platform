"use client";
import {useEffect,useRef,useState,type CSSProperties,type PointerEvent,type KeyboardEvent,type ReactNode} from "react";

export type GalleryMode="top"|"side"|"float"|"hidden";
type Geometry={x:number;y:number;width:number;height:number};
type Drag={kind:"move"|"resize";pointer:number;startX:number;startY:number;box:Geometry;area:{width:number;height:number;floor:number}};
const clamp=(value:number,min:number,max:number)=>Math.max(min,Math.min(Math.max(min,max),value));

export default function LiveParticipantGallery({mode:preferredMode,count,children,focus=false}:{mode:GalleryMode;count:number;children:ReactNode;focus?:boolean}){
 const mode=focus?"top":preferredMode;
 const root=useRef<HTMLElement>(null);
 const drag=useRef<Drag|null>(null);
 const [floor,setFloor]=useState(0);
 const [geometry,setGeometry]=useState<Geometry>({x:12,y:48,width:300,height:180});
 useEffect(()=>{
  const area=root.current?.parentElement;
  const nav=area?.querySelector<HTMLElement>('[aria-label="Meeting workspace views"]');
  if(!area||!nav)return;
  const measure=()=>setFloor(Math.max(0,Math.ceil(nav.getBoundingClientRect().bottom-area.getBoundingClientRect().top+4)));
  measure();const observer=new ResizeObserver(measure);observer.observe(area);observer.observe(nav);return()=>observer.disconnect();
 },[mode]);
 function dimensions(){
  const panel=root.current,area=panel?.parentElement;
  if(!panel||!area)return null;
  const r=panel.getBoundingClientRect(),a=area.getBoundingClientRect();
  return {box:{x:r.left-a.left,y:r.top-a.top,width:r.width,height:r.height},area:{width:a.width,height:a.height,floor}};
 }
 function adjust(kind:"move"|"resize",box:Geometry,area:{width:number;height:number;floor:number},dx:number,dy:number){
  if(kind==="move")setGeometry({...box,x:clamp(box.x+dx,0,area.width-box.width),y:clamp(box.y+dy,area.floor,area.height-box.height)});
  else setGeometry({...box,width:clamp(box.width+dx,Math.min(180,area.width-box.x),area.width-box.x),height:clamp(box.height+dy,Math.min(100,area.height-box.y),area.height-box.y)});
 }
 function start(kind:"move"|"resize",e:PointerEvent<HTMLButtonElement>){
  if(mode!=="float"||e.button!==0)return;
  const d=dimensions();if(!d)return;
  e.preventDefault();e.currentTarget.focus();e.currentTarget.setPointerCapture(e.pointerId);
  drag.current={kind,pointer:e.pointerId,startX:e.clientX,startY:e.clientY,...d};
 }
 function move(e:PointerEvent<HTMLButtonElement>){
  const d=drag.current;if(!d||d.pointer!==e.pointerId)return;
  adjust(d.kind,d.box,d.area,e.clientX-d.startX,e.clientY-d.startY);
 }
 function stop(e:PointerEvent<HTMLButtonElement>){if(drag.current?.pointer===e.pointerId)drag.current=null}
 function keyboard(kind:"move"|"resize",e:KeyboardEvent<HTMLButtonElement>){
  const step=e.shiftKey?32:8;const offsets:Record<string,[number,number]>={ArrowLeft:[-step,0],ArrowRight:[step,0],ArrowUp:[0,-step],ArrowDown:[0,step]};
  const delta=offsets[e.key];if(!delta)return;
  const d=dimensions();if(!d)return;
  e.preventDefault();e.stopPropagation();adjust(kind,d.box,d.area,...delta);
 }
 const style={"--gallery-floor":floor+"px","--gallery-x":geometry.x+"px","--gallery-y":geometry.y+"px","--gallery-width":geometry.width+"px","--gallery-height":geometry.height+"px",...(focus?{gridRow:3,gridColumn:"1 / -1",height:"100%",maxHeight:"none",display:"flex",flexDirection:"column"}:{})} as CSSProperties;
 return <section ref={root} data-live-gallery data-gallery-panel={mode} aria-label="Participant gallery" style={style} className="lf-live-participant-gallery col-span-full row-start-1 min-h-0 min-w-0 overflow-hidden rounded-xl border border-white/10 bg-[#0a1d30]">
  {mode==="float"&&<div className="flex shrink-0 items-center justify-between gap-1 border-b border-white/10 bg-[#091625] px-1.5 py-1"><button type="button" onPointerDown={e=>start("move",e)} onPointerMove={move} onPointerUp={stop} onPointerCancel={stop} onLostPointerCapture={stop} onKeyDown={e=>keyboard("move",e)} aria-label="Move participant gallery with drag or arrow keys" title="Drag to move; arrow keys also work" className="min-w-0 flex-1 cursor-grab touch-none text-left text-xs font-bold active:cursor-grabbing">⠿ Participants · {count}</button><button type="button" onClick={()=>setGeometry({x:12,y:48,width:300,height:180})} className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-bold" title="Reset floating gallery position and size">Reset</button></div>}
  <div className="lf-live-gallery-content min-h-0 flex-1 overflow-y-auto overscroll-contain p-1">{children}</div>
  {mode==="float"&&<button type="button" aria-label="Resize participant gallery with drag or arrow keys" title="Drag corner to resize" className="absolute bottom-0 right-0 z-10 h-6 w-6 cursor-nwse-resize touch-none rounded-tl bg-[#091625]/95 text-xs text-[#d9bd7d]" onPointerDown={e=>start("resize",e)} onPointerMove={move} onPointerUp={stop} onPointerCancel={stop} onLostPointerCapture={stop} onKeyDown={e=>keyboard("resize",e)}>◢</button>}
 </section>;
}


