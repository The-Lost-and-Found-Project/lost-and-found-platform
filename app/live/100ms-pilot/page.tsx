import { notFound } from "next/navigation";
import { getPilotAccess } from "@/lib/lf-live/100ms-pilot-access";
import HundredMsPilot from "@/components/HundredMsPilot";
export const dynamic = "force-dynamic";
export default async function Page() {
  const access = await getPilotAccess();
  if (!access) notFound();
  return <HundredMsPilot host={access.host} breakout={access.breakout} configured={access.configured} expires={access.expires}/>;
}
