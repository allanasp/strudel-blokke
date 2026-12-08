<script setup lang="ts">
  /* Dansk · English: the same page in the other language */
  const props = defineProps<{ page: string }>();
  const { lang } = useLang();
</script>

<template>
  <nav class="langs" aria-label="Sprog / Language">
    <NuxtLink :to="pathIn(props.page, 'da')" hreflang="da" lang="da" :aria-current="lang === 'da' ? 'page' : undefined">
      Dansk
    </NuxtLink>
    <NuxtLink :to="pathIn(props.page, 'en')" hreflang="en" lang="en" :aria-current="lang === 'en' ? 'page' : undefined">
      English
    </NuxtLink>
  </nav>
</template>

<style scoped>
  .langs {
    display: flex;
    gap: 16px;
    justify-self: end;
    font-size: 15px;
  }

  .langs a {
    color: var(--ink-3);
    text-decoration: none;
  }

  .langs a:hover {
    color: var(--ink);
  }

  .langs a[aria-current='page'] {
    color: var(--ink);
    text-decoration: underline;
    text-underline-offset: 4px;
  }
</style>
