import { cn } from "@/lib/utils";

// Each digit cell is drawn in a 60×100 box. Segments are hexagons so adjacent
// segments meet at a point, like a real LCD.
const T = 11; // segment thickness
const G = 2.5; // gap between segments
const L = 8; // left/top margin
const R = 52; // right edge
const B = 92; // bottom edge
const M = 50; // middle

function horizontal(yc: number) {
  const x1 = L + G;
  const x2 = R - G;
  const h = T / 2;
  return `${x1},${yc} ${x1 + h},${yc - h} ${x2 - h},${yc - h} ${x2},${yc} ${x2 - h},${yc + h} ${x1 + h},${yc + h}`;
}

function vertical(xc: number, y1: number, y2: number) {
  const h = T / 2;
  const a = y1 + G;
  const b = y2 - G;
  return `${xc},${a} ${xc + h},${a + h} ${xc + h},${b - h} ${xc},${b} ${xc - h},${b - h} ${xc - h},${a + h}`;
}

const SEGMENTS = {
  a: horizontal(L),
  b: vertical(R, L, M),
  c: vertical(R, M, B),
  d: horizontal(B),
  e: vertical(L, M, B),
  f: vertical(L, L, M),
  g: horizontal(M),
} as const;

type Segment = keyof typeof SEGMENTS;

const GLYPHS: Record<string, Segment[]> = {
  "0": ["a", "b", "c", "d", "e", "f"],
  "1": ["b", "c"],
  "2": ["a", "b", "g", "e", "d"],
  "3": ["a", "b", "g", "c", "d"],
  "4": ["f", "g", "b", "c"],
  "5": ["a", "f", "g", "c", "d"],
  "6": ["a", "f", "g", "e", "c", "d"],
  "7": ["a", "b", "c"],
  "8": ["a", "b", "c", "d", "e", "f", "g"],
  "9": ["a", "b", "c", "d", "f", "g"],
  "-": ["g"],
  " ": [],
};

const ALL = Object.keys(SEGMENTS) as Segment[];

function Digit({ char }: { char: string }) {
  const lit = new Set(GLYPHS[char] ?? []);
  return (
    <svg viewBox="-4 0 68 100" className="h-full w-auto overflow-visible">
      <g transform="skewX(-6) translate(6 0)">
        {ALL.map((s) => (
          <polygon key={s} points={SEGMENTS[s]} className={lit.has(s) ? "fill-lcd-ink" : "fill-lcd-ink/[0.07]"} />
        ))}
      </g>
    </svg>
  );
}

function Dot({ on }: { on: boolean }) {
  return (
    <svg viewBox="0 0 16 100" className="-mx-[0.12em] h-full w-auto">
      <circle cx="6" cy="90" r="6" className={on ? "fill-lcd-ink" : "fill-lcd-ink/[0.07]"} />
    </svg>
  );
}

function Colon() {
  return (
    <svg viewBox="0 0 18 100" className="h-full w-auto">
      <rect x="4" y="26" width="10" height="10" className="fill-lcd-ink" />
      <rect x="2" y="64" width="10" height="10" className="fill-lcd-ink" />
    </svg>
  );
}

/**
 * Renders a string such as " 18.50" or "00:42" as seven-segment digits.
 * The text stays available to screen readers through `label`.
 */
export function SevenSegment({ value, label, className }: { value: string; label: string; className?: string }) {
  const cells: React.ReactNode[] = [];
  const chars = [...value];
  chars.forEach((ch, i) => {
    if (ch === ".") return;
    if (ch === ":") {
      cells.push(<Colon key={i} />);
      return;
    }
    cells.push(<Digit key={i} char={ch} />);
    // Every digit gets a decimal-point position, lit only where the value has one.
    if (chars[i + 1] === ".") cells.push(<Dot key={`${i}.`} on />);
  });

  return (
    <span role="img" aria-label={label} className={cn("inline-flex h-16 items-stretch gap-[0.08em]", className)}>
      {cells}
    </span>
  );
}
