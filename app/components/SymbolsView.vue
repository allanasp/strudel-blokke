<script setup lang="ts">
  /* The cheat sheet for the symbols, in Danish at /symboler and in English at /en/symboler:
     what each sign of the mini-notation does, with an example you can play or take to strudel.cc */
  import { symbolGroups } from '~/utils/symbols';

  const { lang, t, path } = useLang();
  const { siteUrl } = useRuntimeConfig().public;
  const l = lang.value;

  const title = t(
    'Strudel-symboler · snydeark til mini-notationen, med eksempler du kan høre',
    'Strudel symbols · a mini-notation cheat sheet, with examples you can hear'
  );
  const description = t(
    'Hvad betyder ~, [ ], < >, *, /, !, @, ?, |, (3,8) og { } i Strudel? Hvert symbol forklaret på dansk, med et kort eksempel du kan afspille og åbne i strudel.cc.',
    'What do ~, [ ], < >, *, /, !, @, ?, |, (3,8) and { } mean in Strudel? Every symbol explained, with a short example you can play and open in strudel.cc.'
  );

  /* Which example plays; one at a time */
  const { playing, error, play, stop } = useStrudel();
  const current = ref<string | null>(null);
  const isOn = (code: string) => playing.value && current.value === code;
  function toggle(code: string) {
    if (isOn(code)) {
      stop();
      current.value = null;
      return;
    }
    current.value = code;
    play(code, []);
  }
  onBeforeUnmount(stop);

  /* The example on strudel.cc, shared the way Strudel shares code: UTF-8, base64, after the # */
  function strudelLink(code: string) {
    let binary = '';
    for (const b of new TextEncoder().encode(code)) binary += String.fromCharCode(b);
    return `https://strudel.cc/#${encodeURIComponent(btoa(binary))}`;
  }

  const pageUrl = `${siteUrl}${pathIn('/symboler', l)}`;
  usePageSeo({
    lang: l,
    path: '/symboler',
    title,
    description,
    imageAlt: t('Strudel-blokke: Strudel-kode ved siden af en pianoroll', 'Strudel-blokke: Strudel code beside a pianoroll'),
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'TechArticle',
          '@id': `${pageUrl}#article`,
          headline: t('Strudel-symboler', 'Strudel symbols'),
          description,
          url: pageUrl,
          image: `${siteUrl}/og.png`,
          inLanguage: l,
          isAccessibleForFree: true,
          author: { '@type': 'Person', name: 'Allan Asp', url: 'https://allanasp.dk' },
          about: { '@type': 'SoftwareApplication', name: 'Strudel', url: 'https://strudel.cc' },
          isPartOf: { '@id': `${siteUrl}${pathIn('/', l)}#app` }
        },
        {
          '@type': 'DefinedTermSet',
          '@id': `${pageUrl}#terms`,
          name: t('Strudels mini-notation', 'Strudel’s mini-notation'),
          inLanguage: l,
          hasDefinedTerm: symbolGroups.flatMap((g) =>
            g.entries.map((e) => ({
              '@type': 'DefinedTerm',
              name: `${e.sign} ${tx(e.name, l)}`,
              description: tx(e.how, l)
            }))
          )
        },
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Strudel-blokke', item: `${siteUrl}${pathIn('/', l)}` },
            { '@type': 'ListItem', position: 2, name: t('Symboler', 'Symbols'), item: pageUrl }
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
        <LangSwitch page="/symboler" />
      </div>
      <h1 class="intro__title">{{ t('Symbolerne', 'The symbols') }}</h1>
      <p class="intro__text">
        <template v-if="lang === 'en'">
          A cheat sheet for <a href="https://strudel.cc" target="_blank" rel="noopener">Strudel</a>’s mini-notation:
          the short signs between the quotes that decide when things play. Press play on an example to hear it, or open
          it in strudel.cc and change it there.
        </template>
        <template v-else>
          Et snydeark til <a href="https://strudel.cc" target="_blank" rel="noopener">Strudel</a>s mini-notation: de
          korte tegn mellem anførselstegnene, der bestemmer, hvornår noget spiller. Tryk afspil på et eksempel for at
          høre det, eller åbn det i strudel.cc og ret i det der.
        </template>
      </p>
      <nav class="toc" :aria-label="t('Indhold', 'Contents')">
        <a v-for="g in symbolGroups" :key="g.id" :href="`#${g.id}`">{{ tx(g.title, lang) }}</a>
      </nav>
      <p v-if="error" class="intro__error" role="alert">{{ error }}</p>
    </header>

    <section v-for="g in symbolGroups" :id="g.id" :key="g.id" class="group" :aria-labelledby="`${g.id}-title`">
      <h2 :id="`${g.id}-title`" class="group__title">{{ tx(g.title, lang) }}</h2>
      <p v-if="g.intro" class="group__intro">{{ tx(g.intro, lang) }}</p>
      <ul class="cards">
        <li v-for="e in g.entries" :key="e.sign" class="sym">
          <div class="sym__head">
            <code class="sym__sign">{{ e.sign }}</code>
            <h3 class="sym__name">{{ tx(e.name, lang) }}</h3>
          </div>
          <p class="sym__how">{{ tx(e.how, lang) }}</p>
          <pre class="sym__code"><code>{{ e.code }}</code></pre>
          <div class="sym__actions">
            <button
              type="button"
              class="sym__btn"
              :aria-pressed="isOn(e.code)"
              :aria-label="`${isOn(e.code) ? t('Stop', 'Stop') : t('Afspil', 'Play')}: ${tx(e.name, lang)}`"
              @click="toggle(e.code)"
            >
              <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
                <path v-if="isOn(e.code)" d="M4 4h8v8H4z" fill="currentColor" />
                <path v-else d="M5 3.2v9.6L12.5 8 5 3.2Z" fill="currentColor" />
              </svg>
              {{ isOn(e.code) ? t('Stop', 'Stop') : t('Afspil', 'Play') }}
            </button>
            <a class="sym__btn" :href="strudelLink(e.code)" target="_blank" rel="noopener">
              {{ t('Åbn i strudel.cc', 'Open in strudel.cc') }}
            </a>
          </div>
        </li>
      </ul>
    </section>

    <p class="note">
      {{ t('Vil du vide mere, så har Strudel selv en side om', 'For more, Strudel has its own page on') }}
      <a href="https://strudel.cc/learn/mini-notation/" target="_blank" rel="noopener">{{ t('mini-notationen', 'the mini-notation') }}</a>.
    </p>

    <SiteFooter />
  </main>
</template>

<style scoped>
  .page {
    display: grid;
    gap: 48px;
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
    max-width: 62ch;
    color: var(--ink-2);
  }

  .intro__error {
    margin: 0;
    color: #ff8a7a;
    font-size: 15px;
  }

  .toc {
    display: flex;
    flex-wrap: wrap;
    gap: 8px 20px;
    font-size: 15px;
  }

  .toc a {
    color: var(--ink-2);
  }

  .group {
    display: grid;
    gap: 16px;
    padding-top: 32px;
    border-top: 1px solid rgb(242 237 224 / 0.12);
    scroll-margin-top: 24px;
  }

  .group__title {
    font-family: var(--font-display);
    font-size: clamp(32px, 5vw, 48px);
    line-height: 1;
  }

  .group__intro {
    margin: 0;
    max-width: 62ch;
    color: var(--ink-2);
  }

  .cards {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 340px), 1fr));
    gap: 16px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .sym {
    display: grid;
    grid-template-rows: auto 1fr auto auto;
    gap: 12px;
    padding: 20px;
    border: 1px solid rgb(242 237 224 / 0.12);
    border-radius: 12px;
    background: rgb(242 237 224 / 0.03);
  }

  .sym__head {
    display: flex;
    align-items: baseline;
    gap: 14px;
  }

  .sym__sign {
    min-width: 2.2em;
    color: var(--note);
    font-family: ui-monospace, 'SF Mono', Menlo, monospace;
    font-size: 28px;
    line-height: 1;
    white-space: nowrap;
  }

  .sym__name {
    margin: 0;
    font-size: 18px;
    font-weight: 400;
    color: var(--ink);
  }

  .sym__how {
    margin: 0;
    color: var(--ink-2);
    font-size: 15px;
  }

  .sym__code {
    margin: 0;
    padding: 12px 14px;
    border-radius: 8px;
    background: rgb(0 0 0 / 0.3);
    color: var(--ink);
    font-family: ui-monospace, 'SF Mono', Menlo, monospace;
    font-size: 13px;
    line-height: 1.6;
    overflow-x: auto;
  }

  .sym__actions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }

  .sym__btn {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    min-height: 36px;
    padding: 0 14px;
    border: 1px solid rgb(242 237 224 / 0.16);
    border-radius: 8px;
    background: rgb(242 237 224 / 0.04);
    color: var(--ink-2);
    font: inherit;
    font-size: 15px;
    text-decoration: none;
    cursor: pointer;
    transition: color 120ms var(--ease), border-color 120ms var(--ease);
  }

  .sym__btn:hover,
  .sym__btn[aria-pressed='true'] {
    color: var(--ink);
    border-color: var(--ink);
  }

  .sym__btn[aria-pressed='true'] {
    border-color: var(--note);
    color: var(--note);
  }

  .sym__btn:focus-visible {
    outline: 2px solid var(--note);
    outline-offset: 3px;
  }

  .note {
    margin: 0;
    color: var(--ink-3);
    font-size: 15px;
  }

  .note a {
    color: var(--ink-2);
  }
</style>
