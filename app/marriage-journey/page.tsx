import { requireMarriageAssignment } from "@/lib/marriage-assignment";
import Link from "next/link";
import { marriageSessions } from "@/lib/marriage-journey";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import MemberPageHeader from "@/components/MemberPageHeader";

export default async function MarriageJourneyPage() {
  const { supabase, user } = await requireMarriageAssignment(`/marriage-journey/`);
  const {data:coupleCompletion}=await supabase.rpc("marriage_couple_completed_sessions");
  const bothCompleted=new Set((coupleCompletion||[]).filter((r:{spouse_one_done:boolean;spouse_two_done:boolean;session_number:number})=>r.spouse_one_done&&r.spouse_two_done).map((r:{session_number:number})=>r.session_number));
  const { data: progress, error: progressError } = await supabase.from("marriage_journey_progress").select("session_number,completed_at").eq("user_id", user.id);
  const completed = new Set((progress ?? []).filter(row => row.completed_at).map(row => row.session_number));
  const completedCount = completed.size;
  return <main className="lfp-page pb-24">
    <MemberPageHeader eyebrow="Marriage discipleship" title="One Flesh, One Foundation" description="A Christ-centered, 21-day journey for husband and wife to complete together. Read Scripture, discuss the teaching, pray, and practice one marriage exercise each day. Meet with your ministry mentor once a week after days 7, 14, and 21. Adjust the pace when needed." actions={<><Link href="/marriage-journey/sharing" className="lfp-button lfp-button-primary">Manage mentor sharing</Link><Link href="/marriage-journey/mentor" className="lfp-button lfp-button-secondary">Mentor check-ins</Link></>} />
    <div className="lfp-shell space-y-10 py-8 sm:py-10">
      <section aria-label="Your journey progress" className="border-y border-slate-200 py-6 sm:py-8">
        <div className="flex items-end justify-between gap-4"><div><p className="text-xs font-black uppercase tracking-widest text-indigo-700">Your journey</p><h2 className="mt-2 text-2xl font-black">{completedCount} of 21 sessions completed</h2></div><p className="text-2xl font-black text-slate-900">{Math.round(completedCount / 21 * 100)}%</p></div>
        <div role="progressbar" aria-label="Sessions completed" aria-valuemin={0} aria-valuemax={21} aria-valuenow={completedCount} className="mt-5 h-3 overflow-hidden rounded-full bg-slate-200"><div className="h-full rounded-full bg-indigo-700" style={{width: `${completedCount / 21 * 100}%`}}/></div>
        <p className="mt-3 text-sm leading-6 text-slate-600">Your completed sessions: {completedCount}. Sessions completed together: {bothCompleted.size}. Each spouse keeps a separate private workbook; your spouse’s private answers are never exposed. Meet with your ministry mentor after sessions 7, 14, and 21.</p>
      </section>{progressError && <p role="alert" className="rounded-xl border border-amber-300 bg-amber-50 p-4 font-bold text-amber-900">Progress is unavailable until the private workbook database is set up. Do not enter personal information yet.</p>}{[0,1,2].map(week => <section key={week}>
      <h2 className="text-2xl font-black text-slate-900">Week {week+1} · {['Learning to Hear and Understand','Marriage, Ministry, and Expectations','Healing, Trust, and Lasting Habits'][week]}</h2>
      <div className="mt-3 divide-y divide-slate-200">{marriageSessions.slice(week*7,week*7+7).map(({title,scripture},index)=><article key={title} className="grid gap-3 py-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
        <div><p className="text-xs font-black uppercase tracking-widest text-blue-700">Session {week*7+index+1}</p><h3 className="mt-1 text-xl font-black text-slate-950">{title}</h3><p className="mt-1 text-sm text-slate-600">Read: {scripture}</p>
        <p className="mt-2 text-sm font-bold text-slate-600">{bothCompleted.has(week*7+index+1) ? "Both completed" : completed.has(week*7+index+1) ? "You completed · waiting for spouse" : "Not yet completed by you"}</p></div>
        <Link href={`/marriage-journey/${week*7+index+1}`} className="font-black text-blue-800">Open session →</Link>
      </article>)}</div>
    </section>)}
      <p className="text-sm text-slate-600">This discipleship journey does not replace professional trauma-informed counseling or emergency support.</p>
    </div>
  </main>;
}
