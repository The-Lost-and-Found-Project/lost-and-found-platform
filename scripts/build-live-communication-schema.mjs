import {readFileSync} from "node:fs";
import {fileURLToPath} from "node:url";
import {createHash} from "node:crypto";
import {resolve} from "node:path";

const root=fileURLToPath(new URL("../",import.meta.url));
export const candidates=[
 "live-personal-notes-schema-candidate.sql",
 "live-communication-messages-schema-candidate.sql",
 "live-meeting-recap-schema-candidate.sql",
 "live-room-chat-atomic-candidate.sql",
 "live-recap-availability-candidate.sql"
];
export function communicationBundle(){
 const parts=candidates.map(name=>{
  const source=readFileSync(resolve(root,"docs",name),"utf8");
  if((source.match(/^begin;$/gm)||[]).length!==1||(source.match(/^commit;$/gm)||[]).length!==1)throw Error("Unexpected transaction structure: "+name);
  return "-- "+name+"\n"+source.replace(/^begin;$/m,"").replace(/^commit;$/m,"").trim();
 });
 return "begin;\nset local lock_timeout = '5s';\n"+parts.join("\n\n")+"\ncommit;\n";
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const sql=communicationBundle();
 if(process.argv.includes("--sha256"))console.log(createHash("sha256").update(sql).digest("hex"));
 else process.stdout.write(sql);
}
