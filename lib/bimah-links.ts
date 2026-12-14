const BOOK_NAMES = [
  "Genesis", "Exodus", "Leviticus", "Numbers", "Deuteronomy", "Joshua", "Judges", "Ruth", "1 Samuel", "2 Samuel", "1 Kings", "2 Kings", "1 Chronicles", "2 Chronicles", "Ezra", "Nehemiah", "Esther", "Job", "Psalms", "Proverbs", "Ecclesiastes", "Song of Solomon", "Isaiah", "Jeremiah", "Lamentations", "Ezekiel", "Daniel", "Hosea", "Joel", "Amos", "Obadiah", "Jonah", "Micah", "Nahum", "Habakkuk", "Zephaniah", "Haggai", "Zechariah", "Malachi", "Matthew", "Mark", "Luke", "John", "Acts", "Romans", "1 Corinthians", "2 Corinthians", "Galatians", "Ephesians", "Philippians", "Colossians", "1 Thessalonians", "2 Thessalonians", "1 Timothy", "2 Timothy", "Titus", "Philemon", "Hebrews", "James", "1 Peter", "2 Peter", "1 John", "2 John", "3 John", "Jude", "Revelation",
];

type ParsedReference = { book: string; chapter: number; verse?: number; endChapter?: number; endVerse?: number };

function normalized(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function parseReference(value: string | null | undefined): ParsedReference | null {
  if (!value || value.length > 160) return null;
  const match = value.trim().match(/^((?:[1-3]\s+)?[A-Za-z][A-Za-z .]*?)\s+(\d+)(?::(\d+))?(?:\s*[-–—]\s*(?:(\d+):)?(\d+))?/);
  if (!match) return null;
  const bookKey = normalized(match[1]);
  const book = BOOK_NAMES.find((name) => normalized(name) === bookKey) ?? (bookKey === "psalm" ? "Psalms" : undefined);
  const chapter = Number(match[2]);
  const verse = match[3] ? Number(match[3]) : undefined;
  const rangeChapter = match[4] ? Number(match[4]) : undefined;
  const rangeEnd = match[5] ? Number(match[5]) : undefined;
  const endChapter = rangeChapter ?? (rangeEnd !== undefined && verse !== undefined ? chapter : undefined);
  const endVerse = rangeEnd;
  if (!book || !Number.isSafeInteger(chapter) || chapter < 1 || chapter > 150) return null;
  if (verse !== undefined && (!Number.isSafeInteger(verse) || verse < 1 || verse > 176)) return null;
  if (endChapter !== undefined && (!Number.isSafeInteger(endChapter) || endChapter < chapter || endChapter - chapter > 9)) return null;
  if (endVerse !== undefined && (!Number.isSafeInteger(endVerse) || endVerse < 1 || endVerse > 176)) return null;
  return { book, chapter, ...(verse !== undefined ? { verse } : {}), ...(rangeChapter ? { endChapter: rangeChapter } : {}), ...(endVerse !== undefined ? { endVerse } : {}) };
}

function handoff(path: string) {
  return `/auth/emmaus?next=${encodeURIComponent(path)}`;
}

/** Signed-in Bimah home. Public links use Bimah's root landing page instead. */
export function bimahHomeHref() {
  return handoff("/study");
}

/** Open the Bible reader at the exact referenced book, chapter, and verse. */
export function bimahScriptureHref(reference: string | null | undefined, translation?: string | null) {
  const parsed = parseReference(reference);
  if (!parsed) return null;
  const params = new URLSearchParams({ book: parsed.book, chapter: String(parsed.chapter) });
  if (parsed.verse !== undefined) params.set("verse", String(parsed.verse));
  if (parsed.endChapter !== undefined) params.set("endChapter", String(parsed.endChapter));
  if (parsed.endVerse !== undefined) params.set("endVerse", String(parsed.endVerse));
  if (translation) params.set("translation", translation);
  return handoff(`/study/bible?${params.toString()}`);
}

/** Open Bimah's passage-study workspace at the selected passage. */
export function bimahStudyHref(reference: string | null | undefined, translation?: string | null) {
  const parsed = parseReference(reference);
  if (!parsed) return null;
  const params = new URLSearchParams({ book: parsed.book, chapter: String(parsed.chapter), verse: String(parsed.verse ?? 1) });
  if (parsed.endChapter !== undefined) params.set("endChapter", String(parsed.endChapter));
  if (parsed.endVerse !== undefined) params.set("endVerse", String(parsed.endVerse));
  if (translation) params.set("translation", translation);
  return handoff(`/study/emmaus?${params.toString()}`);
}
