/* The notes of the loop, and how they are written as Strudel mini-notation.

   The loop is up to 4 bars (one bar is one Strudel cycle) of up to 16 steps.
   A step holds a note (c3), a chord (c3,g3,e4), a rest (~) or a hold (_),
   which carries on the note before it. A step can also be split into 2–4 parts that
   share its time, kept as e3|g3 and written [e3 g3]; a part is a note, a chord or a rest. */
import { noteToMidi } from './piano';

export const REST = '~';
export const HOLD = '_';

/* 4, 8 and 16 count in fours; 3, 6, 9 and 12 in threes, for 3/4, 6/8, 9/8 and 12/8 */
export const stepCounts = [3, 4, 6, 8, 9, 12, 16] as const;
export type StepCount = (typeof stepCounts)[number];

/* How many steps make one beat: three in 6, 9 and 12, four otherwise */
export const beatOf = (count: number) => (count % 3 === 0 ? 3 : 4);

export const barCounts = [1, 2, 4] as const;
export type BarCount = (typeof barCounts)[number];

export const MAX_BARS = 4;
export const MAX_STEPS = 16;

export const SPLIT = '|';
export const splitCounts = [1, 2, 3, 4] as const;

/* The parts of a step: one for a step that is not split */
export const partsOf = (step: string) => step.split(SPLIT);
export const isSplit = (step: string) => step.includes(SPLIT);

/* The notes in a step, in all its parts; empty for a rest or a hold */
export const notesIn = (step: string) =>
  step === HOLD ? [] : step.split(/[,|]/).filter((n) => n !== REST && n !== HOLD && n !== '');

/* Split a step into n parts, or join it back into one. What it played stays on the first part */
export function splitStep(step: string, n: number): string {
  const parts = step === HOLD ? [REST] : partsOf(step);
  if (n <= 1) return parts.find((p) => p !== REST) ?? REST;
  return Array.from({ length: n }, (_, i) => parts[i] ?? REST).join(SPLIT);
}

/* Put a value into one part of a step */
export function setPart(step: string, part: number, value: string): string {
  if (!isSplit(step)) return value;
  const parts = partsOf(step);
  parts[part] = value;
  return parts.join(SPLIT);
}

/* A chord is kept low to high, so the same chord is always written the same way */
export function chordOf(notes: string[]) {
  if (notes.length === 0) return REST;
  return [...new Set(notes)].sort((a, b) => (noteToMidi(a) ?? 0) - (noteToMidi(b) ?? 0)).join(',');
}

/* One step as Strudel writes it: a chord goes in brackets, [c3,g3,e4],
   and so does a split step, whose parts share its time: [e3 g3] */
const chordToken = (value: string) => (value.includes(',') ? `[${value}]` : value);
const token = (step: string) => (isSplit(step) ? `[${partsOf(step).map(chordToken).join(' ')}]` : chordToken(step));

/* A bar's steps, with held notes written as @: c3 held over 3 steps is c3@3.
   A bar that is one note or chord all the way through is just that note. */
function plainMini(steps: string[]): { text: string; single: boolean } {
  const parts: { value: string; length: number }[] = [];
  for (const step of steps) {
    const last = parts.at(-1);
    if (step === HOLD && last) last.length++;
    else parts.push({ value: step === HOLD ? REST : step, length: 1 });
  }
  if (parts.length === 1) return { text: token(parts[0]!.value), single: true };
  return {
    text: parts.map((p) => (p.length > 1 ? `${token(p.value)}@${p.length}` : token(p.value))).join(' '),
    single: false
  };
}

/* A bar that repeats itself is written once with *: c2 c3 c2 c3 … is [c2 c3]*4 */
export function barToMini(steps: string[]): { text: string; single: boolean } {
  const n = steps.length;
  if (steps.every((s) => partsOf(s).every((p) => p === REST))) return { text: REST, single: true };
  for (let p = 1; p < n; p++) {
    if (n % p !== 0 || steps[0] === HOLD) continue;
    if (!steps.every((s, i) => s === steps[i % p])) continue;
    const unit = plainMini(steps.slice(0, p));
    return { text: `${unit.single ? unit.text : `[${unit.text}]`}*${n / p}`, single: true };
  }
  return plainMini(steps);
}

/* All bars: one bar is written as it is, several take turns with <>, one per cycle */
export function gridToMini(grid: string[][], bars: number, count: number): string {
  const written = grid.slice(0, bars).map((bar) => barToMini(bar.slice(0, count)));
  /* Bars that are all the same are written once */
  if (written.every((w) => w.text === written[0]!.text)) return written[0]!.text;
  return `<${written.map((w) => (w.single ? w.text : `[${w.text}]`)).join(' ')}>`;
}

/* The first step of the note a step belongs to, within its bar */
export function headOf(bar: string[], i: number) {
  while (i > 0 && bar[i] === HOLD) i--;
  return i;
}

/* How many steps the note starting at head lasts, within the bar */
export function lengthAt(bar: string[], head: number, count: number) {
  let n = 1;
  while (head + n < count && bar[head + n] === HOLD) n++;
  return n;
}

/* Make the note on this step last length steps; what it no longer covers becomes rests */
export function setLength(bar: string[], i: number, length: number, count: number) {
  const head = headOf(bar, i);
  const old = lengthAt(bar, head, count);
  for (let k = 1; k < Math.max(old, length); k++) {
    const j = head + k;
    if (j >= count) break;
    bar[j] = k < length ? HOLD : REST;
  }
  /* A note it now covers may have held on further; those steps become rests */
  for (let j = head + length; j < count && bar[j] === HOLD; j++) bar[j] = REST;
  return head;
}

/* An empty bar of 16 steps */
export const emptyBar = () => Array.from({ length: MAX_STEPS }, () => REST);
