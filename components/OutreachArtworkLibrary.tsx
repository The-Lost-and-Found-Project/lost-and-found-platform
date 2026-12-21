"use client";
import Image from "next/image";
import { ARTWORK_CATEGORIES,ARTWORK_LIBRARY_NAME } from "@/lib/social-outreach/artwork-library.mjs";
import { useState } from "react";

export type LibraryArtwork = { id:string;title:string;altText:string;width:number;height:number;mime:string;category:keyof typeof ARTWORK_CATEGORIES };
type ReviewArtwork = {id:string;title:string;category:keyof typeof ARTWORK_CATEGORIES;alt_text:string;status:string;sha256:string;rights_confirmed:boolean};
const base="/api/outreach/artwork";
const control="rounded-lg border border-[#d9d5cb] bg-white px-3 py-2 text-sm font-bold disabled:opacity-50";
const field="block w-full rounded-lg border border-[#d9d5cb] bg-white px-3 py-2";

export default function OutreachArtworkLibrary({staff=false,onUse}:{staff?:boolean;onUse?:(artwork:LibraryArtwork)=>void}) {
  const [artwork,setArtwork]=useState<LibraryArtwork[]|null>(null);
  const [nextPage,setNextPage]=useState<number|null>(null);
  const [queue,setQueue]=useState<ReviewArtwork[]|null>(null);
  const [canReview,setCanReview]=useState(false);
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState("");
  const [filter,setFilter]=useState("all");
  const [category,setCategory]=useState("encouragement");
  const [title,setTitle]=useState("");
  const [alt,setAlt]=useState("");
  const [file,setFile]=useState<File|null>(null);
  const [rights,setRights]=useState(false);
  const [fileVersion,resetFile]=useState(0);
  async function load(scope:"library"|"review",page=0,match=filter) {
    const res=await fetch(scope==="review"?base+"?scope=review":base+"?page="+page+(match==="all"?"":"&category="+encodeURIComponent(match)),{cache:"no-store"});
    if (!res.ok) throw Error("Could not load artwork.");
    const body=await res.json();
    if (scope==="review"){setQueue(body.artwork);setCanReview(body.canReview===true);}
    else {
      setArtwork(old=>page===0?body.artwork:[...(old??[]),...body.artwork.filter((item:LibraryArtwork)=>!old?.some(previous=>previous.id===item.id))]);
      setNextPage(Number.isSafeInteger(body.nextPage)?body.nextPage:null);
    }
  }
  async function act(fn:()=>Promise<void>){
    setBusy(true);setNotice("");
    try{await fn();}catch(e){setNotice(e instanceof Error?e.message:"Could not complete that action.");}
    finally{setBusy(false);}
  }
  async function upload(){
    if(!file||!rights||!title.trim()||!alt.trim())return;
    if(!["image/jpeg","image/png"].includes(file.type)||file.size>3*1024*1024) throw Error("Choose a JPG or PNG up to 3 MB.");
    const r=await fetch(base,{method:"POST",headers:{"Content-Type":file.type,"x-artwork-title":encodeURIComponent(title),
      "x-artwork-alt":encodeURIComponent(alt),"x-artwork-rights":"confirmed","x-artwork-category":category},body:file});
    const result=await r.json().catch(()=>({}));
    if(!r.ok)throw Error(result.error==="invalid_artwork"?"This file isn’t a supported JPG or PNG.":result.error==="artwork_too_large"?"Choose a smaller image.":"Could not save the private artwork draft.");
    setTitle("");setAlt("");setCategory("encouragement");setFile(null);setRights(false);resetFile(n=>n+1);
    setNotice("Saved privately for review. Nothing was posted.");
    await load("review");
  }
  async function review(item:ReviewArtwork,action:"approve"|"archive"){
    if(!window.confirm(action==="approve"?"Make this exact image available to signed-in members to download?":"Archive this artwork so it cannot be reused?"))return;
    const r=await fetch(`${base}/${item.id}`,{method:"PATCH",headers:{"x-artwork-action":action,"x-artwork-digest":item.sha256}});
    if(!r.ok)throw Error("Could not update artwork. Refresh the review queue and try again.");
    setNotice(action==="approve"?"Approved for library reuse. Nothing was posted.":"Archived.");
    await Promise.all([load("review"),load("library")]);
  }
  return <section className="min-w-0 space-y-4">
    <header>{staff&&<h2 className="text-xl font-bold">{ARTWORK_LIBRARY_NAME}</h2>}<p className="text-sm">Find Scripture graphics, encouragement, and Bible memes ready to share. No Canva account needed.</p></header>
    <div className="flex flex-wrap gap-2">
      <button type="button" className={control} disabled={busy} onClick={()=>void act(()=>load("library"))}>{artwork?"Refresh library":"Load approved graphics"}</button>
      <label className="text-sm">Category <select className={control} value={filter} disabled={busy} onChange={e=>{const value=e.target.value;setFilter(value);setNextPage(null);void act(()=>load("library",0,value));}}>
        <option value="all">All graphics</option>
        {Object.entries(ARTWORK_CATEGORIES).map(([key,label])=><option key={key} value={key}>{label}</option>)}
      </select></label>
      {staff&&<button type="button" className={control} disabled={busy} onClick={()=>void act(()=>load("review"))}>Load review and archive controls</button>}
    </div>
    {staff&&<form className="grid max-w-xl gap-3 rounded-lg border p-3" onSubmit={e=>{e.preventDefault();void act(upload);}}>
      <h3 className="font-bold">Save artwork privately</h3>
      <label>Artwork category<select className={field} value={category} onChange={e=>setCategory(e.target.value)}>{Object.entries(ARTWORK_CATEGORIES).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
      <label>Title<input className={field} maxLength={120} required value={title} onChange={e=>setTitle(e.target.value)} /></label>
      <label>Image description<textarea className={field} maxLength={500} required value={alt} onChange={e=>setAlt(e.target.value)} /></label>
      <label>JPG or PNG (up to 3 MB)<input key={fileVersion} className={field} type="file" accept="image/jpeg,image/png" required onChange={e=>setFile(e.target.files?.[0]??null)} /></label>
      <label className="text-sm"><input type="checkbox" checked={rights} onChange={e=>setRights(e.target.checked)} /> We have permission to share this artwork with L&amp;F members for reuse.</label>
      <button className={control} disabled={busy||!file||!rights||!title.trim()||!alt.trim()}>Save for review</button>
    </form>}
    {queue&&<div className="space-y-2"><h3 className="font-bold">Review and archive</h3>
      {queue.length===0&&<p>No artwork to review or archive.</p>}
      {queue.map(item=><article className="rounded border p-3" key={item.id}><h4 className="font-bold">{item.title}</h4>
        <p className="text-xs">{item.status==="approved"?"Approved for members":"Private draft"}</p>
        <a className="underline" href={`${base}/${item.id}?scope=review`} target="_blank" rel="noopener noreferrer">Inspect original (new tab)</a>
        <p className="text-sm">{item.alt_text}</p>
        {canReview&&<div className="mt-2 flex flex-wrap gap-2">
          {item.status==="draft"&&<button className={control} type="button" disabled={busy||!item.rights_confirmed} onClick={()=>void act(()=>review(item,"approve"))}>Approve for library</button>}
          <button className={control} type="button" disabled={busy} onClick={()=>void act(()=>review(item,"archive"))}>Archive artwork</button>
        </div>}
      </article>)}
    </div>}
    {artwork&&<div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {artwork.length===0&&<p>No approved graphics yet.</p>}
      {artwork.map(item=><article key={item.id} className="min-w-0 space-y-2 rounded-lg border bg-white p-3">
        <div className="relative aspect-[4/5] overflow-hidden rounded bg-stone-100">
          <Image src={`${base}/${item.id}`} alt={item.altText} fill unoptimized sizes="(max-width: 640px) 100vw, 33vw" className="object-contain"/>
        </div>
        <h3 className="break-words font-bold">{item.title}</h3><p className="text-xs">{ARTWORK_CATEGORIES[item.category]}</p>
        <div className="flex flex-wrap gap-2"><a className={control} href={`${base}/${item.id}?download=1`}>Download</a>
        {onUse&&<button className={control} type="button" onClick={()=>onUse(item)}>Use in draft</button>}</div>
      </article>)}
    </div>}
    {nextPage!==null&&<button type="button" className={control} disabled={busy} onClick={()=>void act(()=>load("library",nextPage))}>Load more graphics</button>}
    <p role="status" className="text-sm">{notice}</p>
  </section>;
}
