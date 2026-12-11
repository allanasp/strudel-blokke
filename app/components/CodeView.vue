<script setup lang="ts">
  /* The Strudel code, always in view. A line lights up in blue when its setting changes. */
  import type { CodeLine } from '~/utils/oscillator';

  const props = defineProps<{ lines: CodeLine[] }>();
  const { t } = useLang();

  /* A counter per line; a new number restarts the light-up animation */
  const flashes = reactive<Record<string, number>>({});
  let count = 0;

  /* Lines are compared by setting, so a line that comes or goes does not light up the rest */
  watch(
    () => Object.fromEntries(props.lines.map((l) => [l.key, `${l.method}(${l.arg})`])),
    (now, before) => {
      if (!before) return;
      for (const [key, text] of Object.entries(now)) {
        if (text !== before[key]) flashes[key] = ++count;
      }
    }
  );

  /* The code as text, as it reads on screen, ready to paste into strudel.cc */
  const text = computed(() =>
    props.lines
      .map((l) => (l.comment ? `// ${l.comment}` : l.method ? `${l.lead}${l.method}(${l.arg})${l.tail ?? ''}` : ''))
      .join('\n')
  );

  /* A link that opens the code on strudel.cc, the way Strudel shares code itself:
     the text as UTF-8, in base64, after the # (it stays in the browser, it is not sent) */
  const strudelLink = computed(() => {
    const bytes = new TextEncoder().encode(text.value);
    let binary = '';
    for (const b of bytes) binary += String.fromCharCode(b);
    return `https://strudel.cc/#${encodeURIComponent(btoa(binary))}`;
  });

  const copied = ref(false);
  let reset: ReturnType<typeof setTimeout> | undefined;
  async function copy() {
    try {
      await navigator.clipboard.writeText(text.value);
    } catch {
      /* Without the clipboard API, copy through a hidden text field */
      const area = Object.assign(document.createElement('textarea'), { value: text.value });
      area.style.cssText = 'position:fixed;opacity:0';
      document.body.append(area);
      area.select();
      document.execCommand('copy');
      area.remove();
    }
    copied.value = true;
    clearTimeout(reset);
    reset = setTimeout(() => (copied.value = false), 1600);
  }
  onBeforeUnmount(() => clearTimeout(reset));
</script>

<template>
  <figure class="code">
    <figcaption class="code__head">
      <span class="code__label">Strudel</span>
      <span class="code__actions">
        <button type="button" class="code__copy" :aria-label="copied ? t('Koden er kopieret', 'The code is copied') : t('Kopier koden til strudel.cc', 'Copy the code for strudel.cc')" @click="copy">
          <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
            <path
              v-if="copied"
              d="M3 8.5l3 3 7-7"
              fill="none"
              stroke="currentColor"
              stroke-width="1.5"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
            <g v-else fill="none" stroke="currentColor" stroke-width="1.5">
              <rect x="5.5" y="5.5" width="8" height="8" rx="1.5" />
              <path d="M10.5 3.5v-.5a1.5 1.5 0 0 0-1.5-1.5H4A1.5 1.5 0 0 0 2.5 3v5A1.5 1.5 0 0 0 4 9.5h.5" />
            </g>
          </svg>
          {{ copied ? t('Kopieret', 'Copied') : t('Kopier', 'Copy') }}
        </button>
        <a class="code__copy" :href="strudelLink" target="_blank" rel="noopener" :aria-label="t('Åbn koden på strudel.cc, i en ny fane', 'Open the code on strudel.cc, in a new tab')">
          <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
            <path
              d="M9 2.5h4.5V7M13.5 2.5L7 9M11.5 9.5v3a1 1 0 0 1-1 1h-7a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1h3"
              fill="none"
              stroke="currentColor"
              stroke-width="1.5"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
          </svg>
          {{ t('Åbn i strudel.cc', 'Open in strudel.cc') }}
        </a>
      </span>
    </figcaption>
    <pre class="code__pre" aria-live="polite"><code><span
      v-for="line in props.lines"
      :key="`${line.key}-${flashes[line.key] ?? 0}`"
      :class="['code__line', { 'code__line--changed': flashes[line.key], 'code__line--gap': !line.method && !line.comment }]"
    ><span v-if="line.comment" class="code__comment">// {{ line.comment }}</span><template v-else-if="line.method">{{ line.lead }}<span class="code__method">{{ line.method }}</span>(<span class="code__arg">{{ line.arg }}</span>){{ line.tail }}</template></span></code></pre>
  </figure>
</template>

<style scoped>
  .code {
    margin: 0;
    display: grid;
    gap: 12px;
    align-content: start;
  }

  .code__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }

  .code__actions {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    margin-left: auto;
  }

  .code__copy {
    text-decoration: none;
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
    cursor: pointer;
    transition: color 120ms var(--ease), border-color 120ms var(--ease);
  }

  .code__copy:hover {
    color: var(--ink);
    border-color: var(--ink);
  }

  .code__copy:focus-visible {
    outline: 2px solid var(--note);
    outline-offset: 3px;
  }

  .code__label {
    font-family: var(--font-display);
    font-size: 22px;
    letter-spacing: 0.02em;
    color: var(--ink-2);
  }

  .code__pre {
    margin: 0;
    padding: 20px 0;
    border: 1px solid rgb(242 237 224 / 0.12);
    border-radius: 12px;
    background: rgb(242 237 224 / 0.03);
    font-family: ui-monospace, 'SF Mono', Menlo, monospace;
    font-size: 15px;
    line-height: 1.75;
    overflow: auto;
  }

  .code__line {
    display: block;
    padding: 0 20px;
    color: var(--ink-3);
  }

  /* An empty line between two patterns */
  .code__line--gap {
    min-height: 1.75em;
  }

  .code__method {
    color: var(--ink);
  }

  .code__arg {
    color: var(--ink-2);
  }

  .code__comment {
    color: var(--ink-3);
  }

  /* The changed line glows blue, then settles back */
  .code__line--changed {
    animation: glow 1600ms var(--ease);
  }

  .code__line--changed .code__arg {
    animation: glow-text 1600ms var(--ease);
  }

  @keyframes glow {
    from {
      background: rgb(107 153 255 / 0.28);
      box-shadow: inset 3px 0 0 var(--note);
    }
    to {
      background: transparent;
      box-shadow: inset 3px 0 0 transparent;
    }
  }

  @keyframes glow-text {
    from {
      color: var(--note);
    }
    to {
      color: var(--ink-2);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .code__line--changed,
    .code__line--changed .code__arg {
      animation-duration: 1ms;
    }

    .code__line--changed {
      box-shadow: inset 3px 0 0 var(--note);
    }
  }
</style>
