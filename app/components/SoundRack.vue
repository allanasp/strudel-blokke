<script setup lang="ts">
  /* The rack: the oscillators, each a card that folds out with its own views, and beside
     them what they make together: play and stop, the tempo, the mixed views, and the code. */
  import { newOscillator, type OscillatorSettings } from '~/utils/oscillator';
  import { DRUM_ANALYSER_ID, MAX_BPM, MIN_BPM, analyserId, beatCounts, drawIds, duckTargets, orbitsOf, programCode, programLines, sampleNote } from '~/utils/program';
  import { MAX_SAMPLES, sampleMapOf } from '~/utils/samples';
  import { drumKinds, duckArg, newDrums, type DrumSettings } from '~/utils/drums';
  import { oscillatorsOf, presets, type Preset } from '~/utils/presets';
  import { freeFnName, newFilterFn, type FilterFnSettings } from '~/utils/filterfn';

  const MAX_OSCILLATORS = 4;
  const { t, lang } = useLang();

  /* The page opens on the first song, Start */
  const first = oscillatorsOf(presets[0]!, 1, lang.value);
  let nextId = 1 + first.length;
  const oscillators = reactive<OscillatorSettings[]>(first);
  const openCards = reactive<Record<number, boolean>>({ 1: true });
  /* The open card the computer keys play */
  const activeId = ref(1);

  /* The drum machine, one at most; a song without drums has none */
  const drums = ref<DrumSettings | null>(presets[0]!.drums ? newDrums() : null);
  const drumsOpen = ref(true);
  function addDrums() {
    drums.value = newDrums();
    drumsOpen.value = true;
  }

  /* The filter functions, as many as you like, each with its own name. A new one opens
     and folds the others; the open oscillator takes it if it has its own filter, so it
     is heard at once. */
  const MAX_FILTER_FNS = 8;
  const filterFns = reactive<FilterFnSettings[]>([]);
  const fnOpen = reactive<Record<number, boolean>>({});
  let nextFnId = 1;
  function addFilterFn() {
    if (filterFns.length >= MAX_FILTER_FNS) return;
    const fn = newFilterFn(nextFnId++, freeFnName(filterFns.map((x) => x.name)));
    filterFns.push(fn);
    for (const id of Object.keys(fnOpen)) fnOpen[Number(id)] = false;
    fnOpen[fn.id] = true;
    const active = oscillators.find((o) => o.id === activeId.value);
    if (active && active.fnId === null) active.fnId = fn.id;
  }
  /* Taking a function away gives its oscillators back their own filter */
  function removeFilterFn(id: number) {
    const i = filterFns.findIndex((x) => x.id === id);
    if (i >= 0) filterFns.splice(i, 1);
    delete fnOpen[id];
    for (const o of oscillators) if (o.fnId === id) o.fnId = null;
  }
  const fnUsers = (id: number) => oscillators.filter((o) => o.fnId === id).length;

  /* Samples of your own, kept in the browser. Their card shows once there are any, or
     when the add button is pressed, which opens the file picker at once. */
  const { samples, load: loadSamples } = useSamples();
  const samplesShown = ref(false);
  const samplesOpen = ref(false);
  const sampleCard = ref<{ pick: () => void } | null>(null);
  async function addSamples() {
    samplesShown.value = true;
    samplesOpen.value = true;
    await nextTick();
    sampleCard.value?.pick();
  }
  const sampleUsers = computed(() => {
    const users: Record<number, number> = {};
    for (const o of oscillators) if (o.sampleId != null) users[o.sampleId] = (users[o.sampleId] ?? 0) + 1;
    return users;
  });
  /* A sample taken away gives its oscillators back their waveform */
  watch(
    () => samples.map((x) => x.id),
    (ids) => {
      for (const o of oscillators) if (o.sampleId != null && !ids.includes(o.sampleId)) o.sampleId = null;
    }
  );

  /* With drums on the rack, the button opens the card at the drums you can add */
  async function addDrum() {
    drumsOpen.value = true;
    await nextTick();
    const first = document.querySelector<HTMLButtonElement>('.pads__add');
    first?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    first?.focus({ preventScroll: true });
  }
  const canAddDrum = computed(() => !!drums.value && drums.value.kinds.length < drumKinds.length);

  /* The tempo of the whole rack, in beats per minute, and how many beats make a bar */
  const bpm = ref(120);
  const beats = ref(4);
  const setBpm = (value: number) => {
    if (Number.isFinite(value)) bpm.value = Math.round(Math.min(MAX_BPM, Math.max(MIN_BPM, value)));
  };

  const tempo = computed(() => ({ bpm: bpm.value, beats: beats.value }));
  /* The kick pushes down the oscillators set to pump with it */
  const sidechain = computed(() => oscillators.some((o) => o.sidechain && !o.muted));
  /* Each oscillator's orbit: its own with an echo or a reverb, 2 when it pumps */
  const orbits = computed(() => orbitsOf(oscillators));
  /* What the kick writes in .duckorbit(), for the note on the cards that pump */
  const duckorbit = computed(() => {
    const targets = duckTargets(oscillators);
    return targets.length ? duckArg(targets) : null;
  });
  const lines = computed(() => [
    ...sampleNote(oscillators, samples, lang.value),
    ...programLines(oscillators, tempo.value, drums.value, sidechain.value, filterFns, samples)
  ]);
  const code = computed(() => programCode(oscillators, tempo.value, drums.value, sidechain.value, filterFns, samples));
  const drawn = computed(() => drawIds(oscillators));
  /* The mixed scope adds up the oscillators that play */
  const mixAnalysers = computed(() => [
    ...oscillators.filter((o) => !o.muted).map(analyserId),
    ...(drums.value && !drums.value.muted ? [DRUM_ANALYSER_ID] : [])
  ]);

  const { playing, error, play, stop, update, setSamples } = useStrudel();
  /* Strudel is told the samples' names and files before it plays them */
  watchEffect(() => setSamples(sampleMapOf(samples)));

  /* While dragging a slider, play the newest setting at most every 60 ms */
  let timer: ReturnType<typeof setTimeout> | undefined;
  watch(code, (now) => {
    clearTimeout(timer);
    timer = setTimeout(() => update(now, drawn.value), 60);
  });

  /* Whether the views and the code show on a phone; on a wider screen they always do */
  const codeShown = ref(false);

  const toggle = () => (playing.value ? stop() : play(code.value, drawn.value));

  /* Space starts and stops, wherever you are on the page, except while typing */
  function typing(e: KeyboardEvent) {
    if (document.querySelector('dialog[open]')) return true;
    const t = e.target as HTMLElement | null;
    if (!t) return false;
    if (t.isContentEditable || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT') return true;
    /* A question in the FAQ opens with space, as it should */
    if (t.tagName === 'SUMMARY') return true;
    return t instanceof HTMLInputElement && !['checkbox', 'radio', 'range', 'button'].includes(t.type);
  }
  function onSpace(e: KeyboardEvent) {
    if (e.code !== 'Space' || e.metaKey || e.ctrlKey || e.altKey || typing(e)) return;
    /* Not the page scrolling, nor a focused button or box taking the press as well */
    e.preventDefault();
    if (e.type === 'keydown' && !e.repeat) toggle();
  }

  onMounted(() => {
    loadSamples();
    window.addEventListener('keydown', onSpace);
    window.addEventListener('keyup', onSpace);
  });

  onBeforeUnmount(() => {
    window.removeEventListener('keydown', onSpace);
    window.removeEventListener('keyup', onSpace);
    clearTimeout(timer);
    stop();
  });

  function add() {
    if (oscillators.length >= MAX_OSCILLATORS) return;
    const osc = newOscillator(nextId++, oscillators.length);
    oscillators.push(osc);
    /* The new one opens and takes the keys; the others fold away to make room */
    for (const id of Object.keys(openCards)) openCards[Number(id)] = false;
    openCards[osc.id] = true;
    activeId.value = osc.id;
  }

  /* A song replaces the whole rack: its oscillators, and its tempo */
  const song = ref(presets[0]!.id);
  const current = computed(() => presets.find((p) => p.id === song.value)!);
  function load(preset: Preset) {
    song.value = preset.id;
    const next = oscillatorsOf(preset, nextId, lang.value);
    nextId += next.length;
    oscillators.splice(0, oscillators.length, ...next);
    for (const id of Object.keys(openCards)) delete openCards[Number(id)];
    next.forEach((o, i) => (openCards[o.id] = i === 0));
    activeId.value = next[0]!.id;
    bpm.value = preset.bpm;
    beats.value = preset.beats;
    drums.value = preset.drums ? newDrums() : null;
    drumsOpen.value = false;
    /* A blank canvas starts without filter functions too; a song keeps them to try on it */
    if (preset.id === 'blank') {
      filterFns.splice(0);
      for (const id of Object.keys(fnOpen)) delete fnOpen[Number(id)];
    }
  }

  function remove(id: number) {
    const i = oscillators.findIndex((o) => o.id === id);
    if (i < 0 || oscillators.length === 1) return;
    oscillators.splice(i, 1);
    delete openCards[id];
    if (activeId.value === id) activeId.value = oscillators[Math.max(0, i - 1)]!.id;
  }

  const firstWave = computed(() => oscillators.find((o) => o.id === activeId.value)?.waveform ?? 'sawtooth');
</script>

<template>
  <div class="rack">
    <div class="rack__cards">
      <section class="songs" aria-labelledby="songs-title">
        <div class="songs__row">
          <h2 id="songs-title" class="songs__title">{{ t('Sange', 'Songs') }}</h2>
          <div class="seg" role="radiogroup" aria-labelledby="songs-title">
            <label v-for="p in presets" :key="p.id" class="seg__item">
              <input
                class="seg__radio"
                type="radio"
                name="song"
                :value="p.id"
                :checked="song === p.id"
                @change="load(p)"
              />
              <span class="seg__face">
                {{ tx(p.title, lang) }}
                <span v-if="p.by" class="seg__hint">{{ p.by }}</span>
              </span>
            </label>
          </div>
        </div>
        <p class="songs__about">{{ tx(current.about, lang) }}</p>
      </section>

      <OscillatorCard
        v-for="(osc, i) in oscillators"
        :key="osc.id"
        v-model:open="openCards[osc.id]!"
        :settings="osc"
        :number="i + 1"
        :playing="playing"
        :active="activeId === osc.id"
        :can-remove="oscillators.length > 1"
        :fns="filterFns"
        :samples="samples"
        :orbit="orbits.get(osc.id) ?? null"
        :duckorbit="duckorbit"
        @activate="activeId = osc.id"
        @remove="remove(osc.id)"
      />

      <DrumCard
        v-if="drums"
        v-model:open="drumsOpen"
        :settings="drums"
        :playing="playing"
        :sidechain="sidechain"
        @remove="drums = null"
      />

      <FilterCard
        v-for="fn in filterFns"
        :key="fn.id"
        v-model:open="fnOpen[fn.id]!"
        :settings="fn"
        :users="fnUsers(fn.id)"
        :taken="filterFns.filter((x) => x.id !== fn.id).map((x) => x.name)"
        @remove="removeFilterFn(fn.id)"
      />

      <SampleCard
        v-if="samplesShown || samples.length"
        ref="sampleCard"
        v-model:open="samplesOpen"
        :users="sampleUsers"
      />

      <div class="rack__adds">
        <button
          v-if="oscillators.length < MAX_OSCILLATORS"
          type="button"
          class="rack__add"
          @click="add"
        >
          <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
            <path d="M8 3v10M3 8h10" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
          </svg>
          {{ t('Tilføj oscillator', 'Add oscillator') }}
          <span class="rack__add-hint">{{ t('så spiller de samtidig', 'they play together') }}</span>
        </button>
        <button v-if="canAddDrum" type="button" class="rack__add" @click="addDrum">
          <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
            <path d="M8 3v10M3 8h10" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
          </svg>
          {{ t('Tilføj tromme', 'Add drum') }}
          <span class="rack__add-hint">{{ t('tammer, kant, bækken', 'toms, rim, crash') }}</span>
        </button>
        <button v-if="!drums" type="button" class="rack__add" @click="addDrums">
          <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
            <path d="M8 3v10M3 8h10" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
          </svg>
          {{ t('Tilføj trommer', 'Add drums') }}
        </button>
        <button v-if="filterFns.length < MAX_FILTER_FNS" type="button" class="rack__add" @click="addFilterFn">
          <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
            <path d="M8 3v10M3 8h10" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
          </svg>
          {{ t('Tilføj filterfunktion', 'Add filter function') }}
          <span class="rack__add-hint">{{ filterFns.length ? t('en til, med sit eget navn', 'another, with its own name') : t('acid, til genbrug', 'acid, to reuse') }}</span>
        </button>
        <button v-if="samples.length < MAX_SAMPLES" type="button" class="rack__add" @click="addSamples">
          <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
            <path d="M8 3v10M3 8h10" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
          </svg>
          {{ t('Tilføj samples', 'Add samples') }}
          <span class="rack__add-hint">{{ t('dine egne lydfiler', 'sound files of your own') }}</span>
        </button>
      </div>
    </div>

    <aside class="rack__out" :aria-label="t('Lyden og koden', 'The sound and the code')">
      <div class="rack__transport">
        <button
          type="button"
          class="rack__play"
          :aria-pressed="playing"
          aria-keyshortcuts="Space"
          :title="playing ? t('Stop (mellemrum)', 'Stop (space)') : t('Spil (mellemrum)', 'Play (space)')"
          @click="toggle"
        >
          <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
            <path v-if="playing" d="M4 4h8v8H4z" fill="currentColor" />
            <path v-else d="M5 3.2v9.6L12.5 8 5 3.2Z" fill="currentColor" />
          </svg>
          {{ playing ? t('Stop', 'Stop') : t('Spil', 'Play') }}
          <kbd class="rack__key">{{ t('Mellemrum', 'Space') }}</kbd>
        </button>
        <!-- On a phone the views and the code fold away under this button, so the blocks have room -->
        <button
          type="button"
          class="rack__more-toggle"
          :aria-expanded="codeShown"
          aria-controls="rack-more"
          @click="codeShown = !codeShown"
        >
          {{ codeShown ? t('Skjul koden', 'Hide the code') : t('Vis koden', 'Show the code') }}
        </button>
        <div class="bpm" role="group" aria-label="Tempo">
          <button type="button" class="bpm__step" :aria-label="t('Langsommere', 'Slower')" :disabled="bpm <= MIN_BPM" @click="setBpm(bpm - 1)">−</button>
          <label class="bpm__field">
            <input
              class="bpm__input"
              type="number"
              inputmode="numeric"
              :min="MIN_BPM"
              :max="MAX_BPM"
              :value="bpm"
              :aria-label="t('Tempo i BPM', 'Tempo in BPM')"
              @change="setBpm(($event.target as HTMLInputElement).valueAsNumber); ($event.target as HTMLInputElement).value = String(bpm)"
            />
            <span class="bpm__unit">BPM</span>
          </label>
          <button type="button" class="bpm__step" :aria-label="t('Hurtigere', 'Faster')" :disabled="bpm >= MAX_BPM" @click="setBpm(bpm + 1)">+</button>
          <label class="beats" :title="t('Slag pr. takt: tempoet tæller dem', 'Beats per bar: the tempo counts them')">
            <select v-model.number="beats" class="beats__select" :aria-label="t('Slag pr. takt', 'Beats per bar')">
              <option v-for="n in beatCounts" :key="n" :value="n">{{ n }}</option>
            </select>
            <span class="bpm__unit">{{ t('slag/takt', 'beats/bar') }}</span>
          </label>
        </div>
      </div>

      <div id="rack-more" :class="['rack__more', { 'rack__more--shown': codeShown }]">
      <!-- Everything together: the waves added up, and all the notes -->
      <StrudelViews
        owner="mix"
        :analysers="mixAnalysers"
        scope
        :spectrum="false"
        pianoroll
        :playing="playing"
        :waveform="firstWave"
      />
      <CodeView :lines="lines" />
      </div>
      <p v-if="error" class="rack__error" role="alert">{{ error }}</p>
      <p v-else-if="lang === 'en'" class="rack__hint">
        The code writes itself as you change things. What just changed lights up blue. Each oscillator is its
        own pattern, <code>$:</code>, and they play together, the drums too, <code>trommer: s(…)</code>. The views above show them all together;
        each oscillator can have its own. Copy the code to
        <a href="https://strudel.cc" target="_blank" rel="noopener">strudel.cc</a> and it plays the same.
      </p>
      <p v-else class="rack__hint">
        Koden skriver sig selv, når du ændrer noget. Det, der lige er ændret, lyser blåt. Hver oscillator er sit
        eget mønster, <code>$:</code>, og de spiller samtidig, også trommerne, <code>trommer: s(…)</code>. Visningerne ovenfor viser dem alle sammen;
        hver oscillator kan få sine egne. Kopier koden til
        <a href="https://strudel.cc" target="_blank" rel="noopener">strudel.cc</a>, så spiller den det samme.
      </p>
    </aside>
  </div>
</template>

<style scoped>
  .rack {
    display: grid;
    /* The cards get the room: they hold the controls, the code is narrow */
    grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr);
    gap: 32px 40px;
    align-items: start;
  }

  /* min-width 0: a long line of notes in a card shortens, it never widens the column */
  .rack__cards {
    display: grid;
    gap: 16px;
    min-width: 0;
  }

  .songs {
    display: grid;
    gap: 8px;
    padding-bottom: 8px;
  }

  .songs__row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 12px 16px;
  }

  .songs__title {
    font-family: var(--font-display);
    font-size: 22px;
    letter-spacing: 0.02em;
    color: var(--ink-2);
  }

  .songs__about {
    margin: 0;
    max-width: 62ch;
    color: var(--ink-3);
    font-size: 15px;
  }

  .rack__adds {
    display: flex;
    flex-wrap: wrap;
    gap: 16px;
  }

  .rack__add {
    flex: 1 1 auto;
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

  .rack__more {
    display: grid;
    gap: 16px;
    min-width: 0;
  }

  .rack__more-toggle {
    display: none;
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

  .rack__key {
    padding: 0 5px;
    border: 1px solid currentColor;
    border-radius: 4px;
    font-family: inherit;
    font-size: 11px;
    line-height: 1.5;
    opacity: 0.6;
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

  .beats {
    display: inline-flex;
    align-items: baseline;
    gap: 6px;
    margin-left: 12px;
  }

  .beats__select {
    padding: 0 2px;
    border: 0;
    border-bottom: 1px solid rgb(242 237 224 / 0.3);
    background: transparent;
    color: var(--ink);
    font: inherit;
    font-size: 20px;
    font-variant-numeric: tabular-nums;
    cursor: pointer;
  }

  .beats__select option {
    background: var(--bg);
  }

  .beats__select:focus-visible {
    outline: 2px solid var(--note);
    outline-offset: 3px;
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

    /* A phone has no space bar */
    .rack__key {
      display: none;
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

    .rack__more {
      gap: 10px;
    }

    .rack__more:not(.rack__more--shown) {
      display: none;
    }

    /* Spil and the toggle share the first row, the tempo the second */
    .rack__transport .bpm {
      order: 1;
    }

    .rack__more-toggle {
      display: block;
      min-height: 32px;
      padding: 0 14px;
      border: 1px solid rgb(242 237 224 / 0.3);
      border-radius: 999px;
      background: transparent;
      color: var(--ink-2);
      font: inherit;
      font-size: 14px;
      cursor: pointer;
    }

    .rack__more-toggle:focus-visible {
      outline: 2px solid var(--note);
      outline-offset: 2px;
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
  }
</style>
