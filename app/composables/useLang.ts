/* Danish or English. The language comes from the address: everything under /en is
   English, and the embed page takes ?lang=en, so allanasp.dk can show it in English.

   Text is written in both languages where it is used, t('Afspil', 'Play'), so the
   two stay side by side. Text kept in utils is a Bilingual, { da, en }, read with tx(). */
export type Lang = 'da' | 'en';
export type Bilingual = { da: string; en: string };

export const tx = (text: Bilingual, lang: Lang) => text[lang];

export function useLang() {
  const route = useRoute();
  const lang = computed<Lang>(() =>
    route.path === '/en' || route.path.startsWith('/en/') || route.query.lang === 'en' ? 'en' : 'da'
  );
  const t = (da: string, en: string) => (lang.value === 'en' ? en : da);
  /* A path in the current language: /rytmeboks or /en/rytmeboks */
  const path = (p: string) => (lang.value === 'en' ? `/en${p === '/' ? '' : p}` : p);
  return { lang, t, path };
}
