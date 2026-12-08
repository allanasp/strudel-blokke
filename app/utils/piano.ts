/* Notes, and the computer keyboard laid out as a piano, the way many music programs do it:
   the row a s d f … is the white keys, the row above is the black keys. */

export const NOTE_NAMES = ['c', 'c#', 'd', 'd#', 'e', 'f', 'f#', 'g', 'g#', 'a', 'a#', 'b'] as const;

export const midiToNote = (midi: number) => `${NOTE_NAMES[midi % 12]}${Math.floor(midi / 12) - 1}`;

export function noteToMidi(note: string): number | null {
  const m = /^([a-g])([#b]?)(-?\d)$/i.exec(note.trim());
  if (!m) return null;
  const base = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 }[m[1]!.toLowerCase() as 'c'];
  const shift = m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0;
  return (Number(m[3]) + 1) * 12 + base + shift;
}

/* How a note reads on screen: C#3 */
export const prettyNote = (note: string) => note.charAt(0).toUpperCase() + note.slice(1);

export interface PianoKey {
  offset: number; // semitones above the octave's C
  black: boolean;
  code: string; // KeyboardEvent.code, so it is the same key on any layout
  label: string; // what is printed on a Danish keyboard
}

export const PIANO_KEYS: PianoKey[] = [
  { offset: 0, black: false, code: 'KeyA', label: 'A' },
  { offset: 1, black: true, code: 'KeyW', label: 'W' },
  { offset: 2, black: false, code: 'KeyS', label: 'S' },
  { offset: 3, black: true, code: 'KeyE', label: 'E' },
  { offset: 4, black: false, code: 'KeyD', label: 'D' },
  { offset: 5, black: false, code: 'KeyF', label: 'F' },
  { offset: 6, black: true, code: 'KeyT', label: 'T' },
  { offset: 7, black: false, code: 'KeyG', label: 'G' },
  { offset: 8, black: true, code: 'KeyY', label: 'Y' },
  { offset: 9, black: false, code: 'KeyH', label: 'H' },
  { offset: 10, black: true, code: 'KeyU', label: 'U' },
  { offset: 11, black: false, code: 'KeyJ', label: 'J' },
  { offset: 12, black: false, code: 'KeyK', label: 'K' },
  { offset: 13, black: true, code: 'KeyO', label: 'O' },
  { offset: 14, black: false, code: 'KeyL', label: 'L' },
  { offset: 15, black: true, code: 'KeyP', label: 'P' },
  { offset: 16, black: false, code: 'Semicolon', label: 'Æ' }
];

export const OCTAVE_DOWN = 'KeyZ';
export const OCTAVE_UP = 'KeyX';
export const MIN_OCTAVE = 1;
export const MAX_OCTAVE = 6;
