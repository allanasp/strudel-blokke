/* The oscillator block's settings, and how they become one line of Strudel per setting */

export type Waveform = 'sine' | 'triangle' | 'sawtooth' | 'square';
export type FilterType = 'lpf' | 'hpf' | 'bpf';

import { MAX_BARS, emptyBar, gridToMini, type BarCount, type StepCount } from './notes';
import { DUCK_ORBIT } from './drums';
import type { FilterFnSettings } from './filterfn';
import type { UserSample } from './samples';
import { effectCalls, type Effect } from './effects';

export const vowelNames = ['a', 'e', 'i', 'o', 'u'] as const;
export type Vowel = (typeof vowelNames)[number];

/* One vowel for every bar: the same all through is "a", taking turns is "<a e i o>" */
export function vowelsToMini(vowels: Vowel[], bars: number) {
  const used = vowels.slice(0, bars);
  return used.every((v) => v === used[0]) ? used[0]! : `<${used.join(' ')}>`;
}

export interface OscillatorSettings {
  /* Which oscillator this is; it keeps its code lines apart from the others' */
  id: number;
  /* What it plays in a song, like Bas or Melodi; without one it is Oscillator 1, 2 … */
  name?: string;
  /* A muted oscillator is left out, written _$: like in the Strudel workshop */
  muted: boolean;
  /* Always 4 bars of 16 steps; the loop plays the first bars × stepCount of them */
  grid: string[][];
  bars: BarCount;
  stepCount: StepCount;
  waveform: Waveform;
  /* A sample of your own it plays instead of the waveform, by id; null for the waveform */
  sampleId: number | null;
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
  /* The filter function it uses instead of its own filter, by id, with this x from 0 to 1;
     null for its own filter */
  fnId: number | null;
  fnAmount: number;
  gain: number;
  /* Sidechain: it plays on its own orbit, which the kick pushes down, so it pumps */
  sidechain: boolean;
  /* The effect rack: echo, reverb, distortion and crusher, at most one of each */
  effects: Effect[];
  /* Strudel's views of this oscillator alone, ._scope() and the others in its code */
  views: OscillatorViews;
}

export const viewKeys = ['scope', 'spectrum', 'pianoroll'] as const;
export type ViewKey = (typeof viewKeys)[number];
export type OscillatorViews = Record<ViewKey, boolean>;

export const defaultOscillator: OscillatorSettings = {
  id: 1,
  muted: false,
  grid: [
    ['c3', '_', 'd#3', 'g3', 'a#2', '_', '_', '~', 'c3', 'd#3', 'g3', 'c4', 'a#3', 'g3', 'd#3', 'a#2'],
    ...Array.from({ length: MAX_BARS - 1 }, emptyBar)
  ],
  bars: 1,
  stepCount: 8,
  waveform: 'sawtooth',
  sampleId: null,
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
  fnId: null,
  fnAmount: 0.5,
  gain: 0.7,
  sidechain: false,
  effects: [],
  views: { scope: true, spectrum: false, pianoroll: true }
};

/* The resonance method that belongs to each filter */
const qMethod: Record<FilterType, string> = { lpf: 'lpq', hpf: 'hpq', bpf: 'bpq' };

/* A fresh oscillator. The first plays the melody; the second starts as a bass under it,
   so adding one is heard at once; the rest start empty. */
export function newOscillator(id: number, nth = 0): OscillatorSettings {
  const base: OscillatorSettings = {
    ...defaultOscillator,
    id,
    grid: defaultOscillator.grid.map((bar) => [...bar]),
    vowels: [...defaultOscillator.vowels],
    effects: [],
    views: { ...defaultOscillator.views }
  };
  if (nth === 1) {
    base.grid[0] = ['c2', '_', '_', '_', 'g1', '_', 'a#1', '_', ...Array.from({ length: 8 }, () => '~')];
    base.waveform = 'triangle';
    base.cutoff = 600;
    base.resonance = 2;
    base.gain = 0.8;
  } else if (nth > 1) {
    base.grid = base.grid.map(emptyBar);
  }
  return base;
}

const round = (value: number, digits: number) => Number(value.toFixed(digits)).toString();

/* One line of code: what comes before it ($: or the dot), the method and its argument.
   The key says which oscillator and setting it comes from, so a change can light it up. */
export interface CodeLine {
  key: string;
  lead: string;
  method: string;
  arg: string;
  /* What comes after the call's ), like the ) that closes a register(…) */
  tail?: string;
  /* A line that is only a comment, // and this text */
  comment?: string;
}

/* Where an oscillator plays in the mix: the beats in a bar, which the echo's time counts in,
   and its orbit, or null for Strudel's own first one */
export interface Routing {
  beats: number;
  orbit: number | null;
}
const defaultRouting = (s: OscillatorSettings): Routing => ({ beats: 4, orbit: s.sidechain ? DUCK_ORBIT : null });

/* The calls that make one oscillator's sound, one per setting. With the filter function
   blocks on the rack, an oscillator that uses one calls it by name instead of its own filter,
   and one that plays a sample of your own has its name in s(…) instead of the waveform's. */
export function calls(
  s: OscillatorSettings,
  fns: FilterFnSettings[] = [],
  samples: UserSample[] = [],
  routing: Routing = defaultRouting(s)
) {
  const fnName = fns.find((f) => f.id === s.fnId)?.name;
  const sound = samples.find((x) => x.id === s.sampleId)?.name ?? s.waveform;
  const filter =
    fnName
      ? [{ key: 'fn', method: fnName, arg: round(s.fnAmount, 2) }]
      : [
          { key: 'cutoff', method: s.filter, arg: round(s.cutoff, 0) },
          { key: 'resonance', method: qMethod[s.filter], arg: round(s.resonance, 1) }
        ];
  return [
    { key: 'grid', method: 'note', arg: JSON.stringify(gridToMini(s.grid, s.bars, s.stepCount)) },
    { key: 'waveform', method: 's', arg: JSON.stringify(sound) },
    ...(s.vowel ? [{ key: 'vowels', method: 'vowel', arg: JSON.stringify(vowelsToMini(s.vowels, s.bars)) }] : []),
    { key: 'attack', method: 'attack', arg: round(s.attack, 3) },
    { key: 'decay', method: 'decay', arg: round(s.decay, 3) },
    { key: 'sustain', method: 'sustain', arg: round(s.sustain, 2) },
    { key: 'release', method: 'release', arg: round(s.release, 3) },
    { key: 'clip', method: 'clip', arg: round(s.clip, 2) },
    ...filter,
    { key: 'gain', method: 'gain', arg: round(s.gain, 2) },
    ...s.effects.flatMap((e) => effectCalls(e, routing.beats)),
    ...(routing.orbit != null ? [{ key: 'orbit', method: 'orbit', arg: String(routing.orbit) }] : [])
  ];
}

/* One oscillator as a chain of calls: note("…").s("…")… */
export function chain(
  s: OscillatorSettings,
  fns: FilterFnSettings[] = [],
  samples: UserSample[] = [],
  routing: Routing = defaultRouting(s)
): string {
  const [first, ...rest] = calls(s, fns, samples, routing);
  return [`${first!.method}(${first!.arg})`, ...rest.map((l) => `  .${l.method}(${l.arg})`)].join('\n');
}
