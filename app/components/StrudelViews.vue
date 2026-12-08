<script setup lang="ts">
  /* Strudel's own views of the sound: the scope (the wave as it plays), the spectrum
     (which frequencies sound, scrolling) and the pianoroll (the notes over time).
     Strudel draws them itself; the block only hands it a canvas for each. */
  import type { Waveform } from '~/utils/oscillator';

  const props = defineProps<{
    scope: boolean;
    spectrum: boolean;
    pianoroll: boolean;
    playing: boolean;
    waveform: Waveform;
  }>();

  const { drawScope } = useStrudel();

  const scopeCanvas = ref<HTMLCanvasElement>();
  const spectrumCanvas = ref<HTMLCanvasElement>();
  const pianorollCanvas = ref<HTMLCanvasElement>();

  const INK_3 = '#9a9486';
  const NOTE = '#6b99ff';

  /* Sharp on any screen: the canvas has as many pixels as the screen shows */
  function fit(canvas?: HTMLCanvasElement) {
    if (!canvas) return;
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

  /* When nothing plays, the scope shows two periods of the chosen wave */
  function drawIdleWave(canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext('2d')!;
    const { width: w, height: h } = canvas;
    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = INK_3;
    ctx.lineWidth = 2 * devicePixelRatio;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    for (let x = 0; x <= w; x++) {
      const phase = ((x / w) * 2) % 1;
      const v =
        props.waveform === 'sine'
          ? Math.sin(phase * Math.PI * 2)
          : props.waveform === 'square'
            ? phase < 0.5
              ? 1
              : -1
            : props.waveform === 'sawtooth'
              ? 1 - phase * 2
              : 1 - 4 * Math.abs(phase - 0.5);
      const y = h / 2 - v * h * 0.32;
      x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  let frame = 0;
  function loop() {
    const canvas = scopeCanvas.value;
    if (canvas && props.scope) {
      fit(canvas);
      if (props.playing) {
        const ctx = canvas.getContext('2d')!;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        if (!drawScope(ctx, NOTE)) drawIdleWave(canvas);
      } else {
        drawIdleWave(canvas);
      }
    }
    frame = requestAnimationFrame(loop);
  }

  onMounted(() => {
    fit(spectrumCanvas.value);
    fit(pianorollCanvas.value);
    /* The running Strudel code finds the canvases here */
    (window as unknown as { __blokke: object }).__blokke = {
      get spectrum() {
        return spectrumCanvas.value?.getContext('2d', { willReadFrequently: true });
      },
      get pianoroll() {
        return pianorollCanvas.value?.getContext('2d');
      }
    };
    frame = requestAnimationFrame(loop);
  });

  onBeforeUnmount(() => cancelAnimationFrame(frame));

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
  <div v-if="anyView" class="views">
    <figure v-show="props.scope" class="view">
      <figcaption class="view__label">Scope</figcaption>
      <canvas ref="scopeCanvas" class="view__canvas" aria-label="Bølgen, som den lyder lige nu" role="img" />
    </figure>
    <figure v-show="props.spectrum" class="view">
      <figcaption class="view__label">Spektrum</figcaption>
      <canvas ref="spectrumCanvas" class="view__canvas" aria-label="Frekvenserne i lyden over tid" role="img" />
    </figure>
    <figure v-show="props.pianoroll" class="view">
      <figcaption class="view__label">Pianoroll</figcaption>
      <canvas ref="pianorollCanvas" class="view__canvas" aria-label="Tonerne over tid" role="img" />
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

  @media (max-width: 820px) {
    .view__canvas {
      height: 64px;
    }
  }
</style>
