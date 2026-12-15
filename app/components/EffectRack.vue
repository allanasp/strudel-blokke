<script setup lang="ts">
  /* The effect rack on one oscillator. Tilføj effekt adds a module, one of each kind at most;
     a module can be bypassed, which leaves it out of the code, or taken away. */
  import {
    delayNotes,
    effectKinds,
    effectMethods,
    effectNames,
    needsOrbit,
    newEffect,
    type DelayNote,
    type Effect,
    type EffectKind
  } from '~/utils/effects';
  import type { Bilingual } from '~/composables/useLang';

  const props = defineProps<{
    effects: Effect[];
    /* The orbit the oscillator plays on, for the note under the modules */
    orbit: number | null;
  }>();

  const uid = useId();
  const { t, lang } = useLang();

  const name = (kind: EffectKind) => tx(effectNames[kind], lang.value);

  /* The kinds not on the rack yet */
  const free = computed(() => effectKinds.filter((k) => !props.effects.some((e) => e.kind === k)));

  const delayLabels: Record<DelayNote, Bilingual> = {
    '1/4': { da: '1/4', en: '1/4' },
    '3/16': { da: 'punkteret 1/8', en: 'dotted 1/8' },
    '1/8': { da: '1/8', en: '1/8' },
    '1/16': { da: '1/16', en: '1/16' }
  };

  const menuOpen = ref(false);
  const addButton = ref<HTMLButtonElement>();
  const menu = ref<HTMLElement>();
  const list = ref<HTMLElement>();

  async function openMenu() {
    menuOpen.value = !menuOpen.value;
    if (!menuOpen.value) return;
    await nextTick();
    menu.value?.querySelector<HTMLButtonElement>('button')?.focus();
  }

  async function closeMenu() {
    menuOpen.value = false;
    await nextTick();
    addButton.value?.focus();
  }

  /* A new module goes at the end, and its first control takes the focus */
  async function add(kind: EffectKind) {
    props.effects.push(newEffect(kind));
    menuOpen.value = false;
    await nextTick();
    list.value?.querySelector<HTMLElement>(`[data-fx='${kind}'] .fx__body input`)?.focus();
  }

  /* Taking one away leaves the focus on the add button, which is there again now */
  async function remove(kind: EffectKind) {
    const i = props.effects.findIndex((e) => e.kind === kind);
    if (i >= 0) props.effects.splice(i, 1);
    await nextTick();
    addButton.value?.focus();
  }

  const ownOrbit = computed(() => needsOrbit(props.effects));
</script>

<template>
  <div class="fx-rack">
    <ul v-if="effects.length" ref="list" class="fx-rack__list">
      <li
        v-for="e in effects"
        :key="e.kind"
        :data-fx="e.kind"
        :class="['fx', { 'fx--off': !e.on }]"
        :aria-labelledby="`${uid}-${e.kind}`"
      >
        <div class="fx__head">
          <h4 :id="`${uid}-${e.kind}`" class="fx__name">{{ name(e.kind) }}</h4>
          <code class="fx__method">{{ effectMethods[e.kind] }}</code>
          <div class="fx__actions">
            <button
              type="button"
              class="fx__action"
              :aria-pressed="!e.on"
              :aria-label="`Bypass ${name(e.kind)}`"
              :title="e.on ? t('Slå effekten fra uden at fjerne den', 'Turn the effect off without removing it') : t('Slå effekten til igen', 'Turn the effect back on')"
              @click="e.on = !e.on"
            >
              {{ e.on ? 'Bypass' : t('Slået fra', 'Bypassed') }}
            </button>
            <button
              type="button"
              class="fx__action"
              :aria-label="t(`Fjern ${name(e.kind)}`, `Remove ${name(e.kind)}`)"
              @click="remove(e.kind)"
            >
              {{ t('Fjern', 'Remove') }}
            </button>
          </div>
        </div>

        <div class="fx__body">
          <template v-if="e.kind === 'delay'">
            <div class="grid">
              <RangeControl v-model="e.amount" :label="t('Mængde (delay)', 'Amount (delay)')" :min="0" :max="1" :step="0.01" />
              <RangeControl v-model="e.feedback" :label="t('Gentagelser (delayfeedback)', 'Repeats (delayfeedback)')" :min="0" :max="0.95" :step="0.01" />
            </div>
            <fieldset class="fx__time">
              <legend class="fx__legend">{{ t('Tid (delaysync), i nodeværdier', 'Time (delaysync), as note values') }}</legend>
              <div class="seg">
                <label v-for="n in delayNotes" :key="n" class="seg__item">
                  <input v-model="e.time" class="seg__radio" type="radio" :name="`${uid}-delay-time`" :value="n" />
                  <span class="seg__face">{{ tx(delayLabels[n], lang) }}</span>
                </label>
              </div>
            </fieldset>
          </template>
          <div v-else-if="e.kind === 'room'" class="grid">
            <RangeControl v-model="e.amount" :label="t('Mængde (room)', 'Amount (room)')" :min="0" :max="1" :step="0.01" />
            <RangeControl v-model="e.size" :label="t('Rummets størrelse (roomsize)', 'Room size (roomsize)')" :min="0.5" :max="10" :step="0.1" :digits="1" />
          </div>
          <div v-else-if="e.kind === 'distort'" class="grid">
            <RangeControl v-model="e.amount" :label="t('Mængde (distort)', 'Amount (distort)')" :min="0" :max="10" :step="0.1" :digits="1" />
            <RangeControl v-model="e.volume" :label="t('Styrke bagefter (distortvol)', 'Level after (distortvol)')" :min="0" :max="1" :step="0.01" />
          </div>
          <div v-else class="grid">
            <RangeControl v-model="e.bits" :label="t('Bits (crush), færre er grovere', 'Bits (crush), fewer is rougher')" :min="1" :max="16" :step="1" :digits="0" />
            <RangeControl v-model="e.coarse" :label="t('Færre samples (coarse)', 'Fewer samples (coarse)')" :min="1" :max="32" :step="1" :digits="0" />
          </div>
        </div>
      </li>
    </ul>

    <div v-if="free.length" class="fx-rack__add">
      <button
        ref="addButton"
        type="button"
        class="fx-rack__button"
        :aria-expanded="menuOpen"
        :aria-controls="`${uid}-menu`"
        @click="openMenu"
      >
        <span aria-hidden="true">+</span> {{ t('Tilføj effekt', 'Add effect') }}
      </button>
      <div
        v-show="menuOpen"
        :id="`${uid}-menu`"
        ref="menu"
        class="fx-rack__menu"
        role="group"
        :aria-label="t('Vælg en effekt', 'Choose an effect')"
        @keydown.esc.prevent="closeMenu"
      >
        <button v-for="k in free" :key="k" type="button" class="fx-rack__pick" @click="add(k)">
          {{ name(k) }} <code>{{ effectMethods[k] }}</code>
        </button>
      </div>
    </div>

    <p class="fx-rack__note">
      <template v-if="ownOrbit && orbit != null">
        {{
          t(
            'Ekko og rumklang hører til kanalen i Strudel, så oscillatoren spiller på sin egen,',
            'Echo and reverb belong to the orbit in Strudel, so this oscillator plays on one of its own,'
          )
        }}
        <code>.orbit({{ orbit }})</code>{{ t(', og deler dem ikke med de andre.', ', and does not share them with the others.') }}
      </template>
      {{
        t(
          'Rækkefølgen af modulerne er kun visning. Strudel kører effekterne i sin egen faste rækkefølge.',
          'The order of the modules is only how they are shown. Strudel runs the effects in its own fixed order.'
        )
      }}
    </p>
  </div>
</template>

<style scoped>
  .fx-rack {
    display: grid;
    gap: 16px;
  }

  .fx-rack__list {
    display: grid;
    gap: 12px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .fx {
    min-width: 0;
    border: 1px solid rgb(242 237 224 / 0.12);
    border-radius: 12px;
    background: rgb(242 237 224 / 0.03);
  }

  /* A bypassed module stays with its settings, its edge dashed and its name dimmed;
     the text keeps its contrast, since the sliders can still be set */
  .fx--off {
    border-style: dashed;
    background: transparent;
  }

  .fx--off .fx__name {
    color: var(--ink-3);
  }

  .fx__head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 12px;
    padding: 10px 12px 0 16px;
  }

  .fx__name {
    margin: 0;
    font-family: var(--font-display);
    font-size: 22px;
    line-height: 1;
  }

  .fx__method {
    color: var(--ink-3);
    font-family: ui-monospace, 'SF Mono', Menlo, monospace;
    font-size: 13px;
  }

  .fx__actions {
    display: flex;
    gap: 6px;
    margin-left: auto;
  }

  .fx__action,
  .fx-rack__button,
  .fx-rack__pick {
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

  .fx__action:hover,
  .fx-rack__button:hover,
  .fx-rack__pick:hover {
    color: var(--ink);
    border-color: var(--ink);
  }

  /* Bypassed, the button shows it in the same colour as a muted card */
  .fx__action[aria-pressed='true'] {
    border-color: #ff8f7a;
    color: #ff8f7a;
  }

  .fx__action:focus-visible,
  .fx-rack__button:focus-visible,
  .fx-rack__pick:focus-visible {
    outline: 2px solid var(--note);
    outline-offset: 3px;
  }

  .fx__body {
    display: grid;
    gap: 16px;
    padding: 12px 16px 16px;
  }

  .fx__time {
    min-width: 0;
    margin: 0;
    padding: 0;
    border: 0;
  }

  .fx__legend {
    margin-bottom: 8px;
    padding: 0;
    color: var(--ink-2);
    font-size: 14px;
  }

  .fx-rack__add {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
  }

  .fx-rack__button {
    min-height: 40px;
    border-color: rgb(242 237 224 / 0.3);
    font-size: 15px;
  }

  .fx-rack__menu {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }

  .fx-rack__pick code {
    color: var(--ink-3);
    font-family: ui-monospace, 'SF Mono', Menlo, monospace;
    font-size: 13px;
  }

  .fx-rack__note {
    margin: 0;
    color: var(--ink-3);
    font-size: 14px;
  }

  .fx-rack__note code {
    color: var(--ink-2);
    font-family: ui-monospace, 'SF Mono', Menlo, monospace;
    font-size: 13px;
  }

  @media (max-width: 480px) {
    .fx__head {
      padding: 10px 10px 0 12px;
    }

    .fx__body {
      padding: 12px 12px 14px;
    }
  }
</style>
