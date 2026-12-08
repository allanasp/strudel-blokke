/* Songs to start from: a whole rack, tempo and oscillators, set up in one go.

   A song is written bar by bar, one string per bar with one word per step:
   a note (db5), a chord (f5,ab5), a split step (db5|f5), a rest (~) or a hold (_). */
import { MAX_BARS, MAX_STEPS, REST, type BarCount, type StepCount } from './notes';
import { newOscillator, type OscillatorSettings } from './oscillator';

export interface Preset {
  id: string;
  title: string;
  by?: string;
  /* A line about where it comes from and what to listen for */
  about: string;
  bpm: number;
  /* Beats in a bar, which the tempo counts: 3 in 3/4 and in 9/8 */
  beats: number;
  /* A plain beat on the drum machine under it */
  drums?: boolean;
  oscillators: (Partial<Omit<OscillatorSettings, 'id' | 'grid'>> & {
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

export function oscillatorsOf(preset: Preset, firstId: number): OscillatorSettings[] {
  return preset.oscillators.map(({ score, ...settings }, i) => {
    const base = newOscillator(firstId + i, i);
    const grid = Array.from({ length: MAX_BARS }, (_, b) => bar(score[b] ?? score[b % score.length]!));
    return { ...base, ...settings, grid, views: { ...base.views, ...settings.views } };
  });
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
    title: 'Start',
    about:
      'Et lille riff på savtak, en bas der pumper med stortrommen (sidechain), og et trommebeat. Herfra bygger du selv.',
    bpm: 120,
    beats: 4,
    drums: true,
    oscillators: [
      {
        name: 'Riff',
        bars: 1,
        stepCount: 8,
        score: ['c3 _ d#3 g3 a#2 _ _ ~']
      },
      {
        /* Long notes, so the pumping is heard: the kick pushes them down on every beat */
        name: 'Bas',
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
    title: 'Clair de lune',
    by: 'Claude Debussy',
    about:
      'De første fire takter af Clair de lune fra Suite bergamasque (1905), i 9/8 og Des-dur. Tre stemmer: tersene øverst, en stemme i midten og tersene nedenunder. I takt 3 deler to toner et slag: [db5 f5].',
    /* Andante très expressif: three dotted quarters at 39, a bar of 9/8 in about 4.6 seconds */
    bpm: 39,
    beats: 3,
    oscillators: [
      {
        name: 'Øverste stemme',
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
        name: 'Mellemstemme',
        ...soft,
        gain: 0.45,
        bars: 4,
        stepCount: 9,
        score: ['~ ~ ~ ~ ~ ~ ~ ~ ~', '~ ~ ~ ~ ~ ~ ~ ~ ~', '~ ~ ~ bb4 _ _ _ _ _', '~ ~ ~ ~ ~ ~ ~ ~ ~'],
        views: { scope: false, spectrum: false, pianoroll: true }
      },
      {
        name: 'Nederste stemme',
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
    title: 'Gymnopédie nr. 1',
    by: 'Erik Satie',
    about:
      'Takt 5 til 8 af Gymnopédie nr. 1 (1888), i 3/4, hvor melodien kommer ind. Bassen skifter mellem G og D på første slag, akkorderne Gmaj7 og Dmaj7 ligger på andet og tredje, og melodien svæver ovenover. Lent et douloureux: langsomt og smertefuldt.',
    /* A quarter note at 69: one bar of three beats every 2.6 seconds */
    bpm: 69,
    beats: 3,
    oscillators: [
      {
        name: 'Bas',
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
        name: 'Akkorder',
        ...soft,
        gain: 0.4,
        cutoff: 1400,
        bars: 4,
        stepCount: 3,
        score: ['~ b3,d4,f#4 _', '~ a3,c#4,f#4 _', '~ b3,d4,f#4 _', '~ a3,c#4,f#4 _'],
        views: { scope: false, spectrum: false, pianoroll: true }
      },
      {
        name: 'Melodi',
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
  }
];
