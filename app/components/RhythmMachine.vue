<script setup lang="ts">
  /* The rhythm box. You pick a drum on the selector (or by its name plate), then press
     the 16 step keys to place it in the bar. Each drum has its own knobs above, the
     rhythm has two variations, A and B, and a fill-in, and the code stands below. */
  import {
    MAX_RHYTHM_BPM,
    MIN_RHYTHM_BPM,
    RHYTHM_BANK,
    barOrder,
    beatRows,
    beats,
    emptyRhythmRows,
    fillOptions,
    instruments,
    knobNames,
    newMachine,
    rhythmCode,
    rhythmLines,
    rhythmVoices,
    sampleOf,
    stepOptions,
    type InstrumentId,
    type PatternId,
    type Variation
  } from '~/utils/rhythm';

  const { t, lang } = useLang();

  const m = reactive(newMachine());
  const selected = ref<InstrumentId>('bd');
  const editing = ref<PatternId>('A');
  const beatIndex = ref(0);

  const { playing, error, play, stop, update, hit, currentStep } = useStrudel();

  const code = computed(() => rhythmCode(m));
  const lines = computed(() => rhythmLines(m));
  watch(code, (c) => update(c, []));

  const current = computed(() => instruments.find((i) => i.id === selected.value)!);
  const steps = computed(() => m.patterns[editing.value][selected.value]);
  const order = computed(() => barOrder(m));

  /* The tempo knob runs from 60 to 200 beats a minute */
  const tempo = computed({
    get: () => (m.bpm - MIN_RHYTHM_BPM) / (MAX_RHYTHM_BPM - MIN_RHYTHM_BPM),
    set: (v) => (m.bpm = Math.round(MIN_RHYTHM_BPM + v * (MAX_RHYTHM_BPM - MIN_RHYTHM_BPM)))
  });

  const nameOf = (id: InstrumentId) => {
    const i = instruments.find((x) => x.id === id)!;
    return tx(i.alt && m.channels[id].alt ? i.alt.name : i.name, lang.value);
  };
  const shortOf = (id: InstrumentId) => {
    const i = instruments.find((x) => x.id === id)!;
    return i.alt && m.channels[id].alt ? i.alt.short : i.short;
  };

  /* One drum, right away, so you hear what a step or a knob does */
  function sound(id: InstrumentId, gain?: number) {
    if (id === 'ac') return;
    const { s, n } = sampleOf(id, m.channels[id]);
    hit(s, RHYTHM_BANK, gain ?? m.channels[id].level * m.volume, n);
  }

  function toggle(i: number) {
    const row = steps.value;
    row[i] = !row[i];
    if (row[i] && !playing.value) sound(selected.value);
  }

  /* Turning TONE, DECAY, TUNING or the switch plays the new recording while it is stopped */
  watch(
    () => instruments.map((i) => (i.id === 'ac' ? '' : JSON.stringify(sampleOf(i.id, m.channels[i.id])))),
    (now, before) => {
      if (playing.value || !before) return;
      now.forEach((s, k) => s !== before[k] && sound(instruments[k]!.id));
    }
  );

  async function startStop() {
    if (playing.value) return stop();
    /* Fetch every sample first, silently, so the first bar has them all */
    for (const v of rhythmVoices(m)) sound(v.id, 0);
    await play(code.value, []);
  }

  function loadBeat(k: number) {
    beatIndex.value = (k + beats.length) % beats.length;
    const b = beats[beatIndex.value]!;
    Object.assign(m.patterns, beatRows(b));
    m.bpm = b.bpm;
    m.shuffle = b.shuffle ?? 0;
  }

  function clearPattern() {
    m.patterns[editing.value] = emptyRhythmRows();
  }

  function copyFromA() {
    m.patterns[editing.value] = JSON.parse(JSON.stringify(m.patterns.A));
  }

  /* The running light: which bar plays now, and which step of it */
  const now = ref({ pattern: '' as PatternId | '', step: -1 });
  let frame = 0;
  function tick() {
    const st = currentStep(m.steps, order.value.length);
    now.value = { pattern: st.bar < 0 ? '' : order.value[st.bar]!, step: st.step };
    frame = requestAnimationFrame(tick);
  }
  watch(playing, (p) => {
    cancelAnimationFrame(frame);
    if (p) tick();
    else now.value = { pattern: '', step: -1 };
  });
  onBeforeUnmount(() => {
    cancelAnimationFrame(frame);
    stop();
  });

  /* The selector's twelve places, round the dial like on the machine */
  const dialAngle = (k: number) => -150 + k * (300 / 11);
  const dialPlace = (k: number) => {
    const a = (dialAngle(k) * Math.PI) / 180;
    return { left: `${50 + Math.sin(a) * 46}%`, top: `${50 - Math.cos(a) * 46}%` };
  };
  const selectedIndex = computed(() => instruments.findIndex((i) => i.id === selected.value));
  function dialKey(e: KeyboardEvent) {
    const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
    if (!d) return;
    e.preventDefault();
    selected.value = instruments[(selectedIndex.value + d + instruments.length) % instruments.length]!.id;
  }

  /* The step keys in four colours, a beat each; in 12 steps a beat is three */
  const stepColour = (i: number) => ['red', 'orange', 'yellow', 'cream'][Math.floor(i / (m.steps === 16 ? 4 : 3))];

  const variations: { value: Variation; label: string }[] = [
    { value: 'A', label: 'A' },
    { value: 'AB', label: 'A+B' },
    { value: 'B', label: 'B' }
  ];
  const editLabels: Record<PatternId, string> = { A: 'A', B: 'B', F: 'Fill' };
  const level = (v: number) => (v * 10).toFixed(1);
</script>

<template>
  <section class="box" :aria-label="t('Rytmeboksen', 'The Rytmeboks')">
    <div class="box__scroll">
      <div class="panel">
        <header class="panel__head">
          <p class="panel__brand">Rytmeboks</p>
          <p class="panel__sub">{{ t('12 lyde · 16 trin · koden skriver sig selv', '12 sounds · 16 steps · the code writes itself') }}</p>
        </header>

        <div class="panel__top">
          <!-- Left: the rhythm, the tempo and the selector -->
          <div class="side">
            <div class="lcd" aria-live="polite">
              <button type="button" class="lcd__arrow" :aria-label="t('Forrige beat', 'Previous beat')" @click="loadBeat(beatIndex - 1)">◀</button>
              <span class="lcd__text">
                <span class="lcd__name">{{ tx(beats[beatIndex]!.name, lang) }}</span>
                <span class="lcd__info">{{ m.bpm }} BPM · {{ t('spiller', 'playing') }} {{ now.pattern ? editLabels[now.pattern] : '–' }}</span>
              </span>
              <button type="button" class="lcd__arrow" :aria-label="t('Næste beat', 'Next beat')" @click="loadBeat(beatIndex + 1)">▶</button>
            </div>

            <div class="side__knobs">
              <RotaryKnob v-model="m.volume" label="Volume" cap="black" :size="72" />
              <RotaryKnob v-model="tempo" label="Tempo" cap="black" :size="56" :value-text="() => `${m.bpm} BPM`" />
              <RotaryKnob v-model="m.shuffle" label="Shuffle" cap="black" :size="40" />
            </div>

            <div class="dial" role="radiogroup" :aria-label="t('Instrumentvælger', 'Instrument selector')" @keydown="dialKey">
              <span class="dial__title">{{ t('Instrument', 'Instrument') }}</span>
              <div class="dial__ring">
                <div class="dial__knob" :style="{ transform: `rotate(${dialAngle(selectedIndex)}deg)` }" aria-hidden="true">
                  <span class="dial__pointer" />
                </div>
                <button
                  v-for="(ins, k) in instruments"
                  :key="ins.id"
                  type="button"
                  role="radio"
                  :aria-checked="selected === ins.id"
                  :tabindex="selected === ins.id ? 0 : -1"
                  :aria-label="nameOf(ins.id)"
                  :class="['dial__place', { 'dial__place--on': selected === ins.id }]"
                  :style="dialPlace(k)"
                  @click="selected = ins.id"
                >
                  {{ shortOf(ins.id) }}
                </button>
              </div>
            </div>
          </div>

          <!-- Right: one strip per drum, LEVEL at the top -->
          <div class="strips">
            <div v-for="ins in instruments" :key="ins.id" :class="['strip', { 'strip--on': selected === ins.id }]">
              <RotaryKnob
                v-model="m.channels[ins.id].level"
                label="Level"
                :name="`Level, ${nameOf(ins.id)}`"
                cap="orange"
                :size="40"
                :value-text="level"
              />
              <RotaryKnob
                v-for="k in ins.knobs"
                :key="k"
                v-model="m.channels[ins.id][k]"
                :label="knobNames[k]"
                :name="`${knobNames[k]}, ${nameOf(ins.id)}`"
                :size="36"
                :value-text="level"
              />
              <span class="strip__space" />
              <button
                v-if="ins.alt"
                type="button"
                class="strip__switch"
                :aria-pressed="m.channels[ins.id].alt"
                :aria-label="`${t('Skift til', 'Switch to')} ${tx(m.channels[ins.id].alt ? ins.name : ins.alt.name, lang)}`"
                @click="m.channels[ins.id].alt = !m.channels[ins.id].alt"
              >
                <span :class="['strip__alt', { 'strip__alt--on': m.channels[ins.id].alt }]">{{ tx(ins.alt.name, lang) }}</span>
                <span class="strip__lever" :class="{ 'strip__lever--up': m.channels[ins.id].alt }" aria-hidden="true" />
              </button>
              <button type="button" class="strip__plate" :aria-pressed="selected === ins.id" @click="selected = ins.id">
                {{ tx(ins.name, lang) }}
              </button>
            </div>
          </div>
        </div>

        <div class="panel__bottom">
          <div class="modes">
            <fieldset class="modes__group">
              <legend>{{ t('Variation', 'Variation') }}</legend>
              <button
                v-for="v in variations"
                :key="v.value"
                type="button"
                :aria-pressed="m.variation === v.value"
                class="modes__key"
                @click="m.variation = v.value"
              >
                {{ v.label }}
              </button>
            </fieldset>
            <fieldset class="modes__group">
              <legend>{{ t('Fill hver', 'Fill every') }}</legend>
              <button
                v-for="f in fillOptions"
                :key="f"
                type="button"
                :aria-pressed="m.fillEvery === f"
                :aria-label="f ? t(`Fill hver ${f}. takt`, `Fill every ${f} bars`) : t('Ingen fill', 'No fill')"
                class="modes__key"
                @click="m.fillEvery = f"
              >
                {{ f || t('Fra', 'Off') }}
              </button>
            </fieldset>
            <fieldset class="modes__group">
              <legend>{{ t('Ret i', 'Edit') }}</legend>
              <button
                v-for="p in (['A', 'B', 'F'] as const)"
                :key="p"
                type="button"
                :aria-pressed="editing === p"
                :class="['modes__key', { 'modes__key--live': now.pattern === p }]"
                @click="editing = p"
              >
                {{ editLabels[p] }}
              </button>
            </fieldset>
            <fieldset class="modes__group">
              <legend>{{ t('Trin', 'Steps') }}</legend>
              <button
                v-for="s in stepOptions"
                :key="s"
                type="button"
                :aria-pressed="m.steps === s"
                class="modes__key"
                @click="m.steps = s"
              >
                {{ s }}
              </button>
            </fieldset>
            <div class="modes__tools">
              <button v-if="editing !== 'A'" type="button" class="modes__tool" @click="copyFromA">{{ t('Kopiér A hertil', 'Copy A here') }}</button>
              <button type="button" class="modes__tool" @click="clearPattern">{{ t('Ryd', 'Clear') }} {{ editLabels[editing] }}</button>
            </div>
            <button type="button" :class="['start', { 'start--on': playing }]" @click="startStop">
              {{ playing ? t('Stop', 'Stop') : t('Start', 'Start') }}
            </button>
          </div>

          <div class="steps">
            <p class="steps__now">
              <strong>{{ nameOf(selected) }}</strong> {{ t('i', 'in') }} {{ editLabels[editing] }}
              <span v-if="selected === 'ac'"> · {{ t('tryk de trin, der skal slå hårdere', 'press the steps that should hit harder') }}</span>
            </p>
            <div :class="['steps__keys', `steps__keys--${m.steps}`]" role="group" :aria-label="t(`Trin for ${tx(current.name, 'da')} i ${editLabels[editing]}`, `Steps for ${tx(current.name, 'en')} in ${editLabels[editing]}`)">
              <button
                v-for="i in m.steps"
                :key="i"
                type="button"
                :class="['step', `step--${stepColour(i - 1)}`, { 'step--here': now.step === i - 1 }]"
                :aria-pressed="steps[i - 1]"
                :aria-label="t(`Trin ${i}`, `Step ${i}`)"
                @click="toggle(i - 1)"
              >
                <span class="step__num">{{ i }}</span>
                <span :class="['step__led', { 'step__led--on': steps[i - 1] !== (now.step === i - 1) }]" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
    <p v-if="error" class="box__error" role="alert">{{ error }}</p>

    <CodeView :lines="lines" class="box__code" />
  </section>
</template>

<style scoped>
  .box {
    display: grid;
    gap: 28px;
  }

  .box__scroll {
    overflow-x: auto;
    padding-bottom: 6px;
  }

  .box__error {
    margin: 0;
    color: #ff8a7a;
  }

  .panel {
    --orange: #f0561f;
    --plate: #e6dfc8;
    min-width: 1080px;
    padding: 22px 26px 26px;
    border-radius: 14px;
    background: linear-gradient(180deg, #2b2a27 0%, #1d1c1a 55%, #161513 100%);
    box-shadow:
      inset 0 1px 0 rgb(255 255 255 / 0.08),
      0 0 0 6px #0f0e0d,
      0 20px 50px rgb(0 0 0 / 0.5);
    color: #d8d2c0;
    user-select: none;
  }

  .panel__head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    border-bottom: 2px solid var(--orange);
    padding-bottom: 8px;
    margin-bottom: 18px;
  }

  .panel__brand {
    margin: 0;
    font-family: var(--font-display);
    font-size: 38px;
    line-height: 1;
    letter-spacing: 0.04em;
    color: var(--orange);
  }

  .panel__sub {
    margin: 0;
    font-size: 14px;
    color: #a9a392;
  }

  .panel__top {
    display: grid;
    grid-template-columns: 250px 1fr;
    gap: 22px;
  }

  /* The left side */
  .side {
    display: grid;
    gap: 18px;
    align-content: start;
  }

  .lcd {
    display: grid;
    grid-template-columns: 30px 1fr 30px;
    align-items: center;
    padding: 8px 6px;
    border-radius: 8px;
    background: #050505;
    box-shadow: inset 0 0 0 2px #3a3833;
  }

  .lcd__text {
    display: grid;
    text-align: center;
  }

  .lcd__name {
    font-size: 18px;
    color: #f2ede0;
  }

  .lcd__info {
    font-size: 12px;
    color: #9a9486;
  }

  .lcd__arrow {
    border: 0;
    background: none;
    color: #c9c3b4;
    font-size: 13px;
    cursor: pointer;
    min-height: 32px;
  }

  .lcd__arrow:hover {
    color: #fff;
  }

  .side__knobs {
    display: flex;
    align-items: end;
    justify-content: space-between;
  }

  .dial {
    display: grid;
    justify-items: center;
    gap: 6px;
  }

  .dial__title {
    font-size: 11px;
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }

  .dial__ring {
    position: relative;
    width: 190px;
    height: 190px;
  }

  .dial__knob {
    position: absolute;
    inset: 50px;
    border-radius: 50%;
    background: radial-gradient(circle at 40% 35%, #3a3935, #151413 70%);
    box-shadow: 0 0 0 3px #0d0c0b, 0 4px 10px rgb(0 0 0 / 0.6);
    transition: transform 160ms var(--ease);
  }

  .dial__pointer {
    position: absolute;
    left: calc(50% - 2px);
    top: 6px;
    width: 4px;
    height: 26px;
    border-radius: 2px;
    background: var(--orange);
  }

  .dial__place {
    position: absolute;
    transform: translate(-50%, -50%);
    min-width: 30px;
    padding: 2px 4px;
    border: 0;
    border-radius: 4px;
    background: #d9d2bb;
    color: #1a1917;
    font: inherit;
    font-size: 11px;
    line-height: 1.3;
    cursor: pointer;
  }

  .dial__place--on {
    background: var(--orange);
    color: #fff;
  }

  .dial__place:focus-visible {
    outline: 2px solid var(--note);
    outline-offset: 2px;
  }

  /* The strips */
  .strips {
    display: grid;
    grid-template-columns: repeat(12, 1fr);
    border-left: 1px solid #3a3833;
  }

  .strip {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 12px;
    padding: 4px 4px 0;
    border-right: 1px solid #3a3833;
  }

  .strip__space {
    flex: 1;
  }

  .strip__switch {
    display: grid;
    justify-items: center;
    gap: 6px;
    border: 0;
    background: none;
    padding: 0;
    cursor: pointer;
    font: inherit;
  }

  .strip__alt {
    padding: 1px 5px;
    border-radius: 3px;
    background: #6e6a5f;
    color: #1a1917;
    font-size: 10.5px;
    white-space: nowrap;
  }

  .strip__alt--on {
    background: var(--plate);
  }

  .strip__lever {
    position: relative;
    width: 14px;
    height: 36px;
    border-radius: 3px;
    background: #0b0b0a;
    box-shadow: inset 0 0 0 1px #3a3833;
  }

  .strip__lever::after {
    content: '';
    position: absolute;
    left: 2px;
    right: 2px;
    bottom: 2px;
    height: 16px;
    border-radius: 2px;
    background: repeating-linear-gradient(180deg, #d8d2c0 0 2px, #6e6a5f 2px 4px);
    transition: bottom 120ms var(--ease);
  }

  .strip__lever--up::after {
    bottom: 18px;
  }

  .strip__switch:focus-visible .strip__lever {
    outline: 2px solid var(--note);
    outline-offset: 2px;
  }

  .strip__plate {
    width: 100%;
    min-height: 40px;
    padding: 4px 2px;
    border: 0;
    border-radius: 4px;
    background: var(--plate);
    color: #1a1917;
    font: inherit;
    font-size: 12px;
    line-height: 1.15;
    cursor: pointer;
  }

  .strip--on .strip__plate {
    background: var(--orange);
    color: #fff;
  }

  .strip__plate:focus-visible {
    outline: 2px solid var(--note);
    outline-offset: 2px;
  }

  /* The bottom: modes and steps */
  .panel__bottom {
    display: grid;
    grid-template-columns: 250px 1fr;
    gap: 22px;
    margin-top: 22px;
    padding-top: 18px;
    border-top: 2px solid #3a3833;
  }

  .modes {
    display: grid;
    gap: 10px;
    align-content: start;
  }

  .modes__group {
    display: flex;
    flex-wrap: nowrap;
    align-items: center;
    gap: 4px;
    margin: 0;
    padding: 0;
    border: 0;
  }

  .modes__group legend {
    float: left;
    width: 64px;
    font-size: 11px;
    letter-spacing: 0.06em;
    text-transform: uppercase;
  }

  .modes__key,
  .modes__tool {
    min-width: 30px;
    min-height: 28px;
    padding: 0 6px;
    border: 0;
    border-radius: 4px;
    background: #8f8a7c;
    color: #111;
    font: inherit;
    font-size: 13px;
    cursor: pointer;
  }

  .modes__key[aria-pressed='true'] {
    background: #5fbf7a;
  }

  .modes__key--live {
    box-shadow: 0 0 0 2px var(--orange);
  }

  .modes__tools {
    display: flex;
    gap: 6px;
  }

  .modes__tool {
    background: #4a4741;
    color: #e6dfc8;
  }

  .modes__key:hover,
  .modes__tool:hover {
    filter: brightness(1.12);
  }

  .modes__key:focus-visible,
  .modes__tool:focus-visible,
  .start:focus-visible,
  .step:focus-visible,
  .lcd__arrow:focus-visible {
    outline: 2px solid var(--note);
    outline-offset: 2px;
  }

  .start {
    margin-top: 6px;
    min-height: 52px;
    border: 3px solid #e6dfc8;
    border-radius: 6px;
    background: #d69a77;
    color: #1a1917;
    font-family: var(--font-display);
    font-size: 24px;
    letter-spacing: 0.08em;
    cursor: pointer;
  }

  .start--on {
    background: var(--orange);
    color: #fff;
  }

  .steps {
    display: grid;
    gap: 10px;
    align-content: start;
  }

  .steps__now {
    margin: 0;
    font-size: 15px;
    color: #c9c3b4;
  }

  .steps__now strong {
    color: #f2ede0;
    font-weight: 400;
  }

  .steps__keys {
    display: grid;
    grid-template-columns: repeat(16, 1fr);
    gap: 8px;
  }

  .steps__keys--12 {
    grid-template-columns: repeat(12, 1fr);
  }

  .step {
    display: grid;
    justify-items: center;
    align-content: start;
    gap: 10px;
    min-height: 104px;
    padding: 8px 0 0;
    border: 0;
    border-radius: 5px;
    font: inherit;
    cursor: pointer;
    box-shadow:
      inset 0 -6px 0 rgb(0 0 0 / 0.18),
      0 3px 0 #0b0b0a;
    transition: transform 60ms var(--ease);
  }

  .step:active {
    transform: translateY(2px);
  }

  .step--red {
    background: #e8493b;
  }

  .step--orange {
    background: #f28a2e;
  }

  .step--yellow {
    background: #efcb3f;
  }

  .step--cream {
    background: #efe8d0;
  }

  .step__num {
    font-size: 13px;
    color: rgb(0 0 0 / 0.6);
  }

  .step__led {
    width: 14px;
    height: 14px;
    border-radius: 50%;
    background: #4a120c;
    box-shadow: inset 0 1px 2px rgb(0 0 0 / 0.6);
  }

  .step__led--on {
    background: #ff3b1f;
    box-shadow: 0 0 8px 2px rgb(255 59 31 / 0.75);
  }

  .step--here {
    filter: brightness(1.15);
  }

  /* A phone: the panel is one column instead of a 1080 px wide machine. The display and
     the master knobs, the selector, the strip of the chosen drum only, the modes, the
     steps in two rows, and Start last. Every key is at least 24 px for a finger. */
  @media (max-width: 700px) {
    .box__scroll {
      overflow-x: visible;
      padding-bottom: 0;
    }

    .panel {
      min-width: 0;
      padding: 16px 14px 18px;
      box-shadow:
        inset 0 1px 0 rgb(255 255 255 / 0.08),
        0 0 0 4px #0f0e0d;
    }

    .panel__head {
      flex-wrap: wrap;
      gap: 4px 12px;
      margin-bottom: 14px;
    }

    .panel__brand {
      font-size: 30px;
    }

    .panel__sub {
      font-size: 13px;
    }

    .panel__top,
    .panel__bottom {
      grid-template-columns: minmax(0, 1fr);
      gap: 18px;
    }

    .side__knobs {
      justify-content: space-around;
    }

    .dial__ring {
      width: 250px;
      height: 250px;
    }

    .dial__knob {
      inset: 70px;
    }

    .dial__place {
      min-width: 36px;
      min-height: 28px;
      font-size: 12px;
    }

    .lcd__arrow {
      min-width: 30px;
      min-height: 40px;
    }

    /* Only the chosen drum's strip, its knobs side by side */
    .strips {
      grid-template-columns: minmax(0, 1fr);
      border-left: 0;
      border-top: 1px solid #3a3833;
      padding-top: 14px;
    }

    .strip {
      display: none;
    }

    .strip--on {
      display: flex;
      flex-direction: row;
      flex-wrap: wrap;
      align-items: end;
      justify-content: center;
      gap: 12px 16px;
      padding: 0;
      border-right: 0;
    }

    .strip__space {
      display: none;
    }

    .strip__plate {
      flex-basis: 100%;
      order: -1;
      min-height: 32px;
      font-size: 14px;
    }

    /* The modes and the steps share one column: the modes, the steps, then Start */
    .panel__bottom {
      display: flex;
      flex-direction: column;
    }

    .modes {
      display: contents;
    }

    .modes__group,
    .modes__tools {
      flex-wrap: wrap;
    }

    .modes__key,
    .modes__tool {
      min-width: 36px;
      min-height: 32px;
    }

    .steps {
      order: 1;
    }

    .start {
      order: 2;
      margin-top: 0;
    }

    .steps__keys {
      grid-template-columns: repeat(8, 1fr);
      gap: 6px;
    }

    .steps__keys--12 {
      grid-template-columns: repeat(6, 1fr);
    }

    .step {
      min-height: 64px;
      gap: 8px;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .dial__knob,
    .strip__lever::after,
    .step {
      transition: none;
    }
  }
</style>
