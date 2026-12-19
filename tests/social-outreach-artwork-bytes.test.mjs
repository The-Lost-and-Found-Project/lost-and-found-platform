import assert from "node:assert/strict";
import test from "node:test";
import { createHash } from "node:crypto";
import sharp from "sharp";
import { boundedArtworkBody,normalizeArtwork,ARTWORK_UPLOAD_LIMIT } from "../lib/social-outreach/artwork-bytes.mjs";

const source={create:{width:1080,height:1350,channels:3,background:"#f3d6a1"}};
test("normalizes original JPG and PNG, strips metadata, and hashes exact output",async()=>{
 for(const [kind,mime] of [["jpeg","image/jpeg"],["png","image/png"]]){
  const input=await sharp(source).withMetadata({orientation:1}).toFormat(kind).toBuffer();
  const out=await normalizeArtwork(input,mime);
  assert.equal(out.sha256,createHash("sha256").update(out.data).digest("hex"));
  assert.equal(out.width,1080);assert.equal(out.height,1350);
  const metadata=await sharp(out.data).metadata();
  assert.equal(metadata.format,kind);
  assert.equal(metadata.exif,undefined);
  assert.equal(metadata.xmp,undefined);
 }
});
test("invalid, mislabeled and undersized files are not saved",async()=>{
 const png=await sharp(source).png().toBuffer();
 await assert.rejects(normalizeArtwork(png,"image/jpeg"),/invalid_artwork/);
 await assert.rejects(normalizeArtwork(Buffer.from("not media"),"image/png"));
 await assert.rejects(normalizeArtwork(png,"image/svg+xml"),/invalid_artwork/);
 const small=await sharp({create:{width:90,height:90,channels:3,background:"#fff"}}).png().toBuffer();
 await assert.rejects(normalizeArtwork(small,"image/png"),/invalid_artwork/);
});
test("upload input size cap applies both to declared length and actual stream",async()=>{
 const input=Buffer.from("sample");
 assert.deepEqual(await boundedArtworkBody(new Request("http://test.local",{method:"POST",body:input})),input);
 await assert.rejects(boundedArtworkBody(new Request("http://test.local",{method:"POST",body:input,headers:{"content-length":String(ARTWORK_UPLOAD_LIMIT+1)}})),RangeError);
 const request=new Request("http://test.local",{method:"POST",duplex:"half",body:new ReadableStream({
  start(c){c.enqueue(new Uint8Array(ARTWORK_UPLOAD_LIMIT));c.enqueue(new Uint8Array(1));c.close();}
 })});
 await assert.rejects(boundedArtworkBody(request),RangeError);
});
