<script setup lang="ts">
  /* The loop's notes: 4, 8 or 16 steps, filled in with the piano below them.
     The computer keyboard plays the piano: A S D F … are the white keys, W E T Y U O P
     the black ones, Z and X change octave. A played note lands on the chosen step. */
  import { HOLD, REST, headOf, lengthAt, setLength, stepCounts, type StepCount } from '~/utils/oscillator';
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

  const props = defineProps<{ steps: string[]; sound: Record<string, string | number> }>();
  const stepCount = defineModel<StepCount>('stepCount', { required: true });

  const { playing, preview, currentStep } = useStrudel();

  const selected = ref(0);
  const octave = ref(3);
  const pressed = reactive(new Set<number>());

  const visibleSteps = computed(() => props.steps.slice(0, stepCount.value));
  const selectedHead = computed(() => headOf(props.steps, selected.value));
  const selectedMidi = computed(() => noteToMidi(props.steps[selectedHead.value] ?? ''));
  const selectedLength = computed(() => lengthAt(props.steps, selectedHead.value, stepCount.value));
  const lengths = [1, 2, 3, 4] as const;

  /* How a step reads: a note, a rest, or a held note carried on from the left */
  const stepText = (step: string) => (step === REST ? '–' : step === HOLD ? '' : prettyNote(step));
  const stepLabel = (step: string, i: number) =>
    `Trin ${i + 1}: ${step === REST ? 'pause' : step === HOLD ? 'holder tonen før' : prettyNote(step)}`;
  const isLong = (i: number) => props.steps[i] !== HOLD && i + 1 < stepCount.value && props.steps[i + 1] === HOLD;

  /* A smaller loop must not leave the chosen step outside it */
  watch(stepCount, (n) => {
    if (selected.value >= n) selected.value = 0;
  });

  const midiFor = (offset: number) => (octave.value + 1) * 12 + offset;

  function playKey(offset: number) {
    const midi = midiFor(offset);
    const i = selected.value;
    props.steps[i] = midiToNote(midi);
    /* Jump past the steps this note holds, to the next free step */
    selected.value = (i + lengthAt(props.steps, i, stepCount.value)) % stepCount.value;
    preview(midi, props.sound);
    pressed.add(offset);
    setTimeout(() => pressed.delete(offset), 160);
  }

  function rest() {
    const i = selected.value;
    if (props.steps[i] !== HOLD) setLength(props.steps, i, 1, stepCount.value);
    props.steps[i] = REST;
    selected.value = (i + 1) % stepCount.value;
  }

  /* The note on the chosen step lasts this many steps: c3@3 in the code */
  function lengthen(length: number) {
    selected.value = setLength(props.steps, selected.value, length, stepCount.value);
  }

  const shiftOctave = (by: number) => {
    octave.value = Math.min(MAX_OCTAVE, Math.max(MIN_OCTAVE, octave.value + by));
  };

  const move = (by: number) => {
    selected.value = (selected.value + by + stepCount.value) % stepCount.value;
  };

  /* Typing in a text field, or using a slider's arrows, must not play the piano */
  function ignore(e: KeyboardEvent) {
    if (e.metaKey || e.ctrlKey || e.altKey) return true;
    const t = e.target as HTMLElement | null;
    if (!t) return false;
    if (t.isContentEditable || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT') return true;
    if (t instanceof HTMLInputElement) {
      if (['text', 'search', 'email', 'number', 'url', 'password'].includes(t.type)) return true;
      if (t.type === 'range' && e.code.startsWith('Arrow')) return true;
    }
    return false;
  }

  function onKey(e: KeyboardEvent) {
    if (ignore(e)) return;
    const key = PIANO_KEYS.find((k) => k.code === e.code);
    if (key) {
      e.preventDefault();
      if (!e.repeat) playKey(key.offset);
    } else if (e.code === OCTAVE_DOWN) {
      shiftOctave(-1);
    } else if (e.code === OCTAVE_UP) {
      shiftOctave(1);
    } else if (e.code === 'Backspace' || e.code === 'Delete') {
      e.preventDefault();
      rest();
    } else if (/^Digit[1-4]$/.test(e.code)) {
      e.preventDefault();
      lengthen(Number(e.code.slice(5)));
    } else if (e.code === 'ArrowLeft') {
      e.preventDefault();
      move(-1);
    } else if (e.code === 'ArrowRight') {
      e.preventDefault();
      move(1);
    }
  }

  /* The step that sounds right now, followed while the loop plays */
  const now = ref(-1);
  let frame = 0;
  function follow() {
    now.value = currentStep(stepCount.value);
    frame = requestAnimationFrame(follow);
  }

  onMounted(() => {
    window.addEventListener('keydown', onKey);
    frame = requestAnimationFrame(follow);
  });
  onBeforeUnmount(() => {
    window.removeEventListener('keydown', onKey);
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
      <span class="seq__title" id="steps-title">Toner</span>
      <div class="seq__counts" role="radiogroup" aria-label="Trin i loopet">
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
        <span class="seq__count-label">trin</span>
      </div>
    </div>

    <ol :class="['steps', `steps--${stepCount}`]" aria-labelledby="steps-title">
      <li v-for="(step, i) in visibleSteps" :key="i">
        <button
          type="button"
          :class="[
            'step',
            {
              'step--selected': i === selected,
              'step--now': playing && i === now,
              'step--rest': step === REST,
              'step--hold': step === HOLD,
              'step--long': isLong(i),
              'step--beat': i % 4 === 0
            }
          ]"
          :aria-label="stepLabel(step, i)"
          :aria-current="i === selected ? 'step' : undefined"
          @click="selected = i"
        >
          {{ stepText(step) }}
        </button>
      </li>
    </ol>

    <div class="piano" aria-label="Klaviatur" role="group">
      <button
        v-for="k in whiteKeys"
        :key="k.code"
        type="button"
        :class="['key', 'key--white', { 'key--down': pressed.has(k.offset), 'key--on': selectedMidi === midiFor(k.offset) }]"
        :aria-label="`${prettyNote(midiToNote(midiFor(k.offset)))}, tasten ${k.label}`"
        @pointerdown.prevent="playKey(k.offset)"
      >
        <span v-if="k.offset % 12 === 0" class="key__note">{{ prettyNote(midiToNote(midiFor(k.offset))) }}</span>
        <span class="key__letter">{{ k.label }}</span>
      </button>
      <button
        v-for="k in blackKeys"
        :key="k.code"
        type="button"
        :class="['key', 'key--black', { 'key--down': pressed.has(k.offset), 'key--on': selectedMidi === midiFor(k.offset) }]"
        :style="{ left: `${k.left * 100}%` }"
        :aria-label="`${prettyNote(midiToNote(midiFor(k.offset)))}, tasten ${k.label}`"
        @pointerdown.prevent="playKey(k.offset)"
      >
        <span class="key__letter">{{ k.label }}</span>
      </button>
    </div>

    <div class="seq__tools">
      <div class="octave">
        <button type="button" class="tool" aria-label="Oktav ned" :disabled="octave <= MIN_OCTAVE" @click="shiftOctave(-1)">
          − <kbd>Z</kbd>
        </button>
        <span class="octave__value">Oktav {{ octave }}</span>
        <button type="button" class="tool" aria-label="Oktav op" :disabled="octave >= MAX_OCTAVE" @click="shiftOctave(1)">
          + <kbd>X</kbd>
        </button>
      </div>
      <div class="lengths" role="radiogroup" aria-label="Længde på den valgte tone, i trin">
        <span class="lengths__label">Længde</span>
        <button
          v-for="n in lengths"
          :key="n"
          type="button"
          role="radio"
          class="tool"
          :aria-checked="selectedLength === n"
          :disabled="selectedHead + n > stepCount"
          @click="lengthen(n)"
        >
          <kbd>{{ n }}</kbd>
        </button>
      </div>
      <button type="button" class="tool" @click="rest">Pause <kbd>⌫</kbd></button>
    </div>

    <p class="seq__hint">
      Vælg et trin, og spil en tone. Tasterne <kbd>A</kbd>–<kbd>Æ</kbd> er de hvide tangenter,
      <kbd>W</kbd> <kbd>E</kbd> <kbd>T</kbd> <kbd>Y</kbd> <kbd>U</kbd> <kbd>O</kbd> <kbd>P</kbd> de sorte.
      <kbd>1</kbd>–<kbd>4</kbd> holder tonen over flere trin. <kbd>←</kbd> <kbd>→</kbd> flytter trinnet.
    </p>
  </div>
</template>

<style scoped>
  .seq {
    display: grid;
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
    align-items: center;
    gap: 6px;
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
    min-width: 36px;
    padding: 0 6px;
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
    gap: 6px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .steps--4 {
    --cols: 4;
  }
  .steps--8 {
    --cols: 8;
  }
  .steps--16 {
    --cols: 8;
  }

  .step {
    width: 100%;
    min-height: 44px;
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
  .step--beat {
    border-color: rgb(242 237 224 / 0.32);
  }

  .step--rest {
    color: var(--ink-3);
  }

  /* A held step joins the note before it into one long bar */
  .step--long {
    background: rgb(242 237 224 / 0.1);
    border-top-right-radius: 0;
    border-bottom-right-radius: 0;
  }

  .step--hold {
    position: relative;
    margin-left: -7px;
    width: calc(100% + 7px);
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

  .step--selected {
    border-color: var(--note);
    box-shadow: 0 0 0 1px var(--note);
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

  .seq__hint {
    margin: 0;
    color: var(--ink-3);
    font-size: 14px;
    line-height: 1.8;
  }

  @media (max-width: 820px) {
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
