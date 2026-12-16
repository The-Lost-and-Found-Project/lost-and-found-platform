import Link from "next/link";
import {redirect} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
import MemberReflections from "@/components/MemberReflections";

export const metadata={title:"Personal Reflections | The Lost & Found Project"};

export default async function MemberAssessmentsPage(){
 const supabase=await createClient();
 const {data:{user}}=await supabase.auth.getUser();
 if(!user)redirect("/login?next=%2Flearn%2Fassessments");
 return <main className="lfp-page pb-24">
  <div className="lfp-shell max-w-5xl py-8 sm:py-12">
   <Link href="/learn" className="font-bold text-[#344333] underline underline-offset-4">Back to Learning Lab</Link>
   <header className="mb-7 mt-6">
    <p className="lfp-eyebrow">Personal reflections</p>
    <h1 className="mt-2 text-4xl font-black tracking-tight text-slate-950 sm:text-5xl">How you serve. How you feel cared for.</h1>
    <p className="mt-3 max-w-2xl leading-7 text-slate-700">Take a few minutes to notice a pattern and choose one next step. L&amp;F doesn’t save or send your answers. They aren’t added to your profile or shared with leaders. On a shared device, choose Clear answers before leaving.</p>
   </header>
   <MemberReflections/>
   <aside className="mt-6 rounded-2xl border border-slate-200 bg-white p-5" aria-label="Official Love Language quiz">
    <p className="text-sm leading-6 text-slate-700">Looking for Gary Chapman’s published assessment? The L&amp;F reflection is separate. <a href="https://5lovelanguages.com/quizzes/love-language/" target="_blank" rel="noreferrer" className="font-bold underline underline-offset-2">Take the official Love Language® Quiz (opens a new tab)</a>.</p>
   </aside>
  </div>
 </main>;
}
