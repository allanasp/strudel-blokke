<script setup lang="ts">
  /* The drum machine: a row of pads for each drum, switched on and off step by step, the
     drum machine they sound like, and how loud. It folds like an oscillator, and it can be
     muted or taken away. The grid is one tab stop; the arrow keys move between pads. */
  import {
    drumBanks,
    addKind,
    drumKinds,
    drumNames,
    drumStepCounts,
    drumsToMini,
    emptyRows,
    newDrums,
    removeKind,
    rescaleRows,
    type DrumKind,
    type DrumSettings
  } from '~/utils/drums';
  import { DRUM_ANALYSER_ID } from '~/utils/program';

  const props = defineProps<{ settings: DrumSettings; playing: boolean; sidechain: boolean }>();
  const emit = defineEmits<{ remove: [] }>();
  const open = defineModel<boolean>('open', { required: true });

  const d = props.settings;
  const { t, lang } = useLang();
  /* A drum's name in the page's language */
  const nameOf = (kind: DrumKind) => tx(drumNames[kind], lang.value);
  const uid = useId();
  const { hit, currentStep } = useStrudel();

  /* What the folded card shows: the drums as they read in the code */
  const summary = computed(() => drumsToMini(d));

  /* The step that sounds now; the drums loop one bar */
  const now = ref(-1);
  let frame = 0;
  function follow() {
    now.value = currentStep(d.stepCount, 1).step;
    frame = requestAnimationFrame(follow);
  }
  onMounted(() => (frame = requestAnimationFrame(follow)));
  onBeforeUnmount(() => cancelAnimationFrame(frame));

  /* Fetch the samples as soon as it plays, or the machine changes, so the first beat is heard */
  const warm = () => d.kinds.forEach((k) => hit(k, d.bank, 0));
  watch(
    () => [props.playing, d.bank] as const,
    ([playing]) => playing && warm(),
    { immediate: true }
  );

  function flip(kind: DrumKind, i: number) {
    const on = !d.rows[kind][i];
    d.rows[kind][i] = on;
    if (on) hit(kind, d.bank, d.gain);
  }

  /* One pad has the tab stop; the arrows move it, like in a spreadsheet */
  const focus = ref({ row: 0, col: 0 });
  const pads = new Map<string, HTMLButtonElement>();
  const MOVES: Record<string, [number, number]> = {
    ArrowRight: [0, 1],
    ArrowLeft: [0, -1],
    ArrowDown: [1, 0],
    ArrowUp: [-1, 0]
  };
  function onKey(e: KeyboardEvent, row: number, col: number) {
    const m = MOVES[e.key];
    if (!m) return;
    e.preventDefault();
    const r = (row + m[0] + d.kinds.length) % d.kinds.length;
    const c = (col + m[1] + d.stepCount) % d.stepCount;
    focus.value = { row: r, col: c };
    pads.get(`${r}:${c}`)?.focus();
  }
  /* Another number of steps keeps the beat where it was in the bar; fewer steps can
     also leave the tab stop past the end */
  watch(
    () => d.stepCount,
    (n, before) => {
      if (before && n !== before) rescaleRows(d.rows, before, n);
      if (focus.value.col >= n) focus.value = { ...focus.value, col: 0 };
    }
  );

  const clear = () => (d.rows = emptyRows());

  /* The drums not on the card yet, to add one */
  const missing = computed(() => drumKinds.filter((k) => !d.kinds.includes(k)));
  function add(kind: DrumKind) {
    addKind(d, kind);
    hit(kind, d.bank, d.gain);
  }
  function remove(kind: DrumKind) {
    removeKind(d, kind);
    if (focus.value.row >= d.kinds.length) focus.value = { row: Math.max(0, d.kinds.length - 1), col: focus.value.col };
  }
  const reset = () =>
    Object.assign(d, newDrums(), { muted: d.muted, scope: d.scope, duckDepth: d.duckDepth, duckAttack: d.duckAttack });
</script>

<template>
  <section :class="['card', { 'card--muted': d.muted }]" :aria-labelledby="`${uid}-title`">
    <header class="card__head">
      <button
        type="button"
        class="card__toggle"
        :aria-expanded="open"
        :aria-controls="`${uid}-body`"
        @click="open = !open"
      >
        <svg class="card__chevron" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
          <path d="M5 3l5 5-5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
        <h2 :id="`${uid}-title`" class="card__title">{{ t('Trommer', 'Drums') }}</h2>
        <code class="card__notes">{{ summary }}</code>
      </button>

      <div class="card__actions">
        <button
          type="button"
          class="card__action"
          :aria-pressed="d.muted"
          :title="
            d.muted
              ? t('Slå trommerne til igen', 'Turn the drums back on')
              : t('Slå trommerne fra (_trommer: i koden)', 'Mute the drums (_trommer: in the code)')
          "
          @click="d.muted = !d.muted"
        >
          {{ d.muted ? t('Slået fra', 'Muted') : t('Mute', 'Mute') }}
        </button>
        <button type="button" class="card__action" :aria-label="t('Fjern trommerne', 'Remove the drums')" @click="emit('remove')">
          {{ t('Fjern', 'Remove') }}
        </button>
      </div>
    </header>

    <StrudelViews
      class="card__views"
      :owner="0"
      :analysers="[DRUM_ANALYSER_ID]"
      :scope="d.scope"
      :spectrum="false"
      :pianoroll="false"
      :playing="playing && !d.muted"
      waveform="square"
      small
    />

    <div v-show="open" :id="`${uid}-body`" class="card__body">
      <div class="pads" role="grid" :aria-label="t(`Trommemønster, ${d.stepCount} trin`, `Drum pattern, ${d.stepCount} steps`)" :style="{ '--steps': d.stepCount }">
        <div v-for="(kind, row) in d.kinds" :key="kind" class="pads__row" role="row">
          <span class="pads__name" role="rowheader">
            <span class="pads__label">
              {{ nameOf(kind) }} <code class="pads__code">{{ kind }}</code>
              <span
                v-if="kind === 'bd' && sidechain"
                class="pads__duck"
                :title="
                  t(
                    'Med sidechain er stortrommen sit eget mønster, stortromme:, der trykker de pumpende lyde ned',
                    'With sidechain the kick is a pattern of its own, stortromme:, that pushes the pumping sounds down'
                  )
                "
              >
                sidechain
              </span>
            </span>
            <button
              v-if="d.kinds.length > 1"
              type="button"
              class="pads__remove"
              :aria-label="t(`Fjern ${nameOf(kind)}`, `Remove ${nameOf(kind)}`)"
              :title="t(`Fjern ${nameOf(kind)}`, `Remove ${nameOf(kind)}`)"
              @click="remove(kind)"
            >
              <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true">
                <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
              </svg>
            </button>
          </span>
          <span v-for="col in d.stepCount" :key="col" class="pads__cell" role="gridcell">
            <button
              :ref="(el) => el && pads.set(`${row}:${col - 1}`, el as HTMLButtonElement)"
              type="button"
              :class="[
                'pad',
                { 'pad--beat': (col - 1) % (d.stepCount / 4) === 0, 'pad--now': playing && !d.muted && now === col - 1 }
              ]"
              :aria-pressed="d.rows[kind][col - 1]"
              :aria-label="t(`${nameOf(kind)}, trin ${col}`, `${nameOf(kind)}, step ${col}`)"
              :tabindex="focus.row === row && focus.col === col - 1 ? 0 : -1"
              @click="
                focus = { row, col: col - 1 };
                flip(kind, col - 1);
              "
              @keydown="onKey($event, row, col - 1)"
            />
          </span>
        </div>
      </div>

      <div v-if="missing.length" class="group">
        <span class="group__title">{{ t('Tilføj tromme', 'Add drum') }}</span>
        <div class="seg">
          <button v-for="k in missing" :key="k" type="button" class="seg__face pads__add" @click="add(k)">
            <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true">
              <path d="M8 3v10M3 8h10" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
            </svg>
            {{ nameOf(k) }} <span class="seg__hint">{{ k }}</span>
          </button>
        </div>
      </div>

      <fieldset class="group">
        <legend class="group__title">{{ t('Trin', 'Steps') }}</legend>
        <div class="seg">
          <label v-for="n in drumStepCounts" :key="n" class="seg__item">
            <input v-model.number="d.stepCount" class="seg__radio" type="radio" :name="`${uid}-steps`" :value="n" />
            <span class="seg__face">{{ n }} <span class="seg__hint">{{ t('pr. takt', 'per bar') }}</span></span>
          </label>
        </div>
      </fieldset>

      <fieldset class="group">
        <legend class="group__title">{{ t('Trommemaskine', 'Drum machine') }}</legend>
        <div class="seg">
          <label v-for="b in drumBanks" :key="b.value" class="seg__item">
            <input v-model="d.bank" class="seg__radio" type="radio" :name="`${uid}-bank`" :value="b.value" />
            <span class="seg__face">{{ b.label }}</span>
          </label>
        </div>
        <p v-if="lang === 'en'" class="card__note">
          In the code as <code>.bank("{{ d.bank }}")</code>. The same sounds as on strudel.cc.
        </p>
        <p v-else class="card__note">Står i koden som <code>.bank("{{ d.bank }}")</code>. Samme lyde som på strudel.cc.</p>
      </fieldset>

      <fieldset class="group">
        <legend class="group__title">{{ t('Styrke', 'Volume') }}</legend>
        <RangeControl v-model="d.gain" label="Gain" :min="0" :max="1.2" :step="0.01" />
      </fieldset>

      <fieldset class="group">
        <legend class="group__title">Sidechain</legend>
        <template v-if="sidechain">
          <div class="grid">
            <RangeControl v-model="d.duckDepth" :label="t('Dybde (duckdepth)', 'Depth (duckdepth)')" :min="0" :max="1" :step="0.05" />
            <RangeControl v-model="d.duckAttack" :label="t('Tilbage igen (duckattack)', 'Recovery (duckattack)')" :min="0.01" :max="0.5" :step="0.01" unit="s" />
          </div>
          <p v-if="lang === 'en'" class="card__note">
            The kick, the row marked <b>sidechain</b> above, is a pattern of its own in the code,
            <code>stortromme:</code>, so it alone pushes the pumping sounds down.
          </p>
          <p v-else class="card__note">
            Stortrommen, rækken markeret <b>sidechain</b> ovenfor, står i koden som sit eget mønster,
            <code>stortromme:</code>, så den alene trykker de pumpende lyde ned.
          </p>
        </template>
        <p v-else-if="lang === 'en'" class="card__note">
          Turn on <b>Pump with the kick</b> on an oscillator, and it ducks every time the kick hits.
        </p>
        <p v-else class="card__note">
          Slå <b>Pump med stortrommen</b> til på en oscillator, så dykker den, hver gang stortrommen slår.
        </p>
      </fieldset>

      <fieldset class="group">
        <legend class="group__title">{{ t('Visning', 'View') }}</legend>
        <div class="seg">
          <label class="seg__item">
            <input v-model="d.scope" class="seg__radio" type="checkbox" />
            <span class="seg__face">Scope <span class="seg__hint">{{ t('bølgen', 'the wave') }}</span></span>
          </label>
        </div>
      </fieldset>

      <div class="card__buttons">
        <button type="button" class="card__reset" @click="clear">{{ t('Ryd', 'Clear') }}</button>
        <button type="button" class="card__reset" @click="reset">{{ t('Nulstil', 'Reset') }}</button>
      </div>
    </div>
  </section>
</template>

<style scoped>
  .card {
    min-width: 0;
    border: 1px solid rgb(242 237 224 / 0.12);
    border-radius: 16px;
    background: rgb(10 10 9 / 0.88);
  }

  .card--muted .card__toggle {
    opacity: 0.5;
  }

  .card__head {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 12px 16px 12px 24px;
  }

  .card__toggle {
    display: flex;
    flex: 1;
    align-items: center;
    gap: 12px;
    min-width: 0;
    min-height: 48px;
    padding: 0;
    border: 0;
    background: transparent;
    color: var(--ink);
    font: inherit;
    text-align: left;
    cursor: pointer;
  }

  .card__chevron {
    flex: none;
    color: var(--ink-3);
    transition: transform 160ms var(--ease);
  }

  .card__toggle[aria-expanded='true'] .card__chevron {
    transform: rotate(90deg);
  }

  .card__title {
    flex: none;
    font-family: var(--font-display);
    font-size: 28px;
    line-height: 1;
  }

  .card__notes {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    color: var(--ink-3);
    font-family: ui-monospace, 'SF Mono', Menlo, monospace;
    font-size: 13px;
    white-space: nowrap;
    text-overflow: ellipsis;
  }

  .card__actions {
    display: flex;
    flex: none;
    gap: 6px;
  }

  .card__action,
  .card__reset {
    min-height: 34px;
    padding: 0 12px;
    border: 1px solid rgb(242 237 224 / 0.16);
    border-radius: 999px;
    background: transparent;
    color: var(--ink-2);
    font: inherit;
    font-size: 14px;
    cursor: pointer;
  }

  .card__reset {
    min-height: 40px;
    padding: 0 18px;
    border-color: rgb(242 237 224 / 0.3);
    font-size: 15px;
  }

  .card__action:hover,
  .card__reset:hover {
    color: var(--ink);
    border-color: var(--ink);
  }

  .card__action[aria-pressed='true'] {
    border-color: #ff8f7a;
    color: #ff8f7a;
  }

  .card__toggle:focus-visible,
  .card__action:focus-visible,
  .card__reset:focus-visible,
  .pad:focus-visible {
    outline: 2px solid var(--note);
    outline-offset: 3px;
  }

  .card__views {
    padding: 0 24px 16px;
  }

  .card__body {
    display: grid;
    /* One column that may be narrower than its content, so a phone does not scroll sideways */
    grid-template-columns: minmax(0, 1fr);
    gap: 32px;
    padding: 16px 24px 32px;
  }

  .card__note {
    margin: 0;
    color: var(--ink-3);
    font-size: 14px;
  }

  .card__note code {
    color: var(--ink-2);
    font-family: ui-monospace, 'SF Mono', Menlo, monospace;
    font-size: 13px;
  }

  .card__buttons {
    display: flex;
    gap: 8px;
  }

  /* The pads: a name, then one column per step */
  .pads {
    display: grid;
    gap: 8px;
  }

  .pads__row {
    display: grid;
    grid-template-columns: 172px repeat(var(--steps), minmax(0, 1fr));
    align-items: center;
    gap: 4px;
  }

  /* The name, its code, and the sidechain mark under them when there is no room */
  .pads__name {
    display: flex;
    align-items: center;
    gap: 8px;
    padding-right: 8px;
    color: var(--ink-2);
    font-size: 15px;
  }

  .pads__label {
    display: flex;
    flex: 1;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 2px 6px;
    min-width: 0;
  }

  .pads__code {
    color: var(--ink-3);
    font-family: ui-monospace, 'SF Mono', Menlo, monospace;
    font-size: 12px;
  }

  /* The kick that pumps the sound is its own pattern in the code, stortromme: */
  .pads__duck {
    padding: 0 6px;
    border: 1px solid var(--note);
    border-radius: 999px;
    color: var(--note);
    font-size: 12px;
    line-height: 1.5;
  }

  /* Always there, quiet until you point at it; a row goes with one click */
  .pads__remove {
    display: inline-grid;
    place-items: center;
    width: 28px;
    height: 28px;
    flex: none;
    padding: 0;
    border: 1px solid rgb(242 237 224 / 0.16);
    border-radius: 999px;
    background: transparent;
    color: var(--ink-3);
    cursor: pointer;
    transition: color 120ms var(--ease), border-color 120ms var(--ease);
  }

  .pads__remove:hover {
    color: #ff8f7a;
    border-color: #ff8f7a;
  }

  .pads__remove:focus-visible,
  .pads__add:focus-visible {
    outline: 2px solid var(--note);
    outline-offset: 3px;
  }

  .pads__add {
    font: inherit;
    font-size: 15px;
  }

  .pads__add:hover {
    color: var(--ink);
    border-color: var(--ink);
  }

  .pads__cell {
    display: block;
  }

  .pad {
    display: block;
    width: 100%;
    height: 40px;
    padding: 0;
    border: 1px solid rgb(242 237 224 / 0.16);
    border-radius: 6px;
    background: rgb(242 237 224 / 0.04);
    cursor: pointer;
    transition: background-color 80ms var(--ease), border-color 80ms var(--ease);
  }

  /* The first step of each beat stands out a little, so the bar is easy to count */
  .pad--beat {
    border-color: rgb(242 237 224 / 0.32);
  }

  .pad:hover {
    border-color: var(--ink);
  }

  .pad[aria-pressed='true'] {
    border-color: var(--ink);
    background: var(--ink);
  }

  /* The step that sounds now */
  .pad--now {
    box-shadow: inset 0 0 0 2px var(--note);
  }

  .pad--now[aria-pressed='true'] {
    border-color: var(--note);
    background: var(--note);
  }

  @media (max-width: 820px) {
    .card__head {
      padding: 8px 12px 8px 16px;
    }

    .card__views {
      padding: 0 16px 12px;
    }

    .card__body {
      gap: 28px;
      padding: 12px 16px 24px;
    }

    .card__notes {
      display: none;
    }

    /* On a phone the name stands above its row, so the pads get the width */
    .pads__row {
      grid-template-columns: repeat(var(--steps), minmax(0, 1fr));
      gap: 3px;
    }

    .pads__name {
      grid-column: 1 / -1;
      font-size: 14px;
    }

    .pad {
      height: 36px;
      border-radius: 4px;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .card__chevron {
      transition: none;
    }
  }
</style>
