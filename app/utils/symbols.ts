/* The cheat sheet: every symbol of Strudel's mini-notation, and the few signs used around it
   in the code, each with a short example that plays. The drum examples use the 808 bank,
   which the page loads; the rest use Strudel's own synths, so every line works as it is
   when pasted into strudel.cc. */
import type { Bilingual } from '~/composables/useLang';

export interface SymbolEntry {
  /* The symbol as it is written */
  sign: string;
  name: Bilingual;
  how: Bilingual;
  code: string;
}

export interface SymbolGroup {
  id: string;
  title: Bilingual;
  intro?: Bilingual;
  entries: SymbolEntry[];
}

const B = '.bank("RolandTR808")';

export const symbolGroups: SymbolGroup[] = [
  {
    id: 'tid',
    title: { da: 'Trin og tid', en: 'Steps and time' },
    intro: {
      da: 'Alt mellem "…" deles ud over én cycle, som er to sekunder, medmindre tempoet er ændret.',
      en: 'Everything between "…" is spread over one cycle, which is two seconds unless the tempo is changed.'
    },
    entries: [
      {
        sign: '␣',
        name: { da: 'Mellemrum', en: 'Space' },
        how: {
          da: 'Skiller trinene ad. Cyclen deles ligeligt mellem dem, så fire ord giver fire lige lange trin.',
          en: 'Separates the steps. The cycle is shared equally between them, so four words make four equal steps.'
        },
        code: `s("bd hh sd hh")${B}`
      },
      {
        sign: '~',
        name: { da: 'Pause', en: 'Rest' },
        how: {
          da: 'Et trin uden lyd. En bindestreg, -, betyder det samme.',
          en: 'A step without sound. A hyphen, -, means the same.'
        },
        code: `s("bd ~ sd ~")${B}`
      },
      {
        sign: '[ ]',
        name: { da: 'Underinddeling', en: 'Subdivision' },
        how: {
          da: 'Det, der står i klammerne, deler ét trin mellem sig.',
          en: 'What is inside the brackets shares one step between them.'
        },
        code: `s("bd [hh hh] sd [hh hh hh]")${B}`
      },
      {
        sign: '.',
        name: { da: 'Punktum', en: 'Dot' },
        how: {
          da: 'Deler i grupper uden klammer: "bd hh . sd hh hh" er det samme som "[bd hh] [sd hh hh]".',
          en: 'Groups without brackets: "bd hh . sd hh hh" is the same as "[bd hh] [sd hh hh]".'
        },
        code: `s("bd hh . sd hh hh")${B}`
      },
      {
        sign: '*',
        name: { da: 'Gange', en: 'Multiply' },
        how: {
          da: 'Spiller trinet flere gange inden for samme plads, så det bliver hurtigere.',
          en: 'Plays the step several times in the same space, so it gets faster.'
        },
        code: `s("bd hh*4 sd hh*2")${B}`
      },
      {
        sign: '/',
        name: { da: 'Divider', en: 'Divide' },
        how: {
          da: 'Strækker trinet over flere cycles, så det bliver langsommere. Her tager de fire toner to cycles.',
          en: 'Stretches the step over several cycles, so it gets slower. Here the four notes take two cycles.'
        },
        code: 'note("[c3 e3 g3 b3]/2").s("triangle")'
      }
    ]
  },
  {
    id: 'laengde',
    title: { da: 'Gentag og forlæng', en: 'Repeat and lengthen' },
    entries: [
      {
        sign: '!',
        name: { da: 'Gentag', en: 'Replicate' },
        how: {
          da: 'Gentager trinet som nye trin, uden at gøre det hurtigere. "bd!3 sd" er "bd bd bd sd".',
          en: 'Repeats the step as new steps, without making it faster. "bd!3 sd" is "bd bd bd sd".'
        },
        code: `s("bd!3 sd")${B}`
      },
      {
        sign: '@',
        name: { da: 'Vægt', en: 'Weight' },
        how: {
          da: 'Gør trinet længere end de andre. c3@3 fylder tre gange så meget som e3.',
          en: 'Makes the step longer than the others. c3@3 takes three times the space of e3.'
        },
        code: 'note("c3@3 e3").s("sawtooth").lpf(900)'
      },
      {
        sign: '_',
        name: { da: 'Hold', en: 'Hold' },
        how: {
          da: 'Holder tonen før den et trin mere. "c3 _ _ e3" lyder som "c3@3 e3".',
          en: 'Holds the note before it one step longer. "c3 _ _ e3" sounds like "c3@3 e3".'
        },
        code: 'note("c3 _ _ e3").s("sawtooth").lpf(900)'
      },
      {
        sign: '..',
        name: { da: 'Område', en: 'Range' },
        how: {
          da: 'Alle tal fra det første til det sidste. "0 .. 7" er "0 1 2 3 4 5 6 7".',
          en: 'Every number from the first to the last. "0 .. 7" is "0 1 2 3 4 5 6 7".'
        },
        code: 'n("0 .. 7").scale("C:minor").s("triangle")'
      }
    ]
  },
  {
    id: 'samtidig',
    title: { da: 'Samtidig og på skift', en: 'Together and in turn' },
    entries: [
      {
        sign: ',',
        name: { da: 'Komma', en: 'Comma' },
        how: {
          da: 'Spiller flere rækker på én gang. Med toner bliver det en akkord, fx [c3,e3,g3].',
          en: 'Plays several rows at once. With notes it makes a chord, like [c3,e3,g3].'
        },
        code: `s("[bd*2, hh*8, ~ sd]")${B}`
      },
      {
        sign: '< >',
        name: { da: 'Skift', en: 'Alternate' },
        how: {
          da: 'Tager ét af ordene for hver cycle, på skift. Her veksler andet slag mellem sd og cp.',
          en: 'Takes one of the words each cycle, in turn. Here the second beat alternates between sd and cp.'
        },
        code: `s("bd <sd cp> bd <hh oh>")${B}`
      },
      {
        sign: '{ }',
        name: { da: 'Polymeter', en: 'Polymeter' },
        how: {
          da: 'Rækkerne går i samme tempo som den første, selvom de er forskellig lange, så de glider ud og ind af takt.',
          en: 'The rows step at the tempo of the first, though their lengths differ, so they drift in and out of time.'
        },
        code: `s("{bd sd hh, cp oh}")${B}`
      },
      {
        sign: '%',
        name: { da: 'Trin pr. cycle', en: 'Steps per cycle' },
        how: {
          da: 'Bestemmer, hvor mange trin { } spiller pr. cycle. Tre lyde over fire trin flytter sig hver gang.',
          en: 'Sets how many steps { } plays per cycle. Three sounds over four steps shift every time.'
        },
        code: `s("{bd sd hh}%4")${B}`
      },
      {
        sign: '( , )',
        name: { da: 'Euklidisk rytme', en: 'Euclidean rhythm' },
        how: {
          da: 'Fordeler slag så jævnt som muligt: bd(3,8) er tre slag på otte trin. Et tredje tal forskyder dem.',
          en: 'Spreads hits as evenly as possible: bd(3,8) is three hits over eight steps. A third number shifts them.'
        },
        code: `s("bd(3,8), hh*8, ~ cp")${B}`
      }
    ]
  },
  {
    id: 'tilfaeldigt',
    title: { da: 'Tilfældigt', en: 'Random' },
    entries: [
      {
        sign: '?',
        name: { da: 'Måske', en: 'Maybe' },
        how: {
          da: 'Springer trinet over halvdelen af gangene. ?0.2 springer kun over hver femte gang.',
          en: 'Skips the step half of the time. ?0.2 only skips it one time in five.'
        },
        code: `s("bd*2, hh*8?")${B}`
      },
      {
        sign: '|',
        name: { da: 'Enten eller', en: 'Either or' },
        how: {
          da: 'Vælger tilfældigt én af mulighederne for hver cycle.',
          en: 'Picks one of the options at random each cycle.'
        },
        code: `s("bd*2 [sd|cp|oh]")${B}`
      }
    ]
  },
  {
    id: 'lyde',
    title: { da: 'Lyde', en: 'Sounds' },
    entries: [
      {
        sign: ':',
        name: { da: 'Kolon', en: 'Colon' },
        how: {
          da: 'Vælger en anden optagelse af samme lyd. bd:3 er den fjerde stortromme, for der tælles fra 0.',
          en: 'Picks another recording of the same sound. bd:3 is the fourth kick, since counting starts at 0.'
        },
        code: `s("bd:0 bd:3 sd:1 sd:4")${B}`
      }
    ]
  },
  {
    id: 'koden',
    title: { da: 'Uden for anførselstegnene', en: 'Outside the quotes' },
    intro: {
      da: 'Resten af koden er JavaScript. Disse tegn går igen overalt.',
      en: 'The rest of the code is JavaScript. These signs come up everywhere.'
    },
    entries: [
      {
        sign: '" "',
        name: { da: 'Mini-notation', en: 'Mini-notation' },
        how: {
          da: 'Dobbelte anførselstegn og `backticks` læses som mini-notation. Enkelte, \'…\', er bare tekst.',
          en: 'Double quotes and `backticks` are read as mini-notation. Single ones, \'…\', are plain text.'
        },
        code: 'note("c3 e3 g3").s(\'sawtooth\').lpf(900)'
      },
      {
        sign: '.f()',
        name: { da: 'Punktum mellem funktioner', en: 'Dot between functions' },
        how: {
          da: 'Hver funktion ændrer mønsteret før den. De kan stå på hver sin linje.',
          en: 'Each function changes the pattern before it. They can go on lines of their own.'
        },
        code: `s("bd*4")${B}\n  .gain(0.9)\n  .room(0.3)`
      },
      {
        sign: '$:',
        name: { da: 'Flere mønstre', en: 'Several patterns' },
        how: {
          da: 'Hver linje, der starter med $:, spiller for sig, på samme tid som de andre.',
          en: 'Every line that starts with $: plays on its own, at the same time as the others.'
        },
        code: `$: s("bd*4, ~ cp")${B}\n$: note("<c2 eb2 f2 g2>*4").s("sawtooth").lpf(600)`
      },
      {
        sign: '//',
        name: { da: 'Kommentar', en: 'Comment' },
        how: {
          da: 'Resten af linjen bliver ikke spillet. Godt til noter og til at slå en linje fra.',
          en: 'The rest of the line is not played. Good for notes and for switching a line off.'
        },
        code: `s("bd*4")${B} // 4/4\n// s("hh*8")${B}`
      },
      {
        sign: 'register',
        name: { da: 'Din egen funktion', en: 'Your own function' },
        how: {
          da: 'Giver en kæde af funktioner et navn, så du kan genbruge den. x er det tal, du giver den, og pat er mønsteret.',
          en: 'Gives a chain of functions a name, so you can reuse it. x is the number you give it, and pat is the pattern.'
        },
        code: `register('acid', (x, pat) => pat.lpf(200)\n  .lpenv(x * 8).lpd(0.15).lps(0.2).lpq(8))\n\nnote("c2 c3 c2 eb3").s("sawtooth").acid("<0.2 0.9>")`
      }
    ]
  }
];
