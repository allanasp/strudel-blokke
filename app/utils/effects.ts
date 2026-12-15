/* The effect rack on an oscillator: echo, reverb, distortion and crusher, each a module
   that can be bypassed or taken away, and each slider one line of Strudel.

   Echo and reverb belong to the orbit in Strudel, its mixer channel: every sound on an orbit
   shares one delay and one reverb. So an oscillator with echo or reverb plays on an orbit of
   its own, and its settings are not shared with the others. Distortion and the crusher work
   on each note and need no orbit.

   The order of the modules is only how they are shown. Strudel runs the effects in its own
   fixed order, whatever order the calls are written in. */
import type { Bilingual } from '~/composables/useLang';

export const effectKinds = ['delay', 'room', 'distort', 'crush'] as const;
export type EffectKind = (typeof effectKinds)[number];

/* The echo's time as a note value, a share of a whole note: 1/4, a dotted 1/8, 1/8 and 1/16 */
export const delayNotes = ['1/4', '3/16', '1/8', '1/16'] as const;
export type DelayNote = (typeof delayNotes)[number];

interface EffectBase {
  /* Off is bypass: the module stays, but nothing of it is in the code */
  on: boolean;
}
export interface DelayEffect extends EffectBase {
  kind: 'delay';
  amount: number;
  time: DelayNote;
  feedback: number;
}
export interface RoomEffect extends EffectBase {
  kind: 'room';
  amount: number;
  size: number;
}
export interface DistortEffect extends EffectBase {
  kind: 'distort';
  amount: number;
  /* The level after it; distortion makes a sound much louder, so it starts at half */
  volume: number;
}
export interface CrushEffect extends EffectBase {
  kind: 'crush';
  bits: number;
  coarse: number;
}
export type Effect = DelayEffect | RoomEffect | DistortEffect | CrushEffect;

export const effectNames: Record<EffectKind, Bilingual> = {
  delay: { da: 'Ekko', en: 'Echo' },
  room: { da: 'Rumklang', en: 'Reverb' },
  distort: { da: 'Forvrængning', en: 'Distortion' },
  crush: { da: 'Crusher', en: 'Crusher' }
};

/* What each module writes, shown on the module and in the menu that adds it */
export const effectMethods: Record<EffectKind, string> = {
  delay: '.delay()',
  room: '.room()',
  distort: '.distort()',
  crush: '.crush()'
};

export function newEffect(kind: EffectKind): Effect {
  switch (kind) {
    case 'delay':
      return { kind, on: true, amount: 0.5, time: '3/16', feedback: 0.5 };
    case 'room':
      return { kind, on: true, amount: 0.5, size: 4 };
    case 'distort':
      return { kind, on: true, amount: 2, volume: 0.5 };
    case 'crush':
      return { kind, on: true, bits: 6, coarse: 4 };
  }
}

/* An echo or a reverb that is on puts the oscillator on an orbit of its own */
export const needsOrbit = (effects: Effect[]) => effects.some((e) => e.on && (e.kind === 'delay' || e.kind === 'room'));

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);

/* A note value in cycles. One cycle is one bar of as many beats as the song counts, and a
   quarter note is one beat, so in 4/4 a dotted 1/8 is 3/16 of a cycle and in 3/4 it is 1/4.
   Written as a fraction, so the code reads like the note value it is. */
export function delayCycles(note: DelayNote, beats: number): string {
  const [n, d] = note.split('/').map(Number) as [number, number];
  const num = n * 4;
  const den = d * beats;
  const k = gcd(num, den);
  return den / k === 1 ? String(num / k) : `${num / k}/${den / k}`;
}

const round = (value: number, digits: number) => Number(value.toFixed(digits)).toString();

/* The calls one module writes, one per slider. The echo's time is .delaysync(), the
   delay in cycles, so it follows the tempo; .delaytime() would be seconds. */
export function effectCalls(e: Effect, beats: number) {
  if (!e.on) return [];
  const key = (part: string) => `fx:${e.kind}:${part}`;
  switch (e.kind) {
    case 'delay':
      return [
        { key: key('amount'), method: 'delay', arg: round(e.amount, 2) },
        { key: key('time'), method: 'delaysync', arg: delayCycles(e.time, beats) },
        { key: key('feedback'), method: 'delayfeedback', arg: round(e.feedback, 2) }
      ];
    case 'room':
      return [
        { key: key('amount'), method: 'room', arg: round(e.amount, 2) },
        { key: key('size'), method: 'roomsize', arg: round(e.size, 1) }
      ];
    case 'distort':
      return [
        { key: key('amount'), method: 'distort', arg: round(e.amount, 1) },
        { key: key('volume'), method: 'distortvol', arg: round(e.volume, 2) }
      ];
    case 'crush':
      return [
        { key: key('bits'), method: 'crush', arg: round(e.bits, 0) },
        { key: key('coarse'), method: 'coarse', arg: round(e.coarse, 0) }
      ];
  }
}

/* The modules as Strudel's own settings, for a single note from the piano */
export function effectSound(effects: Effect[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const e of effects) {
    if (!e.on) continue;
    if (e.kind === 'delay') {
      /* A single note has no song around it, so the time is counted as in 4/4 */
      const [n, d] = e.time.split('/').map(Number) as [number, number];
      Object.assign(out, { delay: e.amount, delaysync: n / d, delayfeedback: e.feedback });
    } else if (e.kind === 'room') Object.assign(out, { room: e.amount, roomsize: e.size });
    else if (e.kind === 'distort') Object.assign(out, { distort: e.amount, distortvol: e.volume });
    else Object.assign(out, { crush: e.bits, coarse: e.coarse });
  }
  return out;
}
