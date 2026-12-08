/* The drum machine: a row of steps for each drum, switched on and off, and how it becomes
   one line of Strudel, s("bd*4, [~ sd]*2, [~ hh]*4").bank("RolandTR909").

   Each drum is its own part of the mini-notation, side by side with commas, so they play
   at the same time. A row that repeats is written short, the way people write it by hand:
   a kick on every beat is bd*4, a hihat between them [~ hh]*4. */
import type { CodeLine } from './oscillator';

export const drumKinds = ['bd', 'sd', 'hh', 'oh', 'cp'] as const;
export type DrumKind = (typeof drumKinds)[number];

export const drumNames: Record<DrumKind, string> = {
  bd: 'Stortromme',
  sd: 'Lilletromme',
  hh: 'Hihat',
  oh: 'Åben hihat',
  cp: 'Klap'
};

/* Drum machines from Strudel's own sample library; strudel.cc has the same */
export const drumBanks = [
  { value: 'RolandTR909', label: 'TR-909' },
  { value: 'RolandTR808', label: 'TR-808' },
  { value: 'RolandTR707', label: 'TR-707' },
  { value: 'LinnDrum', label: 'LinnDrum' }
] as const;
export type DrumBank = (typeof drumBanks)[number]['value'];

/* Where Strudel finds the samples; strudel.cc loads the same map */
export const DRUM_SAMPLES = 'https://raw.githubusercontent.com/felixroos/dough-samples/main/tidal-drum-machines.json';

export const drumStepCounts = [8, 12, 16] as const;
export type DrumStepCount = (typeof drumStepCounts)[number];
const MAX_DRUM_STEPS = 16;

export interface DrumSettings {
  muted: boolean;
  bank: DrumBank;
  /* Steps in the bar; the rows always keep 16, and the loop plays the first ones */
  stepCount: DrumStepCount;
  rows: Record<DrumKind, boolean[]>;
  gain: number;
  scope: boolean;
}

/* The label the drums have in the code, like bas: for a card named Bas */
export const DRUM_LABEL = 'trommer';

/* A row from the steps that are on: '0 4 8 12' */
const row = (on: number[]) => Array.from({ length: MAX_DRUM_STEPS }, (_, i) => on.includes(i));

/* A plain beat to start from: kick on the beats, snare on two and four, hihat between */
export function newDrums(): DrumSettings {
  return {
    muted: false,
    bank: 'RolandTR909',
    stepCount: 8,
    rows: {
      bd: row([0, 2, 4, 6]),
      sd: row([2, 6]),
      hh: row([1, 3, 5, 7]),
      oh: row([]),
      cp: row([])
    },
    gain: 0.9,
    scope: true
  };
}

export const emptyRows = (): Record<DrumKind, boolean[]> =>
  Object.fromEntries(drumKinds.map((k) => [k, row([])])) as Record<DrumKind, boolean[]>;

/* One drum's steps as mini-notation, as short as it repeats: bd*4, [~ sd]*2 or bd ~ ~ bd ~ ~ bd ~ */
export function rowToMini(kind: DrumKind, steps: boolean[], count: number) {
  const tokens = steps.slice(0, count).map((on) => (on ? kind : '~'));
  for (let p = 1; p < count; p++) {
    if (count % p !== 0) continue;
    if (!tokens.every((t, i) => t === tokens[i % p])) continue;
    const times = count / p;
    return p === 1 ? `${tokens[0]}*${times}` : `[${tokens.slice(0, p).join(' ')}]*${times}`;
  }
  return tokens.join(' ');
}

/* All the drums that play, side by side; silence when none does */
export function drumsToMini(d: DrumSettings) {
  const parts = drumKinds
    .filter((k) => d.rows[k].slice(0, d.stepCount).some(Boolean))
    .map((k) => rowToMini(k, d.rows[k], d.stepCount));
  return parts.length ? parts.join(', ') : '~';
}

/* The same beat on another number of steps: each hit moves to where it falls in the bar,
   so a kick on every beat stays on every beat from 8 steps to 16 */
export function rescaleRows(rows: Record<DrumKind, boolean[]>, from: number, to: number) {
  for (const k of drumKinds) {
    const next = Array.from({ length: MAX_DRUM_STEPS }, () => false);
    rows[k].slice(0, from).forEach((on, i) => {
      if (on) next[Math.min(to - 1, Math.round((i * to) / from))] = true;
    });
    rows[k] = next;
  }
}

const round = (value: number, digits: number) => Number(value.toFixed(digits)).toString();

export function drumCalls(d: DrumSettings): Omit<CodeLine, 'lead'>[] {
  return [
    { key: 'drums:s', method: 's', arg: JSON.stringify(drumsToMini(d)) },
    { key: 'drums:bank', method: 'bank', arg: JSON.stringify(d.bank) },
    { key: 'drums:gain', method: 'gain', arg: round(d.gain, 2) }
  ];
}

export function drumChain(d: DrumSettings) {
  const [first, ...rest] = drumCalls(d);
  return [`${first!.method}(${first!.arg})`, ...rest.map((l) => `  .${l.method}(${l.arg})`)].join('\n');
}
