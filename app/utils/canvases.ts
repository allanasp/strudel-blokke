/* The canvases Strudel's views draw on, found by key. The running code asks for one with
   window.__blokke.ctx('pianoroll:2'); a card adds its canvases here when it is shown. */
const canvases = new Map<string, HTMLCanvasElement>();

export function registerCanvas(key: string, canvas: HTMLCanvasElement) {
  canvases.set(key, canvas);
  const w = window as unknown as { __blokke?: { ctx: (key: string) => CanvasRenderingContext2D | null } };
  w.__blokke ??= {
    /* The spectrum reads back what it drew, to scroll it */
    ctx: (k) => canvases.get(k)?.getContext('2d', { willReadFrequently: k.startsWith('spectrum') }) ?? null
  };
}

export function unregisterCanvas(key: string, canvas: HTMLCanvasElement) {
  if (canvases.get(key) === canvas) canvases.delete(key);
}
