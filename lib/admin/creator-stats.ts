import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

export async function getCreatorStudioStats(){
 const db=createAdminClient();
 const [{data:catalog},{data:studies},{data:ministryContent}]=await Promise.all([
  db.from("content_catalog").select("id,is_published,is_featured,content_type,provenance"),
  db.from("bible_studies").select("id,is_published"),
  db.from("ministry_content").select("id,is_published,is_featured,content_type"),
 ]);
 const catalogRows=catalog??[], studyRows=studies??[], ministryRows=ministryContent??[];
 const liveCatalog=catalogRows.filter((item)=>item.is_published).length;
 const draftCatalog=catalogRows.length-liveCatalog;
 const liveStudies=studyRows.filter((item)=>item.is_published).length;
 const liveMinistry=ministryRows.filter((item)=>item.is_published).length;
 const featured=catalogRows.filter((item)=>item.is_featured).length+ministryRows.filter((item)=>item.is_featured).length;
 return {liveCatalog,draftCatalog,liveStudies,liveMinistry,featured};
}
