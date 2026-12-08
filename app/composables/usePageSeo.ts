/* What search engines and link previews read about a page, in its language:
   title and description, the canonical address on strudel.allanasp.dk, the same page
   in the other language (hreflang), Open Graph and Twitter cards, and JSON-LD. */
import type { Lang } from './useLang';

interface PageSeo {
  lang: Lang;
  /* The page's path in Danish, '/' or '/rytmeboks'; the English one is /en in front */
  path: string;
  title: string;
  description: string;
  imageAlt: string;
  jsonLd?: Record<string, unknown>;
  robots?: string;
}

export const pathIn = (path: string, lang: Lang) => (lang === 'en' ? `/en${path === '/' ? '' : path}` : path);

export function usePageSeo(p: PageSeo) {
  const { siteUrl } = useRuntimeConfig().public;
  const url = (lang: Lang) => `${siteUrl}${pathIn(p.path, lang)}`;
  const image = `${siteUrl}/og.png`;

  useSeoMeta({
    title: p.title,
    description: p.description,
    robots: p.robots ?? 'index, follow, max-image-preview:large',
    author: 'Allan Asp',
    ogType: 'website',
    ogSiteName: 'Strudel-blokke',
    ogLocale: p.lang === 'en' ? 'en_GB' : 'da_DK',
    ogLocaleAlternate: p.lang === 'en' ? ['da_DK'] : ['en_GB'],
    ogUrl: url(p.lang),
    ogTitle: p.title,
    ogDescription: p.description,
    ogImage: image,
    ogImageWidth: 1200,
    ogImageHeight: 630,
    ogImageType: 'image/png',
    ogImageAlt: p.imageAlt,
    twitterCard: 'summary_large_image',
    twitterTitle: p.title,
    twitterDescription: p.description,
    twitterImage: image,
    twitterImageAlt: p.imageAlt
  });

  useHead({
    htmlAttrs: { lang: p.lang },
    link: [
      { rel: 'canonical', href: url(p.lang) },
      { rel: 'alternate', hreflang: 'da', href: url('da') },
      { rel: 'alternate', hreflang: 'en', href: url('en') },
      { rel: 'alternate', hreflang: 'x-default', href: url('da') }
    ],
    script: p.jsonLd ? [{ type: 'application/ld+json', innerHTML: JSON.stringify(p.jsonLd) }] : []
  });
}
