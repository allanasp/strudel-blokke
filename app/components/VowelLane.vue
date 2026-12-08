<script setup lang="ts">
  /* A vowel for each bar, so the sound says a, e, i, o, u in turn: .vowel("<a e i o>") */
  import { vowelNames, type Vowel } from '~/utils/oscillator';

  const props = defineProps<{ vowels: Vowel[]; bars: number }>();
  const on = defineModel<boolean>('on', { required: true });

  const { playing, currentStep } = useStrudel();

  /* The bar that sounds now, so its vowel can be lit */
  const nowBar = ref(-1);
  let frame = 0;
  function follow() {
    nowBar.value = currentStep(1, props.bars).bar;
    frame = requestAnimationFrame(follow);
  }
  onMounted(() => (frame = requestAnimationFrame(follow)));
  onBeforeUnmount(() => cancelAnimationFrame(frame));
</script>

<template>
  <fieldset class="lane">
    <legend class="lane__title">Vokal</legend>
    <label class="lane__toggle">
      <input v-model="on" type="checkbox" class="lane__check" />
      <span class="lane__switch">{{ on ? 'Til' : 'Fra' }}</span>
    </label>

    <div :class="['lane__rows', { 'lane__rows--off': !on }]">
      <div v-for="b in props.bars" :key="b" class="lane__row" role="radiogroup" :aria-label="`Vokal i takt ${b}`">
        <span :class="['lane__num', { 'lane__num--now': on && playing && nowBar === b - 1 }]">{{ b }}</span>
        <button
          v-for="v in vowelNames"
          :key="v"
          type="button"
          role="radio"
          class="lane__vowel"
          :aria-checked="props.vowels[b - 1] === v"
          :disabled="!on"
          @click="props.vowels[b - 1] = v"
        >
          {{ v }}
        </button>
      </div>
    </div>
  </fieldset>
</template>

<style scoped>
  .lane {
    display: grid;
    grid-template-columns: 1fr auto;
    align-items: center;
    gap: 12px;
    margin: 0;
    padding: 0;
    border: 0;
    min-width: 0;
  }

  .lane__title {
    float: left;
    padding: 0;
    font-family: var(--font-display);
    font-size: 22px;
    letter-spacing: 0.02em;
    color: var(--ink-2);
  }

  .lane__toggle {
    justify-self: end;
    cursor: pointer;
  }

  .lane__check {
    position: absolute;
    opacity: 0;
    pointer-events: none;
  }

  .lane__switch {
    display: inline-flex;
    align-items: center;
    min-height: 36px;
    padding: 0 14px;
    border: 1px solid rgb(242 237 224 / 0.16);
    border-radius: 999px;
    color: var(--ink-2);
    font-size: 15px;
  }

  .lane__check:checked + .lane__switch {
    background: var(--ink);
    border-color: var(--ink);
    color: var(--bg);
  }

  .lane__check:focus-visible + .lane__switch,
  .lane__vowel:focus-visible {
    outline: 2px solid var(--note);
    outline-offset: 2px;
  }

  .lane__rows {
    grid-column: 1 / -1;
    display: grid;
    gap: 6px;
  }

  .lane__rows--off {
    opacity: 0.4;
  }

  .lane__row {
    display: grid;
    grid-template-columns: 20px repeat(5, minmax(0, 1fr));
    align-items: center;
    gap: 6px;
  }

  .lane__num {
    color: var(--ink-3);
    font-size: 13px;
    text-align: center;
    font-variant-numeric: tabular-nums;
  }

  .lane__num--now {
    color: var(--note);
  }

  .lane__vowel {
    min-height: 34px;
    border: 1px solid rgb(242 237 224 / 0.16);
    border-radius: 8px;
    background: rgb(242 237 224 / 0.04);
    color: var(--ink-2);
    font: inherit;
    font-size: 15px;
    cursor: pointer;
  }

  .lane__vowel:disabled {
    cursor: default;
  }

  .lane__vowel[aria-checked='true'] {
    background: var(--ink);
    border-color: var(--ink);
    color: var(--bg);
  }
</style>
