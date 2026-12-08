<script setup lang="ts">
  /* The rhythm box alone, made to sit in a frame on another page (the lab on allanasp.dk).
     It tells the page around it how tall it is, so the frame needs no scrollbar. */
  const { siteUrl } = useRuntimeConfig().public;

  useSeoMeta({ title: 'Rytmeboks', robots: 'noindex, follow' });
  useHead({ link: [{ rel: 'canonical', href: `${siteUrl}/rytmeboks` }] });

  const root = ref<HTMLElement>();
  let observer: ResizeObserver | undefined;
  onMounted(() => {
    if (window.parent === window || !root.value) return;
    observer = new ResizeObserver(() => {
      const height = Math.ceil(root.value!.getBoundingClientRect().height);
      window.parent.postMessage({ type: 'rytmeboks:height', height }, '*');
    });
    observer.observe(root.value);
  });
  onBeforeUnmount(() => observer?.disconnect());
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
