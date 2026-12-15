<script setup lang="ts">
  /* One oscillator: notes, waveform, envelope, filter and gain. It folds out from a header
     that shows what it plays, and it can be muted or taken away. */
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
  const open = defineModel<boolean>('open', { required: true });

  const s = props.settings;
  const uid = useId();
  const { t, lang } = useLang();

  /* Opening a card makes it the one the computer keys play */
  watch(open, (now) => now && emit('activate'));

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

  /* What the folded card shows of its notes */
  const notesSummary = computed(() => gridToMini(s.grid, s.bars, s.stepCount));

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
    :class="['card', { 'card--open': open, 'card--active': active && open, 'card--muted': s.muted }]"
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
      <button
        v-else
        type="button"
        class="card__toggle"
        :aria-expanded="open"
        :aria-controls="`${uid}-body`"
        @click="open = !open"
      >
        <svg class="card__chevron" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
          <path d="M5 3l5 5-5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
        <h2 :id="`${uid}-title`" class="card__title">{{ title }}</h2>
        <svg class="card__wave" viewBox="0 0 28 24" width="24" height="20" aria-hidden="true">
          <path :d="waveform.path" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" />
        </svg>
        <code class="card__notes">{{ notesSummary }}</code>
      </button>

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
        <button
          type="button"
          class="card__action"
          :aria-pressed="s.muted"
          :title="s.muted ? t('Slå lyden til igen', 'Unmute') : t('Slå lyden fra (_$: i koden)', 'Mute (_$: in the code)')"
          @click="s.muted = !s.muted"
        >
          {{ s.muted ? t('Slået fra', 'Muted') : t('Mute', 'Mute') }}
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

    <div v-show="open" :id="`${uid}-body`" class="card__body">
      <PianoSequencer
        v-model:step-count="s.stepCount"
        v-model:bars="s.bars"
        :grid="s.grid"
        :sound="sound"
        :active="active && open"
      />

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

      <section class="group" :aria-labelledby="`${uid}-fx`">
        <h3 :id="`${uid}-fx`" class="group__title">{{ t('Effekter', 'Effects') }}</h3>
        <EffectRack :effects="s.effects" :orbit="orbit ?? null" />
      </section>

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
          {{ t('og de andre, og bliver vist, også når kortet er foldet sammen.', 'and the others, and shown even when the card is folded.') }}
        </p>
      </fieldset>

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

      <div class="group">
        <span class="group__title">{{ t('Ekstra', 'Extras') }}</span>
        <VowelSetting v-model:on="s.vowel" :vowels="s.vowels" :bars="s.bars" />
      </div>

      <button type="button" class="card__reset" @click="reset">{{ t('Nulstil', 'Reset') }}</button>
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

  /* The open card the computer keys play has a blue edge */
  .card--active {
    border-color: rgb(107 153 255 / 0.6);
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

  .card__toggle:focus-visible,
  .card__action:focus-visible,
  .card__reset:focus-visible {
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
    gap: 32px;
    padding: 16px 24px 32px;
  }

  .card__reset {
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

  .card__reset:hover {
    color: var(--ink);
    border-color: var(--ink);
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
  }

  @media (prefers-reduced-motion: reduce) {
    .card__chevron {
      transition: none;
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
