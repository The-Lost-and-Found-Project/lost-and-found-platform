import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getEffectiveRole } from "@/lib/effective-role";

async function facilitatorFor(sessionId: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return false;

  const db = createAdminClient();
  const [{ data: profile }, { data: session }] = await Promise.all([
    db.from("profiles").select("role,preview_role,is_active").eq("id", user.id).maybeSingle(),
    db.from("study_sessions").select("facilitator_user_id,created_by").eq("id", sessionId).maybeSingle(),
  ]);
  if (!profile?.is_active || !session) return false;

  const role = getEffectiveRole(profile.role, profile.preview_role);
  return role === "admin" || session.facilitator_user_id === user.id ||
    (!session.facilitator_user_id && session.created_by === user.id);
}

export async function GET(request: NextRequest, { params }: { params: Promise<{ sessionId: string }> }) {
  const { sessionId } = await params;
  if (!await facilitatorFor(sessionId)) {
    return NextResponse.json({ error: "Facilitator access required." }, { status: 403 });
  }

  const rawQuery = request.nextUrl.searchParams.get("q") || "";
  const query = rawQuery.replace(/[^\p{L}\p{N}\s':-]/gu, " ").replace(/\s+/g, " ").trim().slice(0, 80);
  if (query.length < 2) {
    return NextResponse.json({ error: "Enter at least two characters to search Emmaus." }, { status: 400 });
  }

  const pattern = `%${query}%`;
  const db = createAdminClient();
  const { data, error } = await db.from("emmaus_graph_nodes")
    .select("id,node_type,title,subtitle,summary,scripture_reference,language_code,transliteration")
    .eq("status", "published")
    .or(`title.ilike.${pattern},subtitle.ilike.${pattern},summary.ilike.${pattern},scripture_reference.ilike.${pattern},transliteration.ilike.${pattern}`)
    .order("node_type", { ascending: true })
    .order("title", { ascending: true })
    .limit(20);

  if (error) {
    console.error("Emmaus live lookup failed", error);
    return NextResponse.json({ error: "Emmaus search is temporarily unavailable." }, { status: 502 });
  }

  return NextResponse.json({ results: data || [] }, { headers: { "Cache-Control": "private, max-age=60" } });
}
