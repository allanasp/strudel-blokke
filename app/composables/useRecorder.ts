/* The recorder: it listens to everything Strudel plays, after the effects, and makes a
   WAV file of it. An AudioWorklet copies the samples off the audio thread in blocks; on
   stop they are written out as 16-bit PCM. Where there is no AudioWorklet it falls back
   to a ScriptProcessor, which does the same on the main thread. */
import { encodeWav } from '~/utils/wav';

/* Ten minutes of stereo at 48 kHz is about 230 MB while recording; it stops itself there */
export const MAX_SECONDS = 600;
const BLOCK = 4096;

const TAP = `
class BlokkeTap extends AudioWorkletProcessor {
  constructor() {
    super();
    this.on = true;
    this.fill = 0;
    this.l = new Float32Array(${BLOCK});
    this.r = new Float32Array(${BLOCK});
    this.port.onmessage = () => {
      this.port.postMessage([this.l.slice(0, this.fill), this.r.slice(0, this.fill)]);
      this.port.postMessage('done');
      this.on = false;
    };
  }
  process(inputs) {
    const input = inputs[0];
    if (!this.on) return false;
    if (!input || !input.length) return true;
    const l = input[0];
    const r = input[1] || input[0];
    for (let i = 0; i < l.length; i++) {
      this.l[this.fill] = l[i];
      this.r[this.fill] = r[i];
      if (++this.fill === ${BLOCK}) {
        this.port.postMessage([this.l, this.r], [this.l.buffer, this.r.buffer]);
        this.l = new Float32Array(${BLOCK});
        this.r = new Float32Array(${BLOCK});
        this.fill = 0;
      }
    }
    return true;
  }
}
registerProcessor('blokke-tap', BlokkeTap);
`;

export interface Recording {
  url: string;
  name: string;
  bytes: number;
  seconds: number;
}

const recording = ref(false);
const seconds = ref(0);
const result = ref<Recording | null>(null);

/* The contexts the tap is already loaded into */
const loaded = new WeakSet<BaseAudioContext>();
let finish: (() => Promise<void>) | null = null;

async function tapNode(ctx: AudioContext, onBlock: (l: Float32Array, r: Float32Array) => void) {
  if (ctx.audioWorklet) {
    try {
      if (!loaded.has(ctx)) {
        const url = URL.createObjectURL(new Blob([TAP], { type: 'text/javascript' }));
        await ctx.audioWorklet.addModule(url);
        URL.revokeObjectURL(url);
        loaded.add(ctx);
      }
      const node = new AudioWorkletNode(ctx, 'blokke-tap', {
        numberOfInputs: 1,
        numberOfOutputs: 1,
        channelCount: 2,
        channelCountMode: 'explicit',
        channelInterpretation: 'speakers'
      });
      let done: () => void = () => {};
      const ended = new Promise<void>((resolve) => (done = resolve));
      node.port.onmessage = (e: MessageEvent<[Float32Array, Float32Array] | 'done'>) => {
        if (e.data === 'done') done();
        else onBlock(e.data[0], e.data[1]);
      };
      return {
        node,
        stop: async () => {
          node.port.postMessage('stop');
          await Promise.race([ended, new Promise((r) => setTimeout(r, 500))]);
        }
      };
    } catch {
      /* Falls through to the ScriptProcessor */
    }
  }
  const node = ctx.createScriptProcessor(BLOCK, 2, 2);
  node.onaudioprocess = (e) => {
    const b = e.inputBuffer;
    onBlock(b.getChannelData(0).slice(), b.getChannelData(Math.min(1, b.numberOfChannels - 1)).slice());
  };
  return { node, stop: async () => {} };
}

export function useRecorder() {
  /* Start listening to the output node; returns when it is listening */
  async function start(ctx: AudioContext, source: AudioNode, name: string) {
    if (recording.value) return;
    discard();
    const left: Float32Array[] = [];
    const right: Float32Array[] = [];
    let frames = 0;
    const max = MAX_SECONDS * ctx.sampleRate;
    const tap = await tapNode(ctx, (l, r) => {
      if (frames >= max) return;
      left.push(l);
      right.push(r);
      frames += l.length;
      seconds.value = frames / ctx.sampleRate;
      if (frames >= max) void stop();
    });
    /* Silent, but connected, so the browser keeps the tap running */
    const mute = new GainNode(ctx, { gain: 0 });
    source.connect(tap.node);
    tap.node.connect(mute).connect(ctx.destination);
    seconds.value = 0;
    recording.value = true;
    finish = async () => {
      await tap.stop();
      source.disconnect(tap.node);
      tap.node.disconnect();
      mute.disconnect();
      const join = (parts: Float32Array[]) => {
        const all = new Float32Array(frames);
        let at = 0;
        for (const p of parts) {
          const n = Math.min(p.length, frames - at);
          all.set(p.subarray(0, n), at);
          at += n;
        }
        return all;
      };
      const blob = encodeWav([join(left), join(right)], ctx.sampleRate);
      result.value = { url: URL.createObjectURL(blob), name: `${name}.wav`, bytes: blob.size, seconds: frames / ctx.sampleRate };
    };
  }

  async function stop() {
    if (!recording.value || !finish) return;
    recording.value = false;
    const f = finish;
    finish = null;
    await f();
  }

  /* The last recording is let go when a new one starts, or when it is put away */
  function discard() {
    if (result.value) URL.revokeObjectURL(result.value.url);
    result.value = null;
  }

  return { recording: readonly(recording), seconds: readonly(seconds), result: readonly(result), start, stop, discard };
}
