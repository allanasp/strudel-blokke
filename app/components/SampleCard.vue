<script setup lang="ts">
  /* The sample block: sound files of your own, which an oscillator plays instead of its
     waveform, up and down from the note each one sounds at. The files are kept in this
     browser and never sent anywhere. */
  import {
    MAX_SAMPLES,
    MAX_SAMPLE_BYTES,
    noteMidi,
    reservedSoundNames,
    rootNotes,
    validSampleName,
    type UserSample
  } from '~/utils/samples';

  /* users: how many oscillators play each sample, by id */
  const props = defineProps<{ users: Record<number, number> }>();
  const open = defineModel<boolean>('open', { required: true });

  const uid = useId();
  const { t, lang } = useLang();
  const { samples, add, update, remove } = useSamples();
  const { preview } = useStrudel();

  const input = ref<HTMLInputElement | null>(null);
  const problems = ref<string[]>([]);
  const busy = ref(false);
  const dragging = ref(false);

  const mb = Math.round(MAX_SAMPLE_BYTES / 1024 / 1024);
  async function take(files: File[]) {
    if (!files.length) return;
    busy.value = true;
    const failed = await add(files);
    busy.value = false;
    problems.value = failed.map(({ file, reason }) =>
      reason === 'full'
        ? t(`${file}: der er plads til ${MAX_SAMPLES} samples.`, `${file}: there is room for ${MAX_SAMPLES} samples.`)
        : reason === 'big'
          ? t(`${file}: filen er over ${mb} MB.`, `${file}: the file is over ${mb} MB.`)
          : t(`${file}: browseren kan ikke afspille filen.`, `${file}: the browser cannot play the file.`)
    );
  }

  function pick() {
    input.value?.click();
  }
  /* The add button on the rack opens the file picker through this */
  defineExpose({ pick });

  async function onPick(e: Event) {
    const el = e.target as HTMLInputElement;
    await take([...(el.files ?? [])]);
    el.value = '';
  }

  async function onDrop(e: DragEvent) {
    dragging.value = false;
    await take([...(e.dataTransfer?.files ?? [])].filter((f) => f.type.startsWith('audio/') || /\.(wav|mp3|ogg|flac|m4a|aiff?)$/i.test(f.name)));
  }

  /* A name is checked like a filter function's: one Strudel plays by, and not one it
     already has a sound for */
  const drafts = reactive<Record<number, string>>({});
  const nameErrors = reactive<Record<number, string>>({});
  const draftOf = (s: UserSample) => drafts[s.id] ?? s.name;
  async function rename(s: UserSample) {
    const name = draftOf(s).trim().toLowerCase();
    drafts[s.id] = name;
    if (name === s.name) return (nameErrors[s.id] = '');
    if (!validSampleName(name)) {
      nameErrors[s.id] = t(
        'Brug små bogstaver, tal og _, højst 24 tegn, og start med et bogstav.',
        'Use lower-case letters, digits and _, at most 24, starting with a letter.'
      );
      return;
    }
    const ours = samples.some((x) => x.name === name);
    const { soundMap } = await import('@strudel/web');
    const strudelHas = name in ((soundMap as { get: () => Record<string, unknown> }).get() ?? {});
    if (ours || reservedSoundNames.has(name) || strudelHas) {
      nameErrors[s.id] = t(`Der er allerede en lyd, der hedder ${name}.`, `There is already a sound called ${name}.`);
      return;
    }
    nameErrors[s.id] = '';
    await update(s.id, { name });
  }

  const play = (s: UserSample) => preview(noteMidi(s.root), { s: s.name, gain: 0.8 });

  async function drop(s: UserSample) {
    delete drafts[s.id];
    delete nameErrors[s.id];
    await remove(s.id);
  }

  const seconds = (d: number) => `${d < 10 ? d.toFixed(2) : d.toFixed(1)} s`;
  const summary = computed(() => samples.map((s) => s.name).join(' ') || t('ingen endnu', 'none yet'));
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
        <h2 :id="`${uid}-title`" class="card__title">Samples</h2>
        <code class="card__notes">{{ summary }}</code>
      </button>
    </header>

    <div v-show="open" :id="`${uid}-body`" class="card__body">
      <p class="card__note">
        <template v-if="lang === 'en'">
          Sound files of your own, like a kick, a voice or a chord. An oscillator picks one under Waveform and plays it
          instead, as <code>s("name")</code>, higher or lower from its root, the note it sounds at as it is. The files stay
          in this browser and are kept here for next time; they are not uploaded anywhere.
        </template>
        <template v-else>
          Dine egne lydfiler, fx en kick, en stemme eller en akkord. En oscillator vælger en af dem under Bølgeform og
          spiller den i stedet, som <code>s("navn")</code>, højere eller lavere fra grundtonen, den tone den lyder i, som den er.
          Filerne bliver i denne browser og gemmes her til næste gang; de bliver ikke sendt nogen steder hen.
        </template>
      </p>

      <div
        :class="['drop', { 'drop--over': dragging }]"
        @dragover.prevent="dragging = true"
        @dragleave="dragging = false"
        @drop.prevent="onDrop"
      >
        <input
          ref="input"
          class="drop__input"
          type="file"
          accept="audio/*,.wav,.mp3,.ogg,.flac,.m4a,.aif,.aiff"
          multiple
          tabindex="-1"
          aria-hidden="true"
          @change="onPick"
        />
        <button type="button" class="card__reset" :disabled="busy || samples.length >= MAX_SAMPLES" @click="pick">
          {{ busy ? t('Læser filerne …', 'Reading the files …') : t('Vælg lydfiler', 'Choose sound files') }}
        </button>
        <span class="drop__hint">
          {{ t(`eller træk dem herind · wav, mp3, ogg, flac · højst ${mb} MB hver`, `or drag them here · wav, mp3, ogg, flac · up to ${mb} MB each`) }}
        </span>
      </div>
      <ul v-if="problems.length" class="card__problems" role="alert">
        <li v-for="p in problems" :key="p">{{ p }}</li>
      </ul>

      <ul v-if="samples.length" class="list">
        <li v-for="s in samples" :key="s.id" class="item">
          <button type="button" class="item__play" :aria-label="t(`Spil ${s.name}`, `Play ${s.name}`)" @click="play(s)">
            <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
              <path d="M5 3.2v9.6L12.5 8 5 3.2Z" fill="currentColor" />
            </svg>
          </button>
          <form class="item__name" @submit.prevent="rename(s)">
            <input
              :value="draftOf(s)"
              class="name__input"
              type="text"
              spellcheck="false"
              autocomplete="off"
              maxlength="24"
              :aria-label="t(`Navnet på ${s.fileName}`, `The name of ${s.fileName}`)"
              :aria-invalid="!!nameErrors[s.id]"
              :aria-describedby="`${uid}-err-${s.id}`"
              @input="drafts[s.id] = ($event.target as HTMLInputElement).value"
              @blur="rename(s)"
            />
          </form>
          <label class="item__root">
            <span class="item__label">{{ t('Grundtone', 'Root') }}</span>
            <select
              class="item__select"
              :value="s.root"
              :aria-label="t(`Tonen ${s.name} lyder i`, `The note ${s.name} sounds at`)"
              @change="update(s.id, { root: ($event.target as HTMLSelectElement).value })"
            >
              <option v-for="n in rootNotes" :key="n" :value="n">{{ n }}</option>
            </select>
          </label>
          <span class="item__meta">
            {{ seconds(s.duration) }}
            <template v-if="props.users[s.id]"> · {{ t(`${props.users[s.id]} bruger den`, `${props.users[s.id]} using it`) }}</template>
          </span>
          <button type="button" class="card__action" :aria-label="t(`Fjern ${s.name}`, `Remove ${s.name}`)" @click="drop(s)">
            {{ t('Fjern', 'Remove') }}
          </button>
          <p :id="`${uid}-err-${s.id}`" class="card__note card__note--error item__error" role="alert">{{ nameErrors[s.id] }}</p>
        </li>
      </ul>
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

  .card__toggle:focus-visible,
  .card__action:focus-visible,
  .card__reset:focus-visible,
  .item__play:focus-visible,
  .item__select:focus-visible {
    outline: 2px solid var(--note);
    outline-offset: 3px;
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

  .card__note--error {
    color: #ff8a7a;
  }

  .card__note--error:empty {
    display: none;
  }

  .card__problems {
    margin: -16px 0 0;
    padding: 0;
    list-style: none;
    color: #ff8a7a;
    font-size: 14px;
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

  .card__reset:hover:not(:disabled) {
    color: var(--ink);
    border-color: var(--ink);
  }

  .card__reset:disabled {
    opacity: 0.5;
    cursor: default;
  }

  /* Files can be dropped anywhere on the dashed box */
  .drop {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 12px 16px;
    padding: 20px;
    border: 1px dashed rgb(242 237 224 / 0.24);
    border-radius: 12px;
    transition: border-color 120ms var(--ease), background-color 120ms var(--ease);
  }

  .drop--over {
    border-color: var(--note);
    background: rgb(107 153 255 / 0.08);
  }

  .drop__input {
    display: none;
  }

  .drop__hint {
    color: var(--ink-3);
    font-size: 14px;
  }

  .list {
    display: grid;
    gap: 12px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .item {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 12px;
  }

  .item__play {
    display: grid;
    flex: none;
    place-items: center;
    width: 36px;
    height: 36px;
    border: 1px solid rgb(242 237 224 / 0.16);
    border-radius: 999px;
    background: transparent;
    color: var(--ink-2);
    cursor: pointer;
  }

  .item__play:hover {
    color: var(--note);
    border-color: var(--note);
  }

  .item__name {
    display: flex;
  }

  .name__input {
    min-height: 36px;
    width: 16ch;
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

  .item__root {
    display: inline-flex;
    align-items: center;
    gap: 8px;
  }

  .item__label,
  .item__meta {
    color: var(--ink-3);
    font-size: 14px;
  }

  .item__meta {
    flex: 1;
    min-width: 8ch;
  }

  .item__select {
    min-height: 36px;
    padding: 0 8px;
    border: 1px solid rgb(242 237 224 / 0.16);
    border-radius: 8px;
    background: rgb(242 237 224 / 0.04);
    color: var(--ink);
    font-family: ui-monospace, 'SF Mono', Menlo, monospace;
    font-size: 15px;
  }

  .item__error {
    flex-basis: 100%;
  }

  @media (max-width: 820px) {
    .card__head {
      padding: 8px 12px 8px 16px;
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
    .card__chevron,
    .drop {
      transition: none;
    }
  }
</style>
