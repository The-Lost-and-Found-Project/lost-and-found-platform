// IDs are supplied by verified server context, not by the browser.
/** @param {{userId?:string,hostId?:string,requestedAttendeeId?:string|null,attended?:boolean,existingThread?:boolean}} [context] */
export function contactThread({userId,hostId,requestedAttendeeId,attended,existingThread=false}={}){
 if(!userId||!hostId||!attended)return null;
 if(userId===hostId){
  if(!requestedAttendeeId||requestedAttendeeId===hostId||!existingThread)return null;
  return {hostId,attendeeId:requestedAttendeeId};
 }
 if(requestedAttendeeId!=null&&requestedAttendeeId!==userId)return null;
 return {hostId,attendeeId:userId};
}
export function roomMatches(expected,actual){
 return (expected===null||typeof expected==="string")&&expected===actual;
}
export function cleanMeetingMessage(value){
 return typeof value==="string"&&value.trim().length>0&&value.trim().length<=2000?value.trim():null;
}
