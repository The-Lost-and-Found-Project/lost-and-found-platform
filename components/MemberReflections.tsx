"use client";

import {useEffect,useRef,useState} from "react";
import {reflections,scoreReflection} from "@/lib/member-reflections.mjs";

type ReflectionKind=keyof typeof reflections;
const OPTIONS=[
 {value:1,gifts:"Not yet",relationships:"Not important right now"},
 {value:2,gifts:"Once or twice",relationships:"Somewhat important"},
 {value:3,gifts:"Several times",relationships:"Very important"},
 {value:4,gifts:"Often",relationships:"Especially important"},
] as const;
const button="lfp-button border border-slate-200 bg-white text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#536449]";
const primary="lfp-button lfp-button-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#536449] disabled:cursor-not-allowed disabled:opacity-50";

export default function MemberReflections(){
 const [kind,setKind]=useState<ReflectionKind|null>(null);
 const [index,setIndex]=useState(0);
 const [answers,setAnswers]=useState<Record<string,number>>({});
 const [showResults,setShowResults]=useState(false);
 const section=useRef<HTMLElement>(null);
 const current=kind?reflections[kind]:null;
 const question=current?.questions[index];
 const result=showResults&&current?scoreReflection(current,answers):null;

 // A browser history restoration can resume the old page and its JS memory.
 useEffect(()=>{
  function clearRestoredReflection(event:PageTransitionEvent){
   if(!event.persisted)return;
   setKind(null);setIndex(0);setAnswers({});setShowResults(false);
  }
  window.addEventListener("pageshow",clearRestoredReflection);
  return ()=>window.removeEventListener("pageshow",clearRestoredReflection);
 },[]);

 function moveFocus(){requestAnimationFrame(()=>section.current?.focus())}
 function open(next:ReflectionKind|null){setKind(next);setIndex(0);setAnswers({});setShowResults(false);moveFocus()}
 function goNext(){
  if(!current||!question||answers[question.id]===undefined)return;
  if(index+1<current.questions.length)setIndex(index+1);else setShowResults(true);
  moveFocus();
 }
 function goBack(){
  if(showResults)setShowResults(false);else if(index>0)setIndex(index-1);else {open(null);return}
  moveFocus();
 }
 return <section ref={section} tabIndex={-1} aria-label={current?.title??"Choose a reflection"} className="scroll-mt-24 outline-none">
  {!current?<div className="grid gap-5 md:grid-cols-2">
   {(Object.keys(reflections) as ReflectionKind[]).map(key=><article className="lfp-card flex flex-col p-6 sm:p-7" key={key}>
    <p className="lfp-eyebrow">{key==="gifts"?"Faith in practice":"Relationships"}</p>
    <h2 className="mt-2 text-2xl font-black text-slate-950">{reflections[key].title}</h2>
    <p className="mb-5 mt-2 leading-7 text-slate-600">{reflections[key].description} {reflections[key].questions.length} questions.</p>
    <div className="mt-auto"><button type="button" className={primary} onClick={()=>open(key)}>Start {key==="gifts"?"Spiritual Gifts":"Relationship"} reflection</button></div>
   </article>)}
  </div>:result?<article className="lfp-card p-6 sm:p-8">
   <p className="lfp-eyebrow">Your reflection</p>
   <h2 className="mt-2 text-3xl font-black text-slate-950">{current.title} results</h2>
   <p className="mt-3 leading-7 text-slate-700">{result.insufficientSignal?(kind==="gifts"?"No strong pattern showed up in your answers. That can mean you haven’t had much opportunity to try these kinds of service yet.":"Nothing stood out strongly in this set of questions. That’s a valid answer. You may need a different kind of support than what these prompts cover."):result.even?"Your answers were evenly spread. You don’t need to choose a label. Start with one suggestion that fits right now.":result.leaders.length>1?"Several themes came out equally strong. There’s no need to break the tie.":"Start with the theme that showed up most often in your answers."}</p>
   <div className="mt-5 grid gap-3 sm:grid-cols-2">
    {(result.even||result.insufficientSignal?result.scores:result.leaders).map(row=><article key={row.key} className="rounded-2xl border border-[#d0d9ca] bg-[#f6f8f4] p-4">
     <h3 className="text-lg font-black text-slate-950">{row.label}</h3>
     <p className="mt-2 text-sm leading-6 text-slate-700">{row.detail}</p>
     <p className="mt-3 text-sm leading-6 text-slate-800"><strong>Try this:</strong> {row.step}</p>
     {row.href&&<a className="mt-3 inline-block font-bold underline" href={row.href} target="_blank" rel="noreferrer">{row.source}</a>}
    </article>)}
   </div>
   <p className="mt-5 text-sm leading-6 text-slate-600">{kind==="gifts"?"This is a reflection, not an exhaustive list of gifts or a verdict about what God has given you. Test what you notice in service, prayer, and conversation with people who know you.":"This is not a measure of compatibility or relationship health. If it feels safe, share one specific request in your own words. No one owes another person touch, access, or agreement."}</p>
   <div className="mt-6 flex flex-wrap gap-3"><button type="button" className={button} onClick={goBack}>Review answers</button><button type="button" className={button} onClick={()=>open(null)}>Clear answers and choose another</button></div>
  </article>:question&&kind?<article className="lfp-card p-6 sm:p-8">
   <p className="lfp-eyebrow">{current.title}</p>
   <p className="mt-2 text-sm font-bold text-slate-700">Question {index+1} of {current.questions.length}</p>
   <progress className="mt-1 h-2 w-full accent-[#536449]" value={index+1} max={current.questions.length} aria-label="Question progress"/>
   <fieldset className="mt-6">
    <legend className="text-xl font-black leading-snug text-slate-950 sm:text-2xl">{question.prompt}</legend>
    <p className="mt-2 text-sm leading-6 text-slate-600">{current.prompt}</p>
    <div className="mt-4 grid gap-2 sm:grid-cols-2">{OPTIONS.map(option=><label key={option.value} className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border border-slate-200 p-3 font-semibold text-slate-800 transition hover:bg-[#f6f8f4] focus-within:outline-2 focus-within:outline-[#536449] has-[:checked]:border-[#536449] has-[:checked]:bg-[#edf3e9]">
     <input type="radio" name={question.id} value={option.value} checked={answers[question.id]===option.value} onChange={()=>setAnswers(old=>({...old,[question.id]:option.value}))} className="size-5 shrink-0 accent-[#536449]"/>
     <span>{kind==="gifts"?option.gifts:option.relationships}</span>
    </label>)}</div>
   </fieldset>
   <div className="mt-6 flex flex-wrap gap-3"><button type="button" className={button} onClick={goBack}>{index===0?"Choose another":"Back"}</button><button type="button" className={button} onClick={()=>open(null)}>Clear answers</button><button type="button" className={primary} onClick={goNext} disabled={answers[question.id]===undefined}>{index+1===current.questions.length?"See my results":"Next question"}</button></div>
  </article>:null}
 </section>;
}
