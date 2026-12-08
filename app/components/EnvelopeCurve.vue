<script setup lang="ts">
  /* A drawing of the envelope: rise, fall to the held level, hold, fade out */
  const props = defineProps<{ attack: number; decay: number; sustain: number; release: number }>();

  const W = 320;
  const H = 96;
  const HOLD = 0.4;

  const path = computed(() => {
    const total = props.attack + props.decay + HOLD + props.release || 1;
    const x = (t: number) => (t / total) * W;
    const top = 6;
    const y = (level: number) => H - 4 - level * (H - 4 - top);
    const a = x(props.attack);
    const d = a + x(props.decay);
    const s = d + x(HOLD);
    return `M0 ${y(0)} L${a} ${y(1)} L${d} ${y(props.sustain)} L${s} ${y(props.sustain)} L${W} ${y(0)}`;
  });
</script>

<template>
  <svg class="env" :viewBox="`0 0 ${W} ${H}`" preserveAspectRatio="none" aria-hidden="true">
    <path :d="path" class="env__line" />
  </svg>
</template>

<style scoped>
  .env {
    width: 100%;
    height: 96px;
    border-bottom: 1px solid rgb(242 237 224 / 0.12);
  }

  .env__line {
    fill: none;
    stroke: var(--note);
    stroke-width: 2;
    stroke-linejoin: round;
    vector-effect: non-scaling-stroke;
  }
</style>
