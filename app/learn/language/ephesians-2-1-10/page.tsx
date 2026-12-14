import Link from "next/link";
import {redirect} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
import LanguageLessonClient from "@/components/learning-lab/LanguageLessonClient";
import {ephesiansTwoLesson} from "@/lib/learning-lab/language/ephesians-2-1-10";
import { bimahStudyHref } from "@/lib/bimah-links";
export default async function EphesiansLanguageLessonPage(){
 const supabase=await createClient();const{data:{user}}=await supabase.auth.getUser();if(!user)redirect("/login?next=%2Flearn%2Flanguage%2Fephesians-2-1-10");
 const bimahHref=bimahStudyHref("Ephesians 2:1–10");
 return <main className="lfp-page pb-24"><div className="lfp-shell py-8 sm:py-12"><div className="mb-6 flex flex-wrap gap-3"><Link href="/learn/language" className="lfp-button lfp-button-secondary">← Language Insights</Link>{bimahHref&&<Link href={bimahHref} className="lfp-button lfp-button-secondary">Study Ephesians 2:1–10 in Bimah</Link>}</div><LanguageLessonClient lesson={ephesiansTwoLesson}/></div></main>
}
