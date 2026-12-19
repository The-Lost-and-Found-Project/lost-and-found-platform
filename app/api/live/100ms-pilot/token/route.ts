import { NextRequest, NextResponse } from "next/server";
import { getPilotAccess } from "@/lib/lf-live/100ms-pilot-access";
import { pilotToken } from "@/lib/lf-live/100ms-pilot-policy.mjs";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export async function POST(request:NextRequest) {
  const headers = {"Cache-Control":"no-store"};
  const denied = () => NextResponse.json({error:"Pilot not available."},{status:404,headers});
  if (request.headers.get("sec-fetch-site") === "cross-site") return denied();
  const access = await getPilotAccess();
  if (!access?.configured) return denied();
  let body; try {body = await request.json()} catch {return denied()}
  if (!body || typeof body.room !== "string") return denied();
  const result = pilotToken(process.env,access.userId,body.room);
  if (!result) return denied();
  return NextResponse.json({...result,displayName:access.displayName},{headers});
}
