<script setup lang="ts">
  /* One oscillator, the track open in the editor: its notes, its sound, its effects and
     its channel, each under a tab, with a line above them of what it sounds like now. */
  import { gridToMini } from '~/utils/notes';
  import { newOscillator, type FilterType, type OscillatorSettings, type ViewKey, type Waveform } from '~/utils/oscillator';
  import { analyserId } from '~/utils/program';
  import { filterFnSound, type FilterFnSettings } from '~/utils/filterfn';
  import type { UserSample } from '~/utils/samples';
  import { effectSound } from '~/utils/effects';
  import type { Bilingual } from '~/composables/useLang';

  const props = defineProps<{
    settings: OscillatorSettings;
    number: number;
    active: boolean;
    canRemove: boolean;
    playing: boolean;
    /* The filter function blocks on the rack */
    fns?: FilterFnSettings[];
    /* The samples of your own it can play instead of a waveform */
    samples?: UserSample[];
    /* The orbit it plays on, Strudel's mixer channel; null for the first, shared one */
    orbit?: number | null;
    /* What the kick writes in .duckorbit(), when any oscillator pumps */
    duckorbit?: string | null;
  }>();
  const emit = defineEmits<{ activate: []; remove: [] }>();

  const s = props.settings;
  const uid = useId();
  const { t, lang } = useLang();

  const waveforms: { value: Waveform; label: Bilingual; path: string }[] = [
    { value: 'sine', label: { da: 'Sinus', en: 'Sine' }, path: 'M2 12 C6 2, 10 2, 14 12 S22 22, 26 12' },
    { value: 'triangle', label: { da: 'Trekant', en: 'Triangle' }, path: 'M2 12 L8 4 L20 20 L26 12' },
    { value: 'sawtooth', label: { da: 'Savtak', en: 'Sawtooth' }, path: 'M2 20 L14 4 L14 20 L26 4' },
    { value: 'square', label: { da: 'Firkant', en: 'Square' }, path: 'M2 20 L2 4 L14 4 L14 20 L26 20 L26 4' }
  ];
  const waveform = computed(() => waveforms.find((w) => w.value === s.waveform)!);

  const filters: { value: FilterType; label: Bilingual }[] = [
    { value: 'lpf', label: { da: 'Lavpas', en: 'Low-pass' } },
    { value: 'hpf', label: { da: 'Højpas', en: 'High-pass' } },
    { value: 'bpf', label: { da: 'Båndpas', en: 'Band-pass' } }
  ];

  /* The block's sound as Strudel's own settings, for a single note from the piano */
  const filterKeys: Record<FilterType, [string, string]> = {
    lpf: ['cutoff', 'resonance'],
    hpf: ['hcutoff', 'hresonance'],
    bpf: ['bandf', 'bandq']
  };
  /* The filter function it uses, if any */
  const fn = computed(() => props.fns?.find((x) => x.id === s.fnId) ?? null);
  /* The sample it plays, if any */
  const sample = computed(() => props.samples?.find((x) => x.id === s.sampleId) ?? null);
  const sound = computed(() => {
    const [f, q] = filterKeys[s.filter];
    return {
      s: sample.value?.name ?? s.waveform,
      ...(s.vowel ? { vowel: s.vowels[0]! } : {}),
      attack: s.attack,
      decay: s.decay,
      sustain: s.sustain,
      release: s.release,
      gain: s.gain,
      ...(fn.value ? filterFnSound(fn.value, s.fnAmount) : { [f]: s.cutoff, [q]: s.resonance }),
      ...effectSound(s.effects)
    };
  });

  /* What the header shows of its notes */
  const notesSummary = computed(() => gridToMini(s.grid, s.bars, s.stepCount));

  /* The settings under four tabs. The computer keys play the notes only while the notes
     tab is open, so they do not play into a grid out of sight. */
  type Tab = 'notes' | 'sound' | 'fx' | 'channel';
  const tabs: { value: Tab; label: Bilingual }[] = [
    { value: 'notes', label: { da: 'Noder', en: 'Notes' } },
    { value: 'sound', label: { da: 'Lyd', en: 'Sound' } },
    { value: 'fx', label: { da: 'Effekter', en: 'Effects' } },
    { value: 'channel', label: { da: 'Kanal', en: 'Channel' } }
  ];
  const tab = ref<Tab>('notes');
  const tabEls = ref<HTMLButtonElement[]>([]);
  /* The arrows, Home and End move between the tabs, as in any tab list */
  function onTabKey(e: KeyboardEvent, i: number) {
    const n = tabs.length;
    const to =
      e.key === 'ArrowRight' ? (i + 1) % n : e.key === 'ArrowLeft' ? (i - 1 + n) % n : e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : -1;
    if (to < 0) return;
    e.preventDefault();
    tab.value = tabs[to]!.value;
    tabEls.value[to]?.focus();
  }

  /* The line above the tabs: what it sounds like, without opening a tab */
  const fxOn = computed(() => s.effects.filter((e) => e.on).length);
  const filterLabel = computed(() =>
    fn.value
      ? `.${fn.value.name}(${s.fnAmount.toFixed(2)})`
      : `${tx(filters.find((f) => f.value === s.filter)!.label, lang.value)} ${Math.round(s.cutoff)} Hz`
  );

  /* Strudel's views of this oscillator alone; they stay in sight when the card is folded */
  const viewOptions: { value: ViewKey; label: Bilingual; hint: Bilingual }[] = [
    { value: 'scope', label: { da: 'Scope', en: 'Scope' }, hint: { da: 'bølgen', en: 'the wave' } },
    { value: 'spectrum', label: { da: 'Spektrum', en: 'Spectrum' }, hint: { da: 'frekvenserne', en: 'the frequencies' } },
    { value: 'pianoroll', label: { da: 'Pianoroll', en: 'Piano roll' }, hint: { da: 'tonerne', en: 'the notes' } }
  ];

  /* Back to how this oscillator started, keeping its place */
  const reset = () =>
    Object.assign(s, newOscillator(s.id, props.number - 1), {
      muted: s.muted,
      views: { ...s.views },
      name: s.name,
      fnId: s.fnId,
      fnAmount: s.fnAmount,
      sampleId: s.sampleId
    });

  /* A song names its voices, and you can name any card; otherwise it is counted */
  const fallback = computed(() => `Oscillator ${props.number}`);
  const title = computed(() => s.name || fallback.value);

  const renaming = ref(false);
  const draft = ref('');
  const nameInput = ref<HTMLInputElement>();
  async function startRename() {
    draft.value = title.value;
    renaming.value = true;
    await nextTick();
    nameInput.value?.focus();
    nameInput.value?.select();
  }
  /* An empty name, or the counted one, goes back to counting */
  function commitRename() {
    if (!renaming.value) return;
    const name = draft.value.trim();
    s.name = name && name !== fallback.value ? name : undefined;
    renaming.value = false;
  }
  const cancelRename = () => (renaming.value = false);
</script>

<template>
  <section
    :class="['card', { 'card--muted': s.muted }]"
    :aria-labelledby="`${uid}-title`"
    @pointerdown="emit('activate')"
  >
    <header class="card__head">
      <form v-if="renaming" class="card__rename" @submit.prevent="commitRename">
        <input
          ref="nameInput"
          v-model="draft"
          class="card__name"
          type="text"
          maxlength="28"
          :placeholder="fallback"
          :aria-label="t('Navn på oscillatoren', 'Oscillator name')"
          @blur="commitRename"
          @keydown.esc.prevent="cancelRename"
        />
      </form>
      <div v-else class="card__toggle">
        <h2 :id="`${uid}-title`" class="card__title">{{ title }}</h2>
        <svg class="card__wave" viewBox="0 0 28 24" width="24" height="20" aria-hidden="true">
          <path :d="waveform.path" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" />
        </svg>
        <code class="card__notes">{{ notesSummary }}</code>
      </div>

      <div class="card__actions">
        <button
          v-if="!renaming"
          type="button"
          class="card__action"
          :aria-label="t(`Omdøb ${title}`, `Rename ${title}`)"
          @click="startRename"
        >
          {{ t('Omdøb', 'Rename') }}
        </button>
        <button type="button" class="card__action" :aria-label="t(`Nulstil ${title}`, `Reset ${title}`)" @click="reset">
          {{ t('Nulstil', 'Reset') }}
        </button>
        <button
          v-if="canRemove"
          type="button"
          class="card__action"
          :aria-label="t(`Fjern ${title}`, `Remove ${title}`)"
          @click="emit('remove')"
        >
          {{ t('Fjern', 'Remove') }}
        </button>
      </div>
    </header>

    <StrudelViews
      class="card__views"
      :owner="s.id"
      :analysers="[analyserId(s)]"
      :scope="s.views.scope"
      :spectrum="s.views.spectrum"
      :pianoroll="s.views.pianoroll"
      :playing="playing && !s.muted"
      :waveform="s.waveform"
      small
    />

    <div :id="`${uid}-body`" class="card__body">
      <p class="card__sum">
        <span>{{ sample ? sample.name : tx(waveform.label, lang) }}</span>
        <span>{{ filterLabel }}</span>
        <span>Gain {{ s.gain.toFixed(2) }}</span>
        <span v-if="fxOn">{{ t(`${fxOn} ${fxOn === 1 ? 'effekt' : 'effekter'}`, `${fxOn} ${fxOn === 1 ? 'effect' : 'effects'}`) }}</span>
        <span v-if="s.sidechain">Sidechain</span>
      </p>

      <div class="tabs" role="tablist" :aria-label="t(`Indstillinger for ${title}`, `Settings for ${title}`)">
        <button
          v-for="(x, i) in tabs"
          :id="`${uid}-tab-${x.value}`"
          :key="x.value"
          ref="tabEls"
          type="button"
          role="tab"
          class="tabs__tab"
          :aria-selected="tab === x.value"
          :aria-controls="`${uid}-panel-${x.value}`"
          :tabindex="tab === x.value ? 0 : -1"
          @click="tab = x.value"
          @keydown="onTabKey($event, i)"
        >
          {{ tx(x.label, lang) }}
          <span v-if="x.value === 'fx' && fxOn" class="tabs__count">{{ fxOn }}</span>
        </button>
      </div>

      <div
        v-show="tab === 'notes'"
        :id="`${uid}-panel-notes`"
        class="card__panel"
        role="tabpanel"
        :aria-labelledby="`${uid}-tab-notes`"
      >
        <PianoSequencer
          v-model:step-count="s.stepCount"
          v-model:bars="s.bars"
          :grid="s.grid"
          :sound="sound"
          :active="active && tab === 'notes'"
        />
      </div>
      <div
        v-show="tab === 'sound'"
        :id="`${uid}-panel-sound`"
        class="card__panel"
        role="tabpanel"
        :aria-labelledby="`${uid}-tab-sound`"
      >
        <fieldset class="group">
          <legend class="group__title">{{ t('Bølgeform', 'Waveform') }}</legend>
          <div class="seg">
            <label v-for="w in waveforms" :key="w.value" class="seg__item">
              <input
                class="seg__radio"
                type="radio"
                :name="`${uid}-waveform`"
                :value="w.value"
                :checked="!sample && s.waveform === w.value"
                @change="s.waveform = w.value; s.sampleId = null"
              />
              <span class="seg__face">
                <svg viewBox="0 0 28 24" width="28" height="24" aria-hidden="true">
                  <path :d="w.path" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" />
                </svg>
                {{ tx(w.label, lang) }}
              </span>
            </label>
          </div>
          <div v-if="samples?.length" class="seg seg--samples">
            <span class="group__sub">{{ t('eller en sample', 'or a sample') }}</span>
            <label v-for="x in samples" :key="x.id" class="seg__item">
              <input
                class="seg__radio"
                type="radio"
                :name="`${uid}-waveform`"
                :value="`sample:${x.id}`"
                :checked="s.sampleId === x.id"
                @change="s.sampleId = x.id"
              />
              <span class="seg__face"><code>{{ x.name }}</code></span>
            </label>
          </div>
        </fieldset>

        <fieldset class="group">
          <legend class="group__title">Envelope</legend>
          <EnvelopeCurve v-bind="{ attack: s.attack, decay: s.decay, sustain: s.sustain, release: s.release }" />
          <div class="grid">
            <RangeControl v-model="s.attack" label="Attack" :min="0" :max="1" :step="0.005" unit="s" :digits="3" />
            <RangeControl v-model="s.decay" label="Decay" :min="0" :max="1.5" :step="0.01" unit="s" />
            <RangeControl v-model="s.sustain" label="Sustain" :min="0" :max="1" :step="0.01" />
            <RangeControl v-model="s.release" label="Release" :min="0" :max="2" :step="0.01" unit="s" />
            <RangeControl v-model="s.clip" :label="t('Tonelængde (clip)', 'Note length (clip)')" :min="0.05" :max="1" :step="0.05" />
          </div>
        </fieldset>

        <fieldset class="group">
          <legend class="group__title">Filter</legend>
          <div v-if="fns?.length" class="seg" role="radiogroup" :aria-label="t('Hvilket filter', 'Which filter')">
            <label class="seg__item">
              <input v-model="s.fnId" class="seg__radio" type="radio" :name="`${uid}-fn`" :value="null" />
              <span class="seg__face">{{ t('Sit eget', 'Its own') }}</span>
            </label>
            <label v-for="x in fns" :key="x.id" class="seg__item">
              <input v-model="s.fnId" class="seg__radio" type="radio" :name="`${uid}-fn`" :value="x.id" />
              <span class="seg__face"><code>.{{ x.name }}()</code></span>
            </label>
          </div>
          <template v-if="fn">
            <RangeControl v-model="s.fnAmount" :label="t(`Hvor meget det åbner (x i .${fn.name}(x))`, `How far it opens (x in .${fn.name}(x))`)" :min="0" :max="1" :step="0.01" />
          </template>
          <template v-else>
            <div class="seg">
              <label v-for="f in filters" :key="f.value" class="seg__item">
                <input v-model="s.filter" class="seg__radio" type="radio" :name="`${uid}-filter`" :value="f.value" />
                <span class="seg__face">{{ tx(f.label, lang) }}</span>
              </label>
            </div>
            <div class="grid">
              <RangeControl v-model="s.cutoff" :label="t('Frekvens', 'Cutoff')" :min="40" :max="16000" log unit="Hz" :digits="0" />
              <RangeControl v-model="s.resonance" :label="t('Resonans', 'Resonance')" :min="0" :max="30" :step="0.5" :digits="1" />
            </div>
          </template>
        </fieldset>

        <fieldset class="group">
          <legend class="group__title">{{ t('Styrke', 'Level') }}</legend>
          <RangeControl v-model="s.gain" label="Gain" :min="0" :max="1.2" :step="0.01" />
        </fieldset>
      </div>
      <div
        v-show="tab === 'fx'"
        :id="`${uid}-panel-fx`"
        class="card__panel"
        role="tabpanel"
        :aria-labelledby="`${uid}-tab-fx`"
      >
        <section class="group" :aria-labelledby="`${uid}-tab-fx`">
          <EffectRack :effects="s.effects" :orbit="orbit ?? null" />
        </section>
      </div>
      <div
        v-show="tab === 'channel'"
        :id="`${uid}-panel-channel`"
        class="card__panel"
        role="tabpanel"
        :aria-labelledby="`${uid}-tab-channel`"
      >
        <fieldset class="group">
          <legend class="group__title">Sidechain</legend>
          <div class="seg">
            <label class="seg__item">
              <input v-model="s.sidechain" class="seg__radio" type="checkbox" />
              <span class="seg__face">{{ t('Pump med stortrommen', 'Pump with the kick') }}</span>
            </label>
          </div>
          <p class="card__note">
            {{
              t(
                'Lyden dykker, hver gang stortrommen slår, og kommer op igen imellem. Den spiller på sin egen kanal,',
                'The sound dips every time the kick hits and comes back up in between. It plays on its own orbit,'
              )
            }}
            <code>.orbit({{ orbit ?? 2 }})</code>{{ t(', og stortrommen trykker kanalen ned med', ', and the kick pushes that orbit down with') }}
            <code>.duckorbit({{ duckorbit ?? orbit ?? 2 }})</code>.
            {{
              t(
                'Hvor dybt den dykker, og hvor hurtigt den kommer op igen, sætter du på trommerne.',
                'How deep it dips and how fast it comes back up are set on the drums.'
              )
            }}
          </p>
        </fieldset>

        <fieldset class="group">
          <legend class="group__title">{{ t('Visning', 'Views') }}</legend>
          <div class="seg">
            <label v-for="v in viewOptions" :key="v.value" class="seg__item">
              <input v-model="s.views[v.value]" class="seg__radio" type="checkbox" />
              <span class="seg__face">{{ tx(v.label, lang) }} <span class="seg__hint">{{ tx(v.hint, lang) }}</span></span>
            </label>
          </div>
          <p class="card__note">
            {{ t('Står i koden som', 'Written in the code as') }} <code>._scope()</code>
            {{ t('og de andre, og bliver vist øverst på sporet.', 'and the others, and shown at the top of the track.') }}
          </p>
        </fieldset>

        <div class="group">
          <span class="group__title">{{ t('Ekstra', 'Extras') }}</span>
          <VowelSetting v-model:on="s.vowel" :vowels="s.vowels" :bars="s.bars" />
        </div>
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
    transition: border-color 150ms var(--ease);
  }

  .card--muted .card__toggle {
    opacity: 0.5;
  }

  /* Head, views and body share one left edge, 24 in from the card */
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
  }



  .card__title {
    flex: none;
    font-family: var(--font-display);
    font-size: 28px;
    line-height: 1;
  }

  .card__wave {
    flex: none;
    color: var(--note);
  }

  /* The notes shorten with an ellipsis; as a flex item it may shrink below its text */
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

  .card__rename {
    display: flex;
    flex: 1;
    min-width: 0;
    min-height: 48px;
    align-items: center;
    padding-left: 28px;
  }

  .card__name {
    width: 100%;
    max-width: 22ch;
    padding: 0 0 2px;
    border: 0;
    border-bottom: 1px solid var(--note);
    background: transparent;
    color: var(--ink);
    font-family: var(--font-display);
    font-size: 28px;
    line-height: 1;
  }

  .card__name:focus-visible {
    outline: none;
  }

  .card__actions {
    display: flex;
    flex: none;
    gap: 6px;
  }

  .card__action {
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

  .card__action:hover {
    color: var(--ink);
    border-color: var(--ink);
  }

  .card__action[aria-pressed='true'] {
    border-color: #ff8f7a;
    color: #ff8f7a;
  }

  .card__action:focus-visible {
    outline: 2px solid var(--note);
    outline-offset: 3px;
  }

  .card__views {
    padding: 0 24px 16px;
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

  .card__body {
    display: grid;
    /* One column that may be narrower than its content, so a phone does not scroll sideways */
    grid-template-columns: minmax(0, 1fr);
    gap: 20px;
    padding: 0 24px 32px;
  }

  /* What it sounds like now, in a row of small facts */
  .card__sum {
    display: flex;
    flex-wrap: wrap;
    gap: 6px 20px;
    margin: 0;
    color: var(--ink-3);
    font-size: 14px;
  }

  /* The line under the tabs is a shadow, so the tab underlines can sit on it without
     spilling out of the row and giving it a scrollbar */
  .tabs {
    display: flex;
    gap: 4px;
    overflow-x: auto;
    overflow-y: hidden;
    box-shadow: inset 0 -1px 0 rgb(242 237 224 / 0.12);
  }

  .tabs__tab {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    min-height: 44px;
    padding: 0 16px;
    border: 0;
    border-bottom: 2px solid transparent;
    background: transparent;
    color: var(--ink-3);
    font: inherit;
    font-size: 16px;
    white-space: nowrap;
    cursor: pointer;
  }

  .tabs__tab:hover {
    color: var(--ink);
  }

  .tabs__tab[aria-selected='true'] {
    border-bottom-color: var(--note);
    color: var(--ink);
  }

  .tabs__tab:focus-visible {
    outline: 2px solid var(--note);
    outline-offset: -2px;
  }

  .tabs__count {
    min-width: 20px;
    padding: 0 6px;
    border-radius: 999px;
    background: rgb(107 153 255 / 0.2);
    color: var(--ink);
    font-size: 12px;
    line-height: 20px;
    text-align: center;
  }

  .card__panel {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 32px;
    padding-top: 4px;
  }



  @media (max-width: 820px) {
    /* The name on its own line, the buttons under it */
    .card__head {
      flex-wrap: wrap;
      padding: 8px 12px 8px 16px;
    }

    .card__toggle {
      flex-basis: 100%;
    }

    .tabs__tab {
      padding: 0 12px;
      font-size: 15px;
    }

    .card__views {
      padding: 0 16px 12px;
    }

    .card__body {
      gap: 16px;
      padding: 0 16px 24px;
    }

    .card__panel {
      gap: 28px;
    }

    .card__notes {
      display: none;
    }
  }


  .seg--samples {
    align-items: center;
  }

  .group__sub {
    color: var(--ink-3);
    font-size: 14px;
  }

  .seg--samples code {
    font-family: ui-monospace, 'SF Mono', Menlo, monospace;
    font-size: 14px;
  }
</style>
