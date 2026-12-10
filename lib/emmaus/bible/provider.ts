import { bibleTranslationProviderIds, supportedBibleTranslations, type SupportedBibleTranslation } from "./translations";
export { supportedBibleTranslations, type SupportedBibleTranslation } from "./translations";

export type BibleVerse = {
  number: number;
  text: string;
  canonicalKey: string;
  reference: string;
};

export type BibleChapter = {
  translation: SupportedBibleTranslation;
  translationName: string;
  book: string;
  bookId: string;
  chapter: number;
  verses: BibleVerse[];
  source: "Free Use Bible API" | "API.Bible" | "Emmaus verified KJV corpus";
  attribution?: string;
  fumsId?: string;
  licenseUrl?: string;
};

const API_BASE = "https://bible.helloao.org/api";

const bookIds: Record<string, string> = {
  genesis: "GEN", exodus: "EXO", leviticus: "LEV", numbers: "NUM", deuteronomy: "DEU",
  joshua: "JOS", judges: "JDG", ruth: "RUT", "1 samuel": "1SA", "2 samuel": "2SA",
  "1 kings": "1KI", "2 kings": "2KI", "1 chronicles": "1CH", "2 chronicles": "2CH",
  ezra: "EZR", nehemiah: "NEH", esther: "EST", job: "JOB", psalms: "PSA", psalm: "PSA",
  proverbs: "PRO", ecclesiastes: "ECC", "song of solomon": "SNG", "song of songs": "SNG",
  isaiah: "ISA", jeremiah: "JER", lamentations: "LAM", ezekiel: "EZK", daniel: "DAN",
  hosea: "HOS", joel: "JOL", amos: "AMO", obadiah: "OBA", jonah: "JON", micah: "MIC",
  nahum: "NAM", habakkuk: "HAB", zephaniah: "ZEP", haggai: "HAG", zechariah: "ZEC",
  malachi: "MAL", matthew: "MAT", mark: "MRK", luke: "LUK", john: "JHN", acts: "ACT",
  romans: "ROM", "1 corinthians": "1CO", "2 corinthians": "2CO", galatians: "GAL",
  ephesians: "EPH", philippians: "PHP", colossians: "COL", "1 thessalonians": "1TH",
  "2 thessalonians": "2TH", "1 timothy": "1TI", "2 timothy": "2TI", titus: "TIT",
  philemon: "PHM", hebrews: "HEB", james: "JAS", "1 peter": "1PE", "2 peter": "2PE",
  "1 john": "1JN", "2 john": "2JN", "3 john": "3JN", jude: "JUD", revelation: "REV",
};

type ApiChapterContent =
  | { type: "verse"; number: number; content: unknown[] }
  | { type: string; [key: string]: unknown };

type ApiChapterResponse = {
  translation?: { name?: string; englishName?: string; licenseUrl?: string };
  book?: { commonName?: string; name?: string; id?: string };
  chapter?: { number?: number; content?: ApiChapterContent[] };
};

export async function getBibleChapter(input: {
  translation: SupportedBibleTranslation;
  book: string;
  chapter: number;
}): Promise<BibleChapter> {
  if (input.translation === "NLT") return getNltChapter(input.book, input.chapter);
  const translationId = bibleTranslationProviderIds[input.translation];
  const bookId = getBookId(input.book);
  const chapter = validateChapter(input.chapter);
  const url = `${API_BASE}/${translationId}/${bookId}/${chapter}.json`;

  const response = await fetch(url, { next: { revalidate: 60 * 60 * 24 * 7 } });
  if (!response.ok) {
    throw new Error(`Bible provider returned ${response.status} for ${input.translation} ${input.book} ${chapter}.`);
  }

  const payload = (await response.json()) as ApiChapterResponse;
  const bookName = payload.book?.commonName || payload.book?.name || input.book;
  const content = payload.chapter?.content ?? [];
  const verses = content
    .filter((item): item is Extract<ApiChapterContent, { type: "verse" }> => item.type === "verse")
    .map((item) => ({
      number: item.number,
      text: flattenContent(item.content),
      canonicalKey: `${bookId}.${chapter}.${item.number}`,
      reference: `${bookName} ${chapter}:${item.number}`,
    }))
    .filter((verse) => verse.text.length > 0);

  if (!verses.length) {
    throw new Error(`No verse text was returned for ${bookName} ${chapter} in ${input.translation}.`);
  }

  return {
    translation: input.translation,
    translationName: payload.translation?.englishName || payload.translation?.name || input.translation,
    book: bookName,
    bookId: payload.book?.id || bookId,
    chapter,
    verses,
    source: "Free Use Bible API",
    licenseUrl: payload.translation?.licenseUrl,
  };
}


async function getNltChapter(book: string, chapter: number): Promise<BibleChapter> {
  const apiKey = process.env.API_BIBLE_KEY;
  if (!apiKey) throw new Error("NLT meeting-room access is not configured yet.");
  if (!Number.isInteger(chapter) || chapter < 1 || chapter > 150) throw new Error("Chapter must be an integer between 1 and 150.");
  const base = "https://rest.api.bible/v1";
  const request = async <T,>(path: string) => {
    const response = await fetch(`${base}${path}`, { headers: { "api-key": apiKey }, cache: "no-store" });
    if (!response.ok) throw new Error(`API.Bible returned ${response.status} for NLT.`);
    return response.json() as Promise<T>;
  };
  type Bible = { id: string; abbreviation: string; name: string; nameLong?: string; copyright?: string };
  type Book = { id: string; name: string; nameLong?: string };
  const catalog = await request<{ data: Bible[] }>("/bibles?language=eng&include-full-details=true");
  const bible = catalog.data.find(item => [item.abbreviation, item.name, item.nameLong].some(value => value?.trim().toUpperCase() === "NLT" || value?.toUpperCase().includes("NEW LIVING TRANSLATION")));
  if (!bible) throw new Error("NLT is not enabled for the API.Bible account used by the meeting room.");
  const books = await request<{ data: Book[] }>(`/bibles/${encodeURIComponent(bible.id)}/books?include-chapters=false`);
  const normalize = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, "");
  const target = normalize(book);
  const apiBook = books.data.find(item => [item.name, item.nameLong].some(value => value && (normalize(value) === target || target === "psalm" && normalize(value) === "psalms" || target === "psalms" && normalize(value) === "psalm")));
  if (!apiBook) throw new Error(`Could not map ${book} in NLT.`);
  const query = new URLSearchParams({ "content-type": "text", "include-notes": "false", "include-titles": "false", "include-chapter-numbers": "false", "include-verse-numbers": "true" });
  const response = await request<{ data: { content: string; reference: string; copyright?: string }; meta?: { fumsId?: string; fumsToken?: string } }>(`/bibles/${encodeURIComponent(bible.id)}/chapters/${encodeURIComponent(`${apiBook.id}.${chapter}`)}?${query}`);
  const content = response.data.content.trim();
  const markers = Array.from(content.matchAll(/\\[(\\d+)\\]/g));
  const verses = markers.map((match, index) => {
    const start = (match.index ?? 0) + match[0].length;
    const end = index + 1 < markers.length ? markers[index + 1].index ?? content.length : content.length;
    const number = Number(match[1]);
    return { number, text: content.slice(start, end).trim(), canonicalKey: `${apiBook.id.toLowerCase()}-${chapter}-${number}`, reference: `${book} ${chapter}:${number}` };
  }).filter(verse => verse.text);
  if (!verses.length) throw new Error(`API.Bible returned no verse text for ${book} ${chapter} in NLT.`);
  return { translation: "NLT", translationName: bible.nameLong || bible.name, book, bookId: apiBook.id, chapter, verses, source: "API.Bible", attribution: response.data.copyright || bible.copyright, fumsId: response.meta?.fumsId || response.meta?.fumsToken };
}

export function isSupportedTranslation(value: string): value is SupportedBibleTranslation {
  return supportedBibleTranslations.some((translation) => translation.value === value);
}

function getBookId(book: string) {
  const normalized = book.trim().toLowerCase().replace(/\s+/g, " ");
  const id = bookIds[normalized];
  if (!id) throw new Error(`Unsupported Bible book: ${book}`);
  return id;
}

function validateChapter(value: number) {
  if (!Number.isInteger(value) || value < 1 || value > 150) {
    throw new Error("Chapter must be an integer between 1 and 150.");
  }
  return value;
}

function flattenContent(content: unknown[]): string {
  return content.map((item) => {
    if (typeof item === "string") return item;
    if (!item || typeof item !== "object") return "";
    const value = item as Record<string, unknown>;
    if (typeof value.text === "string") return value.text;
    if (typeof value.heading === "string") return value.heading;
    if (value.lineBreak === true) return " ";
    return "";
  }).join(" ").replace(/\s+/g, " ").trim();
}
