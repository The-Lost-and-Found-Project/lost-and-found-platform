import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { artworkActor, artworkColumns, readArtworkRow, sameOriginArtworkWrite } from "@/lib/social-outreach/artwork-server";
import { ARTWORK_BUCKET, artworkObjectKey, libraryArtworkSummary, mayReviewArtwork, validArtworkCategory, validArtworkMetadata } from "@/lib/social-outreach/artwork-library.mjs";
import { boundedArtworkBody, normalizeArtwork } from "@/lib/social-outreach/artwork-bytes.mjs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const reply = (body: unknown, status = 200) => NextResponse.json(body,{status,headers:{"Cache-Control":"private, no-store"}});

export async function GET(request: Request) {
  const actor = await artworkActor();
  if (!actor) return reply({error:"unavailable"},403);
  const db = createAdminClient();
  const filters = new URL(request.url).searchParams;
  if (filters.get("scope") === "review") {
    if (actor.effectiveRole !== "admin") return reply({error:"unavailable"},403);
    let query = db.from("outreach_artwork").select("id,title,alt_text,category,status,sha256,rights_confirmed");
    query = mayReviewArtwork(actor) ? query.in("status",["draft","approved"]) : query.eq("status","draft").eq("created_by",actor.id);
    const {data,error} = await query.order("created_at",{ascending:false}).order("id").limit(50);
    return error ? reply({error:"storage_unavailable"},503) : reply({artwork:data,canReview:mayReviewArtwork(actor)});
  }
  const rawPage=filters.get("page")??"0";
  const category=filters.get("category");
  if(category!==null&&!validArtworkCategory(category))return reply({error:"invalid_category"},400);
  if(!/^\d{1,5}$/.test(rawPage))return reply({error:"invalid_page"},400);
  const page=Number(rawPage);
  const from=page*24;
  let catalog=db.from("outreach_artwork").select(artworkColumns).eq("status","approved");
  if(category)catalog=catalog.eq("category",category);
  const {data,error}=await catalog.order("approved_at",{ascending:false}).order("id").range(from,from+24);
  if (error) return reply({error:"storage_unavailable"},503);
  return reply({artwork:(data??[]).slice(0,24).map(row=>libraryArtworkSummary({actor,asset:readArtworkRow(row)})).filter(Boolean),nextPage:(data?.length??0)>24&&page<99999?page+1:null});
}

export async function POST(request: Request) {
  const actor = await artworkActor();
  if (!actor || actor.effectiveRole !== "admin" || !sameOriginArtworkWrite(request)) return reply({error:"unavailable"},403);
  const mime = request.headers.get("content-type");
  if (mime !== "image/jpeg" && mime !== "image/png") return reply({error:"choose_jpg_or_png"},415);
  const category=request.headers.get("x-artwork-category")??"encouragement";
  if(!validArtworkCategory(category))return reply({error:"invalid_category"},400);
  let title: string, altText: string;
  try {
    title=decodeURIComponent(request.headers.get("x-artwork-title")??"").trim();
    altText=decodeURIComponent(request.headers.get("x-artwork-alt")??"").trim();
  } catch { return reply({error:"invalid_details"},400); }
  if (!title || title.length>120 || !altText || altText.length>500 ||
      request.headers.get("x-artwork-rights") !== "confirmed") return reply({error:"invalid_details"},400);
  let result;
  try { result=await normalizeArtwork(await boundedArtworkBody(request),mime); }
  catch (e) { return e instanceof RangeError ? reply({error:"artwork_too_large"},413) : reply({error:"invalid_artwork"},400); }
  const {data,sha256,bytes,width,height}=result;
  const asset={id:randomUUID(),sha256,mime,bytes,width,height,title,altText};
  const key=artworkObjectKey(asset);
  if (!key || !validArtworkMetadata(asset)) return reply({error:"invalid_artwork"},400);
  const db=createAdminClient();
  const stored=await db.storage.from(ARTWORK_BUCKET).upload(key,data,{contentType:mime,upsert:false,cacheControl:"0"});
  if (stored.error) return reply({error:"storage_unavailable"},503);
  // If the result of a row write is uncertain, leave the unreferenced private
  // object inaccessible rather than deleting bytes that may have been committed.
  const {error}=await db.from("outreach_artwork").insert({id:asset.id,sha256,mime,bytes,width,height,title,category,alt_text:altText,
    rights_confirmed:true,created_by:actor.id});
  if (error) return reply({error:"storage_unavailable"},503);
  return reply({id:asset.id,status:"draft"},201);
}
