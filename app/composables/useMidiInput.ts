/* A MIDI keyboard, such as an Arturia, through the browser's Web MIDI. It is switched on
   with a click, since the browser asks first, and then listens to every keyboard that is
   plugged in, also one plugged in later. Chrome, Edge and Firefox have Web MIDI; Safari
   and the Mac app (which is Safari's engine) do not, so there the button explains it. */

export type MidiState = 'off' | 'asking' | 'on' | 'denied' | 'unsupported';
export interface MidiNoteEvent {
  on: boolean;
  midi: number;
  velocity: number;
}
type Listener = (e: MidiNoteEvent) => void;

const state = ref<MidiState>('off');
const devices = ref<string[]>([]);
const listeners = new Set<Listener>();
let access: MIDIAccess | null = null;

function onMessage(e: MIDIMessageEvent) {
  const data = e.data;
  if (!data || data.length < 3) return;
  const kind = data[0]! & 0xf0;
  const midi = data[1]!;
  const velocity = data[2]!;
  /* A note-on with velocity 0 is a note-off, as many keyboards send it */
  if (kind === 0x90 && velocity > 0) listeners.forEach((l) => l({ on: true, midi, velocity }));
  else if (kind === 0x80 || kind === 0x90) listeners.forEach((l) => l({ on: false, midi, velocity: 0 }));
}

function wire() {
  if (!access) return;
  const names: string[] = [];
  access.inputs.forEach((input) => {
    input.onmidimessage = onMessage;
    names.push(input.name || input.manufacturer || 'MIDI');
  });
  devices.value = names;
}

export function useMidiInput() {
  const supported = () => typeof navigator !== 'undefined' && 'requestMIDIAccess' in navigator;

  async function connect() {
    if (!supported()) {
      state.value = 'unsupported';
      return;
    }
    if (access) return;
    state.value = 'asking';
    try {
      access = await navigator.requestMIDIAccess();
      access.onstatechange = wire;
      wire();
      state.value = 'on';
    } catch {
      state.value = 'denied';
    }
  }

  /* Listen to notes while the component lives */
  function onNote(listener: Listener) {
    listeners.add(listener);
    onBeforeUnmount(() => listeners.delete(listener));
  }

  return { state: readonly(state), devices: readonly(devices), connect, onNote, supported };
}
