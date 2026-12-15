<script setup lang="ts">
  /* The rack, laid out like a small studio: the transport bar on top, the tracks on the left,
     the one track you work on in the middle, and the code on the right. Every track stays
     mounted, so its views and its notes keep going while another is open. */
  import { chain, newOscillator, type OscillatorSettings, type Waveform } from '~/utils/oscillator';
  import { DRUM_CHANNEL, PPQ, gmDrums, writeMidi, type MidiNote, type MidiTrack } from '~/utils/midi';
  import { fileBase } from '~/utils/wav';
  import type { QueriedNote } from '~/composables/useStrudel';
  import type { Bilingual } from '~/composables/useLang';
  import { DRUM_ANALYSER_ID, MAX_BPM, MIN_BPM, analyserId, beatCounts, drawIds, duckTargets, orbitsOf, programCode, programLines, sampleNote } from '~/utils/program';
  import { MAX_SAMPLES, sampleMapOf } from '~/utils/samples';
  import { drumVoices, duckArg, newDrums, voiceChain, type DrumSettings } from '~/utils/drums';
  import { drumsOf, oscillatorsOf, presets, type Preset } from '~/utils/presets';
  import { filterFnCode, freeFnName, newFilterFn, type FilterFnSettings } from '~/utils/filterfn';

  const MAX_OSCILLATORS = 4;
  const { t, lang } = useLang();

  /* The page opens on the first song, Start */
  const first = oscillatorsOf(presets[0]!, 1, lang.value);
  let nextId = 1 + first.length;
  const oscillators = reactive<OscillatorSettings[]>(first);
  /* The oscillator the computer keys play: the open one, or the last one open */
  const activeId = ref(1);

  /* The track open in the editor: osc:<id>, drums, fn:<id> or samples */
  const selected = ref(`osc:${first[0]!.id}`);
  function select(key: string) {
    selected.value = key;
    if (key.startsWith('osc:')) activeId.value = Number(key.slice(4));
  }
  const firstOsc = () => select(`osc:${oscillators[0]!.id}`);

  /* The drum machine, one at most; a song without drums has none */
  const drums = ref<DrumSettings | null>(drumsOf(presets[0]!));
  /* The drum card reads its settings once, when it is made, like the other cards. A song
     or Tilføj trommer puts a new drum object here, so the card is made again for it;
     without this it kept showing, and changing, the drums from before. */
  const drumsKey = ref(0);
  watch(drums, () => drumsKey.value++);
  function addDrums() {
    drums.value = newDrums();
    select('drums');
  }
  function removeDrums() {
    drums.value = null;
    firstOsc();
  }

  /* The filter functions, as many as you like, each with its own name. A new one opens
     and folds the others; the open oscillator takes it if it has its own filter, so it
     is heard at once. */
  const MAX_FILTER_FNS = 8;
  const filterFns = reactive<FilterFnSettings[]>([]);
  let nextFnId = 1;
  function addFilterFn() {
    if (filterFns.length >= MAX_FILTER_FNS) return;
    const fn = newFilterFn(nextFnId++, freeFnName(filterFns.map((x) => x.name)));
    filterFns.push(fn);
    const active = oscillators.find((o) => o.id === activeId.value);
    if (active && active.fnId === null) active.fnId = fn.id;
    select(`fn:${fn.id}`);
  }
  /* Taking a function away gives its oscillators back their own filter */
  function removeFilterFn(id: number) {
    const i = filterFns.findIndex((x) => x.id === id);
    if (i >= 0) filterFns.splice(i, 1);
    if (selected.value === `fn:${id}`) firstOsc();
    for (const o of oscillators) if (o.fnId === id) o.fnId = null;
  }
  const fnUsers = (id: number) => oscillators.filter((o) => o.fnId === id).length;

  /* Samples of your own, kept in the browser. Their card shows once there are any, or
     when the add button is pressed, which opens the file picker at once. */
  const { samples, load: loadSamples } = useSamples();
  const samplesShown = ref(false);
  const sampleCard = ref<{ pick: () => void } | null>(null);
  async function addSamples() {
    samplesShown.value = true;
    select('samples');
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

  const { playing, error, play, stop, update, setSamples, master, query } = useStrudel();
  /* Strudel is told the samples' names and files before it plays them */
  watchEffect(() => setSamples(sampleMapOf(samples)));

  /* While dragging a slider, play the newest setting at most every 60 ms */
  let timer: ReturnType<typeof setTimeout> | undefined;
  watch(code, (now) => {
    clearTimeout(timer);
    timer = setTimeout(() => update(now, drawn.value), 60);
  });

  /* Whether the code panel shows. It starts shown on a wide screen and hidden on a phone,
     where it would cover the track. */
  const codeShown = ref(true);
  let narrow: MediaQueryList | undefined;
  const onNarrow = () => (codeShown.value = !narrow?.matches);

  const toggle = () => (playing.value ? stop() : play(code.value, drawn.value));

  /* In the Mac app a file goes to Downloads; on the web the browser asks or saves it */
  const inApp = ref(false);

  /* Recording: what plays, after the effects, as a WAV named after the song and tempo.
     It starts the music if it is stopped, and stopping the music ends the recording. */
  const recorder = useRecorder();
  const fileName = () => fileBase(tx(current.value.title, lang.value), bpm.value);
  const recError = ref('');
  async function toggleRecord() {
    if (recorder.recording.value) return recorder.stop();
    recError.value = '';
    try {
      if (!playing.value) await play(code.value, drawn.value);
      const { ctx, node } = await master();
      await recorder.start(ctx, node, fileName());
    } catch (e) {
      recError.value = t('Optagelsen kunne ikke starte: ', 'The recording could not start: ') + (e instanceof Error ? e.message : String(e));
    }
  }
  watch(playing, (now) => !now && recorder.stop());
  const clock = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;
  const megabytes = (bytes: number) => (bytes / 1_000_000).toLocaleString(lang.value === 'da' ? 'da-DK' : 'en-GB', { maximumFractionDigits: 1 });

  /* MIDI: each track's own code is asked for its notes, so what is written is what plays.
     One bar is one cycle; the loop is as long as the longest track, or a length you pick. */
  const loopBars = computed(() => Math.max(1, ...oscillators.filter((o) => !o.muted).map((o) => o.bars)));
  const midiBars = ref(0);
  const midiLengths = [4, 8, 16];
  const midiStatus = ref('');
  const exporting = ref(false);
  function save(blob: Blob, name: string) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }
  async function exportMidi() {
    exporting.value = true;
    midiStatus.value = '';
    try {
      const cycles = midiBars.value || loopBars.value;
      const ticks = (cyclesAt: number) => Math.round(cyclesAt * beats.value * PPQ);
      const toMidi = (n: QueriedNote, key: number): MidiNote => ({
        tick: ticks(n.begin),
        length: Math.max(1, ticks((n.end - n.begin) * n.clip)),
        key,
        velocity: Math.round(127 * Math.min(1, n.gain * n.velocity))
      });
      const head = filterFns.map(filterFnCode).join('\n');
      const tracks: MidiTrack[] = [];
      let channel = 0;
      for (const [i, o] of oscillators.entries()) {
        if (o.muted) continue;
        const notes = await query(`${head}\n${chain(o, filterFns, samples)}`, cycles);
        tracks.push({ name: oscName(o, i), channel, notes: notes.flatMap((n) => (n.key == null ? [] : [toMidi(n, n.key)])) });
        /* Channel 10 is the drums' */
        channel = channel + 1 === DRUM_CHANNEL ? DRUM_CHANNEL + 1 : channel + 1;
      }
      if (drums.value && !drums.value.muted) {
        const notes: MidiNote[] = [];
        for (const v of drumVoices(drums.value, [])) {
          for (const n of await query(voiceChain(v), cycles)) {
            const key = n.s ? gmDrums[n.s] : undefined;
            if (key) notes.push(toMidi(n, key));
          }
        }
        tracks.push({ name: t('Trommer', 'Drums'), channel: DRUM_CHANNEL, notes });
      }
      const name = fileName();
      save(new Blob([writeMidi({ name, bpm: bpm.value, beats: beats.value, tracks })], { type: 'audio/midi' }), `${name}.mid`);
      const count = tracks.reduce((sum, x) => sum + x.notes.length, 0);
      midiStatus.value = t(
        `${name}.mid: ${tracks.length} spor, ${count} toner, ${cycles} takter.${inApp.value ? ' Gemt i Overførsler.' : ''}`,
        `${name}.mid: ${tracks.length} tracks, ${count} notes, ${cycles} bars.${inApp.value ? ' Saved in Downloads.' : ''}`
      );
    } catch (e) {
      midiStatus.value = t('MIDI-filen kunne ikke laves: ', 'The MIDI file could not be made: ') + (e instanceof Error ? e.message : String(e));
    } finally {
      exporting.value = false;
    }
  }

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
    inApp.value = '__TAURI__' in window;
    narrow = window.matchMedia('(max-width: 820px)');
    onNarrow();
    narrow.addEventListener('change', onNarrow);
    loadSamples();
    window.addEventListener('keydown', onSpace);
    window.addEventListener('keyup', onSpace);
  });

  onBeforeUnmount(() => {
    narrow?.removeEventListener('change', onNarrow);
    window.removeEventListener('keydown', onSpace);
    window.removeEventListener('keyup', onSpace);
    clearTimeout(timer);
    recorder.stop();
    stop();
  });

  function add() {
    if (oscillators.length >= MAX_OSCILLATORS) return;
    const osc = newOscillator(nextId++, oscillators.length);
    oscillators.push(osc);
    /* The new one opens and takes the keys */
    select(`osc:${osc.id}`);
  }

  /* A song replaces the whole rack: its oscillators, and its tempo */
  const song = ref(presets[0]!.id);
  const current = computed(() => presets.find((p) => p.id === song.value)!);
  function load(preset: Preset) {
    song.value = preset.id;
    const next = oscillatorsOf(preset, nextId, lang.value);
    nextId += next.length;
    oscillators.splice(0, oscillators.length, ...next);
    firstOsc();
    bpm.value = preset.bpm;
    beats.value = preset.beats;
    drums.value = drumsOf(preset);
    /* A blank canvas starts without filter functions too; a song keeps them to try on it */
    if (preset.id === 'blank') filterFns.splice(0);
  }

  function remove(id: number) {
    const i = oscillators.findIndex((o) => o.id === id);
    if (i < 0 || oscillators.length === 1) return;
    oscillators.splice(i, 1);
    if (selected.value === `osc:${id}`) select(`osc:${oscillators[Math.max(0, i - 1)]!.id}`);
    else if (activeId.value === id) activeId.value = oscillators[Math.max(0, i - 1)]!.id;
  }

  /* The track list: a name and a hint of what each track is */
  const waveNames: Record<Waveform, Bilingual> = {
    sine: { da: 'Sinus', en: 'Sine' },
    triangle: { da: 'Trekant', en: 'Triangle' },
    sawtooth: { da: 'Savtak', en: 'Sawtooth' },
    square: { da: 'Firkant', en: 'Square' }
  };
  const oscName = (o: OscillatorSettings, i: number) => o.name || `Oscillator ${i + 1}`;
  const oscHint = (o: OscillatorSettings) =>
    samples.find((x) => x.id === o.sampleId)?.name ?? tx(waveNames[o.waveform], lang.value);

  /* The add menu under the tracks: what there is room for */
  const addOpen = ref(false);
  const addButton = ref<HTMLButtonElement>();
  const addMenu = ref<HTMLElement>();
  async function toggleAdd() {
    addOpen.value = !addOpen.value;
    if (!addOpen.value) return;
    await nextTick();
    addMenu.value?.querySelector('button')?.focus();
  }
  function closeAdd() {
    addOpen.value = false;
    addButton.value?.focus();
  }
  function pick(action: () => void) {
    addOpen.value = false;
    action();
  }
  const canAdd = computed(
    () => oscillators.length < MAX_OSCILLATORS || !drums.value || filterFns.length < MAX_FILTER_FNS || samples.length < MAX_SAMPLES
  );

  const firstWave = computed(() => oscillators.find((o) => o.id === activeId.value)?.waveform ?? 'sawtooth');
</script>

<template>
  <div :class="['studio', { 'studio--nocode': !codeShown }]">
    <!-- The transport: what plays, how fast, which song, and the code -->
    <div class="studio__bar" role="group" :aria-label="t('Afspilning', 'Transport')">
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
      <button
        type="button"
        :class="['rec', { 'rec--on': recorder.recording.value }]"
        :aria-pressed="recorder.recording.value"
        @click="toggleRecord"
      >
        <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
          <rect v-if="recorder.recording.value" x="3.5" y="3.5" width="9" height="9" rx="1" fill="currentColor" />
          <circle v-else cx="8" cy="8" r="5" fill="currentColor" />
        </svg>
        <template v-if="recorder.recording.value">
          {{ t('Stop optagelse', 'Stop recording') }}
          <span class="rec__time">REC {{ clock(recorder.seconds.value) }}</span>
        </template>
        <template v-else>{{ t('Optag', 'Record') }}</template>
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
      <label class="song">
        <span class="song__label">{{ t('Sang', 'Song') }}</span>
        <select
          class="song__select"
          :value="song"
          @change="load(presets.find((p) => p.id === ($event.target as HTMLSelectElement).value)!)"
        >
          <option v-for="p in presets" :key="p.id" :value="p.id">{{ tx(p.title, lang) }}{{ p.by ? ` (${p.by})` : '' }}</option>
        </select>
      </label>
      <button
        type="button"
        class="studio__code-toggle"
        :aria-expanded="codeShown"
        aria-controls="studio-code"
        @click="codeShown = !codeShown"
      >
        <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
          <path d="M6 4 2 8l4 4M10 4l4 4-4 4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
        {{ codeShown ? t('Skjul koden', 'Hide the code') : t('Vis koden', 'Show the code') }}
      </button>
      <p class="rec__status" role="status">
        <template v-if="recorder.recording.value">{{ t('Optager. Tryk Stop optagelse, når du er færdig.', 'Recording. Press Stop recording when you are done.') }}</template>
        <template v-else-if="recError">{{ recError }}</template>
        <template v-else-if="recorder.result.value">
          <a class="rec__file" :href="recorder.result.value.url" :download="recorder.result.value.name">
            {{ t('Hent', 'Download') }} {{ recorder.result.value.name }}
          </a>
          <span class="rec__meta">
            WAV, {{ clock(recorder.result.value.seconds) }}, {{ megabytes(recorder.result.value.bytes) }} MB{{
              inApp ? t('. Gemmes i Overførsler', '. Saved in Downloads') : ''
            }}
          </span>
        </template>
      </p>
    </div>

    <!-- The tracks: pick one to work on, mute any of them -->
    <!-- Everything together, across the whole width: the waves added up, and every
         track's notes in one pianoroll -->
    <section class="studio__views" :aria-label="t('Hele lyden', 'The whole sound')">
      <StrudelViews
        owner="mix"
        :analysers="mixAnalysers"
        scope
        :spectrum="false"
        pianoroll
        wide
        :playing="playing"
        :waveform="firstWave"
      />
    </section>

    <nav class="tracks" :aria-label="t('Spor', 'Tracks')">
      <h2 class="tracks__title">{{ t('Spor', 'Tracks') }}</h2>
      <ul class="tracks__list">
        <li v-for="(o, i) in oscillators" :key="o.id" :class="['track', { 'track--muted': o.muted }]">
          <button
            type="button"
            class="track__pick"
            :aria-current="selected === `osc:${o.id}` ? 'true' : undefined"
            @click="select(`osc:${o.id}`)"
          >
            <span class="track__name">{{ oscName(o, i) }}</span>
            <span class="track__hint">{{ oscHint(o) }}</span>
          </button>
          <button
            type="button"
            class="track__mute"
            :aria-pressed="o.muted"
            :aria-label="t(`Slå ${oscName(o, i)} fra`, `Mute ${oscName(o, i)}`)"
            :title="t('Slå lyden fra (_$: i koden)', 'Mute (_$: in the code)')"
            @click="o.muted = !o.muted"
          >
            M
          </button>
        </li>
        <li v-if="drums" :class="['track', { 'track--muted': drums.muted }]">
          <button
            type="button"
            class="track__pick"
            :aria-current="selected === 'drums' ? 'true' : undefined"
            @click="select('drums')"
          >
            <span class="track__name">{{ t('Trommer', 'Drums') }}</span>
            <span class="track__hint">{{ drums.bank }}</span>
          </button>
          <button
            type="button"
            class="track__mute"
            :aria-pressed="drums.muted"
            :aria-label="t('Slå trommerne fra', 'Mute the drums')"
            :title="t('Slå trommerne fra (_trommer: i koden)', 'Mute the drums (_trommer: in the code)')"
            @click="drums.muted = !drums.muted"
          >
            M
          </button>
        </li>
        <li v-for="fn in filterFns" :key="fn.id" class="track">
          <button
            type="button"
            class="track__pick"
            :aria-current="selected === `fn:${fn.id}` ? 'true' : undefined"
            @click="select(`fn:${fn.id}`)"
          >
            <span class="track__name">{{ t('Filterfunktion', 'Filter function') }}</span>
            <span class="track__hint"><code>.{{ fn.name }}()</code></span>
          </button>
        </li>
        <li v-if="samplesShown || samples.length" class="track">
          <button
            type="button"
            class="track__pick"
            :aria-current="selected === 'samples' ? 'true' : undefined"
            @click="select('samples')"
          >
            <span class="track__name">Samples</span>
            <span class="track__hint">{{ samples.length }} {{ samples.length === 1 ? t('fil', 'file') : t('filer', 'files') }}</span>
          </button>
        </li>
      </ul>

      <div v-if="canAdd" class="tracks__add" @keydown.esc.prevent="closeAdd">
        <button
          ref="addButton"
          type="button"
          class="tracks__add-button"
          :aria-expanded="addOpen"
          aria-controls="studio-add"
          @click="toggleAdd"
        >
          <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
            <path d="M8 3v10M3 8h10" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
          </svg>
          {{ t('Tilføj', 'Add') }}
        </button>
        <div v-show="addOpen" id="studio-add" ref="addMenu" class="tracks__menu" role="group" :aria-label="t('Tilføj et spor', 'Add a track')">
          <button v-if="oscillators.length < MAX_OSCILLATORS" type="button" class="tracks__pick" @click="pick(add)">
            Oscillator <span class="tracks__pick-hint">{{ t('spiller sammen med de andre', 'plays with the others') }}</span>
          </button>
          <button v-if="!drums" type="button" class="tracks__pick" @click="pick(addDrums)">
            {{ t('Trommer', 'Drums') }}
          </button>
          <button v-if="filterFns.length < MAX_FILTER_FNS" type="button" class="tracks__pick" @click="pick(addFilterFn)">
            {{ t('Filterfunktion', 'Filter function') }} <span class="tracks__pick-hint">{{ t('acid, til genbrug', 'acid, to reuse') }}</span>
          </button>
          <button v-if="samples.length < MAX_SAMPLES" type="button" class="tracks__pick" @click="pick(addSamples)">
            Samples <span class="tracks__pick-hint">{{ t('dine egne lydfiler', 'sound files of your own') }}</span>
          </button>
        </div>
      </div>

      <section class="export" aria-labelledby="export-title">
        <h3 id="export-title" class="export__title">MIDI</h3>
        <label class="export__len">
          <span>{{ t('Længde', 'Length') }}</span>
          <select v-model.number="midiBars" class="export__select">
            <option :value="0">{{ t(`Løkken, ${loopBars} ${loopBars === 1 ? 'takt' : 'takter'}`, `The loop, ${loopBars} ${loopBars === 1 ? 'bar' : 'bars'}`) }}</option>
            <option v-for="n in midiLengths" :key="n" :value="n">{{ t(`${n} takter`, `${n} bars`) }}</option>
          </select>
        </label>
        <button type="button" class="export__button" :disabled="exporting" @click="exportMidi">
          {{ t('Eksportér MIDI', 'Export MIDI') }}
        </button>
        <p class="export__status" role="status">{{ midiStatus }}</p>
      </section>

      <p class="tracks__song">{{ tx(current.about, lang) }}</p>
    </nav>

    <!-- The track you work on. The others stay mounted, out of sight. -->
    <div class="studio__editor">
      <OscillatorCard
        v-for="(osc, i) in oscillators"
        v-show="selected === `osc:${osc.id}`"
        :key="osc.id"
        :settings="osc"
        :number="i + 1"
        :playing="playing"
        :active="activeId === osc.id && selected === `osc:${osc.id}`"
        :can-remove="oscillators.length > 1"
        :fns="filterFns"
        :samples="samples"
        :orbit="orbits.get(osc.id) ?? null"
        :duckorbit="duckorbit"
        @activate="select(`osc:${osc.id}`)"
        @remove="remove(osc.id)"
      />

      <DrumCard
        v-if="drums"
        :key="drumsKey"
        v-show="selected === 'drums'"
        :settings="drums"
        :playing="playing"
        :sidechain="sidechain"
        @remove="removeDrums"
      />

      <FilterCard
        v-for="fn in filterFns"
        v-show="selected === `fn:${fn.id}`"
        :key="fn.id"
        :settings="fn"
        :users="fnUsers(fn.id)"
        :taken="filterFns.filter((x) => x.id !== fn.id).map((x) => x.name)"
        @remove="removeFilterFn(fn.id)"
      />

      <SampleCard
        v-if="samplesShown || samples.length"
        v-show="selected === 'samples'"
        ref="sampleCard"
        :users="sampleUsers"
      />
    </div>

    <aside v-show="codeShown" id="studio-code" class="studio__code" :aria-label="t('Lyden og koden', 'The sound and the code')">
      <CodeView :lines="lines" />
      <p v-if="lang === 'en'" class="rack__hint">
        The code writes itself as you change things. What just changed lights up blue. Each oscillator is its
        own pattern, <code>$:</code>, and they play together, the drums too, <code>trommer: s(…)</code>. Copy the code to
        <a href="https://strudel.cc" target="_blank" rel="noopener">strudel.cc</a> and it plays the same.
      </p>
      <p v-else class="rack__hint">
        Koden skriver sig selv, når du ændrer noget. Det, der lige er ændret, lyser blåt. Hver oscillator er sit
        eget mønster, <code>$:</code>, og de spiller samtidig, også trommerne, <code>trommer: s(…)</code>. Kopier koden til
        <a href="https://strudel.cc" target="_blank" rel="noopener">strudel.cc</a>, så spiller den det samme.
      </p>
    </aside>
    <p v-if="error" class="rack__error studio__error" role="alert">{{ error }}</p>
  </div>
</template>

<style scoped>
  /* The studio: the bar across the top, then three columns, tracks, the open track and
     the code. Without the code the open track takes its room. */
  .studio {
    display: grid;
    grid-template-columns: 200px minmax(0, 1fr) minmax(0, 380px);
    grid-template-areas:
      'bar bar bar'
      'views views views'
      'tracks editor code'
      'tracks error code';
    gap: 20px 32px;
    align-items: start;
  }

  .studio--nocode {
    grid-template-columns: 200px minmax(0, 1fr);
    grid-template-areas:
      'bar bar'
      'views views'
      'tracks editor'
      'tracks error';
  }

  /* The bar stays at the top of the screen while the page scrolls */
  .studio__bar {
    grid-area: bar;
    position: sticky;
    top: 0;
    z-index: 5;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 12px 24px;
    padding: 12px 0;
    border-bottom: 1px solid rgb(242 237 224 / 0.12);
    background: var(--bg);
  }

  .studio__code-toggle {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    min-height: 40px;
    padding: 0 16px;
    border: 1px solid rgb(242 237 224 / 0.3);
    border-radius: 999px;
    background: transparent;
    color: var(--ink-2);
    font: inherit;
    font-size: 15px;
    cursor: pointer;
  }

  .studio__code-toggle:hover {
    color: var(--ink);
    border-color: var(--ink);
  }

  .studio__code-toggle[aria-expanded='true'] {
    border-color: var(--note);
    color: var(--ink);
  }

  .song {
    display: inline-flex;
    align-items: baseline;
    gap: 8px;
    margin-left: auto;
  }

  .song__label {
    color: var(--ink-3);
    font-size: 14px;
  }

  .song__select {
    max-width: 16em;
    padding: 0 2px;
    border: 0;
    border-bottom: 1px solid rgb(242 237 224 / 0.3);
    background: transparent;
    color: var(--ink);
    font: inherit;
    font-size: 18px;
    cursor: pointer;
  }

  .song__select option {
    background: var(--bg);
  }

  /* The tracks and the code stay in view while a long track scrolls */
  .tracks {
    grid-area: tracks;
    position: sticky;
    top: 88px;
    display: grid;
    gap: 12px;
    min-width: 0;
  }

  .tracks__title {
    font-family: var(--font-display);
    font-size: 22px;
    letter-spacing: 0.02em;
    color: var(--ink-2);
  }

  .tracks__list {
    display: grid;
    gap: 4px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .track {
    display: flex;
    align-items: stretch;
    gap: 4px;
    min-width: 0;
  }

  .track__pick {
    display: grid;
    flex: 1;
    min-width: 0;
    min-height: 48px;
    padding: 6px 12px;
    border: 1px solid transparent;
    border-radius: 10px;
    background: transparent;
    color: var(--ink-2);
    font: inherit;
    text-align: left;
    cursor: pointer;
  }

  .track__pick:hover {
    color: var(--ink);
    background: rgb(242 237 224 / 0.04);
  }

  /* The open track: a blue edge on the left and a lighter ground */
  .track__pick[aria-current='true'] {
    border-color: rgb(242 237 224 / 0.12);
    box-shadow: inset 3px 0 0 var(--note);
    background: rgb(242 237 224 / 0.06);
    color: var(--ink);
  }

  .track__name {
    overflow: hidden;
    font-size: 16px;
    line-height: 1.3;
    white-space: nowrap;
    text-overflow: ellipsis;
  }

  .track__hint {
    overflow: hidden;
    color: var(--ink-3);
    font-size: 13px;
    line-height: 1.3;
    white-space: nowrap;
    text-overflow: ellipsis;
  }

  .track__hint code {
    font-family: ui-monospace, 'SF Mono', Menlo, monospace;
    font-size: 12px;
  }

  .track--muted .track__name {
    color: var(--ink-3);
    text-decoration: line-through;
  }

  .track__mute {
    flex: none;
    width: 36px;
    border: 1px solid rgb(242 237 224 / 0.16);
    border-radius: 10px;
    background: transparent;
    color: var(--ink-3);
    font: inherit;
    font-size: 14px;
    cursor: pointer;
  }

  .track__mute:hover {
    color: var(--ink);
    border-color: var(--ink);
  }

  .track__mute[aria-pressed='true'] {
    border-color: #ff8f7a;
    color: #ff8f7a;
  }

  .tracks__add {
    display: grid;
    gap: 6px;
  }

  .tracks__add-button {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    min-height: 44px;
    padding: 0 12px;
    border: 1px dashed rgb(242 237 224 / 0.3);
    border-radius: 10px;
    background: transparent;
    color: var(--ink-2);
    font: inherit;
    cursor: pointer;
  }

  .tracks__add-button:hover,
  .tracks__add-button[aria-expanded='true'] {
    border-color: var(--ink);
    color: var(--ink);
  }

  .tracks__menu {
    display: grid;
    gap: 4px;
    padding: 6px;
    border: 1px solid rgb(242 237 224 / 0.16);
    border-radius: 12px;
    background: rgb(242 237 224 / 0.03);
  }

  .tracks__pick {
    display: grid;
    min-height: 44px;
    padding: 6px 10px;
    border: 0;
    border-radius: 8px;
    background: transparent;
    color: var(--ink);
    font: inherit;
    font-size: 15px;
    text-align: left;
    cursor: pointer;
  }

  .tracks__pick:hover {
    background: rgb(242 237 224 / 0.06);
  }

  .tracks__pick-hint {
    color: var(--ink-3);
    font-size: 13px;
  }

  .tracks__song {
    margin: 8px 0 0;
    color: var(--ink-3);
    font-size: 14px;
  }

  .studio__views {
    grid-area: views;
    min-width: 0;
  }

  .studio__editor {
    grid-area: editor;
    display: grid;
    min-width: 0;
  }

  /* Taller than the screen, the code scrolls inside its own panel */
  .studio__code {
    grid-area: code;
    position: sticky;
    top: 88px;
    display: grid;
    gap: 16px;
    min-width: 0;
    max-height: calc(100svh - 104px);
    overflow-y: auto;
    overscroll-behavior: contain;
  }

  .studio__error {
    grid-area: error;
  }

  /* Record: a dot, a word, and while it records a square and a running time, so the state
     shows in shape and text, not only in colour */
  .rec {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    min-height: 44px;
    padding: 0 18px;
    border: 1px solid rgb(242 237 224 / 0.3);
    border-radius: 999px;
    background: transparent;
    color: var(--ink);
    font: inherit;
    cursor: pointer;
  }

  .rec svg {
    color: #ff8f7a;
  }

  .rec:hover {
    border-color: var(--ink);
  }

  .rec--on {
    border-color: #ff8f7a;
    color: #ff8f7a;
  }

  .rec__time {
    font-variant-numeric: tabular-nums;
    font-size: 14px;
  }

  /* The file row under the bar: empty until there is something to say */
  .rec__status {
    flex-basis: 100%;
    display: flex;
    flex-wrap: wrap;
    gap: 4px 12px;
    margin: 0;
    color: var(--ink-3);
    font-size: 14px;
  }

  .rec__status:empty {
    display: none;
  }

  .rec__file {
    color: var(--ink);
  }

  .export {
    display: grid;
    gap: 8px;
    margin-top: 8px;
    padding-top: 12px;
    border-top: 1px solid rgb(242 237 224 / 0.12);
  }

  .export__title {
    font-family: var(--font-display);
    font-size: 18px;
    letter-spacing: 0.02em;
    color: var(--ink-2);
  }

  .export__len {
    display: grid;
    gap: 4px;
    color: var(--ink-3);
    font-size: 13px;
  }

  .export__select {
    min-height: 36px;
    border: 1px solid rgb(242 237 224 / 0.16);
    border-radius: 8px;
    background: var(--bg);
    color: var(--ink);
    font: inherit;
    font-size: 14px;
  }

  .export__button {
    min-height: 44px;
    padding: 0 12px;
    border: 1px solid rgb(242 237 224 / 0.3);
    border-radius: 10px;
    background: transparent;
    color: var(--ink);
    font: inherit;
    font-size: 15px;
    cursor: pointer;
  }

  .export__button:hover:not(:disabled) {
    border-color: var(--ink);
  }

  .export__button:disabled {
    color: var(--ink-3);
    cursor: progress;
  }

  .export__status {
    margin: 0;
    color: var(--ink-3);
    font-size: 13px;
  }

  .export__status:empty {
    display: none;
  }

  .rec:focus-visible,
  .rec__file:focus-visible,
  .export__select:focus-visible,
  .export__button:focus-visible {
    outline: 2px solid var(--note);
    outline-offset: 2px;
  }

  .track__pick:focus-visible,
  .track__mute:focus-visible,
  .tracks__add-button:focus-visible,
  .tracks__pick:focus-visible,
  .studio__code-toggle:focus-visible,
  .song__select:focus-visible {
    outline: 2px solid var(--note);
    outline-offset: 2px;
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
    background: transparent;
    color: var(--ink);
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

  /* Below a wide screen the code goes under the open track */
  @media (max-width: 1180px) {
    .studio {
      grid-template-columns: 180px minmax(0, 1fr);
      grid-template-areas:
        'bar bar'
        'views views'
        'tracks editor'
        'tracks error'
        'tracks code';
    }

    .studio__code {
      position: static;
      max-height: none;
      overflow-y: visible;
    }
  }

  /* On a phone the bar sits on top, the tracks are a row to swipe through, and the code
     comes up from the bottom when asked for */
  @media (max-width: 820px) {
    .studio,
    .studio--nocode {
      grid-template-columns: minmax(0, 1fr);
      grid-template-areas:
        'bar'
        'views'
        'tracks'
        'editor'
        'error'
        'code';
      gap: 16px;
    }

    /* Two short rows: play and the tempo, then the song and the code */
    .studio__bar {
      margin: 0 -24px;
      padding: 8px 20px;
      gap: 8px 12px;
    }

    /* A phone has no space bar */
    .rack__key {
      display: none;
    }

    .rack__play,
    .rec {
      min-height: 40px;
      padding: 0 14px;
    }

    .bpm {
      margin-right: 0;
    }

    .bpm__step {
      width: 32px;
      height: 32px;
    }

    .beats {
      margin-left: 6px;
    }

    .beats .bpm__unit,
    .song__label {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }

    /* Too wide for the first row, the song starts the second, beside the code button */
    .song {
      flex: 1 1 160px;
      min-width: 0;
      margin-left: 0;
    }

    .song__select {
      width: 100%;
      max-width: none;
      font-size: 16px;
    }

    .studio__code-toggle {
      min-height: 36px;
      padding: 0 12px;
      font-size: 14px;
    }

    .tracks {
      position: static;
      gap: 8px;
    }

    .tracks__title,
    .tracks__song {
      display: none;
    }

    .tracks__list {
      display: flex;
      gap: 8px;
      overflow-x: auto;
      padding-bottom: 4px;
    }

    .track {
      flex: none;
    }

    .track__pick {
      min-width: 112px;
      max-width: 160px;
      border-color: rgb(242 237 224 / 0.12);
    }

    .tracks__add {
      position: relative;
    }

    .studio__code {
      position: sticky;
      bottom: 0;
      z-index: 5;
      max-height: 50svh;
      overflow-y: auto;
      margin: 0 -24px;
      padding: 12px 20px 16px;
      border-top: 1px solid rgb(242 237 224 / 0.12);
      background: var(--bg);
      gap: 10px;
    }

    .studio__code :deep(.code__label),
    .rack__hint {
      display: none;
    }
  }
</style>
