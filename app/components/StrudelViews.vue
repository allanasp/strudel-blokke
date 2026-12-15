<script setup lang="ts">
  /* Strudel's views of the sound: the scope (the wave as it plays), the spectrum
     (which frequencies sound, scrolling) and the pianoroll (the notes over time).
     Strudel draws the spectrum and the pianoroll on the canvases here; the scope is drawn
     here from the analysers, so the mixed one can add the oscillators' waves together. */
  import { registerCanvas, unregisterCanvas } from '~/utils/canvases';
  import type { Waveform } from '~/utils/oscillator';
  import { canvasKey } from '~/utils/program';

  const props = defineProps<{
    /* Whose views these are: one oscillator's, or all of them together */
    owner: number | 'mix';
    analysers: number[];
    scope: boolean;
    spectrum: boolean;
    pianoroll: boolean;
    playing: boolean;
    waveform: Waveform;
    small?: boolean;
    /* Across the whole page: the pianoroll gets two thirds, so the whole pattern shows */
    wide?: boolean;
  }>();

  const { wave } = useStrudel();
  const { t } = useLang();

  const scopeCanvas = ref<HTMLCanvasElement>();
  const spectrumCanvas = ref<HTMLCanvasElement>();
  const pianorollCanvas = ref<HTMLCanvasElement>();

  const INK_3 = '#9a9486';
  const NOTE = '#6b99ff';

  /* Sharp on any screen: the canvas has as many pixels as the screen shows */
  function fit(canvas?: HTMLCanvasElement) {
    if (!canvas || !canvas.clientWidth) return;
    const w = Math.round(canvas.clientWidth * devicePixelRatio);
    const h = Math.round(canvas.clientHeight * devicePixelRatio);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
  }

  function clear(canvas?: HTMLCanvasElement) {
    canvas?.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height);
  }

  /* A line through the canvas, one value from -1 to 1 for each x */
  function stroke(canvas: HTMLCanvasElement, color: string, at: (x: number) => number) {
    const ctx = canvas.getContext('2d')!;
    const { width: w, height: h } = canvas;
    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2 * devicePixelRatio;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    for (let x = 0; x <= w; x++) {
      const y = h / 2 - Math.max(-1, Math.min(1, at(x))) * h * 0.4;
      x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  /* When nothing plays, the scope shows two periods of the chosen wave */
  function drawIdleWave(canvas: HTMLCanvasElement) {
    stroke(canvas, INK_3, (x) => {
      const phase = ((x / canvas.width) * 2) % 1;
      if (props.waveform === 'sine') return 0.8 * Math.sin(phase * Math.PI * 2);
      if (props.waveform === 'square') return phase < 0.5 ? 0.8 : -0.8;
      if (props.waveform === 'sawtooth') return 0.8 * (1 - phase * 2);
      return 0.8 * (1 - 4 * Math.abs(phase - 0.5));
    });
  }

  /* The live wave, started where it crosses zero going up, so it stands still */
  function drawWave(canvas: HTMLCanvasElement, data: Float32Array) {
    const half = data.length >> 1;
    let start = 0;
    for (let i = 1; i < half; i++) {
      if (data[i - 1]! < 0 && data[i]! >= 0) {
        start = i;
        break;
      }
    }
    stroke(canvas, NOTE, (x) => data[start + Math.floor((x / canvas.width) * half)]! * 1.2);
  }

  let frame = 0;
  function loop() {
    const canvas = scopeCanvas.value;
    if (canvas && props.scope && canvas.clientWidth) {
      fit(canvas);
      const data = props.playing ? wave(props.analysers) : null;
      if (data) drawWave(canvas, data);
      else drawIdleWave(canvas);
    }
    frame = requestAnimationFrame(loop);
  }

  const keys = { spectrum: canvasKey('spectrum', props.owner), pianoroll: canvasKey('pianoroll', props.owner) };
  let resize: ResizeObserver | undefined;

  onMounted(() => {
    /* The running Strudel code finds these canvases by their keys */
    registerCanvas(keys.spectrum, spectrumCanvas.value!);
    registerCanvas(keys.pianoroll, pianorollCanvas.value!);
    resize = new ResizeObserver(() => [spectrumCanvas.value, pianorollCanvas.value].forEach(fit));
    [spectrumCanvas.value, pianorollCanvas.value].forEach((c) => c && resize!.observe(c));
    frame = requestAnimationFrame(loop);
  });

  onBeforeUnmount(() => {
    cancelAnimationFrame(frame);
    resize?.disconnect();
    unregisterCanvas(keys.spectrum, spectrumCanvas.value!);
    unregisterCanvas(keys.pianoroll, pianorollCanvas.value!);
  });

  /* A view that is turned off, or a stop, leaves an empty canvas */
  watch(
    () => [props.playing, props.spectrum, props.pianoroll] as const,
    async () => {
      await nextTick();
      fit(spectrumCanvas.value);
      fit(pianorollCanvas.value);
      if (!props.playing || !props.spectrum) clear(spectrumCanvas.value);
      if (!props.playing || !props.pianoroll) clear(pianorollCanvas.value);
    }
  );

  const anyView = computed(() => props.scope || props.spectrum || props.pianoroll);
</script>

<template>
  <div v-show="anyView" :class="['views', { 'views--small': small, 'views--wide': wide }]">
    <figure v-show="props.scope" class="view">
      <figcaption class="view__label">Scope</figcaption>
      <canvas ref="scopeCanvas" class="view__canvas" :aria-label="t('Bølgen, som den lyder lige nu', 'The wave, as it sounds right now')" role="img" />
    </figure>
    <figure v-show="props.spectrum" class="view">
      <figcaption class="view__label">{{ t('Spektrum', 'Spectrum') }}</figcaption>
      <canvas ref="spectrumCanvas" class="view__canvas" :aria-label="t('Frekvenserne i lyden over tid', 'The frequencies in the sound over time')" role="img" />
    </figure>
    <figure v-show="props.pianoroll" class="view">
      <figcaption class="view__label">Pianoroll</figcaption>
      <canvas ref="pianorollCanvas" class="view__canvas" :aria-label="t('Tonerne over tid', 'The notes over time')" role="img" />
    </figure>
  </div>
</template>

<style scoped>
  .views {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
    gap: 8px;
  }

  .view {
    position: relative;
    margin: 0;
  }

  .view__label {
    position: absolute;
    top: 6px;
    left: 10px;
    font-size: 12px;
    color: var(--ink-3);
    pointer-events: none;
  }

  .view__canvas {
    display: block;
    width: 100%;
    height: 96px;
    border: 1px solid rgb(242 237 224 / 0.12);
    border-radius: 10px;
    background: rgb(242 237 224 / 0.03);
  }

  .views--small .view__canvas {
    height: 56px;
  }

  .views--wide {
    grid-template-columns: minmax(0, 1fr) minmax(0, 2fr);
    gap: 16px;
  }

  .views--wide .view__canvas {
    height: 180px;
  }

  @media (max-width: 1180px) {
    .views--wide .view__canvas {
      height: 140px;
    }
  }

  @media (max-width: 820px) {
    .view__canvas {
      height: 64px;
    }

    /* On a phone the two lie under each other, and stay low */
    .views--wide {
      grid-template-columns: minmax(0, 1fr);
      gap: 8px;
    }

    .views--wide .view__canvas {
      height: 72px;
    }
  }
</style>
