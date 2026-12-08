/* The rhythm box: a drum machine laid out like the classic 808, with its own knobs,
   and how it becomes Strudel, one pattern per drum:

     bd: s("bd ~ ~ ~ bd ~ ~ ~").bank("RolandTR808").n(12).gain(0.8)

   The samples are the 808's own, recorded at five positions of each knob: 0, 10, 25, 50
   and 75. A knob picks the recording nearest to where it stands, with .n(), so turning
   TONE on the kick plays the kick as the machine sounded with TONE there. */
import type { CodeLine } from './oscillator';
import type { Bilingual } from '~/composables/useLang';

export const RHYTHM_BANK = 'RolandTR808';

/* The twelve places on the instrument selector, accent first, as on the machine */
export const instrumentIds = ['ac', 'bd', 'sd', 'lt', 'mt', 'ht', 'rs', 'cp', 'cb', 'cy', 'oh', 'ch'] as const;
export type InstrumentId = (typeof instrumentIds)[number];
export type KnobKind = 'tone' | 'decay' | 'snappy' | 'tuning';

export interface Instrument {
  id: InstrumentId;
  short: string;
  name: Bilingual;
  /* The knobs under LEVEL, top to bottom */
  knobs: KnobKind[];
  /* The other sound behind its switch: low conga in place of low tom, and so on */
  alt?: { short: string; name: Bilingual };
}

export const instruments: Instrument[] = [
  { id: 'ac', short: 'AC', name: { da: 'Accent', en: 'Accent' }, knobs: [] },
  { id: 'bd', short: 'BD', name: { da: 'Stortromme', en: 'Bass drum' }, knobs: ['tone', 'decay'] },
  { id: 'sd', short: 'SD', name: { da: 'Lilletromme', en: 'Snare drum' }, knobs: ['tone', 'snappy'] },
  { id: 'lt', short: 'LT', name: { da: 'Lav tam', en: 'Low tom' }, knobs: ['tuning'], alt: { short: 'LC', name: { da: 'Lav conga', en: 'Low conga' } } },
  { id: 'mt', short: 'MT', name: { da: 'Mellemtam', en: 'Mid tom' }, knobs: ['tuning'], alt: { short: 'MC', name: { da: 'Mellemconga', en: 'Mid conga' } } },
  { id: 'ht', short: 'HT', name: { da: 'Høj tam', en: 'High tom' }, knobs: ['tuning'], alt: { short: 'HC', name: { da: 'Høj conga', en: 'High conga' } } },
  { id: 'rs', short: 'RS', name: { da: 'Kantslag', en: 'Rimshot' }, knobs: [], alt: { short: 'CL', name: { da: 'Claves', en: 'Claves' } } },
  { id: 'cp', short: 'CP', name: { da: 'Håndklap', en: 'Hand clap' }, knobs: [], alt: { short: 'MA', name: { da: 'Maracas', en: 'Maracas' } } },
  { id: 'cb', short: 'CB', name: { da: 'Koklokke', en: 'Cowbell' }, knobs: [] },
  { id: 'cy', short: 'CY', name: { da: 'Bækken', en: 'Cymbal' }, knobs: ['tone', 'decay'] },
  { id: 'oh', short: 'OH', name: { da: 'Åben hihat', en: 'Open hi-hat' }, knobs: ['decay'] },
  { id: 'ch', short: 'CH', name: { da: 'Lukket hihat', en: 'Closed hi-hat' }, knobs: [] }
];

export const knobNames: Record<KnobKind, string> = {
  tone: 'Tone',
  decay: 'Decay',
  snappy: 'Snappy',
  tuning: 'Tuning'
};

export interface Channel {
  level: number;
  tone: number;
  decay: number;
  snappy: number;
  tuning: number;
  /* The switch: the conga, claves or maracas in place of the drum */
  alt: boolean;
}

/* A rhythm has two variations, A and B, and a fill-in that ends every few bars */
export const patternIds = ['A', 'B', 'F'] as const;
export type PatternId = (typeof patternIds)[number];
export type Variation = 'A' | 'AB' | 'B';
export const fillOptions = [0, 2, 4, 8, 16] as const;
export type FillEvery = (typeof fillOptions)[number];
export const stepOptions = [16, 12] as const;
export type RhythmSteps = (typeof stepOptions)[number];
export const MAX_RHYTHM_STEPS = 16;

export type Rows = Record<InstrumentId, boolean[]>;

export interface Machine {
  bpm: number;
  /* 0 to 1, like the knobs */
  volume: number;
  shuffle: number;
  steps: RhythmSteps;
  variation: Variation;
  fillEvery: FillEvery;
  channels: Record<InstrumentId, Channel>;
  patterns: Record<PatternId, Rows>;
}

export const MIN_RHYTHM_BPM = 60;
export const MAX_RHYTHM_BPM = 200;

const row = (on: number[] = []) => Array.from({ length: MAX_RHYTHM_STEPS }, (_, i) => on.includes(i));
export const emptyRhythmRows = (): Rows => Object.fromEntries(instrumentIds.map((k) => [k, row()])) as Rows;

const channel = (c: Partial<Channel> = {}): Channel => ({
  level: 0.75,
  tone: 0.5,
  decay: 0.5,
  snappy: 0.5,
  tuning: 0.5,
  alt: false,
  ...c
});

/* Beats to start from, written as the steps that are on in A, B and the fill */
type Beat = { name: Bilingual; bpm: number; shuffle?: number } & Partial<
  Record<PatternId, Partial<Record<InstrumentId, number[]>>>
>;

export const beats: Beat[] = [
  {
    name: { da: 'Electro', en: 'Electro' },
    bpm: 118,
    A: { bd: [0, 6, 10], sd: [4, 12], ch: [0, 2, 4, 6, 8, 10, 12, 14], oh: [14], cp: [12], ac: [0, 4, 12] },
    B: { bd: [0, 6, 9, 10], sd: [4, 12], ch: [0, 2, 4, 6, 8, 10, 12, 14], cb: [3, 11], ac: [0, 4, 12] },
    F: { bd: [0, 6], sd: [4, 10, 12, 13, 14, 15], ht: [8], mt: [9], lt: [11], ch: [0, 2, 4, 6], ac: [0, 12, 15] }
  },
  {
    name: { da: 'Hiphop', en: 'Hip-hop' },
    bpm: 90,
    shuffle: 0.4,
    A: { bd: [0, 7, 10], sd: [4, 12], ch: [0, 2, 4, 6, 8, 10, 12, 14], ac: [4, 12] },
    B: { bd: [0, 3, 7, 10], sd: [4, 12, 15], ch: [0, 2, 4, 6, 8, 10, 12, 14], oh: [6], ac: [4, 12] },
    F: { bd: [0, 7], sd: [4, 12, 14], rs: [10, 11], cp: [12], ch: [0, 2, 4, 6, 8], ac: [12] }
  },
  {
    name: { da: 'Techno', en: 'Techno' },
    bpm: 130,
    A: { bd: [0, 4, 8, 12], cp: [4, 12], oh: [2, 6, 10, 14], ch: [0, 1, 3, 5, 7, 9, 11, 13, 15], ac: [2, 6, 10, 14] },
    B: { bd: [0, 4, 8, 12], cp: [4, 12], oh: [2, 6, 10, 14], cy: [0], rs: [3, 11], ac: [2, 6, 10, 14] },
    F: { bd: [0, 4, 8, 12, 14, 15], cp: [4, 12, 13], oh: [2, 6, 10], ac: [12, 13, 14, 15] }
  }
];

export function beatRows(b: Beat): Record<PatternId, Rows> {
  const rows = (p: PatternId) => {
    const r = emptyRhythmRows();
    for (const [k, on] of Object.entries(b[p] ?? {})) r[k as InstrumentId] = row(on);
    return r;
  };
  return { A: rows('A'), B: rows('B'), F: rows('F') };
}

export function newMachine(): Machine {
  const first = beats[0]!;
  return {
    bpm: first.bpm,
    volume: 0.8,
    shuffle: first.shuffle ?? 0,
    steps: 16,
    variation: 'AB',
    fillEvery: 4,
    channels: {
      ...(Object.fromEntries(instrumentIds.map((k) => [k, channel()])) as Record<InstrumentId, Channel>),
      ac: channel({ level: 0.6 }),
      bd: channel({ level: 0.9, tone: 0.25, decay: 0.75 }),
      ch: channel({ level: 0.6 }),
      oh: channel({ level: 0.6, decay: 0.25 })
    },
    patterns: beatRows(first)
  };
}

/* A knob at 0 to 1 as one of the five recorded positions, 0 to 4 */
const position = (v: number) => Math.max(0, Math.min(4, Math.round(v * 4)));

/* The sample a drum plays: its name in the bank, and which recording, .n() */
export function sampleOf(id: Exclude<InstrumentId, 'ac'>, c: Channel): { s: string; n: number } {
  switch (id) {
    /* Kick, snare and cymbal: five tones, each with five decays (or snappy) */
    case 'bd':
      return { s: 'bd', n: position(c.tone) * 5 + position(c.decay) };
    case 'sd':
      return { s: 'sd', n: position(c.tone) * 5 + position(c.snappy) };
    case 'cy':
      return { s: 'cr', n: position(c.tone) * 5 + position(c.decay) };
    case 'oh':
      return { s: 'oh', n: position(c.decay) };
    /* The congas lie together in perc: claves, then high, low and middle at five tunings */
    case 'lt':
      return c.alt ? { s: 'perc', n: 6 + position(c.tuning) } : { s: 'lt', n: position(c.tuning) };
    case 'mt':
      return c.alt ? { s: 'perc', n: 11 + position(c.tuning) } : { s: 'mt', n: position(c.tuning) };
    case 'ht':
      return c.alt ? { s: 'perc', n: 1 + position(c.tuning) } : { s: 'ht', n: position(c.tuning) };
    case 'rs':
      return c.alt ? { s: 'perc', n: 0 } : { s: 'rim', n: 0 };
    case 'cp':
      return c.alt ? { s: 'sh', n: 1 } : { s: 'cp', n: 0 };
    case 'cb':
      return { s: 'cb', n: 0 };
    case 'ch':
      return { s: 'hh', n: 0 };
  }
}

/* Steps as mini-notation, as short as they repeat: bd*4, [~ hh]*8, or each step written out */
export function compress(tokens: string[]) {
  const count = tokens.length;
  if (tokens.every((t) => t === '~')) return '~';
  for (let p = 1; p < count; p++) {
    if (count % p !== 0) continue;
    if (!tokens.every((t, i) => t === tokens[i % p])) continue;
    const times = count / p;
    return p === 1 ? `${tokens[0]}*${times}` : `[${tokens.slice(0, p).join(' ')}]*${times}`;
  }
  return tokens.join(' ');
}

/* Which pattern each bar plays, round and round: A B A F with A+B and a fill every 4th */
export function barOrder(m: Machine): PatternId[] {
  const length = m.fillEvery || (m.variation === 'AB' ? 2 : 1);
  return Array.from({ length }, (_, i) => {
    if (m.fillEvery && i === length - 1) return 'F';
    if (m.variation === 'AB') return i % 2 ? 'B' : 'A';
    return m.variation;
  });
}

/* Bars after each other, one per cycle, as Strudel writes it: <[bd*4]!3 [bd ~ bd bd]> */
function sequence(bars: string[]) {
  if (bars.every((b) => b === bars[0])) return bars[0]!;
  const parts: string[] = [];
  for (let i = 0; i < bars.length; ) {
    let n = 1;
    while (bars[i + n] === bars[i]) n++;
    parts.push(`[${bars[i]}]${n > 1 ? `!${n}` : ''}`);
    i += n;
  }
  return `<${parts.join(' ')}>`;
}

const plays = (m: Machine, order: PatternId[], id: InstrumentId) =>
  order.some((p) => m.patterns[p][id].slice(0, m.steps).some(Boolean));

const round = (v: number, digits = 2) => Number(v.toFixed(digits)).toString();

/* One drum's steps through all the bars */
function drumMini(m: Machine, order: PatternId[], id: InstrumentId, sound: string) {
  return sequence(order.map((p) => compress(m.patterns[p][id].slice(0, m.steps).map((on) => (on ? sound : '~')))));
}

/* The accent, as a loudness for every step: accented steps at 1, the rest lower the
   further ACCENT is turned up. Every drum gets it, as on the machine. */
function accentMini(m: Machine, order: PatternId[]) {
  const soft = round(1 - 0.5 * m.channels.ac.level);
  return sequence(order.map((p) => compress(m.patterns[p].ac.slice(0, m.steps).map((on) => (on ? '1' : soft)))));
}

export interface RhythmVoice {
  id: Exclude<InstrumentId, 'ac'>;
  calls: Omit<CodeLine, 'lead'>[];
}

export function rhythmVoices(m: Machine): RhythmVoice[] {
  const order = barOrder(m);
  return instruments
    .filter((i): i is Instrument & { id: Exclude<InstrumentId, 'ac'> } => i.id !== 'ac')
    .filter((i) => plays(m, order, i.id) && m.channels[i.id].level > 0)
    .map((i) => {
      const c = m.channels[i.id];
      const { s, n } = sampleOf(i.id, c);
      return {
        id: i.id,
        calls: [
          { key: `${i.id}:s`, method: 's', arg: JSON.stringify(drumMini(m, order, i.id, s)) },
          { key: `${i.id}:bank`, method: 'bank', arg: JSON.stringify(RHYTHM_BANK) },
          ...(n ? [{ key: `${i.id}:n`, method: 'n', arg: String(n) }] : []),
          { key: `${i.id}:gain`, method: 'gain', arg: round(c.level) }
        ]
      };
    });
}

/* What applies to every drum: the accent, the shuffle and the volume */
function globalCalls(m: Machine): string[] {
  const order = barOrder(m);
  const calls: string[] = [];
  if (plays(m, order, 'ac') && m.channels.ac.level > 0) calls.push(`.velocity(${JSON.stringify(accentMini(m, order))})`);
  /* The off-beat sixteenths come late; at full, a third of a step, like a triplet */
  if (m.shuffle > 0 && m.steps === 16) calls.push(`.swingBy(${round(m.shuffle / 6, 3)}, 8)`);
  calls.push(`.postgain(${round(m.volume)})`);
  return calls;
}

const tempoArg = (m: Machine) => `${m.bpm}/4`;

/* The code on screen: the tempo, each drum on its own line, and all() for the rest */
export function rhythmLines(m: Machine): CodeLine[] {
  const voices = rhythmVoices(m);
  const lines: CodeLine[] = [
    { key: 'tempo', lead: '', method: 'setcpm', arg: tempoArg(m) },
    { key: 'tempo:gap', lead: '', method: '', arg: '' }
  ];
  for (const v of voices) {
    lines.push({
      key: v.id,
      lead: `${v.id}: `,
      method: v.calls[0]!.method,
      arg: `${v.calls[0]!.arg})${v.calls
        .slice(1)
        .map((c) => `.${c.method}(${c.arg}`)
        .join(')')}`
    });
  }
  if (voices.length) {
    lines.push({ key: 'all:gap', lead: '', method: '', arg: '' });
    lines.push({ key: 'all', lead: '', method: 'all', arg: `x => x${globalCalls(m).join('')}` });
  }
  return lines;
}

/* What actually runs: the same drums in a stack, with the same global calls */
export function rhythmCode(m: Machine): string {
  const voices = rhythmVoices(m).map(
    (v) => `  ${v.calls[0]!.method}(${v.calls[0]!.arg})${v.calls.slice(1).map((c) => `.${c.method}(${c.arg})`).join('')}`
  );
  if (!voices.length) return `setcpm(${tempoArg(m)})\nsilence`;
  return `setcpm(${tempoArg(m)})\nstack(\n${voices.join(',\n')}\n)${globalCalls(m).join('')}`;
}
