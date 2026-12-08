/* The oscillator block's settings, and how they become one line of Strudel per setting */

export type Waveform = 'sine' | 'triangle' | 'sawtooth' | 'square';
export type FilterType = 'lpf' | 'hpf' | 'bpf';

export interface OscillatorSettings {
  notes: string;
  waveform: Waveform;
  attack: number;
  decay: number;
  sustain: number;
  release: number;
  filter: FilterType;
  cutoff: number;
  resonance: number;
  gain: number;
}

export const defaultOscillator: OscillatorSettings = {
  notes: '<c3 eb3 g3 bb2>*4',
  waveform: 'sawtooth',
  attack: 0.01,
  decay: 0.2,
  sustain: 0.4,
  release: 0.3,
  filter: 'lpf',
  cutoff: 1200,
  resonance: 6,
  gain: 0.7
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

const round = (value: number, digits: number) => Number(value.toFixed(digits)).toString();

export function codeLines(s: OscillatorSettings): CodeLine[] {
  return [
    { key: 'notes', method: 'note', arg: JSON.stringify(s.notes) },
    { key: 'waveform', method: 's', arg: JSON.stringify(s.waveform) },
    { key: 'attack', method: 'attack', arg: round(s.attack, 3) },
    { key: 'decay', method: 'decay', arg: round(s.decay, 3) },
    { key: 'sustain', method: 'sustain', arg: round(s.sustain, 2) },
    { key: 'release', method: 'release', arg: round(s.release, 3) },
    { key: 'cutoff', method: s.filter, arg: round(s.cutoff, 0) },
    { key: 'resonance', method: qMethod[s.filter], arg: round(s.resonance, 1) },
    { key: 'gain', method: 'gain', arg: round(s.gain, 2) }
  ];
}

/* The code Strudel runs is exactly the code on screen */
export function toCode(s: OscillatorSettings): string {
  const [first, ...rest] = codeLines(s);
  return [`${first!.method}(${first!.arg})`, ...rest.map((l) => `  .${l.method}(${l.arg})`)].join('\n');
}
