import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { artworkActor, artworkColumns, artworkId, canInspectArtworkDraft, readArtworkRow, sameOriginArtworkWrite } from "@/lib/social-outreach/artwork-server";
import { ARTWORK_BUCKET, artworkObjectKey, mayReadLibraryArtwork, mayReviewArtwork, validArtworkMetadata } from "@/lib/social-outreach/artwork-library.mjs";

export const runtime="nodejs";
export const dynamic="force-dynamic";
type Context={params:Promise<{id:string}>};
const reply=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:{"Cache-Control":"private, no-store"}});

export async function GET(request:Request,{params}:Context) {
  const actor=await artworkActor();
  if (!actor) return reply({error:"unavailable"},403);
  const {id}=await params;
  if (!artworkId.test(id)) return reply({error:"not_found"},404);
  const db=createAdminClient();
  const {data:row,error}=await db.from("outreach_artwork").select(artworkColumns).eq("id",id).maybeSingle();
  if (error) return reply({error:"storage_unavailable"},503);
  if (!row) return reply({error:"not_found"},404);
  const asset=readArtworkRow(row);
  const preview=row.status==="draft" && new URL(request.url).searchParams.get("scope")==="review" && canInspectArtworkDraft(actor,row.created_by);
  if (!(preview || mayReadLibraryArtwork({actor,asset})) || !validArtworkMetadata(asset)) return reply({error:"not_found"},404);
  const key=artworkObjectKey(asset);
  if (!key) return reply({error:"not_found"},404);
  const {data,error:readError}=await db.storage.from(ARTWORK_BUCKET).download(key);
  if (readError||!data||data.size!==row.bytes) return reply({error:"storage_unavailable"},503);
  const bytes=await data.arrayBuffer();
  if (createHash("sha256").update(new Uint8Array(bytes)).digest("hex")!==row.sha256) return reply({error:"storage_unavailable"},503);
  const ext=row.mime==="image/jpeg"?"jpg":"png";
  const disposition=new URL(request.url).searchParams.get("download")==="1"?"attachment":"inline";
  return new Response(bytes,{headers:{"Content-Type":row.mime,"Content-Disposition":`${disposition}; filename="lf-artwork-${id}.${ext}"`,
    "Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
}

export async function PATCH(request:Request,{params}:Context) {
  const actor=await artworkActor();
  if (!actor || !mayReviewArtwork(actor) || !sameOriginArtworkWrite(request)) return reply({error:"unavailable"},403);
  const {id}=await params;
  if (!artworkId.test(id)) return reply({error:"not_found"},404);
  const action=request.headers.get("x-artwork-action");
  const digest=request.headers.get("x-artwork-digest");
  if (!digest || !/^[0-9a-f]{64}$/.test(digest) || (action!=="approve" && action!=="archive")) return reply({error:"invalid_request"},400);
  const db=createAdminClient();
  const existing=await db.from("outreach_artwork").select(artworkColumns).eq("id",id).eq("sha256",digest).maybeSingle();
  if (existing.error) return reply({error:"storage_unavailable"},503);
  if (!existing.data) return reply({error:"stale_artwork"},409);
  const current=existing.data;
  if (action==="approve") {
    if (current.status!=="draft" || !current.rights_confirmed) return reply({error:"stale_artwork"},409);
    const key=artworkObjectKey(readArtworkRow(current));
    if (!key) return reply({error:"invalid_artwork"},400);
    const object=await db.storage.from(ARTWORK_BUCKET).download(key);
    if (object.error || !object.data || object.data.size!==current.bytes ||
      createHash("sha256").update(new Uint8Array(await object.data.arrayBuffer())).digest("hex")!==digest) return reply({error:"storage_unavailable"},503);
  } else if (current.status!=="draft" && current.status!=="approved") return reply({error:"stale_artwork"},409);
  const patch=action==="approve"?{status:"approved",approved_by:actor.id,approved_at:new Date().toISOString()}:{status:"archived"};
  const result=await db.from("outreach_artwork").update(patch).eq("id",id).eq("sha256",digest).eq("status",current.status).select("id,status").maybeSingle();
  if (result.error) return reply({error:"storage_unavailable"},503);
  return result.data ? reply(result.data) : reply({error:"stale_artwork"},409);
}
