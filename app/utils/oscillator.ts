/* The oscillator block's settings, and how they become one line of Strudel per setting */

export type Waveform = 'sine' | 'triangle' | 'sawtooth' | 'square';
export type FilterType = 'lpf' | 'hpf' | 'bpf';

export const stepCounts = [4, 8, 16] as const;
export type StepCount = (typeof stepCounts)[number];

/* A rest in the loop */
export const REST = '~';

export interface OscillatorSettings {
  /* Always 16 steps; the loop plays the first stepCount of them */
  steps: string[];
  stepCount: StepCount;
  waveform: Waveform;
  attack: number;
  decay: number;
  sustain: number;
  release: number;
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
  steps: ['c3', 'd#3', 'g3', 'a#2', 'c3', 'd#3', 'g3', 'a#2', 'c3', 'd#3', 'g3', 'c4', 'a#3', 'g3', 'd#3', 'a#2'],
  stepCount: 8,
  waveform: 'sawtooth',
  attack: 0.01,
  decay: 0.2,
  sustain: 0.4,
  release: 0.3,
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
    { key: 'steps', method: 'note', arg: JSON.stringify(s.steps.slice(0, s.stepCount).join(' ')) },
    { key: 'waveform', method: 's', arg: JSON.stringify(s.waveform) },
    { key: 'attack', method: 'attack', arg: round(s.attack, 3) },
    { key: 'decay', method: 'decay', arg: round(s.decay, 3) },
    { key: 'sustain', method: 'sustain', arg: round(s.sustain, 2) },
    { key: 'release', method: 'release', arg: round(s.release, 3) },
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
