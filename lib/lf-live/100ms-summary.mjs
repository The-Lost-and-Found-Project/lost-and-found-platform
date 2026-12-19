// Maps only documented summary sections; no transcription, external request or auto-publication.
export const SYNTHETIC_SUMMARY = {summary:{sections:[
  {title:"Agenda",format:"bullets",bullets:["Read Luke 15:11–32 and discuss returning to God."]},
  {title:"Key Points Discussed",format:"bullets",bullets:["The father welcomes his returning son.","Discussed what repentance and restoration mean in daily life."]},
  {title:"Follow-up Action Items",format:"bullets",bullets:["Read Luke 15 again before the next gathering."]},
  {title:"Short Summary",format:"paragraph",paragraph:"A fictional rehearsal about the parable of the lost son, grace and restoration."}
]}};
export function parsePilotSummary(input) {
  const sections = input?.summary?.sections;
  if (!Array.isArray(sections) || sections.length > 6) throw new Error("Invalid 100ms summary.");
  const keys = new Map([["agenda","discussion"],["key points discussed","highlights"],["follow up action items","nextSteps"],["short summary","overview"]]);
  const out = {overview:"",highlights:"",discussion:"",nextSteps:""};
  const seen = new Set();
  for (const section of sections) {
    if (!section || typeof section.title !== "string") throw new Error("Invalid section.");
    const title = section.title.toLowerCase().replace(/[-–]/g," ").replace(/\s+/g," ").trim();
    const key = keys.get(title);
    if (!key) continue; // speakers, private/custom sections are intentionally not imported
    if (seen.has(key)) throw new Error("Duplicate summary section.");
    seen.add(key);
    let value;
    if (section.format === "bullets" && Array.isArray(section.bullets) && section.bullets.every(x=>typeof x==="string")) value = section.bullets.map(x=>x.trim()).filter(Boolean).map(x=>"• "+x).join("\n");
    else if (section.format === "paragraph" && typeof section.paragraph === "string") value = section.paragraph.trim();
    else throw new Error("Invalid summary section format.");
    if (value.length>5000) throw new Error("Summary section exceeds review limit.");
    out[key]=value;
  }
  if (!Object.values(out).some(Boolean)) throw new Error("No supported summary content.");
  return out;
}
