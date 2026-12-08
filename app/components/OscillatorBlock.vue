<script setup lang="ts">
  /* The first block: an oscillator with waveform, envelope, filter and gain.
     The code beside it is written from the settings, and it is what plays. */
  import { codeLines, freshOscillator, toRunCode, type FilterType, type Waveform } from '~/utils/oscillator';

  const settings = reactive(freshOscillator());
  const lines = computed(() => codeLines(settings));
  const code = computed(() => toRunCode(settings));
  const views = computed(() => ({ spectrum: settings.spectrum, pianoroll: settings.pianoroll }));

  const { playing, error, play, stop, update } = useStrudel();

  /* While dragging a slider, play the newest setting at most every 60 ms */
  let timer: ReturnType<typeof setTimeout> | undefined;
  watch(code, (now) => {
    clearTimeout(timer);
    timer = setTimeout(() => update(now, views.value), 60);
  });

  onBeforeUnmount(() => {
    clearTimeout(timer);
    stop();
  });

  const toggle = () => (playing.value ? stop() : play(code.value, views.value));

  const waveforms: { value: Waveform; label: string; path: string }[] = [
    { value: 'sine', label: 'Sinus', path: 'M2 12 C6 2, 10 2, 14 12 S22 22, 26 12' },
    { value: 'triangle', label: 'Trekant', path: 'M2 12 L8 4 L20 20 L26 12' },
    { value: 'sawtooth', label: 'Savtak', path: 'M2 20 L14 4 L14 20 L26 4' },
    { value: 'square', label: 'Firkant', path: 'M2 20 L2 4 L14 4 L14 20 L26 20 L26 4' }
  ];

  const filters: { value: FilterType; label: string }[] = [
    { value: 'lpf', label: 'Lavpas' },
    { value: 'hpf', label: 'Højpas' },
    { value: 'bpf', label: 'Båndpas' }
  ];

  /* The block's sound as Strudel's own settings, for a single note from the piano */
  const filterKeys: Record<FilterType, [string, string]> = {
    lpf: ['cutoff', 'resonance'],
    hpf: ['hcutoff', 'hresonance'],
    bpf: ['bandf', 'bandq']
  };
  const sound = computed(() => {
    const [f, q] = filterKeys[settings.filter];
    return {
      s: settings.waveform,
      ...(settings.vowel ? { vowel: settings.vowels[0]! } : {}),
      attack: settings.attack,
      decay: settings.decay,
      sustain: settings.sustain,
      release: settings.release,
      gain: settings.gain,
      [f]: settings.cutoff,
      [q]: settings.resonance
    };
  });

  const viewOptions = [
    { value: 'scope', label: 'Scope', hint: 'bølgen' },
    { value: 'spectrum', label: 'Spektrum', hint: 'frekvenserne' },
    { value: 'pianoroll', label: 'Pianoroll', hint: 'tonerne' }
  ] as const;

  const reset = () => Object.assign(settings, freshOscillator());
</script>

<template>
  <section class="block" aria-labelledby="osc-heading">
    <div class="block__controls">
      <header class="block__head">
        <h2 id="osc-heading" class="block__heading">Oscillator</h2>
        <button type="button" class="block__play" :aria-pressed="playing" @click="toggle">
          <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
            <path v-if="playing" d="M4 4h8v8H4z" fill="currentColor" />
            <path v-else d="M5 3.2v9.6L12.5 8 5 3.2Z" fill="currentColor" />
          </svg>
          {{ playing ? 'Stop' : 'Spil' }}
        </button>
      </header>

      <PianoSequencer
        v-model:step-count="settings.stepCount"
        v-model:bars="settings.bars"
        :grid="settings.grid"
        :sound="sound"
      />

      <fieldset class="group">
        <legend class="group__title">Bølgeform</legend>
        <div class="seg">
          <label v-for="w in waveforms" :key="w.value" class="seg__item">
            <input v-model="settings.waveform" class="seg__radio" type="radio" name="waveform" :value="w.value" />
            <span class="seg__face">
              <svg viewBox="0 0 28 24" width="28" height="24" aria-hidden="true">
                <path :d="w.path" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" />
              </svg>
              {{ w.label }}
            </span>
          </label>
        </div>
      </fieldset>

      <fieldset class="group">
        <legend class="group__title">Envelope</legend>
        <EnvelopeCurve v-bind="{ attack: settings.attack, decay: settings.decay, sustain: settings.sustain, release: settings.release }" />
        <div class="grid">
          <RangeControl v-model="settings.attack" label="Attack" :min="0" :max="1" :step="0.005" unit="s" :digits="3" />
          <RangeControl v-model="settings.decay" label="Decay" :min="0" :max="1.5" :step="0.01" unit="s" />
          <RangeControl v-model="settings.sustain" label="Sustain" :min="0" :max="1" :step="0.01" />
          <RangeControl v-model="settings.release" label="Release" :min="0" :max="2" :step="0.01" unit="s" />
          <RangeControl v-model="settings.clip" label="Tonelængde (clip)" :min="0.05" :max="1" :step="0.05" />
        </div>
      </fieldset>

      <fieldset class="group">
        <legend class="group__title">Filter</legend>
        <div class="seg">
          <label v-for="f in filters" :key="f.value" class="seg__item">
            <input v-model="settings.filter" class="seg__radio" type="radio" name="filter" :value="f.value" />
            <span class="seg__face">{{ f.label }}</span>
          </label>
        </div>
        <div class="grid">
          <RangeControl v-model="settings.cutoff" label="Frekvens" :min="40" :max="16000" log unit="Hz" :digits="0" />
          <RangeControl v-model="settings.resonance" label="Resonans" :min="0" :max="30" :step="0.5" :digits="1" />
        </div>
      </fieldset>

      <fieldset class="group">
        <legend class="group__title">Styrke</legend>
        <RangeControl v-model="settings.gain" label="Gain" :min="0" :max="1.2" :step="0.01" />
      </fieldset>

      <div class="group">
        <span class="group__title">Ekstra</span>
        <VowelSetting v-model:on="settings.vowel" :vowels="settings.vowels" :bars="settings.bars" />
      </div>

      <fieldset class="group">
        <legend class="group__title">Visning</legend>
        <div class="seg">
          <label v-for="v in viewOptions" :key="v.value" class="seg__item">
            <input v-model="settings[v.value]" class="seg__radio" type="checkbox" />
            <span class="seg__face">{{ v.label }} <span class="seg__hint">{{ v.hint }}</span></span>
          </label>
        </div>
      </fieldset>

      <button type="button" class="block__reset" @click="reset">Nulstil</button>
    </div>

    <div class="block__code">
      <StrudelViews
        :scope="settings.scope"
        :spectrum="settings.spectrum"
        :pianoroll="settings.pianoroll"
        :playing="playing"
        :waveform="settings.waveform"
      />
      <CodeView :lines="lines" />
      <p v-if="error" class="block__error" role="alert">{{ error }}</p>
      <p v-else class="block__hint">
        Koden skriver sig selv, når du ændrer noget. Det, der lige er ændret, lyser blåt. Kopier den til
        <a href="https://strudel.cc" target="_blank" rel="noopener">strudel.cc</a>, så spiller den det samme.
      </p>
    </div>
  </section>
</template>

<style scoped>
  .block {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    gap: 32px 48px;
    padding: 32px;
    border: 1px solid rgb(242 237 224 / 0.12);
    border-radius: 16px;
    background: rgb(10 10 9 / 0.88);
  }

  @media (max-width: 820px) {
    .block {
      grid-template-columns: minmax(0, 1fr);
      padding: 24px 20px;
    }
  }

  .block__controls {
    display: grid;
    gap: 28px;
    align-content: start;
  }

  /* The code stays in view while the controls scroll past */
  .block__code {
    position: sticky;
    top: 24px;
    align-self: start;
    display: grid;
    gap: 16px;
  }

  /* On a phone the code sits at the bottom of the screen, so it is in view while you turn the knobs */
  @media (max-width: 820px) {
    .block__code {
      top: auto;
      bottom: 0;
      margin: 0 -20px -24px;
      padding: 12px 20px 16px;
      border-top: 1px solid rgb(242 237 224 / 0.12);
      background: rgb(10 10 9 / 0.96);
      backdrop-filter: blur(8px);
    }

    .block__code :deep(.code__label),
    .block__hint {
      display: none;
    }

    .block__code :deep(.code__pre) {
      padding: 10px 0;
      font-size: 13px;
      line-height: 1.5;
    }

    .block__code :deep(.code__line) {
      padding: 0 12px;
    }
  }

  .block__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
  }

  .block__heading {
    font-family: var(--font-display);
    font-size: clamp(36px, 5vw, 52px);
    line-height: 1;
  }

  .block__play {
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

  .block__play:hover,
  .block__play[aria-pressed='true'] {
    background: transparent;
    color: var(--ink);
  }

  .block__play[aria-pressed='true'] {
    border-color: var(--note);
    color: var(--note);
  }

  .block__play:focus-visible,
  .block__reset:focus-visible {
    outline: 2px solid var(--note);
    outline-offset: 3px;
  }

  .block__reset {
    justify-self: start;
    min-height: 40px;
    padding: 0 18px;
    border: 1px solid rgb(242 237 224 / 0.3);
    border-radius: 999px;
    background: transparent;
    color: var(--ink-2);
    font: inherit;
    font-size: 15px;
    cursor: pointer;
  }

  .block__reset:hover {
    color: var(--ink);
    border-color: var(--ink);
  }

  .block__hint,
  .block__error {
    margin: 0;
    font-size: 15px;
    color: var(--ink-3);
  }

  .block__error {
    color: #ff8f7a;
  }

  .group {
    display: grid;
    gap: 14px;
    margin: 0;
    padding: 0;
    border: 0;
    min-width: 0;
  }

  .group__title {
    padding: 0;
    font-family: var(--font-display);
    font-size: 22px;
    letter-spacing: 0.02em;
    color: var(--ink-2);
  }

  .grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 16px 24px;
  }


  .seg {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }

  .seg__radio {
    position: absolute;
    opacity: 0;
    pointer-events: none;
  }

  .seg__face {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    min-height: 40px;
    padding: 0 14px;
    border: 1px solid rgb(242 237 224 / 0.16);
    border-radius: 8px;
    background: rgb(242 237 224 / 0.04);
    color: var(--ink-2);
    font-size: 15px;
    cursor: pointer;
    transition: background-color 120ms var(--ease), border-color 120ms var(--ease), color 120ms var(--ease);
  }

  .seg__hint {
    color: var(--ink-3);
    font-size: 13px;
  }

  .seg__radio:checked + .seg__face .seg__hint {
    color: var(--bg);
    opacity: 0.6;
  }

  .seg__face:hover {
    color: var(--ink);
  }

  .seg__radio:checked + .seg__face {
    background: var(--ink);
    border-color: var(--ink);
    color: var(--bg);
  }

  .seg__radio:focus-visible + .seg__face {
    outline: 2px solid var(--note);
    outline-offset: 3px;
  }
</style>
