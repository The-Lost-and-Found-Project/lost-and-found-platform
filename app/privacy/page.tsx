import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SocialPrivacyPage } from "@/components/SocialPrivacyPage";
import { approvedLfpPrivacyDate } from "@/lib/lfp-privacy-publication.mjs";
import policy from "./policy-draft.json";

export const dynamic="force-dynamic";
const linkClass="break-words underline underline-offset-4";
const contact="mailto:info@lostandfoundproject.org";
const allowedLinks=new Set([contact,"https://app.lostandfoundproject.org/social-privacy","https://app.lostandfoundproject.org/data-deletion"]);

function paragraph(text:string){
  return text.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\))/g).filter(Boolean).map((part,i)=>{
    const bold=part.startsWith("**")&&part.endsWith("**");
    const value=bold?part.slice(2,-2):part;
    const link=/^\[([^\]]+)\]\(([^)]+)\)$/.exec(value);
    if(link && allowedLinks.has(link[2]))return <a className={linkClass} href={link[2]} key={i}>{bold?<strong>{link[1]}</strong>:link[1]}</a>;
    if(bold){
      return value==="info@lostandfoundproject.org"?<a key={i} className={linkClass} href={contact}>{value}</a>:<strong key={i}>{value}</strong>;
    }
    return part;
  });
}

export function generateMetadata():Metadata{
  return {title:"L&F App Privacy Policy",
    ...(approvedLfpPrivacyDate()?{alternates:{canonical:"https://app.lostandfoundproject.org/privacy"}}:
    {robots:{index:false,follow:false}})};
}
export default function LfpPrivacyPage(){
  const effectiveDate=approvedLfpPrivacyDate();
  if(!effectiveDate)notFound();
  const displayDate=new Intl.DateTimeFormat("en-US",{dateStyle:"long",timeZone:"UTC"}).format(new Date(effectiveDate));
  return <SocialPrivacyPage as="article" title="L&F App Privacy Policy">
    <p className="text-sm">Effective <time dateTime={effectiveDate}>{displayDate}</time></p>
    {policy.map(({title,paragraphs},i)=><section key={i} className="space-y-3">
      {title&&<h2>{title}</h2>}
      {paragraphs.every(({bullet})=>bullet)?
        <ul className="list-disc space-y-3 pl-6">{paragraphs.map(({text},j)=><li key={j}>{paragraph(text)}</li>)}</ul>:
        paragraphs.map(({text},j)=><p key={j}>{paragraph(text)}</p>)}
    </section>)}
  </SocialPrivacyPage>;
}
