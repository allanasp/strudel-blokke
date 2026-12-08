<script setup lang="ts">
  /* A knob that turns: drag up or down, scroll, or use the arrow keys. It goes from 0 to 1
     over three quarters of a turn, with the scale 0 to 10 around it like on the machine. */
  const props = withDefaults(
    defineProps<{
      label: string;
      /* What a screen reader says, like "Level for stortromme" */
      name?: string;
      cap?: 'orange' | 'white' | 'black';
      size?: number;
      /* The value as text, for the screen reader and the tooltip */
      valueText?: (v: number) => string;
    }>(),
    { name: '', cap: 'white', size: 44, valueText: undefined }
  );
  const value = defineModel<number>({ required: true });

  const clamp = (v: number) => Math.max(0, Math.min(1, v));
  const set = (v: number) => (value.value = Number(clamp(v).toFixed(3)));
  const text = computed(() => (props.valueText ? props.valueText(value.value) : (value.value * 10).toFixed(1)));

  /* -135° at 0, 135° at 1 */
  const angle = computed(() => -135 + value.value * 270);
  const ticks = Array.from({ length: 11 }, (_, i) => -135 + i * 27);

  let start: { y: number; v: number } | null = null;
  function down(e: PointerEvent) {
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    (e.currentTarget as HTMLElement).focus();
    start = { y: e.clientY, v: value.value };
  }
  function move(e: PointerEvent) {
    /* 160 pixels up is the whole way round; hold Shift to turn finely */
    if (start) set(start.v + ((start.y - e.clientY) / 160) * (e.shiftKey ? 0.2 : 1));
  }
  function up() {
    start = null;
  }
  function wheel(e: WheelEvent) {
    set(value.value - Math.sign(e.deltaY) * 0.025);
  }
  function key(e: KeyboardEvent) {
    const step = e.shiftKey ? 0.1 : 0.025;
    const moves: Record<string, number> = {
      ArrowUp: step,
      ArrowRight: step,
      ArrowDown: -step,
      ArrowLeft: -step,
      PageUp: 0.1,
      PageDown: -0.1
    };
    if (e.key in moves) set(value.value + moves[e.key]!);
    else if (e.key === 'Home') set(0);
    else if (e.key === 'End') set(1);
    else return;
    e.preventDefault();
  }
</script>

<template>
  <div class="knob" :style="{ '--size': `${props.size}px` }">
    <span class="knob__label">{{ props.label }}</span>
    <div
      class="knob__dial"
      role="slider"
      tabindex="0"
      :aria-label="props.name || props.label"
      aria-valuemin="0"
      aria-valuemax="10"
      :aria-valuenow="Number((value * 10).toFixed(1))"
      :aria-valuetext="text"
      :title="`${props.name || props.label}: ${text}`"
      @pointerdown="down"
      @pointermove="move"
      @pointerup="up"
      @pointercancel="up"
      @wheel.prevent="wheel"
      @keydown="key"
    >
      <svg viewBox="-50 -50 100 100" aria-hidden="true">
        <line v-for="t in ticks" :key="t" class="knob__tick" x1="0" y1="-46" x2="0" y2="-40" :transform="`rotate(${t})`" />
        <circle class="knob__skirt" r="34" />
        <circle :class="['knob__cap', `knob__cap--${props.cap}`]" r="26" />
        <g :transform="`rotate(${angle})`">
          <line class="knob__pointer" x1="0" y1="-36" x2="0" y2="-14" />
        </g>
      </svg>
    </div>
  </div>
</template>

<style scoped>
  .knob {
    display: grid;
    justify-items: center;
    gap: 4px;
  }

  .knob__label {
    font-size: 11px;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: #d8d2c0;
    line-height: 1;
  }

  .knob__dial {
    width: var(--size);
    height: var(--size);
    border-radius: 50%;
    cursor: ns-resize;
    touch-action: none;
  }

  .knob__dial:focus-visible {
    outline: 2px solid var(--note);
    outline-offset: 2px;
  }

  .knob__dial svg {
    width: 100%;
    height: 100%;
    overflow: visible;
  }

  .knob__tick {
    stroke: #8a8577;
    stroke-width: 2.5;
    stroke-linecap: round;
  }

  .knob__skirt {
    fill: #111;
    stroke: #3a3833;
    stroke-width: 2;
  }

  .knob__cap--orange {
    fill: #f0561f;
  }

  .knob__cap--white {
    fill: #ece7da;
  }

  .knob__cap--black {
    fill: #2a2926;
    stroke: #4a4741;
    stroke-width: 2;
  }

  .knob__pointer {
    stroke: #111;
    stroke-width: 6;
    stroke-linecap: round;
  }

  .knob__cap--black + g .knob__pointer {
    stroke: #f0561f;
  }
</style>
