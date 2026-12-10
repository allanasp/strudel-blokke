/* Samples of your own: sound files you pick, played by an oscillator like a sampler.
   The files stay in the browser; nothing is sent anywhere. */

export interface UserSample {
  id: number;
  /* The name Strudel plays it by, s("kick") */
  name: string;
  /* The note it sounds at as it is; other notes play it faster or slower */
  root: string;
  /* The file it came from, and its length in seconds */
  fileName: string;
  duration: number;
  /* An address in this browser for the file, made when it is loaded */
  url: string;
}

export const MAX_SAMPLES = 16;
/* Bigger files take long to read and fill the browser's storage */
export const MAX_SAMPLE_BYTES = 20 * 1024 * 1024;
export const DEFAULT_ROOT = 'c3';

/* The root notes to pick from, c1 to b5 */
const names = ['c', 'c#', 'd', 'd#', 'e', 'f', 'f#', 'g', 'g#', 'a', 'a#', 'b'];
export const rootNotes = [1, 2, 3, 4, 5].flatMap((octave) => names.map((n) => `${n}${octave}`));

/* Names Strudel already plays something by: its synths, noises and the drums. A sample by
   one of those names would take its place. */
export const reservedSoundNames = new Set([
  'sine', 'sin', 'triangle', 'tri', 'sawtooth', 'saw', 'square', 'sqr', 'supersaw', 'pulse',
  'white', 'pink', 'brown', 'crackle', 'bytebeat', 'user', 'zzfx',
  'bd', 'sd', 'hh', 'oh', 'cp', 'rim', 'lt', 'mt', 'ht', 'cr', 'rd', 'cb', 'sh', 'perc', 'tb', 'fx', 'misc'
]);

const NAME = /^[a-z][a-z0-9_]{0,23}$/;
export const validSampleName = (name: string) => NAME.test(name);

/* A name from the file's: My Kick 01.wav becomes my_kick_01; a name that is taken or
   reserved gets a number after it */
export function sampleNameFrom(fileName: string, taken: string[]): string {
  let base = fileName
    .replace(/\.[^.]+$/, '')
    .toLowerCase()
    .normalize('NFKD')
    /* å becomes a, é e, and so on */
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/æ/g, 'ae')
    .replace(/ø/g, 'oe')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 20);
  if (!base) base = 'sample';
  if (!/^[a-z]/.test(base)) base = `s${base}`.slice(0, 20);
  const free = (n: string) => !taken.includes(n) && !reservedSoundNames.has(n);
  if (free(base)) return base;
  for (let i = 2; ; i++) if (free(`${base}${i}`)) return `${base}${i}`;
}

/* The samples as Strudel's sample map: each under its root note, so a note plays it
   up or down from there */
export function sampleMapOf(samples: UserSample[]): Record<string, Record<string, string[]>> {
  return Object.fromEntries(samples.map((s) => [s.name, { [s.root]: [s.url] }]));
}

/* The note as Strudel numbers it: c3 is 48 */
export function noteMidi(note: string): number {
  const m = /^([a-g])(#?)(\d)$/.exec(note);
  if (!m) return 48;
  return (Number(m[3]) + 1) * 12 + names.indexOf(m[1]! + m[2]!);
}
