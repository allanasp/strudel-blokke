<script setup lang="ts">
  /* The Strudel code, always in view. A line lights up in blue when its setting changes. */
  import type { CodeLine, SettingKey } from '~/utils/oscillator';

  const props = defineProps<{ lines: CodeLine[] }>();

  /* A counter per line; a new number restarts the light-up animation */
  const flashes = reactive<Partial<Record<SettingKey, number>>>({});
  let count = 0;

  /* Lines are compared by setting, so a line that comes or goes does not light up the rest */
  watch(
    () => Object.fromEntries(props.lines.map((l) => [l.key, `${l.method}(${l.arg})`])),
    (now, before) => {
      if (!before) return;
      for (const [key, text] of Object.entries(now)) {
        if (text !== before[key]) flashes[key as SettingKey] = ++count;
      }
    }
  );
</script>

<template>
  <figure class="code">
    <figcaption class="code__label">Strudel</figcaption>
    <pre class="code__pre" aria-live="polite"><code><span
      v-for="(line, i) in props.lines"
      :key="`${line.key}-${flashes[line.key] ?? 0}`"
      :class="['code__line', { 'code__line--changed': flashes[line.key] }]"
    ><template v-if="i === 0"><span class="code__method">{{ line.method }}</span>(<span class="code__arg">{{ line.arg }}</span>)</template><template v-else>  .<span class="code__method">{{ line.method }}</span>(<span class="code__arg">{{ line.arg }}</span>)</template></span></code></pre>
  </figure>
</template>

<style scoped>
  .code {
    margin: 0;
    display: grid;
    gap: 12px;
    align-content: start;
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
    overflow-x: auto;
  }

  .code__line {
    display: block;
    padding: 0 20px;
    color: var(--ink-3);
  }

  .code__method {
    color: var(--ink);
  }

  .code__arg {
    color: var(--ink-2);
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
