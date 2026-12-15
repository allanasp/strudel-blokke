/* The whole program: the tempo, every oscillator, and Strudel's views of them.

   The tempo comes first, setcpm(bpm/beats): one cycle is one bar, and a bar has as many
   beats as the song counts, four in 4/4, three in 3/4 or 9/8.
   On screen each oscillator is its own pattern, $: note(…)…, the way the Strudel workshop
   plays several things at once; a muted one is _$:. Its views are written after it, as
   ._scope(), ._spectrum() and ._pianoroll(), like in the Strudel REPL. What runs is the same
   patterns in a stack(), each drawing its views on its own card's canvases, and the whole
   stack drawn once more, all together, beside the code. */
import { calls, chain, viewKeys, type CodeLine, type OscillatorSettings, type Routing } from './oscillator';
import { needsOrbit } from './effects';
import { filterFnCode, filterFnLines, type FilterFnSettings } from './filterfn';
import type { UserSample } from './samples';
import { DRUM_LABEL, DUCK_ORBIT, KICK_LABEL, drumVoices, voiceChain, type DrumSettings } from './drums';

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
/* The drums have one analyser, for their scope and the mixed one */
export const DRUM_ANALYSER_ID = 9;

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

const pianoroll = (id: number, ctx: string, bars: number, tagged = true) =>
  /* The pianoroll only draws notes that carry its id as a tag */
  `${tagged ? `.tag(${id})` : ''}.pianoroll({ id: ${id}, ctx: ${ctx}, cycles: ${Math.max(2, bars)}, playhead: 0.5, active: '${note}', inactive: '${ink3}', playheadColor: '${ink}', fill: 1, fillActive: 1 })`;

/* A card's name as a Strudel label: Øverste stemme becomes øverste_stemme, which Strudel
   reads like $:, so bas: note(…) plays and _bas: is muted. A name that starts with a digit
   gets an o in front, and a name used twice gets a number after. */
export function labelsOf(oscillators: OscillatorSettings[], reserved: string[] = []): Map<number, string> {
  /* A label the drums already have counts as used */
  const used = new Map<string, number>(reserved.map((r) => [r, 1]));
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

/* The orbits, Strudel's mixer channels. The drums and a plain oscillator play on Strudel's
   own first one. One that pumps with the kick plays on orbit 2, which the kick pushes down.
   One with an echo or a reverb gets an orbit of its own from 3 up, since those effects
   belong to the orbit and would otherwise be shared; if it pumps too, the kick pushes
   that orbit down as well. */
export const FX_ORBIT = 3;
export function orbitsOf(oscillators: OscillatorSettings[]): Map<number, number | null> {
  let next = FX_ORBIT;
  return new Map(
    oscillators.map((o) => [o.id, needsOrbit(o.effects) ? next++ : o.sidechain ? DUCK_ORBIT : null])
  );
}

/* The orbits the kick pushes down: those of the oscillators that pump and play */
export function duckTargets(oscillators: OscillatorSettings[]): number[] {
  const orbits = orbitsOf(oscillators);
  const targets = oscillators.filter((o) => o.sidechain && !o.muted).map((o) => orbits.get(o.id) ?? DUCK_ORBIT);
  return [...new Set(targets)].sort((a, b) => a - b);
}

const routingOf = (oscillators: OscillatorSettings[], tempo: Tempo) => {
  const orbits = orbitsOf(oscillators);
  return (o: OscillatorSettings): Routing => ({ beats: tempo.beats, orbit: orbits.get(o.id) ?? null });
};

/* The code on screen, line by line */
export function programLines(
  oscillators: OscillatorSettings[],
  tempo: Tempo,
  drums: DrumSettings | null = null,
  sidechain = false,
  fns: FilterFnSettings[] = [],
  samples: UserSample[] = []
): CodeLine[] {
  /* One oscillator that plays is plain note(…); several, a muted one, a named one or one
     with drums get a label, $: or its name, and a muted one has _ in front */
  const labelled = oscillators.length > 1 || !!drums || oscillators.some((o) => o.muted || o.name);
  const labels = labelsOf(oscillators, drums ? [DRUM_LABEL, KICK_LABEL] : []);
  const routing = routingOf(oscillators, tempo);
  const head: CodeLine[] = [
    { key: 'tempo', lead: '', method: 'setcpm', arg: tempoArg(tempo) },
    { key: 'tempo:gap', lead: '', method: '', arg: '' },
    /* The filter functions are made before the oscillators that call them */
    ...fns.flatMap((fn) => [...filterFnLines(fn), { key: `fn${fn.id}:gap`, lead: '', method: '', arg: '' }])
  ];
  return head.concat(
    oscillators.flatMap((o, i) => {
      const lines: CodeLine[] = calls(o, fns, samples, routing(o)).map((c, j) => ({
        key: `${o.id}:${c.key}`,
        lead: j === 0 ? (labelled ? `${o.muted ? '_' : ''}${labels.get(o.id)}: ` : '') : '  .',
        method: c.method,
        arg: c.arg
      }));
      /* The inline views from the Strudel REPL, so the code shows the same on strudel.cc */
      for (const k of viewKeys) {
        if (o.views[k]) lines.push({ key: `${o.id}:${k}`, lead: '  .', method: `_${k}`, arg: '' });
      }
      if (i < oscillators.length - 1 || drums) lines.push({ key: `${o.id}:gap`, lead: '', method: '', arg: '' });
      return lines;
    }),
    drums ? drumLines(drums, sidechain ? duckTargets(oscillators) : []) : []
  );
}

/* Samples of your own are only in this browser, so two comment lines over the code say
   which it plays; on strudel.cc they must be loaded there first */
export function sampleNote(oscillators: OscillatorSettings[], samples: UserSample[], lang: 'da' | 'en'): CodeLine[] {
  const names = samples.filter((x) => oscillators.some((o) => o.sampleId === x.id)).map((x) => x.name);
  if (!names.length) return [];
  const list = names.join(', ');
  const line = (n: number, comment: string): CodeLine => ({ key: `samples:${n}`, lead: '', method: '', arg: '', comment });
  return lang === 'en'
    ? [
        line(1, `Samples of your own: ${list}. They are only in your browser;`),
        line(2, 'on strudel.cc, load them yourself under sounds.')
      ]
    : [
        line(1, `Egne samples: ${list}. De ligger kun i din browser;`),
        line(2, 'på strudel.cc skal du selv hente dem ind under sounds.')
      ];
}

/* The drums, trommer: s("bd*4, …").bank(…), and their scope like an oscillator's */
function drumLines(d: DrumSettings, duck: number[]): CodeLine[] {
  return drumVoices(d, duck).flatMap((v, i) => {
    const lines: CodeLine[] = v.calls.map((c, j) => ({
      ...c,
      lead: j === 0 ? `${d.muted ? '_' : ''}${v.label}: ` : '  .'
    }));
    if (i === 0 && d.scope) lines.push({ key: 'drums:scope', lead: '  .', method: '_scope', arg: '' });
    return i === 0 ? lines : [{ key: `${v.label}:gap`, lead: '', method: '', arg: '' }, ...lines];
  });
}

/* One oscillator as it runs: its sound, its own analyser, and its own views */
function voice(o: OscillatorSettings, fns: FilterFnSettings[], samples: UserSample[], routing: Routing) {
  const id = analyserId(o);
  const views = [
    o.views.spectrum
      ? `.spectrum({ id: ${id}, ctx: ${canvas('spectrum', o.id)}, color: '${note}', thickness: 2 })`
      : `.analyze(${id})`,
    o.views.pianoroll ? pianoroll(pianorollId(o), canvas('pianoroll', o.id), o.bars) : '',
    /* Only notes go in the mixed pianoroll; drums have no pitch to draw */
    `.tag(${MIX_PIANOROLL_ID})`
  ].filter(Boolean);
  return [chain(o, fns, samples, routing), ...views.map((v) => `  ${v}`)].join('\n');
}

/* What actually runs */
export function programCode(
  oscillators: OscillatorSettings[],
  tempo: Tempo,
  drums: DrumSettings | null = null,
  sidechain = false,
  fns: FilterFnSettings[] = [],
  samples: UserSample[] = []
): string {
  const playing = oscillators.filter((o) => !o.muted);
  const routing = routingOf(oscillators, tempo);
  const voices = playing.map((o) => voice(o, fns, samples, routing(o)));
  if (drums && !drums.muted) {
    for (const v of drumVoices(drums, sidechain ? duckTargets(oscillators) : [])) voices.push(`${voiceChain(v)}\n  .analyze(${DRUM_ANALYSER_ID})`);
  }
  const head = [tempoLine(tempo), ...fns.map(filterFnCode)];
  if (voices.length === 0) return [...head, 'silence'].join('\n');
  const indent = (text: string) => text.replace(/^/gm, '  ');
  const body = voices.length === 1 ? voices[0]! : `stack(\n${voices.map(indent).join(',\n')}\n)`;
  const bars = Math.max(1, ...playing.map((o) => o.bars));
  return [...head, body, `  ${pianoroll(MIX_PIANOROLL_ID, canvas('pianoroll', 'mix'), bars, false)}`].join('\n');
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
