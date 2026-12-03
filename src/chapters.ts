import { ruby } from "./scenes";

// The twelve 級 and the chapter registry (player-onboarding contract C5, design §5.3). The registry holds no chapter
// content: what a startable 級 must have (ledger, items, trial) is checked in chapters.test.ts.

export const grades = ["10", "9", "8", "7", "6", "5", "4", "3", "準2", "2", "準1", "1"] as const;
export type GradeId = (typeof grades)[number];
export const isGradeId = (value: unknown): value is GradeId => grades.some((g) => g === value);
/** 0 = 10級 … 11 = 1級. */
export const gradeIndex = (g: GradeId): number => grades.indexOf(g);
export const atLeast = (have: GradeId, need: GradeId): boolean => gradeIndex(have) >= gradeIndex(need);

export interface ChapterEntry {
  grade: GradeId;
  status: "startable" | "street-only" | "coming";
  access: { kind: "free" } | { kind: "product"; productId: string };
  /** Ruby HTML, e.g. 小学1年生. */
  schoolYear: string;
  newKanji: number;
}

const free = { kind: "free" } as const;
const primary = (year: number) => `${ruby("小学", "しょうがく")}${year}${ruby("年生", "ねんせい")}`;
const middle = ruby("中学生", "ちゅうがくせい");
const high = ruby("高校生", "こうこうせい");
const adult = ruby("大人", "おとな");

// The `coming` rows' school years and new-kanji counts follow the official grade overview (PD14, listed in step 04's
// execution record for review). They are not shown anywhere yet; access for later chapters is the release plan's.
export const chapters: readonly ChapterEntry[] = [
  { grade: "10", status: "startable", access: free, schoolYear: primary(1), newKanji: 80 },
  { grade: "9", status: "street-only", access: free, schoolYear: primary(2), newKanji: 160 },
  { grade: "8", status: "coming", access: free, schoolYear: primary(3), newKanji: 200 },
  { grade: "7", status: "coming", access: free, schoolYear: primary(4), newKanji: 202 },
  { grade: "6", status: "coming", access: free, schoolYear: primary(5), newKanji: 193 },
  { grade: "5", status: "coming", access: free, schoolYear: primary(6), newKanji: 191 },
  { grade: "4", status: "coming", access: free, schoolYear: middle, newKanji: 313 },
  { grade: "3", status: "coming", access: free, schoolYear: middle, newKanji: 284 },
  { grade: "準2", status: "coming", access: free, schoolYear: high, newKanji: 328 },
  { grade: "2", status: "coming", access: free, schoolYear: high, newKanji: 185 },
  { grade: "準1", status: "coming", access: free, schoolYear: adult, newKanji: 864 },
  { grade: "1", status: "coming", access: free, schoolYear: adult, newKanji: 3000 },
];

/** Playtest-only layout fixture (`?playtest&picker`): 9級 startable, everything else as shipped. Never used for real state. */
export const previewChapters: readonly ChapterEntry[] =
  chapters.map((entry) => (entry.grade === "9" ? { ...entry, status: "startable" } : entry));

/** Today nothing is owned. Ownership is supplied by the caller and never saved in `Progress`. */
export const noneOwned: ReadonlySet<string> = new Set();

/** Entries with status `startable` whose access is free or whose product is in `owned`, in list order. */
export function startableGrades(list: readonly ChapterEntry[], owned: ReadonlySet<string>): GradeId[] {
  return list
    .filter((entry) => entry.status === "startable" && (entry.access.kind === "free" || owned.has(entry.access.productId)))
    .map((entry) => entry.grade);
}

/** `10級`, `準2級` (PD13), with ruby on 級 and 準. */
export function gradeLabel(g: GradeId): string {
  const number = g.startsWith("準") ? `${ruby("準", "じゅん")}${g.slice(1)}` : g;
  return `${number}${ruby("級", "きゅう")}`;
}
