# Strudel-blokke

Byg lyd med blokke, og se [Strudel](https://strudel.cc)-koden skrive sig selv imens. Hver knap og skyder svarer til én linje kode. Når du ændrer noget, lyser den linje op, så du kan se, hvad du lige har gjort.

Første blok er en **oscillator** med:

- **Bølgeform**: sinus, trekant, savtak eller firkant (`.s("sawtooth")`)
- **Envelope**: attack, decay, sustain og release (`.attack(0.01)` …)
- **Filter**: lavpas, højpas eller båndpas med frekvens og resonans (`.lpf(1200).lpq(6)`)
- **Gain** (`.gain(0.7)`)

Koden på skærmen er præcis den, der spiller. Kopier den til strudel.cc, så lyder den ens.

Bygget med Nuxt 4 og [`@strudel/web`](https://www.npmjs.com/package/@strudel/web). Siden genereres statisk.

```bash
npm install
npm run dev
```

## Licens

Koden i dette repo er MIT-licenseret, se [LICENSE](LICENSE). Den bygger på Strudel, som er AGPL-3.0, så den færdige side, hvor Strudel er bundlet med, er også underlagt AGPL-3.0. Kildekoden ligger her.
