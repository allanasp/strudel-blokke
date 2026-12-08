<script setup lang="ts">
  /* The one page: the rack to play with, and below it what Strudel is and how the blocks
     work, written out so people (and search engines) can read it without pressing play. */
  const { siteUrl } = useRuntimeConfig().public;

  const title = 'Strudel-blokke · lær Strudel og live coding med en synth i browseren';
  const description =
    'Skru på en synth i browseren, og se Strudel-koden skrive sig selv. Toner, akkorder, takter, filter og envelope, med koden klar til strudel.cc. Gratis.';
  const image = `${siteUrl}/og.png`;

  const faq = [
    {
      q: 'Hvad er Strudel?',
      a: 'Strudel er et sprog til live coding af musik, der kører i browseren. Du skriver mønstre som note("c3 e3 g3") og kæder lyd på med fx .s("sawtooth") og .lpf(800). Det er JavaScript-udgaven af TidalCycles, og det bruges til algorave og til at lære musik og kode på samme tid.'
    },
    {
      q: 'Skal jeg kunne kode for at bruge Strudel-blokke?',
      a: 'Nej. Du skruer på knapper og spiller toner ind på et klaviatur. Koden skriver sig selv ved siden af, og den linje, du lige har ændret, lyser op. Sådan lærer du sproget ved at høre, hvad hver linje gør.'
    },
    {
      q: 'Kan jeg bruge koden på strudel.cc?',
      a: 'Ja. Koden på skærmen er den samme, som spiller. Kopier den over i REPL’en på strudel.cc, så lyder den ens, med de samme visninger: scope, spektrum og pianoroll.'
    },
    {
      q: 'Hvad betyder @, ~, [ ] og < > i noderne?',
      a: 'Det er Strudels mini-notation. c3@3 holder tonen i tre trin, ~ er en pause, [e3 g3] deler ét trin mellem to toner, [c3,e3,g3] er en akkord, og <…> skifter til næste takt for hver cycle.'
    },
    {
      q: 'Kan jeg spille flere lyde på én gang?',
      a: 'Ja. Tilføj op til fire oscillatorer. Hver bliver sit eget mønster med $:, og de spiller samtidig. Mute en med _$:, og giv hver sin egen scope, spektrum eller pianoroll.'
    },
    {
      q: 'Koster det noget?',
      a: 'Nej. Strudel-blokke er gratis og open source under MIT-licensen. Lyden laves af Strudel, som er AGPL-3.0.'
    }
  ];

  const keys = [
    { keys: ['Mellemrum'], what: 'Start og stop' },
    { keys: ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', 'Æ'], what: 'De hvide tangenter' },
    { keys: ['W', 'E', 'T', 'Y', 'U', 'O', 'P'], what: 'De sorte tangenter' },
    { keys: ['Z', 'X'], what: 'Oktav ned og op' },
    { keys: ['Shift'], what: 'Hold nede for at lave en akkord' },
    { keys: ['1', '2', '3', '4'], what: 'Hvor mange trin tonen holder' },
    { keys: ['Shift', '2–4'], what: 'Del trinnet i flere toner' },
    { keys: ['⌫'], what: 'Pause' },
    { keys: ['←', '→', '↑', '↓'], what: 'Flyt mellem trin og takter' }
  ];

  useSeoMeta({
    title,
    description,
    robots: 'index, follow, max-image-preview:large',
    author: 'Allan Asp',
    ogType: 'website',
    ogSiteName: 'Strudel-blokke',
    ogLocale: 'da_DK',
    ogUrl: `${siteUrl}/`,
    ogTitle: title,
    ogDescription: description,
    ogImage: image,
    ogImageWidth: 1200,
    ogImageHeight: 630,
    ogImageType: 'image/png',
    ogImageAlt: 'Strudel-blokke: Strudel-kode ved siden af en pianoroll',
    twitterCard: 'summary_large_image',
    twitterTitle: title,
    twitterDescription: description,
    twitterImage: image,
    twitterImageAlt: 'Strudel-blokke: Strudel-kode ved siden af en pianoroll'
  });

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebApplication',
        '@id': `${siteUrl}/#app`,
        name: 'Strudel-blokke',
        url: `${siteUrl}/`,
        description,
        image,
        inLanguage: 'da',
        applicationCategory: 'MultimediaApplication',
        operatingSystem: 'Alle med en moderne browser',
        browserRequirements: 'Kræver Web Audio og JavaScript',
        isAccessibleForFree: true,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'DKK' },
        license: 'https://opensource.org/licenses/MIT',
        codeRepository: 'https://github.com/allanasp/strudel-blokke',
        author: { '@type': 'Person', name: 'Allan Asp', url: 'https://allanasp.dk' },
        about: { '@type': 'SoftwareApplication', name: 'Strudel', url: 'https://strudel.cc' },
        featureList: [
          'Synth med bølgeform, envelope, filter og gain',
          'Toner, akkorder og takter på et klaviatur',
          'Strudel-kode, der skriver sig selv',
          'Scope, spektrum og pianoroll',
          'Op til fire oscillatorer samtidig',
          'Trommemaskine med TR-909, TR-808, TR-707 og LinnDrum',
          'Tempo i BPM'
        ]
      },
      {
        '@type': 'FAQPage',
        '@id': `${siteUrl}/#faq`,
        mainEntity: faq.map((f) => ({
          '@type': 'Question',
          name: f.q,
          acceptedAnswer: { '@type': 'Answer', text: f.a }
        }))
      }
    ]
  };

  useHead({
    link: [{ rel: 'canonical', href: `${siteUrl}/` }],
    script: [{ type: 'application/ld+json', innerHTML: JSON.stringify(jsonLd) }]
  });
</script>

<template>
  <main class="page">
    <header class="intro">
      <h1 class="intro__title">Strudel-blokke</h1>
      <p class="intro__text">
        Byg lyd med blokke, og se koden skrive sig selv imens. Hver knap og skyder svarer til én linje
        <a href="https://strudel.cc" target="_blank" rel="noopener">Strudel</a>, så du lærer live coding ved at skrue på lyden.
      </p>
      <p class="intro__text">
        Vil du hellere lave beats? Prøv <NuxtLink to="/rytmeboks">Rytmeboksen</NuxtLink>, en trommemaskine med 808'erens
        lyde og knapper.
      </p>
    </header>

    <SoundRack />

    <section class="about" aria-labelledby="about-title">
      <h2 id="about-title" class="about__title">Lær Strudel ved at skrue på lyden</h2>
      <div class="about__cols">
        <div class="about__text">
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
          <h3 class="about__sub">Det kan du lave</h3>
          <ul class="about__list">
            <li>Melodier og basgange over 1, 2 eller 4 takter på 4, 8 eller 16 trin</li>
            <li>Akkorder som <code>[c3,e3,g3]</code> og trin delt i flere toner som <code>[e3 g3]</code></li>
            <li>Lange toner med <code>@</code> og pauser med <code>~</code></li>
            <li>Op til fire oscillatorer, der spiller samtidig som hver sit <code>$:</code>-mønster</li>
            <li>En vokal pr. takt med <code>.vowel()</code>, så lyden taler</li>
            <li>Trommer på en TR-909, TR-808, TR-707 eller LinnDrum med <code>s("bd*4")</code> og <code>.bank()</code></li>
            <li>Scope, spektrum og pianoroll for hver lyd og for det hele</li>
          </ul>
        </div>

        <div class="about__keys">
          <h3 class="about__sub">Tastatur</h3>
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
      <h2 id="faq-title" class="about__title">Spørgsmål og svar</h2>
      <details v-for="f in faq" :key="f.q" class="faq__item">
        <summary class="faq__q">{{ f.q }}</summary>
        <p class="faq__a">{{ f.a }}</p>
      </details>
    </section>

    <footer class="foot">
      <NuxtLink to="/rytmeboks">Rytmeboks, en 808 i browseren</NuxtLink>
      <a href="https://github.com/allanasp/strudel-blokke" target="_blank" rel="noopener">Kildekoden på GitHub</a>
      <a href="https://strudel.cc/workshop/getting-started/" target="_blank" rel="noopener">Strudels egen workshop</a>
      <span>Lyden laves af Strudel (AGPL-3.0).</span>
    </footer>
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

  .foot {
    display: flex;
    flex-wrap: wrap;
    gap: 8px 24px;
    color: var(--ink-3);
    font-size: 15px;
  }

  @media (max-width: 820px) {
    .about__cols {
      grid-template-columns: minmax(0, 1fr);
    }
  }
</style>
