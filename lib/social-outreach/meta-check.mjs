import { MINISTRY_PAGE_ID, verifyMinistryAssets, missingOrganicScopes } from "./policy.mjs";

// Server-side operator utility. No tokens are returned or logged. The injected
// fetch is for isolated tests; production callers use the global implementation.
export async function checkMetaConnection(config={}, {fetchImpl=fetch, now=Date.now()}={}) {
 const {version,appId,appToken,pageToken,expectedInstagramId}=config;
 const fail=reason=>({ok:false,reason,publishingEnabled:false});
 const id=value=>typeof value==="string"&&/^[1-9][0-9]*$/.test(value);
 if(!/^v[1-9][0-9]*\.0$/.test(version??"")||!id(appId)||!id(expectedInstagramId)||
   typeof appToken!=="string"||!appToken.trim()||typeof pageToken!=="string"||!pageToken.trim())return fail("configuration_incomplete");
 async function get(path,params,token){
   const url=new URL("https://graph.facebook.com/"+version+"/"+path);
   for(const [key,value] of Object.entries(params))url.searchParams.set(key,value);
   const response=await fetchImpl(url,{method:"GET",headers:{Authorization:"Bearer "+token},redirect:"error",cache:"no-store",signal:AbortSignal.timeout(10000)});
   if(!response.ok)throw Error("graph_request_failed");
   const result=await response.json();
   if(!result||typeof result!=="object"||result.error)throw Error("graph_request_failed");
   return result;
 }
 try{
   const {data}=await get("debug_token",{input_token:pageToken},appToken);
   if(data?.is_valid!==true||data.app_id!==appId||data.type!=="PAGE"||data.profile_id!==MINISTRY_PAGE_ID)return fail("token_identity_mismatch");
   for(const field of ["expires_at","data_access_expires_at"]){
     const value=data[field];
     if(typeof value!=="number"||!Number.isFinite(value)||value<0||value!==0&&value<=Math.floor(now/1000))return fail("token_expired_or_unverified");
   }
   const missing=missingOrganicScopes(data.scopes);
   if(missing.length)return {...fail("missing_permissions"),missing};
   // If Meta returns target restrictions, require the ministry IDs on
   // relevant grants. Reject malformed restrictions rather than guessing.
   if(data.granular_scopes!==undefined&&!Array.isArray(data.granular_scopes))return fail("unverified_granular_permissions");
   for(const entry of data.granular_scopes??[]){
     if(!entry||typeof entry.scope!=="string")return fail("unverified_granular_permissions");
     if(!["pages_show_list","pages_read_engagement","pages_manage_posts","instagram_basic","instagram_content_publish"].includes(entry.scope))continue;
     if(entry.target_ids==null)continue;
     if(!Array.isArray(entry.target_ids)||!entry.target_ids.length||!entry.target_ids.every(id))return fail("unverified_granular_permissions");
     const expected=entry.scope.startsWith("instagram_")?[expectedInstagramId,MINISTRY_PAGE_ID]:[MINISTRY_PAGE_ID];
     if(!expected.some(value=>entry.target_ids.includes(value)))return fail("wrong_permission_target");
   }
   const page=await get("me",{fields:"id,instagram_business_account{id,username}"},pageToken);
   const assets=verifyMinistryAssets({pageId:page.id,instagramId:page.instagram_business_account?.id,instagramUsername:page.instagram_business_account?.username,expectedInstagramId});
   if(!assets.ok)return fail(assets.reason);
   return {ok:true,publishingEnabled:false,reason:"read_only_checks_passed"};
 }catch{return fail("graph_check_failed");}
}
