import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { canManageStudies, getEffectiveRole } from "@/lib/effective-role";
import ShareButton from "@/components/ShareButton";
import MemberPageHeader from "@/components/MemberPageHeader";

const GIVE_URL="https://www.zeffy.com/en-US/donation-form/donate-to-build-god-centered-marriages";
const personalItems=[
 {href:"/profile",label:"Profile",description:"Your personal details and the story you choose to share.",icon:"◎"},
 {href:"/prayer/my-requests",label:"My prayer journey",description:"Return to requests you shared and record what happened next.",icon:"♡"},
 {href:"/notifications",label:"Notifications",description:"Prayer activity, ministry updates, and important alerts.",icon:"♢"},
 {href:"/settings",label:"Preferences",description:"Choose privacy, communication, and notification settings.",icon:"⚙"},
 {href:"/account",label:"Account & security",description:"Manage your password, sign-in, and account access.",icon:"▣"},
];
const missionItems=[
 {href:"/about",label:"About L&F",description:"Understand the mission, values, and direction.",icon:"▤"},
 {href:GIVE_URL,label:"Give",description:"Support the ministry through its giving page.",icon:"♡",external:true},
 {href:"/feedback",label:"Feedback",description:"Tell us what is working and what needs attention.",icon:"□"},
 {href:"/support",label:"Help & support",description:"Find help using the app and its member tools.",icon:"?"},
];

export default async function MorePage(){
 const supabase=await createClient();
 const {data:{user}}=await supabase.auth.getUser();
 if(!user)redirect("/login?next=%2Fmore");
 const {data:profile}=await supabase.from("profiles").select("role,preview_role,is_active,full_name").eq("id",user.id).single();
 const role=profile?.is_active===true?getEffectiveRole(profile.role,profile.preview_role):"member";
 const isAdmin=role==="admin";
 const canLeadStudies=canManageStudies(role);
 const displayName=profile?.full_name?.trim()||user.email?.split("@")[0]||"Member";
 return <main className="lfp-page">
  <MemberPageHeader eyebrow="More" title="Your account" description={`${displayName}, manage your details, preferences, and support in one place.`} />
  <div className="lfp-shell space-y-10 py-8 sm:py-10">
   <section><p className="lfp-eyebrow">Personal</p><h2 className="mt-2 text-2xl font-black text-slate-950">My life with L&amp;F</h2><div className="mt-4 grid gap-3 md:grid-cols-2">{personalItems.map(item=><AccountCard key={item.label} {...item}/>)}</div></section>
   <section><div className="flex flex-wrap items-end justify-between gap-3"><div><p className="lfp-eyebrow">Mission &amp; support</p><h2 className="mt-2 text-2xl font-black text-slate-950">The Lost &amp; Found Project</h2></div><ShareButton/></div><div className="mt-4 grid gap-3 md:grid-cols-2">{missionItems.map(item=><AccountCard key={item.label} {...item}/>)}</div></section>
   {canLeadStudies&&!isAdmin&&<section className="border-y border-slate-200 py-6 sm:flex sm:items-center sm:justify-between"><div><p className="text-xs font-black uppercase tracking-[.16em] text-indigo-700">Leadership</p><h2 className="mt-2 text-xl font-black text-slate-950">Study workspace</h2><p className="mt-2 text-sm leading-6 text-slate-600">Open your facilitator tools for assigned groups and live studies.</p></div><Link href="/admin/studies" className="lfp-button lfp-button-secondary mt-4 sm:mt-0">Open workspace</Link></section>}
   {isAdmin&&<section className="border-y border-slate-200 py-6 sm:flex sm:items-center sm:justify-between"><div><p className="text-xs font-black uppercase tracking-[.16em] text-blue-700">Administration</p><h2 className="mt-2 text-xl font-black text-slate-950">Administration Center</h2><p className="mt-2 text-sm leading-6 text-slate-600">Manage ministry operations, content, and member care.</p></div><Link href="/admin" className="lfp-button lfp-button-primary mt-4 sm:mt-0">Open Admin</Link></section>}
  </div>
 </main>;
}

function AccountCard({href,label,description,icon,external}:{href:string;label:string;description:string;icon:string;external?:boolean}){
 const className="group flex min-h-24 items-start gap-4 border-b border-slate-200 py-5 transition hover:bg-white/60";
 const body=<><span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-blue-50 text-lg text-blue-700">{icon}</span><span className="min-w-0 flex-1"><span className="flex items-center justify-between gap-3"><span className="font-black text-slate-950">{label}</span><span aria-hidden="true" className="text-blue-700 transition group-hover:translate-x-1">→</span></span><span className="mt-1 block text-sm leading-6 text-slate-600">{description}</span></span></>;
 return external?<a href={href} target="_blank" rel="noopener noreferrer" className={className}>{body}</a>:<Link href={href} className={className}>{body}</Link>;
}
