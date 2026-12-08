/* One Strudel engine for the page. It is loaded on the first press of play,
   because browsers only allow sound after a click, and Strudel needs window. */

type StrudelModule = typeof import('@strudel/web');

const playing = ref(false);
const error = ref('');
let strudel: StrudelModule | null = null;
let ready: Promise<unknown> | null = null;

async function load() {
  if (!strudel) {
    strudel = await import('@strudel/web');
    ready = strudel.initStrudel();
  }
  await ready;
  return strudel;
}

async function run(code: string) {
  try {
    const s = await load();
    await s.evaluate(code);
    error.value = '';
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e);
  }
}

export function useStrudel() {
  async function play(code: string) {
    playing.value = true;
    await run(code);
  }

  function stop() {
    playing.value = false;
    strudel?.hush();
  }

  /* While it plays, every change is played at once */
  async function update(code: string) {
    if (playing.value) await run(code);
  }

  return { playing: readonly(playing), error: readonly(error), play, stop, update };
}
