import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getEffectiveRole } from "@/lib/effective-role";
import { getBibleChapter, isSupportedTranslation } from "@/lib/emmaus/bible/provider";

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

  const search = request.nextUrl.searchParams;
  const translation = (search.get("translation") ?? "KJV").toUpperCase();
  const book = (search.get("book") ?? "").trim();
  const chapter = Number(search.get("chapter"));
  if (!isSupportedTranslation(translation)) {
    return NextResponse.json({ error: "Choose a supported Bible translation." }, { status: 400 });
  }
  if (!book || book.length > 40) {
    return NextResponse.json({ error: "Enter a Bible book." }, { status: 400 });
  }
  if (!Number.isInteger(chapter) || chapter < 1 || chapter > 150) {
    return NextResponse.json({ error: "Enter a valid chapter number." }, { status: 400 });
  }

  try {
    if (translation === "KJV") {
      const db = createAdminClient();
      const { data: storedVerses, error: corpusError } = await db
        .from("emmaus_scripture_nodes")
        .select("reference_key,reference_label,book,chapter,verse_start,text_content")
        .eq("translation", "KJV")
        .eq("book", book)
        .eq("chapter", chapter)
        .eq("status", "published")
        .order("verse_start", { ascending: true });
      if (corpusError) throw new Error(`Emmaus KJV corpus query failed: ${corpusError.message}`);
      if (storedVerses?.length) {
        return NextResponse.json({
          translation: "KJV",
          translationName: "King James Version",
          book: storedVerses[0].book,
          chapter: storedVerses[0].chapter,
          verses: storedVerses.map(verse => ({ number: verse.verse_start, text: verse.text_content, canonicalKey: verse.reference_key, reference: verse.reference_label })),
          source: "Emmaus verified KJV corpus",
          licenseUrl: "https://ebible.org/Scriptures/details.php?id=eng-kjv2006",
        }, { headers: { "Cache-Control": "private, max-age=300" } });
      }
    }
    const result = await getBibleChapter({ translation, book, chapter });
    return NextResponse.json(result, {
      headers: { "Cache-Control": "private, max-age=300" },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to retrieve this passage.";
    const status = message.startsWith("Unsupported Bible book") ? 400 : 502;
    return NextResponse.json({ error: message }, { status });
  }
}
