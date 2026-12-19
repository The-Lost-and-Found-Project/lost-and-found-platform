import Link from "next/link";
import {readAvailableRecaps} from "@/lib/lf-live/recap-availability";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import AccountClient from "@/components/AccountClient";

export default async function AccountPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?next=%2Faccount");
  }

  const available=await readAvailableRecaps();
  return <><AccountClient email={user.email ?? ""} createdAt={user.created_at} />
    {process.env.LFP_AGE_CONFIRMATION_INTAKE_ENABLED === "true" &&
      <div className="mx-auto max-w-4xl px-4 pb-6">
        <Link href="/account/lfp-age-confirmation" className="text-sm font-bold underline">
          Confirm your age for L&amp;F
        </Link>
      </div>}
    {process.env.LFP_LIVE_COMMUNICATION_ENABLED==="true"&&<div className="mx-auto max-w-4xl px-4 pb-6"><Link href="/account/meeting-history" className="text-sm font-bold underline">Meeting history &amp; notes{available.length>0&&<span className="ml-2 text-xs font-semibold"> · {available.length} published {available.length===1?"recap":"recaps"} available</span>}</Link></div>}</>;
}
