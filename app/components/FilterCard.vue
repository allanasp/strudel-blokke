<script setup lang="ts">
  /* The filter function block: a filter with its own envelope, under a name of your own.
     register() makes it a function, and every oscillator that turns it on calls it with
     its own x, like .acid(0.5), so one sound can be shared and tuned in one place. */
  import { ownFnNames, validFnName, newFilterFn, type FilterFnSettings, type FnFilter } from '~/utils/filterfn';
  import type { Bilingual } from '~/composables/useLang';

  /* taken: the names the other filter functions have */
  const props = defineProps<{ settings: FilterFnSettings; users: number; taken: string[] }>();
  const emit = defineEmits<{ remove: [] }>();
  const open = defineModel<boolean>('open', { required: true });

  const f = props.settings;
  const uid = useId();
  const { t, lang } = useLang();

  const types: { value: FnFilter; label: Bilingual }[] = [
    { value: 'lp', label: { da: 'Lavpas', en: 'Low-pass' } },
    { value: 'hp', label: { da: 'Højpas', en: 'High-pass' } },
    { value: 'bp', label: { da: 'Båndpas', en: 'Band-pass' } }
  ];

  /* The name is checked before it is used: it must be a name JavaScript allows, and not
     one Strudel already has, or register() would write over lpf, gain or the like */
  const draft = ref(f.name);
  ownFnNames.add(f.name);
  const nameError = ref('');
  watch(
    () => f.name,
    (n) => (draft.value = n)
  );
  async function rename() {
    const name = draft.value.trim();
    if (name === f.name) return (nameError.value = '');
    if (!validFnName(name)) {
      nameError.value = t(
        'Brug bogstaver, tal og _, højst 20 tegn, og start med et bogstav.',
        'Use letters, digits and _, at most 20, starting with a letter.'
      );
      return;
    }
    if (props.taken.includes(name)) {
      nameError.value = t(
        `En anden filterfunktion hedder allerede ${name}.`,
        `Another filter function is already called ${name}.`
      );
      return;
    }
    /* A name a block made before is in Strudel by now, and may be used again */
    const { silence } = await import('@strudel/web');
    if (!ownFnNames.has(name) && name in (silence as object)) {
      nameError.value = t(
        `Strudel har allerede en funktion, der hedder ${name}. Vælg et andet navn.`,
        `Strudel already has a function called ${name}. Pick another name.`
      );
      return;
    }
    nameError.value = '';
    ownFnNames.add(name);
    f.name = name;
  }

  const reset = () => Object.assign(f, newFilterFn(f.id, f.name));
</script>

<template>
  <section class="card" :aria-labelledby="`${uid}-title`">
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
        <h2 :id="`${uid}-title`" class="card__title">{{ t('Filterfunktion', 'Filter function') }}</h2>
        <code class="card__notes">.{{ f.name }}(x)</code>
      </button>

      <div class="card__actions">
        <button type="button" class="card__action" :aria-label="t('Fjern filterfunktionen', 'Remove the filter function')" @click="emit('remove')">
          {{ t('Fjern', 'Remove') }}
        </button>
      </div>
    </header>

    <div v-show="open" :id="`${uid}-body`" class="card__body">
      <p class="card__note">
        <template v-if="lang === 'en'">
          A filter that opens on every note and closes again, the squelch of acid bass. It is written once with
          <code>register('{{ f.name }}', …)</code>, and an oscillator uses it with <code>.{{ f.name }}(x)</code> under
          Filter, where x from 0 to 1 says how far it opens. The same idea as <code>acidenv</code> in Switch Angel’s
          scripts, but written with Strudel’s own functions, so the code plays anywhere.
        </template>
        <template v-else>
          Et filter, der åbner på hver tone og lukker igen, den kvækkende acid-bas. Det skrives én gang med
          <code>register('{{ f.name }}', …)</code>, og en oscillator bruger det med <code>.{{ f.name }}(x)</code> under
          Filter, hvor x fra 0 til 1 siger, hvor meget det åbner. Samme idé som <code>acidenv</code> i Switch Angels
          scripts, men skrevet med Strudels egne funktioner, så koden spiller alle steder.
        </template>
      </p>
      <p v-if="users === 0" class="card__note card__note--hint">
        {{ t('Ingen oscillator bruger den endnu. Slå den til under Filter på en oscillator.', 'No oscillator uses it yet. Turn it on under Filter on an oscillator.') }}
      </p>

      <fieldset class="group">
        <legend class="group__title">{{ t('Navn', 'Name') }}</legend>
        <form class="name" @submit.prevent="rename">
          <input
            v-model="draft"
            class="name__input"
            type="text"
            spellcheck="false"
            autocomplete="off"
            maxlength="20"
            :aria-label="t('Funktionens navn', 'The function’s name')"
            :aria-invalid="!!nameError"
            :aria-describedby="`${uid}-name-error`"
            @blur="rename"
          />
          <button type="submit" class="card__reset">{{ t('Brug navnet', 'Use the name') }}</button>
        </form>
        <p :id="`${uid}-name-error`" class="card__note card__note--error" role="alert">{{ nameError }}</p>
      </fieldset>

      <fieldset class="group">
        <legend class="group__title">Filter</legend>
        <div class="seg">
          <label v-for="ty in types" :key="ty.value" class="seg__item">
            <input v-model="f.type" class="seg__radio" type="radio" :name="`${uid}-type`" :value="ty.value" />
            <span class="seg__face">{{ tx(ty.label, lang) }}</span>
          </label>
        </div>
        <div class="grid">
          <RangeControl v-model="f.cutoff" :label="t('Frekvens i ro', 'Resting cutoff')" :min="40" :max="4000" log unit="Hz" :digits="0" />
          <RangeControl v-model="f.resonance" :label="t('Resonans', 'Resonance')" :min="0" :max="25" :step="0.5" :digits="1" />
        </div>
      </fieldset>

      <fieldset class="group">
        <legend class="group__title">{{ t('Kurven', 'The envelope') }}</legend>
        <div class="grid">
          <RangeControl v-model="f.depth" :label="t('Dybde (x gange)', 'Depth (x times)')" :min="0" :max="12" :step="0.1" :digits="1" />
          <RangeControl v-model="f.attack" label="Attack" :min="0" :max="0.5" :step="0.005" unit="s" :digits="3" />
          <RangeControl v-model="f.decay" label="Decay" :min="0.02" :max="1" :step="0.01" unit="s" />
          <RangeControl v-model="f.sustain" label="Sustain" :min="0" :max="1" :step="0.01" />
        </div>
      </fieldset>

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
  .card__note--hint {
    color: var(--note);
  }

  .card__note--error:empty {
    display: none;
  }

  .card__note--error {
    color: #ff8a7a;
  }

  .name {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    align-items: center;
  }

  .name__input {
    min-height: 36px;
    width: 14ch;
    padding: 0 12px;
    border: 1px solid rgb(242 237 224 / 0.16);
    border-radius: 8px;
    background: rgb(242 237 224 / 0.04);
    color: var(--ink);
    font-family: ui-monospace, 'SF Mono', Menlo, monospace;
    font-size: 15px;
  }

  .name__input:focus-visible {
    outline: 2px solid var(--note);
    outline-offset: 2px;
  }

  .name__input[aria-invalid='true'] {
    border-color: #ff8a7a;
  }

</style>
