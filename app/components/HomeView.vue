<script setup lang="ts">
  /* The front page, in Danish at / and in English at /en: the rack to play with, and
     below it what Strudel is and how the blocks work, written out so people (and search
     engines) can read it without pressing play. */
  const { lang, t, path } = useLang();

  /* The Mac app is on GitHub's releases; this address always gives the newest one.
     Inside the app itself the link is left out. */
  const APP_URL = 'https://github.com/allanasp/strudel-blokke/releases/latest/download/Strudel-blokke-mac.zip';
  const inApp = ref(false);
  onMounted(() => (inApp.value = '__TAURI__' in window));
  const { siteUrl } = useRuntimeConfig().public;
  const l = lang.value;

  const title = t(
    'Strudel-blokke · lær Strudel og live coding med en synth i browseren',
    'Strudel-blokke · learn Strudel and live coding with a synth in your browser'
  );
  const description = t(
    'Skru på en synth i browseren, og se Strudel-koden skrive sig selv. Toner, akkorder, takter, filter og envelope, med koden klar til strudel.cc. Gratis.',
    'Turn the knobs of a synth in your browser and watch the Strudel code write itself. Notes, chords, bars, filter and envelope, with the code ready for strudel.cc. Free.'
  );

  const faq = [
    {
      q: t('Hvad er Strudel?', 'What is Strudel?'),
      a: t(
        'Strudel er et sprog til live coding af musik, der kører i browseren. Du skriver mønstre som note("c3 e3 g3") og kæder lyd på med fx .s("sawtooth") og .lpf(800). Det er JavaScript-udgaven af TidalCycles, og det bruges til algorave og til at lære musik og kode på samme tid.',
        'Strudel is a language for live coding music that runs in the browser. You write patterns like note("c3 e3 g3") and chain sound onto them with, say, .s("sawtooth") and .lpf(800). It is the JavaScript version of TidalCycles, used for algorave and for learning music and code at the same time.'
      )
    },
    {
      q: t('Skal jeg kunne kode for at bruge Strudel-blokke?', 'Do I need to know how to code?'),
      a: t(
        'Nej. Du skruer på knapper og spiller toner ind på et klaviatur. Koden skriver sig selv ved siden af, og den linje, du lige har ændret, lyser op. Sådan lærer du sproget ved at høre, hvad hver linje gør.',
        'No. You turn knobs and play notes on a keyboard. The code writes itself alongside, and the line you just changed lights up. That is how you learn the language: by hearing what each line does.'
      )
    },
    {
      q: t('Kan jeg bruge koden på strudel.cc?', 'Can I use the code on strudel.cc?'),
      a: t(
        'Ja. Koden på skærmen er den samme, som spiller. Kopier den over i REPL’en på strudel.cc, så lyder den ens, med de samme visninger: scope, spektrum og pianoroll.',
        'Yes. The code on screen is the code that plays. Copy it into the REPL on strudel.cc and it sounds the same, with the same views: scope, spectrum and pianoroll.'
      )
    },
    {
      q: t('Hvad betyder @, ~, [ ] og < > i noderne?', 'What do @, ~, [ ] and < > mean in the notes?'),
      a: t(
        'Det er Strudels mini-notation. c3@3 holder tonen i tre trin, ~ er en pause, [e3 g3] deler ét trin mellem to toner, [c3,e3,g3] er en akkord, og <…> skifter til næste takt for hver cycle.',
        'That is Strudel’s mini-notation. c3@3 holds the note for three steps, ~ is a rest, [e3 g3] splits one step between two notes, [c3,e3,g3] is a chord, and <…> moves to the next one each cycle.'
      )
    },
    {
      q: t('Kan jeg spille flere lyde på én gang?', 'Can I play several sounds at once?'),
      a: t(
        'Ja. Tilføj op til fire oscillatorer. Hver bliver sit eget mønster med $:, og de spiller samtidig. Mute en med _$:, og giv hver sin egen scope, spektrum eller pianoroll.',
        'Yes. Add up to four oscillators. Each becomes its own pattern with $:, and they play together. Mute one with _$:, and give each its own scope, spectrum or pianoroll.'
      )
    },
    {
      q: t('Kan jeg tage min musik med over i Ableton?', 'Can I take my music into Ableton?'),
      a: t(
        'Ja, på to måder. Optag, ved siden af Spil, laver en WAV af alt, hvad der spiller, med effekterne. Læg den på et lydspor. Eksportér MIDI, under sporene, laver en .mid med ét spor pr. instrument og trommerne på kanal 10. Træk den ind på et MIDI-spor, og vælg selv lydene i Ableton. Filerne hedder som sangen og tempoet.',
        'Yes, in two ways. Record, next to Play, makes a WAV of everything that plays, effects and all. Put it on an audio track. Export MIDI, under the tracks, makes a .mid with one track per instrument and the drums on channel 10. Drag it onto a MIDI track and pick the sounds in Ableton. The files are named after the song and the tempo.'
      )
    },
    {
      q: t('Er der en trommemaskine?', 'Is there a drum machine?'),
      a: t(
        'Ja, to. Trommekortet i racket spiller TR-909, TR-808, TR-707 og LinnDrum, og Rytmeboksen er en hel trommemaskine bygget som 808’eren, med drejeknapper, A/B-variationer og fill-in.',
        'Yes, two. The drum card in the rack plays the TR-909, TR-808, TR-707 and LinnDrum, and Rytmeboks is a whole drum machine built like the 808, with knobs, A/B variations and fill-ins.'
      )
    },
    {
      q: t('Koster det noget?', 'Does it cost anything?'),
      a: t(
        'Nej. Strudel-blokke er gratis og open source under MIT-licensen. Lyden laves af Strudel, som er AGPL-3.0.',
        'No. Strudel-blokke is free and open source under the MIT licence. The sound is made by Strudel, which is AGPL-3.0.'
      )
    }
  ];

  const keys = [
    { keys: [t('Mellemrum', 'Space')], what: t('Start og stop', 'Start and stop') },
    { keys: ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', 'Æ'], what: t('De hvide tangenter', 'The white keys') },
    { keys: ['W', 'E', 'T', 'Y', 'U', 'O', 'P'], what: t('De sorte tangenter', 'The black keys') },
    { keys: ['Z', 'X'], what: t('Oktav ned og op', 'Octave down and up') },
    { keys: ['Shift'], what: t('Hold nede for at lave en akkord', 'Hold down to make a chord') },
    { keys: ['1', '2', '3', '4'], what: t('Hvor mange trin tonen holder', 'How many steps the note lasts') },
    { keys: ['Shift', '2–4'], what: t('Del trinnet i flere toner', 'Split the step into several notes') },
    { keys: ['⌫'], what: t('Pause', 'Rest') },
    { keys: ['←', '→', '↑', '↓'], what: t('Flyt mellem trin og takter', 'Move between steps and bars') }
  ];

  const features = [
    t('Synth med bølgeform, envelope, filter og gain', 'Synth with waveform, envelope, filter and gain'),
    t('Toner, akkorder og takter på et klaviatur', 'Notes, chords and bars on a keyboard'),
    t('Strudel-kode, der skriver sig selv', 'Strudel code that writes itself'),
    t('Scope, spektrum og pianoroll', 'Scope, spectrum and pianoroll'),
    t('Op til fire oscillatorer samtidig', 'Up to four oscillators at once'),
    t('Trommemaskine med TR-909, TR-808, TR-707 og LinnDrum', 'Drum machine with TR-909, TR-808, TR-707 and LinnDrum'),
    t('Sidechain, der pumper med stortrommen', 'Sidechain that pumps with the kick'),
    t('Tempo i BPM', 'Tempo in BPM')
  ];

  const pageUrl = `${siteUrl}${pathIn('/', l)}`;
  usePageSeo({
    lang: l,
    path: '/',
    title,
    description,
    imageAlt: t('Strudel-blokke: Strudel-kode ved siden af en pianoroll', 'Strudel-blokke: Strudel code beside a pianoroll'),
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'WebApplication',
          '@id': `${pageUrl}#app`,
          name: 'Strudel-blokke',
          url: pageUrl,
          description,
          image: `${siteUrl}/og.png`,
          inLanguage: l,
          applicationCategory: 'MultimediaApplication',
          operatingSystem: t('Alle med en moderne browser', 'Any with a modern browser'),
          browserRequirements: t('Kræver Web Audio og JavaScript', 'Requires Web Audio and JavaScript'),
          isAccessibleForFree: true,
          offers: { '@type': 'Offer', price: '0', priceCurrency: 'DKK' },
          license: 'https://opensource.org/licenses/MIT',
          codeRepository: 'https://github.com/allanasp/strudel-blokke',
          author: { '@type': 'Person', name: 'Allan Asp', url: 'https://allanasp.dk' },
          about: { '@type': 'SoftwareApplication', name: 'Strudel', url: 'https://strudel.cc' },
          featureList: features
        },
        {
          '@type': 'FAQPage',
          '@id': `${pageUrl}#faq`,
          inLanguage: l,
          mainEntity: faq.map((f) => ({
            '@type': 'Question',
            name: f.q,
            acceptedAnswer: { '@type': 'Answer', text: f.a }
          }))
        }
      ]
    }
  });
</script>

<template>
  <main class="page">
    <header class="intro">
      <LangSwitch page="/" />
      <h1 class="intro__title">Strudel-blokke</h1>
      <p class="intro__text">
        <template v-if="lang === 'en'">
          Build sound with blocks and watch the code write itself as you go. Every knob and slider is one line of
          <a href="https://strudel.cc" target="_blank" rel="noopener">Strudel</a>, so you learn live coding by turning the sound.
        </template>
        <template v-else>
          Byg lyd med blokke, og se koden skrive sig selv imens. Hver knap og skyder svarer til én linje
          <a href="https://strudel.cc" target="_blank" rel="noopener">Strudel</a>, så du lærer live coding ved at skrue på lyden.
        </template>
      </p>
      <p class="intro__text">
        {{ t('Vil du hellere lave beats? Prøv', 'Rather make beats? Try') }}
        <NuxtLink :to="path('/rytmeboks')">{{ t('Rytmeboksen', 'Rytmeboks') }}</NuxtLink>{{
          t(", en trommemaskine med 808'erens lyde og knapper.", ', a drum machine with the sounds and knobs of the 808.')
        }}
      </p>
      <p class="intro__text">
        {{ t('Undrer du dig over ~, [ ] og < > i koden? Se', 'Wondering about ~, [ ] and < > in the code? See') }}
        <NuxtLink :to="path('/symboler')">{{ t('snydearket til symbolerne', 'the cheat sheet for the symbols') }}</NuxtLink>.
      </p>
      <p v-if="!inApp" class="intro__text">
        {{ t('Vil du have den som app?', 'Want it as an app?') }}
        <a :href="APP_URL">{{ t('Hent Strudel-blokke til Mac', 'Get Strudel-blokke for Mac') }}</a>
        {{
          t(
            '(Apple silicon, M1 eller nyere). Appen er ikke signeret, så første gang skal du åbne den via Systemindstillinger, Anonymitet og sikkerhed, Åbn alligevel.',
            '(Apple silicon, M1 or later). The app is not signed, so the first time you open it through System Settings, Privacy and Security, Open Anyway.'
          )
        }}
      </p>
    </header>

    <SoundRack />

    <section class="about" aria-labelledby="about-title">
      <h2 id="about-title" class="about__title">{{ t('Lær Strudel ved at skrue på lyden', 'Learn Strudel by turning the sound') }}</h2>
      <div class="about__cols">
        <div class="about__text">
          <template v-if="lang === 'en'">
            <p>
              <a href="https://strudel.cc" target="_blank" rel="noopener">Strudel</a> is a language for live coding
              music in the browser. You write short patterns, and they loop while you change them. It is quick to get
              started with, but hard to guess what <code>.lpq(6)</code> or <code>c3@3</code> does before you hear it.
            </p>
            <p>
              Strudel-blokke turns that around. You start with the sound: an oscillator with waveform, envelope, filter
              and gain, and a keyboard for the notes. Every time you change something, the code writes itself and the
              line lights up blue. The code is exactly what plays, so you can take it over to strudel.cc and keep going.
            </p>
          </template>
          <template v-else>
            <p>
              <a href="https://strudel.cc" target="_blank" rel="noopener">Strudel</a> er et sprog til live coding af
              musik i browseren. Man skriver korte mønstre, og de spiller i loop, mens man ændrer dem. Det er
              hurtigt at komme i gang med, men svært at gætte, hvad <code>.lpq(6)</code> eller <code>c3@3</code> gør,
              før man hører det.
            </p>
            <p>
              Strudel-blokke vender det om. Du starter med lyden: en oscillator med bølgeform, envelope, filter og gain,
              og et klaviatur til tonerne. Hver gang du ændrer noget, skriver koden sig selv, og linjen lyser blåt.
              Koden er præcis den, der spiller, så du kan tage den med over på strudel.cc og bygge videre.
            </p>
          </template>
          <h3 class="about__sub">{{ t('Det kan du lave', 'What you can make') }}</h3>
          <ul class="about__list">
            <li>{{ t('Melodier og basgange over 1, 2 eller 4 takter på 4, 8 eller 16 trin', 'Melodies and bass lines over 1, 2 or 4 bars of 4, 8 or 16 steps') }}</li>
            <li>
              {{ t('Akkorder som', 'Chords like') }} <code>[c3,e3,g3]</code>
              {{ t('og trin delt i flere toner som', 'and steps split into several notes like') }} <code>[e3 g3]</code>
            </li>
            <li>
              {{ t('Lange toner med', 'Long notes with') }} <code>@</code> {{ t('og pauser med', 'and rests with') }}
              <code>~</code>
            </li>
            <li>
              {{ t('Op til fire oscillatorer, der spiller samtidig som hver sit', 'Up to four oscillators playing together, each as its own') }}
              <code>$:</code>{{ t('-mønster', ' pattern') }}
            </li>
            <li>{{ t('En vokal pr. takt med', 'A vowel per bar with') }} <code>.vowel()</code>{{ t(', så lyden taler', ', so the sound talks') }}</li>
            <li>
              {{ t('Trommer på en TR-909, TR-808, TR-707 eller LinnDrum med', 'Drums on a TR-909, TR-808, TR-707 or LinnDrum with') }}
              <code>s("bd*4")</code> {{ t('og', 'and') }} <code>.bank()</code>
            </li>
            <li>{{ t('Sidechain, så en bas pumper med stortrommen, med', 'Sidechain, so a bass pumps with the kick, with') }} <code>.duckorbit()</code></li>
            <li>
              {{ t('Ekko, rumklang, forvrængning og crusher på hver oscillator med', 'Echo, reverb, distortion and crusher on each oscillator with') }}
              <code>.delay()</code>, <code>.room()</code>, <code>.distort()</code> {{ t('og', 'and') }} <code>.crush()</code>
            </li>
            <li>{{ t('Scope, spektrum og pianoroll for hver lyd og for det hele', 'Scope, spectrum and pianoroll for each sound and for everything') }}</li>
          </ul>
        </div>

        <div class="about__keys">
          <h3 class="about__sub">{{ t('Tastatur', 'Keyboard') }}</h3>
          <dl class="keys">
            <template v-for="k in keys" :key="k.what">
              <dt class="keys__keys">
                <kbd v-for="key in k.keys" :key="key">{{ key }}</kbd>
              </dt>
              <dd class="keys__what">{{ k.what }}</dd>
            </template>
          </dl>
        </div>
      </div>
    </section>

    <section class="faq" aria-labelledby="faq-title">
      <h2 id="faq-title" class="about__title">{{ t('Spørgsmål og svar', 'Questions and answers') }}</h2>
      <details v-for="f in faq" :key="f.q" class="faq__item">
        <summary class="faq__q">{{ f.q }}</summary>
        <p class="faq__a">{{ f.a }}</p>
      </details>
    </section>

    <SiteFooter />
  </main>
</template>

<style scoped>
  .page {
    display: grid;
    gap: 48px;
    max-width: 1280px;
    margin: 0 auto;
    padding: 72px 24px 48px;
  }

  .intro {
    display: grid;
    gap: 16px;
  }

  .intro__title {
    font-family: var(--font-display);
    font-size: clamp(56px, 10vw, 112px);
    line-height: 0.9;
  }

  .intro__text {
    margin: 0;
    max-width: 52ch;
    color: var(--ink-2);
  }

  .about,
  .faq {
    display: grid;
    gap: 20px;
    padding-top: 40px;
    border-top: 1px solid rgb(242 237 224 / 0.12);
  }

  .about__title {
    font-family: var(--font-display);
    font-size: clamp(32px, 5vw, 48px);
    line-height: 1;
  }

  .about__cols {
    display: grid;
    grid-template-columns: minmax(0, 3fr) minmax(0, 2fr);
    gap: 32px 56px;
    align-items: start;
  }

  .about__text {
    display: grid;
    gap: 16px;
    max-width: 62ch;
    color: var(--ink-2);
  }

  .about__text p {
    margin: 0;
  }

  .about__sub {
    margin-top: 8px;
    font-family: var(--font-display);
    font-size: 24px;
    letter-spacing: 0.02em;
    color: var(--ink);
  }

  .about__list {
    display: grid;
    gap: 6px;
    margin: 0;
    padding-left: 1.2em;
  }

  code {
    color: var(--ink);
    font-family: ui-monospace, 'SF Mono', Menlo, monospace;
    font-size: 0.85em;
  }

  .about__keys {
    display: grid;
    gap: 12px;
  }

  .keys {
    display: grid;
    grid-template-columns: auto 1fr;
    gap: 10px 16px;
    margin: 0;
    align-items: baseline;
  }

  .keys__keys {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
    max-width: 220px;
  }

  .keys__what {
    margin: 0;
    color: var(--ink-2);
    font-size: 15px;
  }

  kbd {
    display: inline-block;
    min-width: 1.6em;
    padding: 0 5px;
    border: 1px solid rgb(242 237 224 / 0.24);
    border-radius: 4px;
    color: var(--ink-2);
    font-family: inherit;
    font-size: 13px;
    line-height: 1.6;
    text-align: center;
  }

  .faq__item {
    border-bottom: 1px solid rgb(242 237 224 / 0.12);
  }

  .faq__q {
    padding: 14px 0;
    color: var(--ink);
    cursor: pointer;
  }

  .faq__q:focus-visible {
    outline: 2px solid var(--note);
    outline-offset: 2px;
  }

  .faq__a {
    max-width: 62ch;
    margin: 0 0 18px;
    color: var(--ink-2);
  }


  @media (max-width: 820px) {
    .about__cols {
      grid-template-columns: minmax(0, 1fr);
    }
  }
</style>
