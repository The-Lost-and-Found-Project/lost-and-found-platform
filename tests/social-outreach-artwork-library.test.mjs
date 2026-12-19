import assert from "node:assert/strict";
import test from "node:test";
import { ARTWORK_CATEGORIES,ARTWORK_LIBRARY_NAME,validArtworkCategory,artworkObjectKey, validArtworkMetadata, libraryArtworkSummary, mayReadLibraryArtwork, mayReviewArtwork } from "../lib/social-outreach/artwork-library.mjs";
const id = "10000000-0000-4000-8000-000000000001";
const approvedBy = "20000000-0000-4000-8000-000000000001";
const asset = {id,sha256:"a".repeat(64),mime:"image/png",bytes:238000,width:1080,height:1350,title:"Hope for a new day",altText:"Sunrise over a mountain trail",status:"approved",rightsConfirmed:true,approvedBy,approvedAt:"2026-12-19T12:00:00Z"};
const actor = {authenticated:true,active:true,effectiveRole:"member"};
test("private library supports JPG and PNG without Canva or arbitrary storage paths",()=>{
 assert.equal(artworkObjectKey(asset),id+"/"+asset.sha256+".png");
 assert.equal(artworkObjectKey({...asset,mime:"image/jpeg"}),id+"/"+asset.sha256+".jpg");
 for(const bad of [{...asset,id:"../a"},{...asset,mime:"image/svg+xml"},{...asset,mime:"toString"},{...asset,bytes:9000000},{...asset,altText:"  "}]) assert.equal(validArtworkMetadata(bad),false);
});
test("active members see only approved reusable artwork; no private metadata leaks",()=>{
 assert.equal(mayReadLibraryArtwork({actor,asset}),true);
 for(const a of [{...actor,active:false},{...actor,authenticated:false},undefined]) assert.equal(libraryArtworkSummary({actor:a,asset}),null);
 for(const a of [{...asset,status:"draft"},{...asset,status:"archived"},{...asset,approvedBy:null},{...asset,rightsConfirmed:false}]) assert.equal(libraryArtworkSummary({actor,asset:a}),null);
 assert.deepEqual(Object.keys(libraryArtworkSummary({actor,asset})),["id","title","altText","width","height","mime","category"]);
});
test("only a configured owner acting as an active admin can review artwork",()=>{
 assert.equal(mayReviewArtwork({...actor,effectiveRole:"admin",configuredOwner:true}),true);
 for(const a of [actor,{...actor,effectiveRole:"admin"},{...actor,effectiveRole:"member",configuredOwner:true},{...actor,active:false,effectiveRole:"admin",configuredOwner:true}]) assert.equal(mayReviewArtwork(a),false);
});

test("Bible memes stay a category within Faith to Share",()=>{
 assert.equal(ARTWORK_LIBRARY_NAME,"Faith to Share");
 assert.equal(ARTWORK_CATEGORIES.memes,"Bible Memes");
 assert.equal(validArtworkCategory("memes"),true);
 for(const invalid of ["constructor","all","Bible Memes",null]) assert.equal(validArtworkCategory(invalid),false);
 assert.equal(libraryArtworkSummary({actor,asset:{...asset,category:"memes"}}).category,"memes");
});
