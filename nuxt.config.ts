// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2026-12-01',
  devtools: { enabled: false },
  css: ['@fontsource/alata/400.css', '@fontsource/staatliches/400.css', '~/assets/main.css', '~/assets/controls.css'],
  app: {
    head: {
      htmlAttrs: { lang: 'da' },
      title: 'Strudel-blokke',
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        {
          name: 'description',
          content:
            'Byg lyd med blokke, og se Strudel-koden skrive sig selv imens. Første blok er en oscillator med bølgeform, envelope, filter og gain.'
        },
        { name: 'theme-color', content: '#0a0a09' }
      ]
    }
  }
});
