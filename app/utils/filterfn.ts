/* The filter function block: a filter with its own envelope, given a name with register(),
   so every oscillator can use it with one call, like .acid(0.5).

   It is the idea behind acidenv in Switch Angel's scripts, written out with Strudel's own
   functions, so the code plays anywhere, also on strudel.cc without any scripts loaded:

     register('acid', (x, pat) => pat.lpf(200)
       .lpenv(x * 8)
       .lpa(0.01)
       .lpd(0.15)
       .lps(0.2)
       .lpq(8))

   x is the number the oscillator gives it, from 0 to 1: how far the filter opens on each note. */
import type { CodeLine } from './oscillator';

export type FnFilter = 'lp' | 'hp' | 'bp';

export interface FilterFnSettings {
  /* Which function this is; oscillators point to it by id, so a rename keeps them */
  id: number;
  /* The name it is called by in the code: .acid(0.5) */
  name: string;
  type: FnFilter;
  /* Where the filter rests, in hertz */
  cutoff: number;
  /* How far x opens it: the envelope amount is x times this */
  depth: number;
  attack: number;
  decay: number;
  sustain: number;
  resonance: number;
}

export const DEFAULT_FN_NAME = 'acid';

/* Names the blocks have registered in this visit. Strudel has them by now, so they are not
   taken by Strudel itself and may be used again. */
export const ownFnNames = new Set<string>();

/* A name none of the other functions has: acid, acid2, acid3 … */
export function freeFnName(taken: string[]) {
  if (!taken.includes(DEFAULT_FN_NAME)) return DEFAULT_FN_NAME;
  let n = 2;
  while (taken.includes(`${DEFAULT_FN_NAME}${n}`)) n++;
  return `${DEFAULT_FN_NAME}${n}`;
}

export const newFilterFn = (id: number, name = DEFAULT_FN_NAME): FilterFnSettings => ({
  id,
  name,
  type: 'lp',
  cutoff: 200,
  depth: 8,
  attack: 0.01,
  decay: 0.15,
  sustain: 0.2,
  resonance: 8
});

/* Strudel's methods for each filter, and the names superdough reads them by */
const methods = {
  lp: { f: 'lpf', env: 'lpenv', a: 'lpa', d: 'lpd', s: 'lps', q: 'lpq' },
  hp: { f: 'hpf', env: 'hpenv', a: 'hpa', d: 'hpd', s: 'hps', q: 'hpq' },
  bp: { f: 'bpf', env: 'bpenv', a: 'bpa', d: 'bpd', s: 'bps', q: 'bpq' }
} as const;
const keys = {
  lp: { f: 'cutoff', env: 'lpenv', a: 'lpattack', d: 'lpdecay', s: 'lpsustain', q: 'resonance' },
  hp: { f: 'hcutoff', env: 'hpenv', a: 'hpattack', d: 'hpdecay', s: 'hpsustain', q: 'hresonance' },
  bp: { f: 'bandf', env: 'bpenv', a: 'bpattack', d: 'bpdecay', s: 'bpsustain', q: 'bandq' }
} as const;

/* A name that can be a JavaScript method name, short enough to read */
export const validFnName = (name: string) => /^[A-Za-z_][A-Za-z0-9_]{0,19}$/.test(name);

const round = (value: number, digits: number) => Number(value.toFixed(digits)).toString();

/* The register(…) call, one line per setting so a change lights up its own line.
   The last line closes the call with its tail. */
export function filterFnLines(fn: FilterFnSettings): CodeLine[] {
  const m = methods[fn.type];
  return [
    { key: `fn${fn.id}:cutoff`, lead: `register('${fn.name}', (x, pat) => pat.`, method: m.f, arg: round(fn.cutoff, 0) },
    { key: `fn${fn.id}:depth`, lead: '  .', method: m.env, arg: `x * ${round(fn.depth, 1)}` },
    { key: `fn${fn.id}:attack`, lead: '  .', method: m.a, arg: round(fn.attack, 3) },
    { key: `fn${fn.id}:decay`, lead: '  .', method: m.d, arg: round(fn.decay, 3) },
    { key: `fn${fn.id}:sustain`, lead: '  .', method: m.s, arg: round(fn.sustain, 2) },
    { key: `fn${fn.id}:resonance`, lead: '  .', method: m.q, arg: round(fn.resonance, 1), tail: ')' }
  ];
}

/* The same as code that runs */
export const filterFnCode = (fn: FilterFnSettings) =>
  filterFnLines(fn)
    .map((l) => `${l.lead}${l.method}(${l.arg})${l.tail ?? ''}`)
    .join('\n');

/* The filter as superdough's settings, for a single note played from the piano */
export function filterFnSound(fn: FilterFnSettings, x: number): Record<string, number> {
  const k = keys[fn.type];
  return {
    [k.f]: fn.cutoff,
    [k.env]: x * fn.depth,
    [k.a]: fn.attack,
    [k.d]: fn.decay,
    [k.s]: fn.sustain,
    [k.q]: fn.resonance
  };
}
