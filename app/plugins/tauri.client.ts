/**
 * In the desktop app (Tauri), a link to another site opens in the browser.
 * Without this the app's window would either do nothing on a target="_blank"
 * link or leave the page for strudel.cc and have no way back.
 * On the website this plugin does nothing.
 */
declare global {
  interface Window {
    __TAURI__?: { opener: { openUrl: (url: string) => Promise<void> } };
  }
}

export default defineNuxtPlugin(() => {
  const tauri = window.__TAURI__;
  if (!tauri) return;
  document.addEventListener('click', (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const link = target.closest('a[href]');
    if (!(link instanceof HTMLAnchorElement)) return;
    const url = new URL(link.href, window.location.href);
    if (url.origin === window.location.origin || !/^(https?|mailto):$/.test(url.protocol)) return;
    event.preventDefault();
    void tauri.opener.openUrl(url.href);
  });
});
