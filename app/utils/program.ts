/* The whole program: the tempo, every oscillator, and Strudel's views of them.

   The tempo comes first, setcpm(bpm/beats): one cycle is one bar, and a bar has as many
   beats as the song counts, four in 4/4, three in 3/4 or 9/8.
   On screen each oscillator is its own pattern, $: note(…)…, the way the Strudel workshop
   plays several things at once; a muted one is _$:. Its views are written after it, as
   ._scope(), ._spectrum() and ._pianoroll(), like in the Strudel REPL. What runs is the same
   patterns in a stack(), each drawing its views on its own card's canvases, and the whole
   stack drawn once more, all together, beside the code. */
import { calls, chain, viewKeys, type CodeLine, type OscillatorSettings } from './oscillator';

export const MIN_BPM = 30;
export const MAX_BPM = 240;

/* Beats in a bar: 2 (6/8), 3 (3/4, 9/8) or 4 (4/4, 12/8) */
export const beatCounts = [2, 3, 4] as const;
export type Tempo = { bpm: number; beats: number };

/* The ids Strudel keeps its analysers and drawing loops under. Each oscillator has its
   own analyser, so its scope and spectrum show it alone; the mixed scope adds them up. */
export const analyserId = (o: OscillatorSettings) => 10 + o.id;
const pianorollId = (o: OscillatorSettings) => 100 + o.id;
const MIX_PIANOROLL_ID = 3;

/* The canvas a view draws on, found on the page by its key */
export const canvasKey = (view: 'spectrum' | 'pianoroll', owner: number | 'mix') => `${view}:${owner}`;
const canvas = (view: 'spectrum' | 'pianoroll', owner: number | 'mix') =>
  `window.__blokke.ctx('${canvasKey(view, owner)}')`;

/* The tempo line, as the Strudel workshop writes it: beats per minute over beats per cycle */
const tempoArg = (t: Tempo) => `${t.bpm}/${t.beats}`;
const tempoLine = (t: Tempo) => `setcpm(${tempoArg(t)})`;

const ink = '#f2ede0';
const ink3 = '#9a9486';
const note = '#6b99ff';

const pianoroll = (id: number, ctx: string, bars: number) =>
  /* The pianoroll only draws notes that carry its id as a tag */
  `.tag(${id}).pianoroll({ id: ${id}, ctx: ${ctx}, cycles: ${Math.max(2, bars)}, playhead: 0.5, active: '${note}', inactive: '${ink3}', playheadColor: '${ink}', fill: 1, fillActive: 1 })`;

/* A card's name as a Strudel label: Øverste stemme becomes øverste_stemme, which Strudel
   reads like $:, so bas: note(…) plays and _bas: is muted. A name that starts with a digit
   gets an o in front, and a name used twice gets a number after. */
export function labelsOf(oscillators: OscillatorSettings[]): Map<number, string> {
  const used = new Map<string, number>();
  const labels = new Map<number, string>();
  for (const o of oscillators) {
    if (!o.name) {
      labels.set(o.id, '$');
      continue;
    }
    let label = o.name
      .trim()
      .toLowerCase()
      .replace(/[^\p{L}\p{N}_]+/gu, '_')
      .replace(/^_+|_+$/g, '');
    if (!label) label = 'o';
    if (/^\p{N}/u.test(label)) label = `o${label}`;
    const n = (used.get(label) ?? 0) + 1;
    used.set(label, n);
    labels.set(o.id, n > 1 ? `${label}${n}` : label);
  }
  return labels;
}

/* The code on screen, line by line */
export function programLines(oscillators: OscillatorSettings[], tempo: Tempo): CodeLine[] {
  /* One oscillator that plays is plain note(…); several, a muted one or a named one get
     a label, $: or its name, and a muted one has _ in front */
  const labelled = oscillators.length > 1 || oscillators.some((o) => o.muted || o.name);
  const labels = labelsOf(oscillators);
  const head: CodeLine[] = [
    { key: 'tempo', lead: '', method: 'setcpm', arg: tempoArg(tempo) },
    { key: 'tempo:gap', lead: '', method: '', arg: '' }
  ];
  return head.concat(
    oscillators.flatMap((o, i) => {
      const lines: CodeLine[] = calls(o).map((c, j) => ({
        key: `${o.id}:${c.key}`,
        lead: j === 0 ? (labelled ? `${o.muted ? '_' : ''}${labels.get(o.id)}: ` : '') : '  .',
        method: c.method,
        arg: c.arg
      }));
      /* The inline views from the Strudel REPL, so the code shows the same on strudel.cc */
      for (const k of viewKeys) {
        if (o.views[k]) lines.push({ key: `${o.id}:${k}`, lead: '  .', method: `_${k}`, arg: '' });
      }
      if (i < oscillators.length - 1) lines.push({ key: `${o.id}:gap`, lead: '', method: '', arg: '' });
      return lines;
    })
  );
}

/* One oscillator as it runs: its sound, its own analyser, and its own views */
function voice(o: OscillatorSettings) {
  const id = analyserId(o);
  const views = [
    o.views.spectrum
      ? `.spectrum({ id: ${id}, ctx: ${canvas('spectrum', o.id)}, color: '${note}', thickness: 2 })`
      : `.analyze(${id})`,
    o.views.pianoroll ? pianoroll(pianorollId(o), canvas('pianoroll', o.id), o.bars) : ''
  ].filter(Boolean);
  return [chain(o), ...views.map((v) => `  ${v}`)].join('\n');
}

/* What actually runs */
export function programCode(oscillators: OscillatorSettings[], tempo: Tempo): string {
  const playing = oscillators.filter((o) => !o.muted);
  if (playing.length === 0) return `${tempoLine(tempo)}\nsilence`;
  const indent = (text: string) => text.replace(/^/gm, '  ');
  const body =
    playing.length === 1 ? voice(playing[0]!) : `stack(\n${playing.map((o) => indent(voice(o))).join(',\n')}\n)`;
  const bars = Math.max(...playing.map((o) => o.bars));
  return [tempoLine(tempo), body, `  ${pianoroll(MIX_PIANOROLL_ID, canvas('pianoroll', 'mix'), bars)}`].join('\n');
}

/* The drawing loops this program runs; any other loop is ended when it starts */
export function drawIds(oscillators: OscillatorSettings[]): number[] {
  return [
    MIX_PIANOROLL_ID,
    ...oscillators
      .filter((o) => !o.muted)
      .flatMap((o) => [o.views.spectrum && analyserId(o), o.views.pianoroll && pianorollId(o)])
      .filter((id): id is number => id !== false)
  ];
}
