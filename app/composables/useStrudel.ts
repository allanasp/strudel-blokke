/* One Strudel engine for the page. It is loaded on the first press of play,
   because browsers only allow sound after a click, and Strudel needs window. */
import { ANALYSER_ID, PIANOROLL_ID } from '~/utils/oscillator';

type StrudelModule = typeof import('@strudel/web');
type Views = { spectrum: boolean; pianoroll: boolean };

const playing = ref(false);
const error = ref('');
let strudel: StrudelModule | null = null;
let ready: Promise<unknown> | null = null;

async function load() {
  if (!strudel) {
    /* Made inside the click, so the browser lets it play */
    const context = new AudioContext();
    strudel = await import('@strudel/web');
    /* Strudel 1.4.0 closes the context it finds when it sets one up,
       even when that is the same context, so it gets a fresh one here */
    ready = strudel.initStrudel({ audioContext: context }).then(async () => {
      await context.resume();
      /* Its own start-up waits for the next click, so start the effects now */
      await strudel!.initAudio();
    });
  }
  await ready;
  return strudel;
}

/* A drawing loop runs until another loop takes its id, so an empty one ends it */
function endDrawing(ids: number[]) {
  const silence = (strudel as unknown as { silence?: { draw?: (fn: () => void, o: { id: number }) => void } })
    ?.silence;
  ids.forEach((id) => silence?.draw?.(() => {}, { id }));
}

async function run(code: string, views: Views) {
  try {
    const s = await load();
    endDrawing([!views.spectrum && ANALYSER_ID, !views.pianoroll && PIANOROLL_ID].filter((id) => id !== false));
    await s.evaluate(code);
    error.value = '';
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e);
  }
}

export function useStrudel() {
  async function play(code: string, views: Views) {
    playing.value = true;
    await run(code, views);
  }

  function stop() {
    playing.value = false;
    strudel?.hush();
    endDrawing([ANALYSER_ID, PIANOROLL_ID]);
  }

  /* While it plays, every change is played at once */
  async function update(code: string, views: Views) {
    if (playing.value) await run(code, views);
  }

  /* The live signal, drawn with Strudel's own scope on the block's canvas */
  function drawScope(ctx: CanvasRenderingContext2D, color: string) {
    if (!strudel) return false;
    const analyser = (strudel.analysers as Record<number, AnalyserNode | undefined>)[ANALYSER_ID];
    if (!analyser) return false;
    strudel.drawTimeScope(analyser, {
      ctx,
      color,
      thickness: 2 * devicePixelRatio,
      scale: 1,
      pos: 0.5,
      id: ANALYSER_ID
    });
    return true;
  }

  /* Play one note right away, with the block's sound, when a piano key is pressed */
  async function preview(midi: number, sound: Record<string, string | number>) {
    try {
      const s = await load();
      const ctx = s.getAudioContext();
      await s.superdough({ ...sound, note: midi }, ctx.currentTime + 0.01, 0.25);
    } catch {
      /* A note that cannot play is not worth an error on screen */
    }
  }

  /* Which bar and step are sounding now; -1 when stopped. One bar is one cycle. */
  function currentStep(count: number, bars: number) {
    const none = { bar: -1, step: -1 };
    if (!playing.value || !strudel) return none;
    const t = (strudel as unknown as { getTime?: () => number }).getTime?.();
    if (typeof t !== 'number' || t < 0) return none;
    return { bar: Math.floor(t) % bars, step: Math.floor((t % 1) * count) % count };
  }

  return { playing: readonly(playing), error: readonly(error), play, stop, update, drawScope, preview, currentStep };
}
