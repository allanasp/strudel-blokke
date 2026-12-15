/* One Strudel engine for the page. It is loaded on the first press of play,
   because browsers only allow sound after a click, and Strudel needs window. */
import { DRUM_SAMPLES } from '~/utils/drums';

type StrudelModule = typeof import('@strudel/web');

/* The parts of Strudel the recorder and the MIDI export use, which it has no types for */
interface Fractionish {
  valueOf(): number;
}
interface Hap {
  whole?: { begin: Fractionish; end: Fractionish };
  value: Record<string, unknown>;
  hasOnset(): boolean;
}
interface PatternLike {
  queryArc(begin: number, end: number): Hap[];
}
interface Engine {
  getAudioContext(): AudioContext;
  getSuperdoughAudioController(): { output: { destinationGain: GainNode | null } };
  transpiler(code: string, options: Record<string, boolean>): { output: string };
  noteToMidi(note: string): number;
}

/* A note as the pattern plays it: when, in cycles, which key, and how loud */
export interface QueriedNote {
  begin: number;
  end: number;
  key: number | null;
  s: string | null;
  gain: number;
  velocity: number;
  clip: number;
}

const playing = ref(false);
const error = ref('');
let strudel: StrudelModule | null = null;
/* Set up once, even when play and a drum pad both ask for it at the same moment;
   a second setup would close the first one's audio */
let ready: Promise<StrudelModule> | null = null;
/* The drawing loops the running code started */
let drawing: number[] = [];
/* Your own samples, as a sample map, and the one Strudel was last given */
let sampleMap: Record<string, Record<string, string[]>> = {};
let given = '{}';

/* Strudel learns new or changed samples before it plays them */
async function giveSamples(s: StrudelModule) {
  const now = JSON.stringify(sampleMap);
  if (now === given) return;
  given = now;
  if (Object.keys(sampleMap).length) await s.samples(sampleMap);
}

function load(): Promise<StrudelModule> {
  if (!ready) {
    /* Made inside the click, so the browser lets it play */
    const context = new AudioContext();
    ready = import('@strudel/web').then(async (s) => {
      /* Strudel 1.4.0 closes the context it finds when it sets one up,
         even when that is the same context, so it gets a fresh one here */
      await s.initStrudel({
        audioContext: context,
        /* The drum machines, as strudel.cc has them; without them the synths still play */
        prebake: () => s.samples(DRUM_SAMPLES).catch(() => undefined)
      });
      await context.resume();
      /* Its own start-up waits for the next click, so start the effects now */
      await s.initAudio();
      strudel = s;
      return s;
    });
  }
  return ready;
}

/* A drawing loop runs until another loop takes its id, so an empty one ends it */
function endDrawing(ids: number[]) {
  const silence = (strudel as unknown as { silence?: { draw?: (fn: () => void, o: { id: number }) => void } })
    ?.silence;
  ids.forEach((id) => silence?.draw?.(() => {}, { id }));
}

async function run(code: string, ids: number[]) {
  try {
    const s = await load();
    /* A view that was turned off, or an oscillator taken away, stops drawing */
    endDrawing(drawing.filter((id) => !ids.includes(id)));
    drawing = ids;
    await giveSamples(s);
    await s.evaluate(code);
    error.value = '';
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e);
  }
}

export function useStrudel() {
  async function play(code: string, ids: number[]) {
    playing.value = true;
    await run(code, ids);
  }

  function stop() {
    playing.value = false;
    strudel?.hush();
    endDrawing(drawing);
    drawing = [];
  }

  /* The samples of your own Strudel can play, by name */
  function setSamples(map: Record<string, Record<string, string[]>>) {
    sampleMap = map;
  }

  /* While it plays, every change is played at once */
  async function update(code: string, ids: number[]) {
    if (playing.value) await run(code, ids);
  }

  /* The live signal of these analysers, added together; null before any of them has sound */
  const buffers = new Map<number, Float32Array<ArrayBuffer>>();
  function wave(ids: number[]): Float32Array | null {
    if (!strudel || !playing.value) return null;
    const analysers = strudel.analysers as Record<number, AnalyserNode | undefined>;
    let sum: Float32Array | null = null;
    for (const id of ids) {
      const a = analysers[id];
      if (!a) continue;
      let buf = buffers.get(id);
      if (buf?.length !== a.fftSize) buffers.set(id, (buf = new Float32Array(a.fftSize)));
      a.getFloatTimeDomainData(buf);
      if (!sum) sum = Float32Array.from(buf);
      else for (let i = 0; i < Math.min(sum.length, buf.length); i++) sum[i]! += buf[i]!;
    }
    return sum;
  }

  /* Play one note right away, with the block's sound, when a piano key is pressed */
  async function preview(midi: number, sound: Record<string, string | number>) {
    try {
      const s = await load();
      await giveSamples(s);
      const ctx = s.getAudioContext();
      await s.superdough({ ...sound, note: midi }, ctx.currentTime + 0.01, 0.25);
    } catch {
      /* A note that cannot play is not worth an error on screen */
    }
  }

  /* Play one drum right away, when its pad is switched on. At gain 0 it only fetches the
     sample, so the loop has it ready from the first beat. */
  async function hit(s: string, bank: string, gain: number, n = 0) {
    try {
      const st = await load();
      const ctx = st.getAudioContext();
      await st.superdough({ s, bank, gain, n }, ctx.currentTime + 0.01, 0.2);
    } catch {
      /* A drum that cannot play is not worth an error on screen */
    }
  }

  /* The node everything Strudel plays goes through on its way to the speakers, effects
     and all, for the recorder to listen to */
  async function master(): Promise<{ ctx: AudioContext; node: AudioNode }> {
    const s = (await load()) as unknown as Engine;
    const node = s.getSuperdoughAudioController().output.destinationGain;
    if (!node) throw new Error('No audio output');
    return { ctx: s.getAudioContext(), node };
  }

  /* One track's code as Strudel reads it, asked for its notes from cycle 0 to the given
     cycle, without playing it: what comes back is what would sound, mini-notation and all.
     The code is read the way the REPL reads it, but on its own, so it does not touch what
     is playing. */
  async function query(code: string, cycles: number): Promise<QueriedNote[]> {
    const s = (await load()) as unknown as Engine;
    await giveSamples(s as unknown as StrudelModule);
    const { output } = s.transpiler(code, { emitMiniLocations: false, emitWidgets: false, addReturn: true, wrapAsync: false });
    const pattern = (await Function(`"use strict";return (async () => {${output}})()`)()) as PatternLike;
    return pattern
      .queryArc(0, cycles)
      .filter((h) => h.hasOnset() && h.whole)
      .map((h) => {
        const v = h.value;
        const note = v.note ?? v.n;
        return {
          begin: Number(h.whole!.begin),
          end: Number(h.whole!.end),
          key: typeof note === 'number' ? note : typeof note === 'string' ? s.noteToMidi(note) : null,
          s: typeof v.s === 'string' ? v.s : null,
          gain: typeof v.gain === 'number' ? v.gain : 1,
          velocity: typeof v.velocity === 'number' ? v.velocity : 1,
          clip: typeof v.clip === 'number' ? v.clip : typeof v.legato === 'number' ? v.legato : 1
        };
      });
  }

  /* Which bar and step are sounding now; -1 when stopped. One bar is one cycle. */
  function currentStep(count: number, bars: number) {
    const none = { bar: -1, step: -1 };
    if (!playing.value || !strudel) return none;
    const t = (strudel as unknown as { getTime?: () => number }).getTime?.();
    if (typeof t !== 'number' || t < 0) return none;
    return { bar: Math.floor(t) % bars, step: Math.floor((t % 1) * count) % count };
  }

  return {
    playing: readonly(playing),
    error: readonly(error),
    play,
    stop,
    update,
    wave,
    preview,
    hit,
    currentStep,
    setSamples,
    master,
    query
  };
}
