/* Songs to start from: a whole rack, tempo and oscillators, set up in one go.

   A song is written bar by bar, one string per bar with one word per step:
   a note (db5), a chord (f5,ab5), a split step (db5|f5), a rest (~) or a hold (_). */
import { MAX_BARS, MAX_STEPS, REST, type BarCount, type StepCount } from './notes';
import { newOscillator, type OscillatorSettings } from './oscillator';
import { drumsFrom, newDrums, type DrumPattern, type DrumSettings } from './drums';
import { tx, type Bilingual, type Lang } from '~/composables/useLang';

export interface Preset {
  id: string;
  title: Bilingual;
  by?: string;
  /* A line about where it comes from and what to listen for */
  about: Bilingual;
  bpm: number;
  /* Beats in a bar, which the tempo counts: 3 in 3/4 and in 9/8 */
  beats: number;
  /* A plain beat on the drum machine under it, or a beat of its own */
  drums?: boolean | DrumPattern;
  oscillators: (Partial<Omit<OscillatorSettings, 'id' | 'grid' | 'name'>> & {
    /* The card's name, in the language the page is in */
    name?: Bilingual;
    bars: BarCount;
    stepCount: StepCount;
    /* One string per bar */
    score: string[];
  })[];
}

/* A bar written as words, padded out to the 16 steps a bar always keeps */
function bar(words: string) {
  const steps = words.trim().split(/\s+/);
  return [...steps, ...Array.from({ length: MAX_STEPS - steps.length }, () => REST)];
}

export function oscillatorsOf(preset: Preset, firstId: number, lang: Lang = 'da'): OscillatorSettings[] {
  return preset.oscillators.map(({ score, name, ...settings }, i) => {
    const base = newOscillator(firstId + i, i);
    const grid = Array.from({ length: MAX_BARS }, (_, b) => bar(score[b] ?? score[b % score.length]!));
    return {
      ...base,
      ...settings,
      ...(name ? { name: tx(name, lang) } : {}),
      grid,
      views: { ...base.views, ...settings.views },
      /* Its own copies, so changing an effect does not change the song */
      effects: (settings.effects ?? base.effects).map((e) => ({ ...e }))
    };
  });
}

/* The drum machine a song starts with, or none */
export function drumsOf(preset: Preset): DrumSettings | null {
  if (!preset.drums) return null;
  return preset.drums === true ? newDrums() : drumsFrom(preset.drums);
}

/* The soft piano-like sound the Debussy is played with: a quick, gentle attack and a long fade */
const soft = {
  waveform: 'triangle' as const,
  attack: 0.02,
  decay: 1.2,
  sustain: 0.35,
  release: 1.6,
  clip: 1,
  filter: 'lpf' as const,
  cutoff: 1800,
  resonance: 0,
  vowel: false
};

export const presets: Preset[] = [
  {
    id: 'start',
    title: { da: 'Start', en: 'Start' },
    about: {
      da: 'Et lille riff på savtak, en bas der pumper med stortrommen (sidechain), og et trommebeat. Herfra bygger du selv.',
      en: 'A small sawtooth riff, a bass that pumps with the kick (sidechain), and a drum beat. Build on it from here.'
    },
    bpm: 120,
    beats: 4,
    drums: true,
    oscillators: [
      {
        name: { da: 'Riff', en: 'Riff' },
        bars: 1,
        stepCount: 8,
        score: ['c3 _ d#3 g3 a#2 _ _ ~']
      },
      {
        /* Long notes, so the pumping is heard: the kick pushes them down on every beat */
        name: { da: 'Bas', en: 'Bass' },
        waveform: 'sawtooth',
        attack: 0.01,
        decay: 0.3,
        sustain: 0.9,
        release: 0.2,
        clip: 1,
        filter: 'lpf',
        cutoff: 500,
        resonance: 4,
        gain: 0.8,
        sidechain: true,
        bars: 2,
        stepCount: 8,
        score: ['c2 _ _ _ _ _ _ _', 'g#1 _ _ _ a#1 _ _ _'],
        views: { scope: true, spectrum: false, pianoroll: false }
      }
    ]
  },
  {
    id: 'clair-de-lune',
    title: { da: 'Clair de lune', en: 'Clair de lune' },
    by: 'Claude Debussy',
    about: {
      da: 'De første fire takter af Clair de lune fra Suite bergamasque (1905), i 9/8 og Des-dur. Tre stemmer: tersene øverst, en stemme i midten og tersene nedenunder. I takt 3 deler to toner et slag: [db5 f5].',
      en: 'The first four bars of Clair de lune from Suite bergamasque (1905), in 9/8 and D-flat major. Three voices: the thirds on top, a voice in the middle and the thirds below. In bar 3 two notes share a beat: [db5 f5].'
    },
    /* Andante très expressif: three dotted quarters at 39, a bar of 9/8 in about 4.6 seconds */
    bpm: 39,
    beats: 3,
    oscillators: [
      {
        name: { da: 'Øverste stemme', en: 'Top voice' },
        ...soft,
        gain: 0.7,
        bars: 4,
        stepCount: 9,
        score: [
          '~ f4,ab4 f5,ab5 _ _ _ db5,f5 _ _',
          'db5,f5 c5,eb5 db5,f5 c5,eb5 _ _ _ _ _',
          'c5,eb5 bb4,db5 c5,eb5 db5|f5 _ _ f5|db5 _ _',
          'db5 ab4,c5 bb4,db5 ab4,c5 _ _ _ _ _'
        ],
        views: { scope: false, spectrum: false, pianoroll: true }
      },
      {
        name: { da: 'Mellemstemme', en: 'Middle voice' },
        ...soft,
        gain: 0.45,
        bars: 4,
        stepCount: 9,
        score: ['~ ~ ~ ~ ~ ~ ~ ~ ~', '~ ~ ~ ~ ~ ~ ~ ~ ~', '~ ~ ~ bb4 _ _ _ _ _', '~ ~ ~ ~ ~ ~ ~ ~ ~'],
        views: { scope: false, spectrum: false, pianoroll: true }
      },
      {
        name: { da: 'Nederste stemme', en: 'Bottom voice' },
        ...soft,
        waveform: 'sine',
        cutoff: 1200,
        gain: 0.55,
        bars: 4,
        stepCount: 9,
        score: [
          '~ f4,ab4 _ _ _ _ _ _ _',
          'gb4,a4 _ _ _ _ _ _ _ _',
          'f4,ab4 _ _ _ _ _ _ _ _',
          'eb4,gb4 _ _ _ _ _ _ _ _'
        ],
        views: { scope: false, spectrum: false, pianoroll: true }
      }
    ]
  },
  {
    id: 'gymnopedie-1',
    title: { da: 'Gymnopédie nr. 1', en: 'Gymnopédie No. 1' },
    by: 'Erik Satie',
    about: {
      da: 'Takt 5 til 8 af Gymnopédie nr. 1 (1888), i 3/4, hvor melodien kommer ind. Bassen skifter mellem G og D på første slag, akkorderne Gmaj7 og Dmaj7 ligger på andet og tredje, og melodien svæver ovenover. Lent et douloureux: langsomt og smertefuldt.',
      en: 'Bars 5 to 8 of Gymnopédie No. 1 (1888), in 3/4, where the melody comes in. The bass moves between G and D on the first beat, the chords Gmaj7 and Dmaj7 sit on the second and third, and the melody floats above. Lent et douloureux: slow and painful.'
    },
    /* A quarter note at 69: one bar of three beats every 2.6 seconds */
    bpm: 69,
    beats: 3,
    oscillators: [
      {
        name: { da: 'Bas', en: 'Bass' },
        ...soft,
        waveform: 'sine',
        cutoff: 900,
        release: 2,
        gain: 0.8,
        bars: 4,
        stepCount: 3,
        score: ['g2 _ _', 'd2 _ _', 'g2 _ _', 'd2 _ _'],
        views: { scope: true, spectrum: false, pianoroll: false }
      },
      {
        name: { da: 'Akkorder', en: 'Chords' },
        ...soft,
        gain: 0.4,
        cutoff: 1400,
        bars: 4,
        stepCount: 3,
        score: ['~ b3,d4,f#4 _', '~ a3,c#4,f#4 _', '~ b3,d4,f#4 _', '~ a3,c#4,f#4 _'],
        views: { scope: false, spectrum: false, pianoroll: true }
      },
      {
        name: { da: 'Melodi', en: 'Melody' },
        ...soft,
        waveform: 'sine',
        attack: 0.04,
        sustain: 0.6,
        cutoff: 3000,
        gain: 0.65,
        bars: 4,
        stepCount: 3,
        score: ['~ f#5 a5', 'g5 f#5 c#5', 'b4 c#5 d5', 'a4 _ _'],
        views: { scope: false, spectrum: false, pianoroll: true }
      }
    ]
  },
  {
    id: 'neon-rain',
    title: { da: 'Neonregn', en: 'Neon Rain' },
    about: {
      da: 'Kold synthpop i 80er-stil på 130 BPM. En bas i 16.-dele hopper mellem oktaverne, et kort tema gentager sig med ekko i punkterede ottendedele, og en mørk pad pumper med stortrommen. LinnDrum med en hurtig rulle i stortrommen på sidste slag.',
      en: 'Cold 80s-style synthpop at 130 BPM. A bass in sixteenths jumps between octaves, a short theme repeats with an echo in dotted eighths, and a dark pad pumps with the kick. LinnDrum with a quick roll in the kick on the last beat.'
    },
    bpm: 130,
    beats: 4,
    drums: {
      bank: 'LinnDrum',
      stepCount: 16,
      rows: {
        bd: [0, 4, 8, 12, 13, 14, 15],
        sd: [4, 12],
        cp: [4, 12],
        hh: [0, 1, 3, 4, 5, 7, 8, 9, 11, 12, 13, 15],
        oh: [2, 6, 10, 14]
      }
    },
    oscillators: [
      {
        /* Short, plucked notes an octave apart, over D, D, B-flat and C */
        name: { da: 'Bas', en: 'Bass' },
        waveform: 'sawtooth',
        attack: 0.005,
        decay: 0.12,
        sustain: 0.2,
        release: 0.05,
        clip: 0.8,
        filter: 'lpf',
        cutoff: 900,
        resonance: 8,
        gain: 0.65,
        bars: 4,
        stepCount: 16,
        score: [
          'd2 d3 d2 d2 d3 d2 d2 d3 d2 d2 d3 d2 d3 d2 d2 d3',
          'd2 d3 d2 d2 d3 d2 d2 d3 d2 d2 d3 d2 d3 d2 d2 d3',
          'bb1 bb2 bb1 bb1 bb2 bb1 bb1 bb2 bb1 bb1 bb2 bb1 bb2 bb1 bb1 bb2',
          'c2 c3 c2 c2 c3 c2 c2 c3 c2 c2 c3 c2 c3 c2 c2 c3'
        ],
        views: { scope: true, spectrum: false, pianoroll: false }
      },
      {
        /* A few notes with room between them, which the echo fills */
        name: { da: 'Tema', en: 'Theme' },
        waveform: 'square',
        attack: 0.01,
        decay: 0.25,
        sustain: 0.3,
        release: 0.2,
        clip: 1,
        filter: 'lpf',
        cutoff: 2400,
        resonance: 2,
        gain: 0.4,
        effects: [{ kind: 'delay', on: true, amount: 0.45, time: '3/16', feedback: 0.45 }],
        bars: 4,
        stepCount: 16,
        score: [
          'a4 _ _ ~ c5 _ a4 ~ f4 _ _ ~ ~ ~ ~ ~',
          'a4 _ _ ~ c5 _ d5 ~ e5 _ _ ~ ~ ~ ~ ~',
          'f5 _ _ ~ d5 _ bb4 ~ a4 _ _ ~ ~ ~ ~ ~',
          'g4 _ _ ~ e4 _ g4 ~ c5 _ _ ~ ~ ~ ~ ~'
        ],
        views: { scope: false, spectrum: false, pianoroll: true }
      },
      {
        /* Slow chords under it all, pushed down by every kick */
        name: { da: 'Pad', en: 'Pad' },
        waveform: 'sawtooth',
        attack: 0.3,
        decay: 0.5,
        sustain: 0.8,
        release: 0.6,
        clip: 1,
        filter: 'lpf',
        cutoff: 700,
        resonance: 1,
        gain: 0.45,
        sidechain: true,
        effects: [{ kind: 'room', on: true, amount: 0.4, size: 6 }],
        bars: 4,
        stepCount: 4,
        score: ['d3,f3,a3 _ _ _', 'd3,f3,c4 _ _ _', 'bb2,d3,f3 _ _ _', 'c3,e3,g3 _ _ _'],
        views: { scope: false, spectrum: false, pianoroll: true }
      }
    ]
  },
  {
    /* Nothing to start from: one silent oscillator, no drums, 120 BPM in 4/4 */
    id: 'blank',
    title: { da: 'Tomt lærred', en: 'Blank canvas' },
    about: {
      da: 'Én oscillator uden toner, ingen trommer og ingen filterfunktioner. Spil tonerne ind på klaviaturet, og byg resten op selv.',
      en: 'One oscillator without notes, no drums and no filter functions. Play the notes in on the keyboard and build the rest yourself.'
    },
    bpm: 120,
    beats: 4,
    oscillators: [{ bars: 1, stepCount: 8, score: ['~'] }]
  }
];
