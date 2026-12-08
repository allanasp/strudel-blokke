/* The oscillator block's settings, and how they become one line of Strudel per setting */

export type Waveform = 'sine' | 'triangle' | 'sawtooth' | 'square';
export type FilterType = 'lpf' | 'hpf' | 'bpf';

import { MAX_BARS, emptyBar, gridToMini, type BarCount, type StepCount } from './notes';

export const vowelNames = ['a', 'e', 'i', 'o', 'u'] as const;
export type Vowel = (typeof vowelNames)[number];

/* One vowel for every bar: the same all through is "a", taking turns is "<a e i o>" */
export function vowelsToMini(vowels: Vowel[], bars: number) {
  const used = vowels.slice(0, bars);
  return used.every((v) => v === used[0]) ? used[0]! : `<${used.join(' ')}>`;
}

export interface OscillatorSettings {
  /* Always 4 bars of 16 steps; the loop plays the first bars × stepCount of them */
  grid: string[][];
  bars: BarCount;
  stepCount: StepCount;
  waveform: Waveform;
  /* A vowel filter that makes the sound talk; one vowel per bar */
  vowel: boolean;
  vowels: Vowel[];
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
  grid: [
    ['c3', '_', 'd#3', 'g3', 'a#2', '_', '_', '~', 'c3', 'd#3', 'g3', 'c4', 'a#3', 'g3', 'd#3', 'a#2'],
    ...Array.from({ length: MAX_BARS - 1 }, emptyBar)
  ],
  bars: 1,
  stepCount: 8,
  waveform: 'sawtooth',
  vowel: false,
  vowels: ['a', 'e', 'i', 'o'],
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
  grid: defaultOscillator.grid.map((bar) => [...bar]),
  vowels: [...defaultOscillator.vowels]
});

const round = (value: number, digits: number) => Number(value.toFixed(digits)).toString();

export function codeLines(s: OscillatorSettings): CodeLine[] {
  return [
    { key: 'grid', method: 'note', arg: JSON.stringify(gridToMini(s.grid, s.bars, s.stepCount)) },
    { key: 'waveform', method: 's', arg: JSON.stringify(s.waveform) },
    ...(s.vowel ? [{ key: 'vowels' as const, method: 'vowel', arg: JSON.stringify(vowelsToMini(s.vowels, s.bars)) }] : []),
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
      `.tag(${PIANOROLL_ID}).pianoroll({ id: ${PIANOROLL_ID}, ctx: window.__blokke.pianoroll, cycles: ${Math.max(2, s.bars)}, playhead: 0.5, active: '${note}', inactive: '${ink3}', playheadColor: '${ink}', fill: 1, fillActive: 1 })`
    );
  }
  return [base, ...extra.map((e) => `  ${e}`)].join('\n');
}

/* The code Strudel runs is exactly the code on screen */
export function toCode(s: OscillatorSettings): string {
  const [first, ...rest] = codeLines(s);
  return [`${first!.method}(${first!.arg})`, ...rest.map((l) => `  .${l.method}(${l.arg})`)].join('\n');
}
