<script setup lang="ts">
  /* A labelled slider. With log, the slider moves in octaves rather than hertz. */
  const props = withDefaults(
    defineProps<{ label: string; min: number; max: number; step?: number; unit?: string; log?: boolean; digits?: number }>(),
    { step: 0.01, unit: '', log: false, digits: 2 }
  );
  const model = defineModel<number>({ required: true });

  const STEPS = 1000;
  const sliderValue = computed({
    get: () =>
      props.log
        ? (Math.log(model.value / props.min) / Math.log(props.max / props.min)) * STEPS
        : model.value,
    set: (v: number) => {
      model.value = props.log ? props.min * Math.pow(props.max / props.min, v / STEPS) : v;
    }
  });

  const shown = computed(() => `${Number(model.value.toFixed(props.digits))}${props.unit ? ' ' + props.unit : ''}`);
  const id = useId();
</script>

<template>
  <div class="range">
    <label class="range__label" :for="id">{{ props.label }}</label>
    <output class="range__value" :for="id">{{ shown }}</output>
    <input
      :id="id"
      v-model.number="sliderValue"
      class="range__input"
      type="range"
      :min="props.log ? 0 : props.min"
      :max="props.log ? STEPS : props.max"
      :step="props.log ? 1 : props.step"
    />
  </div>
</template>

<style scoped>
  .range {
    display: grid;
    grid-template-columns: 1fr auto;
    gap: 4px 12px;
    font-size: 15px;
  }

  .range__label {
    color: var(--ink-2);
  }

  .range__value {
    color: var(--ink);
    font-variant-numeric: tabular-nums;
  }

  .range__input {
    grid-column: 1 / -1;
    width: 100%;
    accent-color: var(--note);
  }

  .range__input:focus-visible {
    outline: 2px solid var(--note);
    outline-offset: 3px;
  }
</style>
