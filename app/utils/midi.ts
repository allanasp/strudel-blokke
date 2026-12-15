/* A Standard MIDI File, type 1, written byte by byte: a first track with the tempo and
   the time signature, then one track per instrument with its notes. Drums go on channel
   10 (9 counted from 0) with General MIDI's drum notes, so any DAW plays them as a kit.
   readMidi reads such a file back, to check what was written. */

export const PPQ = 480;
export const DRUM_CHANNEL = 9;

/* General MIDI's drum map for the drums on the rack */
export const gmDrums: Record<string, number> = {
  bd: 36,
  sd: 38,
  rim: 37,
  cp: 39,
  hh: 42,
  oh: 46,
  cr: 49,
  ht: 50,
  mt: 47,
  lt: 45
};

export interface MidiNote {
  /* Start and length in ticks, PPQ to a quarter note */
  tick: number;
  length: number;
  key: number;
  velocity: number;
}

export interface MidiTrack {
  name: string;
  channel: number;
  notes: MidiNote[];
}

export interface MidiSong {
  name: string;
  bpm: number;
  /* Quarter notes in a bar: the tempo counts them, and the time signature is beats/4 */
  beats: number;
  tracks: MidiTrack[];
}

/* A number as MIDI's variable-length quantity: seven bits a byte, high bit set on all but the last */
function vlq(n: number): number[] {
  let v = Math.max(0, Math.round(n));
  const out = [v & 0x7f];
  while ((v >>= 7) > 0) out.unshift((v & 0x7f) | 0x80);
  return out;
}

/* Names as Latin-1, which is how DAWs read MIDI text: æ, ø and å come through, and a
   letter outside it becomes ? */
const text = (s: string) => Array.from(s, (c) => (c.charCodeAt(0) < 256 ? c.charCodeAt(0) : 63));
const u32 = (n: number) => [(n >>> 24) & 0xff, (n >>> 16) & 0xff, (n >>> 8) & 0xff, n & 0xff];
const u16 = (n: number) => [(n >>> 8) & 0xff, n & 0xff];
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Math.round(n)));

/* Events at a tick, as their bytes. Note-offs sort before note-ons at the same tick, so a
   note repeated right after itself is not cut short. */
interface Timed {
  tick: number;
  order: number;
  bytes: number[];
}

function chunk(events: Timed[]): number[] {
  events.sort((a, b) => a.tick - b.tick || a.order - b.order);
  const body: number[] = [];
  let last = 0;
  for (const e of events) {
    body.push(...vlq(e.tick - last), ...e.bytes);
    last = e.tick;
  }
  /* End of track */
  body.push(0, 0xff, 0x2f, 0);
  return [...text('MTrk'), ...u32(body.length), ...body];
}

const meta = (type: number, data: number[]) => [0xff, type, ...vlq(data.length), ...data];

export function writeMidi(song: MidiSong): Uint8Array {
  const tempo = Math.round(60_000_000 / song.bpm);
  const conductor: Timed[] = [
    { tick: 0, order: 0, bytes: meta(0x03, text(song.name)) },
    { tick: 0, order: 0, bytes: meta(0x51, [(tempo >> 16) & 0xff, (tempo >> 8) & 0xff, tempo & 0xff]) },
    /* beats/4, 24 clocks to a click, 8 thirty-seconds to a quarter */
    { tick: 0, order: 0, bytes: meta(0x58, [song.beats, 2, 24, 8]) }
  ];
  const tracks = song.tracks.map((t) => {
    const ch = t.channel & 0x0f;
    const events: Timed[] = [{ tick: 0, order: 0, bytes: meta(0x03, text(t.name)) }];
    for (const n of t.notes) {
      const key = clamp(n.key, 0, 127);
      events.push({ tick: n.tick, order: 2, bytes: [0x90 | ch, key, clamp(n.velocity, 1, 127)] });
      events.push({ tick: n.tick + Math.max(1, n.length), order: 1, bytes: [0x80 | ch, key, 0] });
    }
    return chunk(events);
  });
  const header = [...text('MThd'), ...u32(6), ...u16(1), ...u16(tracks.length + 1), ...u16(PPQ)];
  return new Uint8Array([...header, ...chunk(conductor), ...tracks.flat()]);
}

/* Reading it back: the header, and each track's name, tempo, time signature and notes */
export interface ReadTrack {
  name: string;
  tempo?: number;
  timeSignature?: [number, number];
  notes: (MidiNote & { channel: number })[];
}

export function readMidi(bytes: Uint8Array): { format: number; ppq: number; tracks: ReadTrack[] } {
  let p = 0;
  const str = (n: number) => String.fromCharCode(...bytes.subarray(p, (p += n)));
  const r32 = () => ((bytes[p++]! << 24) | (bytes[p++]! << 16) | (bytes[p++]! << 8) | bytes[p++]!) >>> 0;
  const r16 = () => (bytes[p++]! << 8) | bytes[p++]!;
  const rv = () => {
    let v = 0;
    let b: number;
    do {
      b = bytes[p++]!;
      v = (v << 7) | (b & 0x7f);
    } while (b & 0x80);
    return v;
  };
  if (str(4) !== 'MThd' || r32() !== 6) throw new Error('Not a MIDI file');
  const format = r16();
  const count = r16();
  const ppq = r16();
  const tracks: ReadTrack[] = [];
  for (let i = 0; i < count; i++) {
    if (str(4) !== 'MTrk') throw new Error(`Track ${i} has no MTrk`);
    const end = r32() + p;
    const track: ReadTrack = { name: '', notes: [] };
    const open = new Map<string, MidiNote & { channel: number }>();
    let tick = 0;
    let status = 0;
    while (p < end) {
      tick += rv();
      if (bytes[p]! & 0x80) status = bytes[p++]!;
      if (status === 0xff) {
        const type = bytes[p++]!;
        const len = rv();
        const data = bytes.subarray(p, (p += len));
        if (type === 0x03) track.name = String.fromCharCode(...data);
        if (type === 0x51) track.tempo = (data[0]! << 16) | (data[1]! << 8) | data[2]!;
        if (type === 0x58) track.timeSignature = [data[0]!, 2 ** data[1]!];
        continue;
      }
      const kind = status & 0xf0;
      const channel = status & 0x0f;
      const a = bytes[p++]!;
      const b = kind === 0xc0 || kind === 0xd0 ? 0 : bytes[p++]!;
      const id = `${channel}:${a}`;
      if (kind === 0x90 && b > 0) {
        const note = { tick, length: 0, key: a, velocity: b, channel };
        open.set(id, note);
        track.notes.push(note);
      } else if (kind === 0x80 || kind === 0x90) {
        const note = open.get(id);
        if (note) note.length = tick - note.tick;
        open.delete(id);
      }
    }
    if (p !== end) throw new Error(`Track ${i} ends at ${p}, not ${end}`);
    tracks.push(track);
  }
  return { format, ppq, tracks };
}
