export const STUDY_FORMATS = [
  { value: "live_video_discussion", label: "Live video discussion" },
  { value: "prerecorded_video", label: "Prerecorded video" },
  { value: "reading_discussion", label: "Reading & discussion" },
  { value: "self_paced", label: "Self-paced" },
] as const;

export type StudyFormat = (typeof STUDY_FORMATS)[number]["value"];

export function isStudyFormat(value: string | null | undefined): value is StudyFormat {
  return STUDY_FORMATS.some((format) => format.value === value);
}

export function getStudyFormatLabel(value: string | null | undefined) {
  return STUDY_FORMATS.find((format) => format.value === value)?.label ?? null;
}
