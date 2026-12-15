/* The drum machine: a row of steps for each drum, switched on and off, and how it becomes
   one line of Strudel, s("bd*4, [~ sd]*2, [~ hh]*4").bank("RolandTR909").

   Each drum is its own part of the mini-notation, side by side with commas, so they play
   at the same time. A row that repeats is written short, the way people write it by hand:
   a kick on every beat is bd*4, a hihat between them [~ hh]*4. */
import type { CodeLine } from './oscillator';
import type { Bilingual } from '~/composables/useLang';

/* Every drum the card can have, in the order they stand; all four drum machines have them */
export const drumKinds = ['bd', 'sd', 'rim', 'cp', 'hh', 'oh', 'cr', 'ht', 'mt', 'lt'] as const;
export type DrumKind = (typeof drumKinds)[number];

export const drumNames: Record<DrumKind, Bilingual> = {
  bd: { da: 'Stortromme', en: 'Kick' },
  sd: { da: 'Lilletromme', en: 'Snare' },
  rim: { da: 'Kant', en: 'Rim' },
  cp: { da: 'Klap', en: 'Clap' },
  hh: { da: 'Hihat', en: 'Hi-hat' },
  oh: { da: 'Åben hihat', en: 'Open hi-hat' },
  cr: { da: 'Bækken', en: 'Crash' },
  ht: { da: 'Høj tam', en: 'High tom' },
  mt: { da: 'Mellemtam', en: 'Mid tom' },
  lt: { da: 'Dyb tam', en: 'Low tom' }
};

/* The drums a new card starts with */
const startKinds: DrumKind[] = ['bd', 'sd', 'hh', 'oh', 'cp'];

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
  /* The drums on the card, in drumKinds order; the rest are kept empty */
  kinds: DrumKind[];
  rows: Record<DrumKind, boolean[]>;
  gain: number;
  scope: boolean;
  /* Sidechain: how far the kick pushes the pumping sounds down, and how fast they come back */
  duckDepth: number;
  duckAttack: number;
}

/* The labels the drums have in the code, like bas: for a card named Bas. With sidechain
   the kick is a pattern of its own, so it alone pushes the pumping sounds down. */
export const DRUM_LABEL = 'trommer';
export const KICK_LABEL = 'stortromme';
/* The orbit, Strudel's own mixer channel, that the pumping oscillators play on */
export const DUCK_ORBIT = 2;

/* A row from the steps that are on: '0 4 8 12' */
const row = (on: number[]) => Array.from({ length: MAX_DRUM_STEPS }, (_, i) => on.includes(i));

/* A plain beat to start from: kick on the beats, snare on two and four, hihat between */
export function newDrums(): DrumSettings {
  return {
    muted: false,
    bank: 'RolandTR909',
    stepCount: 8,
    kinds: [...startKinds],
    rows: {
      ...emptyRows(),
      bd: row([0, 2, 4, 6]),
      sd: row([2, 6]),
      hh: row([1, 3, 5, 7])
    },
    gain: 0.9,
    scope: true,
    duckDepth: 0.8,
    duckAttack: 0.2
  };
}

/* A song's own beat: the drum machine, the steps in a bar, and the steps each drum plays */
export interface DrumPattern {
  bank: DrumBank;
  stepCount: DrumStepCount;
  rows: Partial<Record<DrumKind, number[]>>;
}

/* The drums a song starts with: the usual drums on the card, and any others it plays */
export function drumsFrom(p: DrumPattern): DrumSettings {
  const d = newDrums();
  const rows = emptyRows();
  for (const k of drumKinds) {
    const on = p.rows[k];
    if (on) rows[k] = row(on);
  }
  return {
    ...d,
    bank: p.bank,
    stepCount: p.stepCount,
    kinds: drumKinds.filter((k) => startKinds.includes(k) || p.rows[k]),
    rows
  };
}

export function emptyRows(): Record<DrumKind, boolean[]> {
  return Object.fromEntries(drumKinds.map((k) => [k, row([])])) as Record<DrumKind, boolean[]>;
}

/* A drum onto the card, in its place in the order, with no steps on */
export function addKind(d: DrumSettings, kind: DrumKind) {
  if (d.kinds.includes(kind)) return;
  d.rows[kind] = row([]);
  d.kinds = drumKinds.filter((k) => k === kind || d.kinds.includes(k));
}

/* A drum off the card; its steps go with it */
export function removeKind(d: DrumSettings, kind: DrumKind) {
  d.kinds = d.kinds.filter((k) => k !== kind);
  d.rows[kind] = row([]);
}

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

/* Does this drum play anywhere in the bar */
const plays = (d: DrumSettings, k: DrumKind) => d.rows[k].slice(0, d.stepCount).some(Boolean);

/* All the drums that play, side by side; silence when none does */
export function drumsToMini(d: DrumSettings, kinds: readonly DrumKind[] = d.kinds) {
  const parts = kinds
    .filter((k) => d.kinds.includes(k) && plays(d, k))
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

/* The drums as patterns: one, trommer:, or with sidechain the kick on its own,
   stortromme: s("bd*4")…duckorbit(2), and the rest as trommer: */
export interface DrumVoice {
  label: string;
  calls: Omit<CodeLine, 'lead'>[];
}

/* The orbits the kick pushes down as .duckorbit()'s argument: one is 2, several are "2:3",
   which Strudel reads as one duck per orbit */
export const duckArg = (duck: number[]) => (duck.length === 1 ? String(duck[0]) : JSON.stringify(duck.join(':')));

/* targets is the orbits the kick pushes down, none without sidechain */
export function drumVoices(d: DrumSettings, targets: number[]): DrumVoice[] {
  const sidechain = targets.length > 0;
  const voice = (label: string, kinds: readonly DrumKind[], duck: boolean): DrumVoice => ({
    label,
    calls: [
      { key: `${label}:s`, method: 's', arg: JSON.stringify(drumsToMini(d, kinds)) },
      { key: `${label}:bank`, method: 'bank', arg: JSON.stringify(d.bank) },
      { key: `${label}:gain`, method: 'gain', arg: round(d.gain, 2) },
      ...(duck
        ? [
            { key: `${label}:duckorbit`, method: 'duckorbit', arg: duckArg(targets) },
            { key: `${label}:duckdepth`, method: 'duckdepth', arg: round(d.duckDepth, 2) },
            { key: `${label}:duckattack`, method: 'duckattack', arg: round(d.duckAttack, 3) }
          ]
        : [])
    ]
  });
  if (!sidechain || !d.kinds.includes('bd') || !plays(d, 'bd')) return [voice(DRUM_LABEL, d.kinds, false)];
  const rest = d.kinds.filter((k) => k !== 'bd');
  return [
    ...(rest.some((k) => plays(d, k)) ? [voice(DRUM_LABEL, rest, false)] : []),
    voice(KICK_LABEL, ['bd'], true)
  ];
}

export function voiceChain(v: DrumVoice) {
  const [first, ...rest] = v.calls;
  return [`${first!.method}(${first!.arg})`, ...rest.map((l) => `  .${l.method}(${l.arg})`)].join('\n');
}
