/* The oscillator block's settings, and how they become one line of Strudel per setting */

export type Waveform = 'sine' | 'triangle' | 'sawtooth' | 'square';
export type FilterType = 'lpf' | 'hpf' | 'bpf';

export const stepCounts = [4, 8, 16] as const;
export type StepCount = (typeof stepCounts)[number];

/* A rest in the loop */
export const REST = '~';
/* A step that holds on the note before it (it is written as @, like note("c@3 eb")) */
export const HOLD = '_';

/* The notes as mini-notation: a note held over 3 steps becomes c3@3 */
export function stepsToMini(steps: string[]): string {
  const parts: { value: string; length: number }[] = [];
  for (const step of steps) {
    const last = parts.at(-1);
    if (step === HOLD && last) last.length++;
    else parts.push({ value: step === HOLD ? REST : step, length: 1 });
  }
  return parts.map((p) => (p.length > 1 ? `${p.value}@${p.length}` : p.value)).join(' ');
}

/* The first step of the note a step belongs to */
export function headOf(steps: string[], i: number) {
  while (i > 0 && steps[i] === HOLD) i--;
  return i;
}

/* How many steps the note starting at head lasts, within the loop */
export function lengthAt(steps: string[], head: number, count: number) {
  let n = 1;
  while (head + n < count && steps[head + n] === HOLD) n++;
  return n;
}

/* Make the note on this step last length steps; what it no longer covers becomes rests */
export function setLength(steps: string[], i: number, length: number, count: number) {
  const head = headOf(steps, i);
  const old = lengthAt(steps, head, count);
  for (let k = 1; k < Math.max(old, length); k++) {
    const j = head + k;
    if (j >= count) break;
    steps[j] = k < length ? HOLD : REST;
  }
  /* A note it now covers may have held on further; those steps become rests */
  for (let j = head + length; j < count && steps[j] === HOLD; j++) steps[j] = REST;
  return head;
}

export interface OscillatorSettings {
  /* Always 16 steps; the loop plays the first stepCount of them */
  steps: string[];
  stepCount: StepCount;
  waveform: Waveform;
  attack: number;
  decay: number;
  sustain: number;
  release: number;
  /* How much of its steps a note fills: 1 is all of it, 0.5 half */
  clip: number;
  filter: FilterType;
  cutoff: number;
  resonance: number;
  gain: number;
  /* Strudel's own views of the sound */
  scope: boolean;
  spectrum: boolean;
  pianoroll: boolean;
}

export const defaultOscillator: OscillatorSettings = {
  steps: ['c3', '_', 'd#3', 'g3', 'a#2', '_', '_', '~', 'c3', 'd#3', 'g3', 'c4', 'a#3', 'g3', 'd#3', 'a#2'],
  stepCount: 8,
  waveform: 'sawtooth',
  attack: 0.01,
  decay: 0.2,
  sustain: 0.4,
  release: 0.3,
  clip: 1,
  filter: 'lpf',
  cutoff: 1200,
  resonance: 6,
  gain: 0.7,
  scope: true,
  spectrum: false,
  pianoroll: true
};

/* The resonance method that belongs to each filter */
const qMethod: Record<FilterType, string> = { lpf: 'lpq', hpf: 'hpq', bpf: 'bpq' };

/* Which setting a line of code comes from, so a change can light that line up */
export type SettingKey = keyof OscillatorSettings;

export interface CodeLine {
  key: SettingKey;
  method: string;
  arg: string;
}

/* A fresh copy, so the steps are never shared between two settings */
export const freshOscillator = (): OscillatorSettings => ({
  ...defaultOscillator,
  steps: [...defaultOscillator.steps]
});

const round = (value: number, digits: number) => Number(value.toFixed(digits)).toString();

export function codeLines(s: OscillatorSettings): CodeLine[] {
  return [
    { key: 'steps', method: 'note', arg: JSON.stringify(stepsToMini(s.steps.slice(0, s.stepCount))) },
    { key: 'waveform', method: 's', arg: JSON.stringify(s.waveform) },
    { key: 'attack', method: 'attack', arg: round(s.attack, 3) },
    { key: 'decay', method: 'decay', arg: round(s.decay, 3) },
    { key: 'sustain', method: 'sustain', arg: round(s.sustain, 2) },
    { key: 'release', method: 'release', arg: round(s.release, 3) },
    { key: 'clip', method: 'clip', arg: round(s.clip, 2) },
    { key: 'cutoff', method: s.filter, arg: round(s.cutoff, 0) },
    { key: 'resonance', method: qMethod[s.filter], arg: round(s.resonance, 1) },
    { key: 'gain', method: 'gain', arg: round(s.gain, 2) },
    /* The inline views from the Strudel REPL, so the code shows the same on strudel.cc */
    ...viewKeys.filter((k) => s[k]).map((k) => ({ key: k, method: `_${k}`, arg: '' }))
  ];
}

export const viewKeys = ['scope', 'spectrum', 'pianoroll'] as const;
export type ViewKey = (typeof viewKeys)[number];

/* The ids Strudel uses for the analyser and for each drawing loop */
export const ANALYSER_ID = 1;
export const PIANOROLL_ID = 3;

const ink = '#f2ede0';
const ink3 = '#9a9486';
const note = '#6b99ff';

/* What actually runs: the same code, but the views draw on the block's own canvases
   (window.__blokke) instead of over the whole page */
export function toRunCode(s: OscillatorSettings): string {
  const base = toCode({ ...s, scope: false, spectrum: false, pianoroll: false });
  const extra: string[] = [];
  if (s.spectrum) {
    extra.push(`.spectrum({ id: ${ANALYSER_ID}, ctx: window.__blokke.spectrum, color: '${note}', thickness: 2 })`);
  } else if (s.scope) {
    extra.push(`.analyze(${ANALYSER_ID})`);
  }
  if (s.pianoroll) {
    extra.push(
      /* The pianoroll only draws notes that carry its id as a tag */
      `.tag(${PIANOROLL_ID}).pianoroll({ id: ${PIANOROLL_ID}, ctx: window.__blokke.pianoroll, cycles: 2, playhead: 0.5, active: '${note}', inactive: '${ink3}', playheadColor: '${ink}', fill: 1, fillActive: 1 })`
    );
  }
  return [base, ...extra.map((e) => `  ${e}`)].join('\n');
}

/* The code Strudel runs is exactly the code on screen */
export function toCode(s: OscillatorSettings): string {
  const [first, ...rest] = codeLines(s);
  return [`${first!.method}(${first!.arg})`, ...rest.map((l) => `  .${l.method}(${l.arg})`)].join('\n');
}
