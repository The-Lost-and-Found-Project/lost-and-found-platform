export const RECAP_FIELDS=Object.freeze({scripture:4000,highlights:8000,discussion:5000,resources:4000,application:5000,nextSteps:4000});
/** @param {unknown} input */
export function normalizeRecap(input){
 if(!input||typeof input!=="object"||Array.isArray(input))return null;
 const keys=Object.keys(input);
 if(keys.some(key=>!Object.hasOwn(RECAP_FIELDS,key)))return null;
 const fields=Object.entries(RECAP_FIELDS);
 if(fields.some(([key,limit])=>typeof input[key]!=="string"||input[key].length>limit))return null;
 return Object.fromEntries(fields.map(([key])=>[key,input[key].trim()]));
}
/** @param {{host:boolean,attended:boolean,ended:boolean,recordStatus?:string}} context */
export function canReadRecap({host,attended,ended,recordStatus}){
 return ended&&(host||(attended&&recordStatus==="published"));
}
export function hasRecapContent(content){
 return !!content&&Object.values(content).some(value=>typeof value==="string"&&value.trim().length>0);
}
