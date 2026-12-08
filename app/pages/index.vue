<template>
  <main class="page">
    <header class="intro">
      <h1 class="intro__title">Strudel-blokke</h1>
      <p class="intro__text">
        Byg lyd med blokke, og se koden skrive sig selv imens. Hver knap og skyder svarer til én linje
        <a href="https://strudel.cc" target="_blank" rel="noopener">Strudel</a>, så du lærer sproget ved at skrue på lyden.
      </p>
    </header>

    <OscillatorBlock />

    <footer class="foot">
      <a href="https://github.com/allanasp/strudel-blokke" target="_blank" rel="noopener">Kildekoden på GitHub</a>
      <span>Lyden laves af Strudel (AGPL-3.0).</span>
    </footer>
  </main>
</template>

<style scoped>
  .page {
    display: grid;
    gap: 48px;
    max-width: 1120px;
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

  .foot {
    display: flex;
    flex-wrap: wrap;
    gap: 8px 24px;
    color: var(--ink-3);
    font-size: 15px;
  }
</style>
