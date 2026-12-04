// Types for scripts/kanjivg-import.mjs, so the importer's tests type-check (the script itself stays plain Node).
export interface PathPoint { x: number; y: number }
export interface PathSegment { type: "C" | "L"; points: PathPoint[] }
export interface ConvertedComponent {
  element?: string; original?: string; position?: string; radical?: string; part?: number;
  from: number; to: number; parent: number | null;
}
export interface ConvertedGuide {
  strokes: [number, number][][];
  numbers: [number, number][];
  types: string[];
  turns: Record<string, number>;
  components: ConvertedComponent[];
  demo: number[][];
  reviewStatus: "provisional";
}
export const release: string;
export const commit: string;
export function readLedger(text: string): { kanji: string[]; strokes: Record<string, number> };
export function vendorFile(kanji: string): string;
export function targets(kanji: readonly string[]): { kanji: string; file: string }[];
export function parsePath(d: string): PathSegment[];
export function flattenPath(d: string, perCurve?: number): { points: PathPoint[] };
export function encodeDemo(d: string): number[];
export function toPlane(point: PathPoint): PathPoint;
export function simplify(points: PathPoint[]): PathPoint[];
export function svgProblems(svg: string, kanji: string): string[];
export function convertSvg(svg: string, kanji: string, ledgerStrokes: number): ConvertedGuide;
export function convertAll(read: (file: string) => string, curriculumText: string): string;
export function mergeSource(
  existing: string | null,
  files: { file: string; kanji: string; hash: string }[],
  date: string,
): { text: string; problems: string[] };
