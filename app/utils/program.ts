/* The whole program: every oscillator, and the views of the sound.

   The tempo comes first, setcpm(bpm/4): one cycle is one bar of four beats.
   On screen each oscillator is its own pattern, $: note(…)…, the way the Strudel workshop
   plays several things at once; a muted one is _$:. What runs is the same patterns in a
   stack(), with the views drawn on the page's own canvases. */
import { calls, chain, type CodeLine, type OscillatorSettings } from './oscillator';

export const viewKeys = ['scope', 'spectrum', 'pianoroll'] as const;
export type ViewKey = (typeof viewKeys)[number];
export type Views = Record<ViewKey, boolean>;

/* The ids Strudel uses for the analyser and for each drawing loop */
export const ANALYSER_ID = 1;
export const PIANOROLL_ID = 3;

export const MIN_BPM = 40;
export const MAX_BPM = 240;

/* The tempo line, as the Strudel workshop writes it: four beats to a cycle */
const tempo = (bpm: number) => `setcpm(${bpm}/4)`;

const ink = '#f2ede0';
const ink3 = '#9a9486';
const note = '#6b99ff';

/* The code on screen, line by line */
export function programLines(oscillators: OscillatorSettings[], views: Views, bpm: number): CodeLine[] {
  /* One oscillator that plays is plain note(…); several, or a muted one, get $: and _$: */
  const labelled = oscillators.length > 1 || oscillators.some((o) => o.muted);
  const head: CodeLine[] = [
    { key: 'tempo', lead: '', method: 'setcpm', arg: `${bpm}/4` },
    { key: 'tempo:gap', lead: '', method: '', arg: '' }
  ];
  return head.concat(oscillators.flatMap((o, i) => {
    const lines: CodeLine[] = calls(o).map((c, j) => ({
      key: `${o.id}:${c.key}`,
      lead: j === 0 ? (labelled ? (o.muted ? '_$: ' : '$: ') : '') : '  .',
      method: c.method,
      arg: c.arg
    }));
    /* The inline views from the Strudel REPL, so the code shows the same on strudel.cc */
    for (const k of viewKeys) {
      if (views[k]) lines.push({ key: `${o.id}:${k}`, lead: '  .', method: `_${k}`, arg: '' });
    }
    if (i < oscillators.length - 1) lines.push({ key: `${o.id}:gap`, lead: '', method: '', arg: '' });
    return lines;
  }));
}

/* What actually runs */
export function programCode(oscillators: OscillatorSettings[], views: Views, bpm: number): string {
  const playing = oscillators.filter((o) => !o.muted);
  if (playing.length === 0) return `${tempo(bpm)}\nsilence`;
  const indent = (text: string) => text.replace(/^/gm, '  ');
  const body = playing.length === 1 ? chain(playing[0]!) : `stack(\n${playing.map((o) => indent(chain(o))).join(',\n')}\n)`;

  const bars = Math.max(...playing.map((o) => o.bars));
  const extra: string[] = [];
  if (views.spectrum) {
    extra.push(`.spectrum({ id: ${ANALYSER_ID}, ctx: window.__blokke.spectrum, color: '${note}', thickness: 2 })`);
  } else if (views.scope) {
    extra.push(`.analyze(${ANALYSER_ID})`);
  }
  if (views.pianoroll) {
    extra.push(
      /* The pianoroll only draws notes that carry its id as a tag */
      `.tag(${PIANOROLL_ID}).pianoroll({ id: ${PIANOROLL_ID}, ctx: window.__blokke.pianoroll, cycles: ${Math.max(2, bars)}, playhead: 0.5, active: '${note}', inactive: '${ink3}', playheadColor: '${ink}', fill: 1, fillActive: 1 })`
    );
  }
  return [tempo(bpm), body, ...extra.map((e) => `  ${e}`)].join('\n');
}
