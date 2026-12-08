<script setup lang="ts">
  /* The rhythm box: a drum machine with the 808's knobs and sounds, writing Strudel */
  const { siteUrl } = useRuntimeConfig().public;

  const title = 'Rytmeboks · en 808-trommemaskine i browseren, der skriver Strudel-kode';
  const description =
    'Byg beats på 16 trin med 808-lyde, drejeknapper for level, tone, decay og tuning, A/B-variationer og fill-in. Koden skriver sig selv i Strudel. Gratis.';
  const url = `${siteUrl}/rytmeboks`;

  useSeoMeta({
    title,
    description,
    robots: 'index, follow, max-image-preview:large',
    author: 'Allan Asp',
    ogType: 'website',
    ogSiteName: 'Strudel-blokke',
    ogLocale: 'da_DK',
    ogUrl: url,
    ogTitle: title,
    ogDescription: description,
    ogImage: `${siteUrl}/og.png`,
    twitterCard: 'summary_large_image'
  });
  useHead({ link: [{ rel: 'canonical', href: url }] });

  const parts = [
    { what: 'Trinknapperne', code: 's("bd ~ ~ ~ bd ~ ~ ~")', how: 'Hvert trin er et ord i mini-notationen, ~ er en pause. Gentager takten sig, skrives den kort, fx bd*4.' },
    { what: 'Level', code: '.gain(0.8)', how: 'Hvor højt trommen spiller.' },
    { what: 'Tone, decay, snappy og tuning', code: '.n(12)', how: 'Samplerne er optaget med knapperne i fem stillinger: 0, 10, 25, 50 og 75. Knappen vælger den optagelse, der ligger nærmest.' },
    { what: 'Skiftet over tammerne', code: 's("perc")', how: 'Bytter tam til conga, kantslag til claves og klap til maracas.' },
    { what: 'Accent', code: '.velocity("1 0.7 …")', how: 'Trin med accent slår hårdere, på alle trommer på én gang. Jo højere ACCENT står, jo svagere bliver resten.' },
    { what: 'Variation og fill', code: '"<[A]!3 [Fill]>"', how: 'Hver takt er én cycle, og < > tager en ny for hver. A+B skifter mellem to takter, og fill tager den sidste af hver 2., 4., 8. eller 16.' },
    { what: 'Shuffle', code: '.swingBy(0.05, 8)', how: 'Skubber hver anden sekstendedel lidt senere, så rytmen svinger.' },
    { what: 'Tempo og volume', code: 'setcpm(120/4) og .postgain(0.8)', how: 'Én takt på fire slag er én cycle. Volume skruer på det hele til sidst.' }
  ];
</script>

<template>
  <main class="page">
    <header class="intro">
      <NuxtLink to="/" class="intro__back">← Strudel-blokke</NuxtLink>
      <h1 class="intro__title">Rytmeboks</h1>
      <p class="intro__text">
        En trommemaskine bygget som 80'ernes klassiker, med dens lyde, drejeknapper, A/B-variationer og fill-in.
        Vælg en tromme på vælgeren, tryk trinene ind, og se
        <a href="https://strudel.cc" target="_blank" rel="noopener">Strudel</a>-koden skrive sig selv nedenunder.
      </p>
    </header>

    <ClientOnly>
      <RhythmMachine />
      <template #fallback>
        <p class="intro__text">Trommemaskinen kræver JavaScript.</p>
      </template>
    </ClientOnly>

    <section class="about" aria-labelledby="how-title">
      <h2 id="how-title" class="about__title">Sådan bliver knapperne til kode</h2>
      <dl class="parts">
        <template v-for="p in parts" :key="p.what">
          <dt class="parts__what">{{ p.what }} <code>{{ p.code }}</code></dt>
          <dd class="parts__how">{{ p.how }}</dd>
        </template>
      </dl>
      <p class="about__note">
        Lydene er samples fra den rigtige maskine, fra Strudels egen samling, <code>.bank("RolandTR808")</code>, som strudel.cc
        også har. Rytmeboksen er et frit hobbyprojekt og har intet med Roland at gøre.
      </p>
    </section>

    <footer class="foot">
      <NuxtLink to="/">Synthen med klaviatur</NuxtLink>
      <a href="https://github.com/allanasp/strudel-blokke" target="_blank" rel="noopener">Kildekoden på GitHub</a>
      <span>Lyden laves af Strudel (AGPL-3.0).</span>
    </footer>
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

  .foot {
    display: flex;
    flex-wrap: wrap;
    gap: 12px 28px;
    padding-top: 24px;
    border-top: 1px solid rgb(242 237 224 / 0.12);
    color: var(--ink-3);
    font-size: 15px;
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
