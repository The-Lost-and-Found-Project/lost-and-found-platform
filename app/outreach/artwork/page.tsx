import { notFound,redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { artworkActor } from "@/lib/social-outreach/artwork-server";
import { ARTWORK_LIBRARY_NAME } from "@/lib/social-outreach/artwork-library.mjs";
import OutreachArtworkLibrary from "@/components/OutreachArtworkLibrary";

import { outreachAvailable } from "@/lib/social-outreach/access.mjs";

export const metadata={title:ARTWORK_LIBRARY_NAME};

export default async function MemberArtworkLibrary(){
  if(!outreachAvailable(process.env.LFP_OUTREACH_ARTWORK_ENABLED))notFound();
  const actor=await artworkActor();
  if(!actor){
    const client=await createClient();
    const {data:{user}}=await client.auth.getUser();
    if(!user)redirect("/login?next=%2Foutreach%2Fartwork");
    notFound();
  }
  return <main className="lfp-shell py-6"><h1 className="mb-4 text-2xl font-black">{ARTWORK_LIBRARY_NAME}</h1><OutreachArtworkLibrary/></main>;
}
