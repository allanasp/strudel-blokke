<script setup lang="ts">
  /* The loop's notes: 1, 2 or 4 bars of 4, 8 or 16 steps, filled in with the piano below.
     The computer keyboard plays the piano: A S D F … are the white keys, W E T Y U O P
     the black ones, Z and X change octave. A played note lands on the chosen step.
     Keys pressed together, or with Shift, make a chord on one step. A step can be split
     into 2–4 parts that share its time, [e3 g3] in the code; each part takes its own note. */
  import {
    HOLD,
    REST,
    barCounts,
    beatOf,
    chordOf,
    emptyBar,
    headOf,
    isSplit,
    lengthAt,
    notesIn,
    partsOf,
    setLength,
    setPart,
    splitCounts,
    splitStep,
    stepCounts,
    type BarCount,
    type StepCount
  } from '~/utils/notes';
  import {
    MAX_OCTAVE,
    MIN_OCTAVE,
    OCTAVE_DOWN,
    OCTAVE_UP,
    PIANO_KEYS,
    midiToNote,
    noteToMidi,
    prettyNote
  } from '~/utils/piano';

  const props = defineProps<{ grid: string[][]; sound: Record<string, string | number>; active: boolean }>();
  const uid = useId();
  const stepCount = defineModel<StepCount>('stepCount', { required: true });
  const bars = defineModel<BarCount>('bars', { required: true });

  const { playing, preview, currentStep } = useStrudel();
  const { t, lang } = useLang();

  /* The chosen step: which bar, which step in it, and which part of a split step */
  const sel = reactive({ bar: 0, step: 0, sub: 0 });
  const octave = ref(3);
  /* The piano starts folded away; the computer keys play it all the same */
  const pianoOpen = ref(false);
  const pressed = reactive(new Set<number>());

  const selBar = computed(() => props.grid[sel.bar]!);
  const selHead = computed(() => headOf(selBar.value, sel.step));
  const selParts = computed(() => partsOf(selBar.value[selHead.value] ?? REST));
  const selNotes = computed(() => notesIn(selParts.value[Math.min(sel.sub, selParts.value.length - 1)] ?? REST));
  const selMidis = computed(() => new Set(selNotes.value.map((n) => noteToMidi(n))));
  const selLength = computed(() => lengthAt(selBar.value, selHead.value, stepCount.value));
  const lengths = [1, 2, 3, 4] as const;

  /* How a step reads: notes stacked low to high, a rest, or a held note carried on */
  const stepNotes = (step: string) => notesIn(step).map(prettyNote).reverse();
  const valueLabel = (value: string) =>
    value === REST
      ? t('pause', 'rest')
      : value === HOLD
        ? t('holder tonen før', 'holds the note before')
        : notesIn(value).map(prettyNote).join(' ');
  const stepLabel = (step: string, bar: number, i: number) =>
    t(`Takt ${bar + 1}, trin ${i + 1}: ${valueLabel(step)}`, `Bar ${bar + 1}, step ${i + 1}: ${valueLabel(step)}`);
  const partLabel = (part: string, bar: number, i: number, k: number, n: number) =>
    t(
      `Takt ${bar + 1}, trin ${i + 1}, del ${k + 1} af ${n}: ${valueLabel(part)}`,
      `Bar ${bar + 1}, step ${i + 1}, part ${k + 1} of ${n}: ${valueLabel(part)}`
    );
  const choose = (bar: number, step: number, sub = 0) => Object.assign(sel, { bar, step, sub });
  const isLong = (bar: string[], i: number) => bar[i] !== HOLD && i + 1 < stepCount.value && bar[i + 1] === HOLD;

  /* A smaller loop must not leave the chosen step outside it */
  watch([stepCount, bars], () => {
    if (sel.step >= stepCount.value) choose(sel.bar, 0);
    if (sel.bar >= bars.value) choose(0, sel.step);
  });

  /* New bars start as copies of the ones before, so the loop goes on as it was */
  watch(bars, (now, before) => {
    for (let b = before; b < now; b++) {
      if (props.grid[b]!.every((s) => s === REST)) props.grid[b] = [...props.grid[b % before]!];
    }
  });

  const midiFor = (offset: number) => (octave.value + 1) * 12 + offset;

  /* Move on through the steps, and on into the next bar */
  function advance(by: number) {
    const total = bars.value * stepCount.value;
    const flat = (sel.bar * stepCount.value + sel.step + by + total) % total;
    choose(Math.floor(flat / stepCount.value), flat % stepCount.value);
  }

  /* One move left or right: through the parts of a split step first */
  function nudge(dir: 1 | -1) {
    const parts = partsOf(selBar.value[sel.step]!).length;
    if (sel.sub + dir >= 0 && sel.sub + dir < parts) {
      sel.sub += dir;
      return;
    }
    advance(dir);
    if (dir < 0) sel.sub = partsOf(selBar.value[sel.step]!).length - 1;
  }

  /* After a note or rest goes into a part, the next part is chosen, then the next step */
  function onward(bar: string[], step: number) {
    if (isSplit(bar[step]!) && sel.sub + 1 < partsOf(bar[step]!).length) sel.sub++;
    else advance(lengthAt(bar, step, stepCount.value));
  }

  /* The step a chord is being played into, while its keys are held down */
  let chordTarget: { bar: number; step: number; sub: number } | null = null;
  const held = new Set<string>();

  function playKey(offset: number, addToChord: boolean) {
    playNote(midiFor(offset), addToChord);
  }

  /* A note from any key: the computer's, the piano on screen, or a MIDI keyboard */
  function playNote(midi: number, addToChord: boolean) {
    const note = midiToNote(midi);
    preview(midi, props.sound);
    const offset = midi - midiFor(0);
    pressed.add(offset);
    setTimeout(() => pressed.delete(offset), 160);

    if (chordTarget || addToChord) {
      const at = chordTarget ?? { bar: sel.bar, step: selHead.value, sub: sel.sub };
      const bar = props.grid[at.bar]!;
      const notes = notesIn(partsOf(bar[at.step]!)[at.sub] ?? REST);
      /* Shift on a note that is already there takes it out again */
      const next = addToChord && !chordTarget && notes.includes(note) ? notes.filter((n) => n !== note) : [...notes, note];
      bar[at.step] = setPart(bar[at.step]!, at.sub, chordOf(next));
      return;
    }

    const bar = props.grid[sel.bar]!;
    bar[sel.step] = setPart(bar[sel.step]!, sel.sub, note);
    chordTarget = { bar: sel.bar, step: sel.step, sub: sel.sub };
    /* Jump past the steps this note holds, to the next free step or part */
    onward(bar, sel.step);
  }

  function rest() {
    const bar = selBar.value;
    if (isSplit(bar[sel.step]!)) {
      bar[sel.step] = setPart(bar[sel.step]!, sel.sub, REST);
      onward(bar, sel.step);
      return;
    }
    if (bar[sel.step] !== HOLD) setLength(bar, sel.step, 1, stepCount.value);
    bar[sel.step] = REST;
    advance(1);
  }

  /* Split the chosen step into n parts that share its time, or join it back into one */
  function split(n: number) {
    const head = selHead.value;
    selBar.value[head] = splitStep(selBar.value[head]!, n);
    choose(sel.bar, head, Math.min(sel.sub, n - 1));
  }

  /* The note on the chosen step lasts this many steps: c3@3 in the code */
  function lengthen(length: number) {
    sel.step = setLength(selBar.value, sel.step, length, stepCount.value);
  }

  function clearBar() {
    props.grid[sel.bar] = emptyBar();
    choose(sel.bar, 0);
  }

  const shiftOctave = (by: number) => {
    octave.value = Math.min(MAX_OCTAVE, Math.max(MIN_OCTAVE, octave.value + by));
  };

  /* Typing in a text field, or using a slider's arrows, must not play the piano */
  function ignore(e: KeyboardEvent) {
    if (e.metaKey || e.ctrlKey || e.altKey) return true;
    /* While a settings box is open, the keys belong to it */
    if (document.querySelector('dialog[open]')) return true;
    const el = e.target as HTMLElement | null;
    if (!el) return false;
    if (el.isContentEditable || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT') return true;
    if (el instanceof HTMLInputElement) {
      if (['text', 'search', 'email', 'number', 'url', 'password'].includes(el.type)) return true;
      if (el.type === 'range' && e.code.startsWith('Arrow')) return true;
    }
    return false;
  }

  function onKeyDown(e: KeyboardEvent) {
    /* Only the open oscillator that was last touched listens to the keys */
    if (!props.active || ignore(e)) return;
    const key = PIANO_KEYS.find((k) => k.code === e.code);
    if (key) {
      e.preventDefault();
      if (e.repeat) return;
      /* A second key while the first is still down goes into the same step, as a chord */
      if (held.size === 0) chordTarget = null;
      held.add(e.code);
      playKey(key.offset, e.shiftKey);
    } else if (e.code === OCTAVE_DOWN) {
      shiftOctave(-1);
    } else if (e.code === OCTAVE_UP) {
      shiftOctave(1);
    } else if (e.code === 'Backspace' || e.code === 'Delete') {
      e.preventDefault();
      rest();
    } else if (/^Digit[1-4]$/.test(e.code)) {
      e.preventDefault();
      /* Shift and a number splits the step; a number alone sets how long the note lasts */
      if (e.shiftKey) split(Number(e.code.slice(5)));
      else lengthen(Number(e.code.slice(5)));
    } else if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
      e.preventDefault();
      nudge(e.code === 'ArrowLeft' ? -1 : 1);
    } else if (e.code === 'ArrowUp' || e.code === 'ArrowDown') {
      e.preventDefault();
      advance((e.code === 'ArrowUp' ? -1 : 1) * stepCount.value);
    }
  }

  function onKeyUp(e: KeyboardEvent) {
    held.delete(e.code);
    if (held.size === 0) chordTarget = null;
  }

  /* A MIDI keyboard plays like the computer keys: a note lands on the chosen step, and keys
     held down together make a chord. With Skriv ind off it only plays the sound. */
  const midiIn = useMidiInput();
  const midiWrite = ref(true);
  const midiHeld = new Set<number>();
  midiIn.onNote((e) => {
    if (!props.active) return;
    if (!e.on) {
      midiHeld.delete(e.midi);
      if (midiHeld.size === 0 && held.size === 0) chordTarget = null;
      return;
    }
    if (!midiWrite.value) {
      preview(e.midi, props.sound);
      return;
    }
    if (midiHeld.size === 0 && held.size === 0) chordTarget = null;
    midiHeld.add(e.midi);
    playNote(e.midi, false);
  });
  const midiLabel = computed(() => {
    const s = midiIn.state.value;
    if (s === 'asking') return t('Venter på lov …', 'Waiting for permission …');
    if (s === 'denied') return t('Browseren gav ikke lov til MIDI.', 'The browser did not allow MIDI.');
    if (s === 'unsupported')
      return t('Din browser kan ikke MIDI. Brug Chrome, Edge eller Firefox.', 'Your browser has no MIDI. Use Chrome, Edge or Firefox.');
    if (s === 'on')
      return midiIn.devices.value.length
        ? midiIn.devices.value.join(', ')
        : t('Intet keyboard fundet. Sæt det i, så kommer det.', 'No keyboard found. Plug it in and it appears.');
    return '';
  });

  function onPointer(offset: number, e: PointerEvent) {
    chordTarget = null;
    playKey(offset, e.shiftKey);
  }

  /* The step that sounds right now, followed while the loop plays */
  const now = reactive({ bar: -1, step: -1 });
  let frame = 0;
  function follow() {
    Object.assign(now, currentStep(stepCount.value, bars.value));
    frame = requestAnimationFrame(follow);
  }

  onMounted(() => {
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', () => held.clear());
    frame = requestAnimationFrame(follow);
  });
  onBeforeUnmount(() => {
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    cancelAnimationFrame(frame);
  });

  /* White keys sit side by side; a black key sits on the line after its white key */
  const whiteKeys = PIANO_KEYS.filter((k) => !k.black);
  const blackKeys = PIANO_KEYS.filter((k) => k.black).map((k) => ({
    ...k,
    left: (whiteKeys.findIndex((w) => w.offset === k.offset - 1) + 1) / whiteKeys.length
  }));
</script>

<template>
  <div class="seq">
    <div class="seq__head">
      <span class="seq__title" :id="`${uid}-steps`">{{ t('Toner', 'Notes') }}</span>
      <div class="seq__counts">
        <div class="seq__group" role="radiogroup" :aria-label="t('Takter i loopet', 'Bars in the loop')">
          <button
            v-for="n in barCounts"
            :key="n"
            type="button"
            role="radio"
            :aria-checked="bars === n"
            class="seq__count"
            @click="bars = n"
          >
            {{ n }}
          </button>
          <span class="seq__count-label">{{ t('takter', 'bars') }}</span>
        </div>
        <div class="seq__group" role="radiogroup" :aria-label="t('Trin i hver takt', 'Steps in each bar')">
          <button
            v-for="n in stepCounts"
            :key="n"
            type="button"
            role="radio"
            :aria-checked="stepCount === n"
            class="seq__count"
            @click="stepCount = n"
          >
            {{ n }}
          </button>
          <span class="seq__count-label">{{ t('trin', 'steps') }}</span>
        </div>
      </div>
    </div>

    <div class="bars" :aria-labelledby="`${uid}-steps`">
      <div v-for="(bar, b) in props.grid.slice(0, bars)" :key="b" class="bar">
        <span v-if="bars > 1" :class="['bar__num', { 'bar__num--now': playing && now.bar === b }]">{{ b + 1 }}</span>
        <ol :class="['steps', `steps--${stepCount}`]" :aria-label="t(`Takt ${b + 1}`, `Bar ${b + 1}`)">
          <li v-for="(step, i) in bar.slice(0, stepCount)" :key="i">
            <!-- A split step: its parts side by side, each chosen on its own -->
            <div
              v-if="isSplit(step)"
              :class="[
                'step',
                'step--split',
                {
                  'step--now': playing && b === now.bar && i === now.step,
                  'step--long': isLong(bar, i),
                  'step--beat': i % beatOf(stepCount) === 0,
                  'step--within': b === sel.bar && i === sel.step
                }
              ]"
              role="group"
              :aria-label="t(`Takt ${b + 1}, trin ${i + 1}, delt i ${partsOf(step).length}`, `Bar ${b + 1}, step ${i + 1}, split in ${partsOf(step).length}`)"
            >
              <button
                v-for="(part, k) in partsOf(step)"
                :key="k"
                type="button"
                :class="[
                  'part',
                  {
                    'part--selected': b === sel.bar && i === sel.step && k === sel.sub,
                    'part--rest': part === REST,
                    'part--chord': notesIn(part).length > 1
                  }
                ]"
                :aria-label="partLabel(part, b, i, k, partsOf(step).length)"
                :aria-current="b === sel.bar && i === sel.step && k === sel.sub ? 'step' : undefined"
                @click="choose(b, i, k)"
              >
                <template v-if="part === REST">–</template>
                <span v-for="n in stepNotes(part)" v-else :key="n" class="step__note">{{ n }}</span>
              </button>
            </div>
            <button
              v-else
              type="button"
              :class="[
                'step',
                {
                  'step--selected': b === sel.bar && i === sel.step,
                  'step--now': playing && b === now.bar && i === now.step,
                  'step--rest': step === REST,
                  'step--hold': step === HOLD,
                  'step--long': isLong(bar, i),
                  'step--chord': notesIn(step).length > 1,
                  'step--beat': i % beatOf(stepCount) === 0
                }
              ]"
              :aria-label="stepLabel(step, b, i)"
              :aria-current="b === sel.bar && i === sel.step ? 'step' : undefined"
              @click="choose(b, i)"
            >
              <template v-if="step === REST">–</template>
              <span v-for="n in stepNotes(step)" v-else :key="n" class="step__note">{{ n }}</span>
            </button>
          </li>
        </ol>
      </div>
    </div>

    <div class="seq__edit">
      <div class="seq__row">
      <div class="lengths" role="radiogroup" :aria-label="t('Længde på den valgte tone, i trin', 'Length of the chosen note, in steps')">
        <span class="lengths__label">{{ t('Længde', 'Length') }}</span>
        <button
          v-for="n in lengths"
          :key="n"
          type="button"
          role="radio"
          class="tool"
          :aria-checked="selLength === n"
          :disabled="selHead + n > stepCount"
          :title="t(`${n} trin (tasten ${n})`, `${n} ${n === 1 ? 'step' : 'steps'} (key ${n})`)"
          @click="lengthen(n)"
        >
          {{ n }}
        </button>
      </div>
      <div class="lengths" role="radiogroup" :aria-label="t('Del det valgte trin i så mange dele', 'Split the chosen step into this many parts')">
        <span class="lengths__label">{{ t('Del', 'Split') }}</span>
        <button
          v-for="n in splitCounts"
          :key="n"
          type="button"
          role="radio"
          class="tool"
          :aria-checked="selParts.length === n"
          :title="
            n === 1
              ? t('Ét trin, ikke delt', 'One step, not split')
              : t(`Del trinnet i ${n}: [${Array(n).fill('·').join(' ')}]`, `Split the step in ${n}: [${Array(n).fill('·').join(' ')}]`)
          "
          @click="split(n)"
        >
          {{ n === 1 ? '–' : n }}
        </button>
      </div>
      </div>
      <div class="seq__group">
        <button type="button" class="tool" :title="t('Pause (tasten ⌫)', 'Rest (key ⌫)')" @click="rest">{{ t('Pause', 'Rest') }}</button>
        <button type="button" class="tool" @click="clearBar">{{ t('Ryd takt', 'Clear bar') }}</button>
      </div>
    </div>

    <!-- A MIDI keyboard, connected with a click -->
    <div class="midi">
      <button
        v-if="midiIn.state.value !== 'on'"
        type="button"
        class="tool"
        :disabled="midiIn.state.value === 'asking'"
        @click="midiIn.connect()"
      >
        {{ t('Tilslut MIDI-keyboard', 'Connect MIDI keyboard') }}
      </button>
      <label v-else class="midi__write">
        <input v-model="midiWrite" type="checkbox" />
        {{ t('Skriv tonerne ind', 'Write the notes in') }}
      </label>
      <span class="midi__status" role="status">{{ midiLabel }}</span>
    </div>
    <!-- The piano folds out; its keys on the computer keyboard work either way -->
    <section class="fold">
      <button
        type="button"
        class="fold__head"
        :aria-expanded="pianoOpen"
        :aria-controls="`${uid}-piano`"
        @click="pianoOpen = !pianoOpen"
      >
        <svg class="fold__chevron" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
          <path d="M5 3l5 5-5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
        <span class="fold__title">{{ t('Klaviatur', 'Keyboard') }}</span>
        <span class="fold__meta">{{ t('Oktav', 'Octave') }} {{ octave }} · {{ t('tasterne', 'keys') }} <kbd>A</kbd>–<kbd>Æ</kbd></span>
      </button>

      <div v-show="pianoOpen" :id="`${uid}-piano`" class="fold__body">
        <div class="piano" :aria-label="t('Klaviatur', 'Keyboard')" role="group">
          <button
            v-for="k in whiteKeys"
            :key="k.code"
            type="button"
            :class="['key', 'key--white', { 'key--down': pressed.has(k.offset), 'key--on': selMidis.has(midiFor(k.offset)) }]"
            :aria-label="`${prettyNote(midiToNote(midiFor(k.offset)))}, ${t('tasten', 'key')} ${k.label}`"
            @pointerdown.prevent="onPointer(k.offset, $event)"
          >
            <span v-if="k.offset % 12 === 0" class="key__note">{{ prettyNote(midiToNote(midiFor(k.offset))) }}</span>
            <span class="key__letter">{{ k.label }}</span>
          </button>
          <button
            v-for="k in blackKeys"
            :key="k.code"
            type="button"
            :class="['key', 'key--black', { 'key--down': pressed.has(k.offset), 'key--on': selMidis.has(midiFor(k.offset)) }]"
            :style="{ left: `${k.left * 100}%` }"
            :aria-label="`${prettyNote(midiToNote(midiFor(k.offset)))}, ${t('tasten', 'key')} ${k.label}`"
            @pointerdown.prevent="onPointer(k.offset, $event)"
          >
            <span class="key__letter">{{ k.label }}</span>
          </button>
        </div>

        <div class="seq__tools">
          <div class="octave">
            <button type="button" class="tool" :aria-label="t('Oktav ned', 'Octave down')" :disabled="octave <= MIN_OCTAVE" @click="shiftOctave(-1)">
              − <kbd>Z</kbd>
            </button>
            <span class="octave__value">{{ t('Oktav', 'Octave') }} {{ octave }}</span>
            <button type="button" class="tool" :aria-label="t('Oktav op', 'Octave up')" :disabled="octave >= MAX_OCTAVE" @click="shiftOctave(1)">
              + <kbd>X</kbd>
            </button>
          </div>
        </div>

        <p v-if="lang === 'da'" class="seq__hint">
          Vælg et trin, og spil en tone. <kbd>A</kbd>–<kbd>Æ</kbd> er de hvide tangenter,
          <kbd>W</kbd> <kbd>E</kbd> <kbd>T</kbd> <kbd>Y</kbd> <kbd>U</kbd> <kbd>O</kbd> <kbd>P</kbd> de sorte.
          Tryk flere taster på én gang, eller hold <kbd>Shift</kbd>, for at lave en akkord.
          <kbd>1</kbd>–<kbd>4</kbd> holder tonen over flere trin, og <kbd>Shift</kbd> + <kbd>2</kbd>–<kbd>4</kbd>
          deler trinnet, så flere toner deler dets tid: <code>[e3 g3]</code>. Pilene flytter trinnet og takten.
          Et MIDI-keyboard spiller på samme måde, når det er tilsluttet.
        </p>
        <p v-else class="seq__hint">
          Choose a step, and play a note. <kbd>A</kbd>–<kbd>Æ</kbd> are the white keys,
          <kbd>W</kbd> <kbd>E</kbd> <kbd>T</kbd> <kbd>Y</kbd> <kbd>U</kbd> <kbd>O</kbd> <kbd>P</kbd> the black ones.
          Press several keys at once, or hold <kbd>Shift</kbd>, to make a chord.
          <kbd>1</kbd>–<kbd>4</kbd> hold the note over several steps, and <kbd>Shift</kbd> + <kbd>2</kbd>–<kbd>4</kbd>
          splits the step, so several notes share its time: <code>[e3 g3]</code>. The arrows move the step and the bar.
          A MIDI keyboard plays the same way once it is connected.
        </p>
      </div>
    </section>
  </div>
</template>

<style scoped>
  /* The MIDI keyboard: a button until it is on, then whether its notes are written in */
  .midi {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 12px;
  }

  .midi__write {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    min-height: 44px;
    color: var(--ink-2);
    font-size: 14px;
    cursor: pointer;
  }

  .midi__write input {
    width: 18px;
    height: 18px;
    accent-color: var(--note);
  }

  .midi__status {
    color: var(--ink-3);
    font-size: 13px;
  }

  .midi__status:empty {
    display: none;
  }

  .seq {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 16px;
  }

  .seq__head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }

  .seq__title {
    font-family: var(--font-display);
    font-size: 22px;
    letter-spacing: 0.02em;
    color: var(--ink-2);
  }

  .seq__counts {
    display: inline-flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 20px;
  }

  .seq__group {
    display: inline-flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
  }

  .bars {
    display: grid;
    gap: 10px;
  }

  .bar {
    display: flex;
    align-items: stretch;
    gap: 8px;
  }

  .bar .steps {
    flex: 1;
  }

  .bar__num {
    display: grid;
    place-items: center;
    width: 20px;
    color: var(--ink-3);
    font-size: 13px;
    font-variant-numeric: tabular-nums;
  }

  .bar__num--now {
    color: var(--note);
  }

  .seq__count-label {
    margin-left: 4px;
    color: var(--ink-3);
    font-size: 15px;
  }

  .seq__count,
  .tool {
    min-height: 36px;
    min-width: 40px;
    padding: 0 12px;
    border: 1px solid rgb(242 237 224 / 0.16);
    border-radius: 8px;
    background: rgb(242 237 224 / 0.04);
    color: var(--ink-2);
    font: inherit;
    font-size: 15px;
    font-variant-numeric: tabular-nums;
    cursor: pointer;
  }

  .seq__count:hover,
  .tool:hover:not(:disabled) {
    color: var(--ink);
  }

  .lengths {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }

  .lengths__label {
    color: var(--ink-3);
    font-size: 15px;
  }

  .lengths .tool {
    min-width: 40px;
    padding: 0 8px;
  }

  /* Length and split on one line, the actions on the next */
  .seq__edit {
    display: grid;
    gap: 12px;
    justify-items: start;
  }

  .seq__row {
    display: flex;
    flex-wrap: wrap;
    gap: 12px 32px;
  }

  .tool[aria-checked='true'] {
    background: var(--ink);
    border-color: var(--ink);
    color: var(--bg);
  }

  .tool[aria-checked='true'] kbd {
    color: inherit;
    border-color: rgb(10 10 9 / 0.3);
  }

  .seq__count[aria-checked='true'] {
    background: var(--ink);
    border-color: var(--ink);
    color: var(--bg);
  }

  .tool:disabled {
    opacity: 0.4;
    cursor: default;
  }

  .steps {
    display: grid;
    grid-template-columns: repeat(var(--cols), minmax(0, 1fr));
    gap: var(--step-gap);
    margin: 0;
    padding: 0;
    list-style: none;
    --step-gap: 8px;
  }

  .steps--4 {
    --cols: 4;
  }
  .steps--3 {
    --cols: 3;
  }
  .steps--6 {
    --cols: 6;
  }
  .steps--9 {
    --cols: 9;
  }
  .steps--12 {
    --cols: 12;
  }
  .steps--8 {
    --cols: 8;
  }
  .steps--16 {
    --cols: 8;
  }

  .step {
    width: 100%;
    min-height: 48px;
    padding: 0 2px;
    border: 1px solid rgb(242 237 224 / 0.16);
    border-radius: 8px;
    background: rgb(242 237 224 / 0.04);
    color: var(--ink);
    font: inherit;
    font-size: 14px;
    font-variant-numeric: tabular-nums;
    cursor: pointer;
    transition: background-color 80ms var(--ease), border-color 120ms var(--ease);
  }

  /* Every fourth step starts a beat, so the loop is easy to count */
  .step--beat:not(.step--long):not(.step--hold) {
    border-color: rgb(242 237 224 / 0.32);
  }

  .step {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    line-height: 1.15;
  }

  .step--chord {
    font-size: 11px;
  }

  .step__note {
    display: block;
  }

  .step--rest {
    color: var(--ink-3);
  }

  /* A held step joins the note before it into one long bar, with no seam:
     it reaches back over the gap, and neither side draws a border there */
  .step--long {
    background: rgb(242 237 224 / 0.1);
    border-right: 0;
    border-top-right-radius: 0;
    border-bottom-right-radius: 0;
  }

  .step--hold {
    position: relative;
    margin-left: calc(-1 * var(--step-gap));
    width: calc(100% + var(--step-gap));
    border-left: 0;
    border-top-left-radius: 0;
    border-bottom-left-radius: 0;
    background: rgb(242 237 224 / 0.1);
  }

  .step--hold.step--long {
    border-radius: 0;
  }

  .step--now {
    background: rgb(107 153 255 / 0.3);
  }

  /* A split step holds its parts side by side; each part is chosen and filled on its own */
  .step--split {
    flex-direction: row;
    align-items: stretch;
    gap: 2px;
    padding: 2px;
    cursor: default;
  }

  .step--within {
    border-color: rgb(107 153 255 / 0.6);
  }

  .part {
    display: flex;
    flex: 1;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    min-width: 0;
    padding: 0;
    border: 0;
    border-radius: 5px;
    background: rgb(242 237 224 / 0.06);
    color: var(--ink);
    font: inherit;
    font-size: 11px;
    line-height: 1.1;
    cursor: pointer;
  }

  .part--rest {
    color: var(--ink-3);
  }

  .part--chord {
    font-size: 9px;
  }

  .part--selected {
    box-shadow: inset 0 0 0 2px var(--note);
  }

  .part:focus-visible {
    outline: 2px solid var(--note);
    outline-offset: 1px;
  }

  .step--selected {
    border-color: var(--note);
    box-shadow: 0 0 0 1px var(--note);
  }

  .fold {
    border-top: 1px solid rgb(242 237 224 / 0.12);
    border-bottom: 1px solid rgb(242 237 224 / 0.12);
  }

  .fold__head {
    display: flex;
    align-items: center;
    gap: 10px;
    width: 100%;
    min-height: 48px;
    padding: 0;
    border: 0;
    background: transparent;
    color: var(--ink);
    font: inherit;
    text-align: left;
    cursor: pointer;
  }

  .fold__head:focus-visible {
    outline: 2px solid var(--note);
    outline-offset: 2px;
  }

  .fold__chevron {
    color: var(--ink-3);
    transition: transform 160ms var(--ease);
  }

  .fold__head[aria-expanded='true'] .fold__chevron {
    transform: rotate(90deg);
  }

  .fold__title {
    font-family: var(--font-display);
    font-size: 20px;
    letter-spacing: 0.02em;
    color: var(--ink-2);
  }

  .fold__meta {
    margin-left: auto;
    color: var(--ink-3);
    font-size: 14px;
  }

  .fold__body {
    display: grid;
    gap: 14px;
    padding: 4px 0 18px;
  }

  @media (prefers-reduced-motion: reduce) {
    .fold__chevron {
      transition: none;
    }
  }

  .piano {
    position: relative;
    display: flex;
    height: 132px;
    user-select: none;
    touch-action: manipulation;
  }

  .key {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: flex-end;
    gap: 2px;
    padding: 0 0 8px;
    font: inherit;
    cursor: pointer;
    transition: background-color 60ms var(--ease);
  }

  .key--white {
    flex: 1;
    margin-right: 3px;
    border: 0;
    border-radius: 0 0 8px 8px;
    background: var(--ink);
    color: var(--bg);
  }

  .key--white:last-of-type {
    margin-right: 0;
  }

  .key--black {
    position: absolute;
    top: 0;
    z-index: 1;
    width: 7%;
    height: 60%;
    transform: translateX(calc(-50% - 1.5px));
    border: 1px solid #2a2925;
    border-top: 0;
    border-radius: 0 0 6px 6px;
    background: #1b1a17;
    color: var(--ink-3);
  }

  /* The note on the chosen step is marked in blue on its key */
  .key--on.key--white {
    background: #d8e3ff;
    box-shadow: inset 0 -4px 0 var(--note);
  }

  .key--on.key--black {
    background: #24324f;
    box-shadow: inset 0 -4px 0 var(--note);
  }

  .key--down.key--white,
  .key--down.key--black {
    background: var(--note);
    color: var(--bg);
  }

  .key:focus-visible,
  .step:focus-visible,
  .seq__count:focus-visible,
  .tool:focus-visible {
    outline: 2px solid var(--note);
    outline-offset: 2px;
  }

  .key__note {
    font-size: 11px;
    opacity: 0.6;
  }

  .key__letter {
    font-size: 13px;
  }

  .seq__tools {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px 16px;
  }

  .octave {
    display: inline-flex;
    align-items: center;
    gap: 8px;
  }

  .octave__value {
    min-width: 72px;
    text-align: center;
    color: var(--ink);
    font-size: 15px;
    font-variant-numeric: tabular-nums;
  }

  kbd {
    display: inline-block;
    min-width: 1.6em;
    padding: 0 4px;
    border: 1px solid rgb(242 237 224 / 0.24);
    border-radius: 4px;
    color: var(--ink-2);
    font-family: inherit;
    font-size: 12px;
    line-height: 1.5;
    text-align: center;
  }

  .seq__count[aria-checked='true'] kbd,
  .key--white kbd {
    color: inherit;
  }

  .seq__hint code {
    color: var(--ink-2);
    font-family: ui-monospace, 'SF Mono', Menlo, monospace;
    font-size: 13px;
  }

  .seq__hint {
    margin: 0;
    color: var(--ink-3);
    font-size: 14px;
    line-height: 1.8;
  }

  @media (max-width: 820px) {
    .steps--12 {
      --cols: 6;
    }

    .seq__hint {
      display: none;
    }

    .piano {
      height: 112px;
    }

    .key__letter {
      display: none;
    }
  }
</style>
