<script setup lang="ts">
  /* Vowel is an extra setting: a button that shows what it is set to, and opens a box
     that explains it and has a vowel for each bar: .vowel("<a e i o>") */
  import { vowelNames, vowelsToMini, type Vowel } from '~/utils/oscillator';

  const props = defineProps<{ vowels: Vowel[]; bars: number }>();
  const on = defineModel<boolean>('on', { required: true });

  const { playing, currentStep } = useStrudel();
  const { t } = useLang();

  const dialog = ref<HTMLDialogElement>();
  const uid = useId();
  const open = () => dialog.value?.showModal();
  const close = () => dialog.value?.close();

  /* A click on the dimmed backdrop, outside the box, closes it */
  function onDialogClick(e: MouseEvent) {
    if (e.target === dialog.value) close();
  }

  const summary = computed(() => (on.value ? vowelsToMini(props.vowels, props.bars) : t('fra', 'off')));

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
  <div class="extra">
    <button type="button" :class="['chip', { 'chip--on': on }]" aria-haspopup="dialog" @click="open">
      <span class="chip__name">{{ t('Vokal', 'Vowel') }}</span>
      <span class="chip__value">{{ summary }}</span>
    </button>

    <dialog ref="dialog" class="box" :aria-labelledby="`${uid}-title`" @click="onDialogClick">
      <div class="box__inner">
        <header class="box__head">
          <h3 :id="`${uid}-title`" class="box__title">{{ t('Vokal', 'Vowel') }}</h3>
          <label class="lane__toggle">
            <input v-model="on" type="checkbox" class="lane__check" />
            <span class="lane__switch">{{ on ? t('Til', 'On') : t('Fra', 'Off') }}</span>
          </label>
        </header>

        <p class="box__text">
          {{
            t(
              'Vokal lægger et filter på lyden, der efterligner munden, når man siger a, e, i, o eller u. Så lyder synthen, som om den synger. Det virker bedst på lyde med mange overtoner, som savtak og firkant. På en sinus hører man næsten ingenting.',
              'Vowel puts a filter on the sound that mimics the mouth saying a, e, i, o or u. It makes the synth sound as if it is singing. It works best on sounds with lots of overtones, like sawtooth and square. On a sine you hear almost nothing.'
            )
          }}
        </p>
        <p class="box__text">
          {{ t('Du vælger en vokal for hver takt. I koden bliver det', 'You pick a vowel for each bar. In the code it becomes') }}
          <code>.vowel("&lt;a e i o&gt;")</code>{{
            t(': vinkelparenteserne tager én vokal pr. takt. Er alle takter ens, står der bare', ': the angle brackets take one vowel per bar. If all bars are the same, it just says')
          }}
          <code>.vowel("a")</code>.
        </p>

        <div :class="['lane__rows', { 'lane__rows--off': !on }]">
          <div v-for="b in props.bars" :key="b" class="lane__row" role="radiogroup" :aria-label="t(`Vokal i takt ${b}`, `Vowel in bar ${b}`)">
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

        <button type="button" class="box__done" @click="close">{{ t('Færdig', 'Done') }}</button>
      </div>
    </dialog>
  </div>
</template>

<style scoped>
  .extra {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }

  /* The button shows the setting's name and what it is set to */
  .chip {
    display: inline-flex;
    align-items: center;
    gap: 10px;
    min-height: 40px;
    padding: 0 16px;
    border: 1px dashed rgb(242 237 224 / 0.3);
    border-radius: 999px;
    background: transparent;
    color: var(--ink-2);
    font: inherit;
    font-size: 15px;
    cursor: pointer;
  }

  .chip:hover {
    color: var(--ink);
    border-color: var(--ink);
  }

  .chip--on {
    border-style: solid;
    border-color: var(--note);
    color: var(--ink);
  }

  .chip__value {
    color: var(--ink-3);
    font-family: ui-monospace, 'SF Mono', Menlo, monospace;
    font-size: 13px;
  }

  .chip--on .chip__value {
    color: var(--note);
  }

  .chip:focus-visible,
  .box__done:focus-visible {
    outline: 2px solid var(--note);
    outline-offset: 3px;
  }

  .box {
    width: min(480px, calc(100vw - 32px));
    padding: 0;
    border: 1px solid rgb(242 237 224 / 0.16);
    border-radius: 16px;
    background: var(--bg);
    color: var(--ink);
  }

  .box::backdrop {
    background: rgb(10 10 9 / 0.7);
    backdrop-filter: blur(4px);
  }

  .box__inner {
    display: grid;
    gap: 16px;
    padding: 24px;
  }

  .box__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
  }

  .box__title {
    font-family: var(--font-display);
    font-size: 36px;
    line-height: 1;
  }

  .box__text {
    margin: 0;
    color: var(--ink-2);
    font-size: 15px;
    line-height: 1.6;
  }

  .box__text code {
    color: var(--ink);
    font-family: ui-monospace, 'SF Mono', Menlo, monospace;
    font-size: 13px;
  }

  .box__done {
    justify-self: end;
    min-height: 40px;
    padding: 0 20px;
    border: 1px solid var(--ink);
    border-radius: 999px;
    background: var(--ink);
    color: var(--bg);
    font: inherit;
    font-size: 15px;
    cursor: pointer;
  }

  .lane__toggle {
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
