<script setup lang="ts">
  /* The rack: the oscillators, each a card that folds out, and beside them what they make
     together: play and stop, Strudel's views of the sound, and the code that plays. */
  import { newOscillator, type OscillatorSettings } from '~/utils/oscillator';
  import { MAX_BPM, MIN_BPM, programCode, programLines, viewKeys, type Views } from '~/utils/program';

  const MAX_OSCILLATORS = 4;

  let nextId = 1;
  const oscillators = reactive<OscillatorSettings[]>([newOscillator(nextId++, 0)]);
  const openCards = reactive<Record<number, boolean>>({ 1: true });
  /* The open card the computer keys play */
  const activeId = ref(1);

  const views = reactive<Views>({ scope: true, spectrum: false, pianoroll: true });

  /* The tempo of the whole rack, in beats per minute; a bar is four beats */
  const bpm = ref(120);
  const setBpm = (value: number) => {
    if (Number.isFinite(value)) bpm.value = Math.round(Math.min(MAX_BPM, Math.max(MIN_BPM, value)));
  };

  const lines = computed(() => programLines(oscillators, views, bpm.value));
  const code = computed(() => programCode(oscillators, views, bpm.value));
  const drawn = computed(() => ({ spectrum: views.spectrum, pianoroll: views.pianoroll }));

  const { playing, error, play, stop, update } = useStrudel();

  /* While dragging a slider, play the newest setting at most every 60 ms */
  let timer: ReturnType<typeof setTimeout> | undefined;
  watch(code, (now) => {
    clearTimeout(timer);
    timer = setTimeout(() => update(now, drawn.value), 60);
  });

  onBeforeUnmount(() => {
    clearTimeout(timer);
    stop();
  });

  const toggle = () => (playing.value ? stop() : play(code.value, drawn.value));

  function add() {
    if (oscillators.length >= MAX_OSCILLATORS) return;
    const osc = newOscillator(nextId++, oscillators.length);
    oscillators.push(osc);
    /* The new one opens and takes the keys; the others fold away to make room */
    for (const id of Object.keys(openCards)) openCards[Number(id)] = false;
    openCards[osc.id] = true;
    activeId.value = osc.id;
  }

  function remove(id: number) {
    const i = oscillators.findIndex((o) => o.id === id);
    if (i < 0 || oscillators.length === 1) return;
    oscillators.splice(i, 1);
    delete openCards[id];
    if (activeId.value === id) activeId.value = oscillators[Math.max(0, i - 1)]!.id;
  }

  const viewOptions = [
    { value: 'scope', label: 'Scope', hint: 'bølgen' },
    { value: 'spectrum', label: 'Spektrum', hint: 'frekvenserne' },
    { value: 'pianoroll', label: 'Pianoroll', hint: 'tonerne' }
  ] as const satisfies { value: (typeof viewKeys)[number]; label: string; hint: string }[];

  const firstWave = computed(() => oscillators.find((o) => o.id === activeId.value)?.waveform ?? 'sawtooth');
</script>

<template>
  <div class="rack">
    <div class="rack__cards">
      <OscillatorCard
        v-for="(osc, i) in oscillators"
        :key="osc.id"
        v-model:open="openCards[osc.id]!"
        :settings="osc"
        :number="i + 1"
        :active="activeId === osc.id"
        :can-remove="oscillators.length > 1"
        @activate="activeId = osc.id"
        @remove="remove(osc.id)"
      />

      <button
        v-if="oscillators.length < MAX_OSCILLATORS"
        type="button"
        class="rack__add"
        @click="add"
      >
        <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
          <path d="M8 3v10M3 8h10" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
        </svg>
        Tilføj oscillator
        <span class="rack__add-hint">så spiller de samtidig</span>
      </button>
    </div>

    <aside class="rack__out" aria-label="Lyden og koden">
      <div class="rack__transport">
        <button type="button" class="rack__play" :aria-pressed="playing" @click="toggle">
          <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
            <path v-if="playing" d="M4 4h8v8H4z" fill="currentColor" />
            <path v-else d="M5 3.2v9.6L12.5 8 5 3.2Z" fill="currentColor" />
          </svg>
          {{ playing ? 'Stop' : 'Spil' }}
        </button>
        <div class="bpm" role="group" aria-label="Tempo">
          <button type="button" class="bpm__step" aria-label="Langsommere" :disabled="bpm <= MIN_BPM" @click="setBpm(bpm - 1)">−</button>
          <label class="bpm__field">
            <input
              class="bpm__input"
              type="number"
              inputmode="numeric"
              :min="MIN_BPM"
              :max="MAX_BPM"
              :value="bpm"
              aria-label="Tempo i BPM"
              @change="setBpm(($event.target as HTMLInputElement).valueAsNumber); ($event.target as HTMLInputElement).value = String(bpm)"
            />
            <span class="bpm__unit">BPM</span>
          </label>
          <button type="button" class="bpm__step" aria-label="Hurtigere" :disabled="bpm >= MAX_BPM" @click="setBpm(bpm + 1)">+</button>
        </div>
        <div class="seg rack__views" role="group" aria-label="Visning">
          <label v-for="v in viewOptions" :key="v.value" class="seg__item">
            <input v-model="views[v.value]" class="seg__radio" type="checkbox" />
            <span class="seg__face">{{ v.label }}</span>
          </label>
        </div>
      </div>

      <StrudelViews
        :scope="views.scope"
        :spectrum="views.spectrum"
        :pianoroll="views.pianoroll"
        :playing="playing"
        :waveform="firstWave"
      />
      <CodeView :lines="lines" />
      <p v-if="error" class="rack__error" role="alert">{{ error }}</p>
      <p v-else class="rack__hint">
        Koden skriver sig selv, når du ændrer noget. Det, der lige er ændret, lyser blåt. Hver oscillator er sit
        eget mønster, <code>$:</code>, og de spiller samtidig. Kopier koden til
        <a href="https://strudel.cc" target="_blank" rel="noopener">strudel.cc</a>, så spiller den det samme.
      </p>
    </aside>
  </div>
</template>

<style scoped>
  .rack {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    gap: 32px 40px;
    align-items: start;
  }

  .rack__cards {
    display: grid;
    gap: 16px;
  }

  .rack__add {
    display: flex;
    align-items: center;
    gap: 10px;
    min-height: 64px;
    padding: 0 24px;
    border: 1px dashed rgb(242 237 224 / 0.3);
    border-radius: 16px;
    background: transparent;
    color: var(--ink);
    font: inherit;
    cursor: pointer;
    transition: border-color 150ms var(--ease);
  }

  .rack__add:hover {
    border-color: var(--ink);
  }

  .rack__add-hint {
    color: var(--ink-3);
    font-size: 15px;
  }

  /* What it all makes stays in view while the cards scroll past */
  .rack__out {
    position: sticky;
    top: 24px;
    display: grid;
    gap: 16px;
  }

  .rack__transport {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }

  .rack__play {
    display: inline-flex;
    align-items: center;
    gap: 10px;
    min-height: 44px;
    padding: 0 24px;
    border: 1px solid var(--ink);
    border-radius: 999px;
    background: var(--ink);
    color: var(--bg);
    font: inherit;
    cursor: pointer;
    transition: background-color 150ms var(--ease), color 150ms var(--ease);
  }

  .rack__play:hover,
  .rack__play[aria-pressed='true'] {
    background: transparent;
    color: var(--ink);
  }

  .rack__play[aria-pressed='true'] {
    border-color: var(--note);
    color: var(--note);
  }

  .rack__play:focus-visible,
  .rack__add:focus-visible {
    outline: 2px solid var(--note);
    outline-offset: 3px;
  }

  .bpm {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    margin-right: auto;
  }

  .bpm__field {
    display: inline-flex;
    align-items: baseline;
    gap: 6px;
    padding: 0 6px;
  }

  .bpm__input {
    width: 3.2ch;
    padding: 0;
    border: 0;
    border-bottom: 1px solid rgb(242 237 224 / 0.3);
    background: transparent;
    color: var(--ink);
    font: inherit;
    font-size: 20px;
    font-variant-numeric: tabular-nums;
    text-align: center;
    appearance: textfield;
    -moz-appearance: textfield;
  }

  .bpm__input::-webkit-inner-spin-button,
  .bpm__input::-webkit-outer-spin-button {
    -webkit-appearance: none;
    margin: 0;
  }

  .bpm__unit {
    color: var(--ink-3);
    font-size: 13px;
  }

  .bpm__step {
    width: 34px;
    height: 34px;
    border: 1px solid rgb(242 237 224 / 0.16);
    border-radius: 999px;
    background: transparent;
    color: var(--ink-2);
    font: inherit;
    font-size: 18px;
    line-height: 1;
    cursor: pointer;
  }

  .bpm__step:hover:not(:disabled) {
    color: var(--ink);
    border-color: var(--ink);
  }

  .bpm__step:disabled {
    opacity: 0.4;
    cursor: default;
  }

  .bpm__input:focus-visible,
  .bpm__step:focus-visible {
    outline: 2px solid var(--note);
    outline-offset: 3px;
  }

  .rack__views :deep(.seg__face),
  .rack__views .seg__face {
    min-height: 34px;
    padding: 0 12px;
    font-size: 14px;
  }

  .rack__hint,
  .rack__error {
    margin: 0;
    font-size: 15px;
    color: var(--ink-3);
  }

  .rack__hint code {
    color: var(--ink-2);
    font-family: ui-monospace, 'SF Mono', Menlo, monospace;
    font-size: 13px;
  }

  .rack__error {
    color: #ff8f7a;
  }

  /* On a phone what it makes sits at the bottom of the screen, in view while you play */
  @media (max-width: 820px) {
    .rack {
      grid-template-columns: minmax(0, 1fr);
    }

    .rack__out {
      position: sticky;
      top: auto;
      bottom: 0;
      z-index: 5;
      margin: 0 -24px;
      padding: 12px 20px 16px;
      border-top: 1px solid rgb(242 237 224 / 0.12);
      background: rgb(10 10 9 / 0.96);
      backdrop-filter: blur(8px);
      gap: 10px;
    }

    .rack__out :deep(.code__label),
    .rack__hint {
      display: none;
    }

    .rack__out :deep(.code__pre) {
      max-height: 30svh;
      padding: 10px 0;
      font-size: 13px;
      line-height: 1.5;
    }

    .rack__out :deep(.code__line) {
      padding: 0 12px;
    }

    .rack__views {
      display: none;
    }
  }
</style>
