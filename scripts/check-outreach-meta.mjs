import {checkMetaConnection} from "../lib/social-outreach/meta-check.mjs";
const result=await checkMetaConnection({
 version:process.env.LFP_META_GRAPH_VERSION,
 appId:process.env.LFP_META_APP_ID,
 appToken:process.env.LFP_META_APP_ACCESS_TOKEN,
 pageToken:process.env.LFP_META_PAGE_ACCESS_TOKEN,
 expectedInstagramId:process.env.LFP_META_INSTAGRAM_ID,
});
console.log(JSON.stringify(result));
if(!result.ok)process.exitCode=1;
