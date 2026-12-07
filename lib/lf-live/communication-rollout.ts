import "server-only";
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function communicationEnabled(sessionId:string){
 if(process.env.LFP_LIVE_COMMUNICATION_ENABLED==="true")return true;
 return uuid.test(sessionId)&&String(process.env.LFP_LIVE_COMMUNICATION_TEST_SESSIONS||"").split(",").map(id=>id.trim().toLowerCase()).includes(sessionId.toLowerCase());
}
