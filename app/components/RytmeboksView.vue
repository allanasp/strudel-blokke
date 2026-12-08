<script setup lang="ts">
  /* The rhythm box, in Danish at /rytmeboks and in English at /en/rytmeboks: a drum
     machine with the 808's knobs and sounds, writing Strudel */
  const { lang, t, path } = useLang();
  const { siteUrl } = useRuntimeConfig().public;
  const l = lang.value;

  const title = t(
    'Rytmeboks · en 808-trommemaskine i browseren, der skriver Strudel-kode',
    'Rytmeboks · an 808 drum machine in your browser that writes Strudel code'
  );
  const description = t(
    'Byg beats på 16 trin med 808-lyde, drejeknapper for level, tone, decay og tuning, A/B-variationer og fill-in. Koden skriver sig selv i Strudel. Gratis.',
    'Build beats on 16 steps with 808 sounds, knobs for level, tone, decay and tuning, A/B variations and fill-ins. The code writes itself in Strudel. Free.'
  );

  const parts = [
    {
      what: t('Trinknapperne', 'The step keys'),
      code: 's("bd ~ ~ ~ bd ~ ~ ~")',
      how: t(
        'Hvert trin er et ord i mini-notationen, ~ er en pause. Gentager takten sig, skrives den kort, fx bd*4.',
        'Each step is a word in the mini-notation, and ~ is a rest. A bar that repeats is written short, like bd*4.'
      )
    },
    { what: 'Level', code: '.gain(0.8)', how: t('Hvor højt trommen spiller.', 'How loud the drum plays.') },
    {
      what: t('Tone, decay, snappy og tuning', 'Tone, decay, snappy and tuning'),
      code: '.n(12)',
      how: t(
        'Samplerne er optaget med knapperne i fem stillinger: 0, 10, 25, 50 og 75. Knappen vælger den optagelse, der ligger nærmest.',
        'The samples were recorded with the knobs at five positions: 0, 10, 25, 50 and 75. The knob picks the nearest recording.'
      )
    },
    {
      what: t('Skiftet over tammerne', 'The switch above the toms'),
      code: 's("perc")',
      how: t(
        'Bytter tam til conga, kantslag til claves og klap til maracas.',
        'Swaps the tom for a conga, the rimshot for claves and the clap for maracas.'
      )
    },
    {
      what: 'Accent',
      code: '.velocity("1 0.7 …")',
      how: t(
        'Trin med accent slår hårdere, på alle trommer på én gang. Jo højere ACCENT står, jo svagere bliver resten.',
        'Accented steps hit harder, on every drum at once. The higher ACCENT is turned, the softer the rest become.'
      )
    },
    {
      what: t('Variation og fill', 'Variation and fill'),
      code: '"<[A]!3 [Fill]>"',
      how: t(
        'Hver takt er én cycle, og < > tager en ny for hver. A+B skifter mellem to takter, og fill tager den sidste af hver 2., 4., 8. eller 16.',
        'Each bar is one cycle, and < > takes the next one each time. A+B alternates two bars, and the fill takes the last of every 2, 4, 8 or 16.'
      )
    },
    {
      what: 'Shuffle',
      code: '.swingBy(0.05, 8)',
      how: t('Skubber hver anden sekstendedel lidt senere, så rytmen svinger.', 'Pushes every other sixteenth a little later, so the rhythm swings.')
    },
    {
      what: t('Tempo og volume', 'Tempo and volume'),
      code: t('setcpm(120/4) og .postgain(0.8)', 'setcpm(120/4) and .postgain(0.8)'),
      how: t(
        'Én takt på fire slag er én cycle. Volume skruer på det hele til sidst.',
        'One bar of four beats is one cycle. Volume turns the whole thing up or down at the end.'
      )
    }
  ];

  const pageUrl = `${siteUrl}${pathIn('/rytmeboks', l)}`;
  usePageSeo({
    lang: l,
    path: '/rytmeboks',
    title,
    description,
    imageAlt: t('Strudel-blokke: Strudel-kode ved siden af en pianoroll', 'Strudel-blokke: Strudel code beside a pianoroll'),
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'WebApplication',
          '@id': `${pageUrl}#app`,
          name: 'Rytmeboks',
          url: pageUrl,
          description,
          image: `${siteUrl}/og.png`,
          inLanguage: l,
          applicationCategory: 'MultimediaApplication',
          applicationSubCategory: t('Trommemaskine', 'Drum machine'),
          operatingSystem: t('Alle med en moderne browser', 'Any with a modern browser'),
          browserRequirements: t('Kræver Web Audio og JavaScript', 'Requires Web Audio and JavaScript'),
          isAccessibleForFree: true,
          offers: { '@type': 'Offer', price: '0', priceCurrency: 'DKK' },
          license: 'https://opensource.org/licenses/MIT',
          codeRepository: 'https://github.com/allanasp/strudel-blokke',
          isPartOf: { '@id': `${siteUrl}${pathIn('/', l)}#app` },
          author: { '@type': 'Person', name: 'Allan Asp', url: 'https://allanasp.dk' },
          about: { '@type': 'SoftwareApplication', name: 'Strudel', url: 'https://strudel.cc' },
          featureList: parts.map((p) => p.what)
        },
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Strudel-blokke', item: `${siteUrl}${pathIn('/', l)}` },
            { '@type': 'ListItem', position: 2, name: 'Rytmeboks', item: pageUrl }
          ]
        }
      ]
    }
  });
</script>

<template>
  <main class="page">
    <header class="intro">
      <div class="intro__bar">
        <NuxtLink :to="path('/')" class="intro__back">← Strudel-blokke</NuxtLink>
        <LangSwitch page="/rytmeboks" />
      </div>
      <h1 class="intro__title">Rytmeboks</h1>
      <p class="intro__text">
        <template v-if="lang === 'en'">
          A drum machine built like the classic of the eighties, with its sounds, knobs, A/B variations and fill-ins.
          Pick a drum on the selector, press in the steps, and watch the
          <a href="https://strudel.cc" target="_blank" rel="noopener">Strudel</a> code write itself below.
        </template>
        <template v-else>
          En trommemaskine bygget som 80'ernes klassiker, med dens lyde, drejeknapper, A/B-variationer og fill-in.
          Vælg en tromme på vælgeren, tryk trinene ind, og se
          <a href="https://strudel.cc" target="_blank" rel="noopener">Strudel</a>-koden skrive sig selv nedenunder.
        </template>
      </p>
    </header>

    <ClientOnly>
      <RhythmMachine />
      <template #fallback>
        <p class="intro__text">{{ t('Trommemaskinen kræver JavaScript.', 'The drum machine needs JavaScript.') }}</p>
      </template>
    </ClientOnly>

    <section class="about" aria-labelledby="how-title">
      <h2 id="how-title" class="about__title">{{ t('Sådan bliver knapperne til kode', 'How the knobs become code') }}</h2>
      <dl class="parts">
        <template v-for="p in parts" :key="p.what">
          <dt class="parts__what">{{ p.what }} <code>{{ p.code }}</code></dt>
          <dd class="parts__how">{{ p.how }}</dd>
        </template>
      </dl>
      <p class="about__note">
        {{ t('Lydene er samples fra den rigtige maskine, fra Strudels egen samling,', 'The sounds are samples of the real machine, from Strudel’s own library,') }}
        <code>.bank("RolandTR808")</code>{{
          t(
            ', som strudel.cc også har. Rytmeboksen er et frit hobbyprojekt og har intet med Roland at gøre.',
            ', which strudel.cc has too. Rytmeboks is a free hobby project and has nothing to do with Roland.'
          )
        }}
      </p>
    </section>

    <SiteFooter />
  </main>
</template>

<style scoped>
  .page {
    display: grid;
    gap: 40px;
    max-width: 1280px;
    margin: 0 auto;
    padding: 56px 24px 48px;
  }

  .intro {
    display: grid;
    gap: 14px;
  }

  .intro__bar {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 16px;
  }

  .intro__back {
    color: var(--ink-3);
    text-decoration: none;
    font-size: 15px;
  }

  .intro__back:hover {
    color: var(--ink);
  }

  .intro__title {
    font-family: var(--font-display);
    font-size: clamp(56px, 10vw, 104px);
    line-height: 0.9;
  }

  .intro__text {
    margin: 0;
    max-width: 60ch;
    color: var(--ink-2);
  }

  .about {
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

  .parts {
    display: grid;
    grid-template-columns: minmax(0, 2fr) minmax(0, 3fr);
    gap: 14px 32px;
    margin: 0;
    max-width: 1000px;
  }

  .parts__what {
    color: var(--ink);
  }

  .parts__how {
    margin: 0;
    color: var(--ink-2);
  }

  .about__note {
    margin: 0;
    max-width: 70ch;
    color: var(--ink-3);
    font-size: 15px;
  }

  code {
    color: var(--ink);
    font-family: ui-monospace, 'SF Mono', Menlo, monospace;
    font-size: 0.85em;
    white-space: nowrap;
  }

  .parts__what code {
    display: block;
    color: var(--note);
  }


  @media (max-width: 720px) {
    .parts {
      grid-template-columns: 1fr;
    }

    .parts__how {
      margin-bottom: 10px;
    }
  }
</style>
