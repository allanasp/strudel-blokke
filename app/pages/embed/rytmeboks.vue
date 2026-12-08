<script setup lang="ts">
  /* The rhythm box alone, made to sit in a frame on another page (the lab on allanasp.dk).
     It tells the page around it how tall it is, so the frame needs no scrollbar. */
  const { siteUrl } = useRuntimeConfig().public;
  /* ?lang=en shows it in English, when allanasp.dk is in English */
  const { lang } = useLang();

  useSeoMeta({ title: 'Rytmeboks', robots: 'noindex, follow' });
  /* Reactive, because ?lang is only read in the browser: the page is built in Danish */
  useHead({
    htmlAttrs: { lang },
    link: [{ rel: 'canonical', href: computed(() => `${siteUrl}${pathIn('/rytmeboks', lang.value)}`) }]
  });

  const root = ref<HTMLElement>();
  let observer: ResizeObserver | undefined;

  function send() {
    if (!root.value) return;
    const height = Math.ceil(root.value.getBoundingClientRect().height);
    window.parent.postMessage({ type: 'rytmeboks:height', height }, '*');
  }

  /* The page around may be ready after the first height was sent, so it can ask again */
  function onAsk(e: MessageEvent) {
    if ((e.data as { type?: string })?.type === 'rytmeboks:ask') send();
  }

  onMounted(() => {
    if (window.parent === window || !root.value) return;
    observer = new ResizeObserver(send);
    observer.observe(root.value);
    window.addEventListener('message', onAsk);
  });
  onBeforeUnmount(() => {
    observer?.disconnect();
    window.removeEventListener('message', onAsk);
  });
</script>

<template>
  <main ref="root" class="embed">
    <ClientOnly>
      <RhythmMachine />
    </ClientOnly>
  </main>
</template>

<style scoped>
  .embed {
    padding: 8px 8px 16px;
  }
</style>
