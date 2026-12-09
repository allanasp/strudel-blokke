<script setup lang="ts">
  /* The foot of every page: the other tool, the source, and where to report a bug or
     suggest a feature on GitHub, with a form for each */
  const { t, path } = useLang();
  const route = useRoute();
  const onRhythm = computed(() => route.path.endsWith('/rytmeboks'));
  const onSymbols = computed(() => route.path.endsWith('/symboler'));
  const ISSUES = 'https://github.com/allanasp/strudel-blokke/issues/new';
</script>

<template>
  <footer class="foot">
    <div class="foot__links">
      <NuxtLink v-if="onRhythm" :to="path('/')">{{ t('Synthen med klaviatur', 'The synth with a keyboard') }}</NuxtLink>
      <NuxtLink v-else :to="path('/rytmeboks')">{{ t('Rytmeboks, en 808 i browseren', 'Rytmeboks, an 808 in the browser') }}</NuxtLink>
      <NuxtLink v-if="!onSymbols" :to="path('/symboler')">{{ t('Snydeark til symbolerne', 'Cheat sheet for the symbols') }}</NuxtLink>
      <a href="https://github.com/allanasp/strudel-blokke" target="_blank" rel="noopener">{{ t('Kildekoden på GitHub', 'Source code on GitHub') }}</a>
      <a href="https://strudel.cc/workshop/getting-started/" target="_blank" rel="noopener">{{ t('Strudels egen workshop', 'Strudel’s own workshop') }}</a>
      <a href="https://allanasp.dk/lab" target="_blank" rel="noopener">{{ t('Flere lab-projekter', 'More lab projects') }}</a>
    </div>
    <div class="foot__links">
      <a :href="`${ISSUES}?template=fejl.yml`" target="_blank" rel="noopener">{{ t('Meld en fejl', 'Report a bug') }}</a>
      <a :href="`${ISSUES}?template=forslag.yml`" target="_blank" rel="noopener">{{ t('Foreslå en funktion', 'Suggest a feature') }}</a>
      <span>{{ t('Lyden laves af Strudel (AGPL-3.0).', 'The sound is made by Strudel (AGPL-3.0).') }}</span>
    </div>
  </footer>
</template>

<style scoped>
  .foot {
    display: grid;
    gap: 10px;
    padding-top: 24px;
    border-top: 1px solid rgb(242 237 224 / 0.12);
    color: var(--ink-3);
    font-size: 15px;
  }

  .foot__links {
    display: flex;
    flex-wrap: wrap;
    gap: 8px 24px;
  }

  .foot a {
    color: var(--ink-2);
  }

  .foot a:hover {
    color: var(--ink);
  }
</style>
