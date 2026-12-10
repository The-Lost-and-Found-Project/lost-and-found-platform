/** English translations currently exposed in facilitator Scripture lookup. */
export const supportedBibleTranslations = [
  { value: "NLT", label: "NLT — New Living Translation" },
  { value: "KJV", label: "KJV — King James Version" },
  { value: "WEB", label: "WEB — World English Bible" },
  { value: "BSB", label: "BSB — Berean Standard Bible" },
  { value: "ASV", label: "ASV — American Standard Version" },
  { value: "BBE", label: "BBE — Bible in Basic English" },
  { value: "YLT", label: "YLT — Young's Literal Translation" },
  { value: "DARBY", label: "Darby Translation" },
  { value: "GENEVA", label: "Geneva Bible (1599)" },
  { value: "MSB", label: "Majority Standard Bible" },
  { value: "RV", label: "Revised Version (1885)" },
  { value: "WEBSTER", label: "Webster Bible" },
  { value: "WEB_CLASSIC", label: "World English Bible Classic" },
  { value: "WMB", label: "World Messianic Bible" },
] as const;

export type SupportedBibleTranslation = (typeof supportedBibleTranslations)[number]["value"];

export const bibleTranslationProviderIds: Record<SupportedBibleTranslation, string> = {
  NLT: "api-bible",
  KJV: "eng_kjv",
  WEB: "ENGWEBP",
  BSB: "BSB",
  ASV: "eng_asv",
  BBE: "eng_bbe",
  YLT: "eng_ylt",
  DARBY: "eng_dby",
  GENEVA: "eng_gnv",
  MSB: "eng_msb",
  RV: "eng_rv5",
  WEBSTER: "eng_wbs",
  WEB_CLASSIC: "eng_web",
  WMB: "eng_wmb",
};
