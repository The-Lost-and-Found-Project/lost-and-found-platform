// Audience display receives an explicit allowlist of primitive public fields.
// Unknown fields and nested objects are rejected, not merely hidden in UI.
const PUBLIC_SLIDE_FIELDS=["title","slide_type","background","align","scale","accent","media_url","media_alt","media_fit","body","scripture","translation","discussion","journal"];
/** @param {unknown} slides */
export function audienceSlides(slides){
 if(!Array.isArray(slides))return [];
 return slides.map(slide=>{
  if(!slide||typeof slide!=="object"||Array.isArray(slide))return {};
  return Object.fromEntries(PUBLIC_SLIDE_FIELDS.filter(key=>typeof slide[key]==="string").map(key=>[key,slide[key]]));
 });
}
