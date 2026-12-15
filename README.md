# Strudel-blokke

Byg lyd med blokke, og se [Strudel](https://strudel.cc)-koden skrive sig selv imens. Hver knap og skyder svarer til én linje kode. Når du ændrer noget, lyser den linje op, så du kan se, hvad du lige har gjort.

Siden er bygget som et lille studie. Øverst står transportbaren med **Spil**, tempo, taktart, sang og **Vis koden**. Til venstre står **sporene**: oscillatorerne, trommerne, filterfunktionerne og dine samples. Du klikker på et spor for at åbne det i midten, og **M** slår det fra uden at åbne det. Til højre står koden, som du kan skjule for at give sporet mere plads. På en mobil ligger sporene i en række, du kan swipe i, og koden kommer op fra bunden, når du beder om den.

Første blok er en **oscillator**. Med **Tilføj** under sporene får du op til fire, og de spiller samtidig, hver som sit eget mønster (`$: note(…)`). **Omdøb** giver den et navn, som også bliver mønstrets navn i koden: Bas bliver `bas: note(…)`. **M** slår én fra (`_$:` eller `_bas:`), og **Fjern** tager den væk. En oscillator har fire faner: **Noder**, **Lyd** (bølgeform, envelope, filter og styrke), **Effekter** og **Kanal** (sidechain, visninger og vokal). Over fanerne står en linje med, hvordan den lyder lige nu. Computertasterne spiller i det åbne spor, når fanen Noder er valgt.

Hver oscillator har:

- **Toner**: 1, 2 eller 4 takter á 4, 8 eller 16 trin, som du spiller ind på et klaviatur. Flere takter skrives `<[…] […]>`, akkorder `[c3,g3,e4]`, en tone holdt over tre trin `c3@3`, og en takt der gentager sig `[c2 c3]*4`, og et trin delt i flere toner, der deler dets tid, `[e3 g3]` (knapperne **Del** eller `Shift` + `2`–`4`). Tasterne `A`–`Æ` er de hvide tangenter, `W E T Y U O P` de sorte, `Z` og `X` skifter oktav. Tryk flere taster på én gang, eller hold `Shift`, for en akkord. `1`–`4` sætter længden, `Backspace` giver pause, og pilene flytter trin og takt.
- **Vokal**: en vokal pr. takt, a, e, i, o eller u (`.vowel("<a e i o>")`)
- **Bølgeform**: sinus, trekant, savtak eller firkant (`.s("sawtooth")`)
- **Envelope**: attack, decay, sustain og release (`.attack(0.01)` …)
- **Filter**: lavpas, højpas eller båndpas med frekvens og resonans (`.lpf(1200).lpq(6)`)
- **Gain** (`.gain(0.7)`)
- **Visning**: Strudels egen scope, spektrum og pianoroll for netop den oscillator (`._scope()`, `._spectrum()`, `._pianoroll()`). De bliver vist øverst på sporet. Ved siden af koden står en samlet scope og pianoroll for alle oscillatorer.

**Effekter**: hver oscillator har sit eget effektrack. Med **Tilføj effekt** vælger du ekko, rumklang, forvrængning eller crusher, hver højst én gang pr. oscillator. Hvert modul kan slås fra med **Bypass**, så det står uden for koden, men beholder sine indstillinger, og **Fjern** tager det væk. **Nulstil** fjerner dem alle.

- **Ekko**: `.delay(0.5).delaysync(3/16).delayfeedback(0.5)`. Tiden vælges som nodeværdi, 1/4, punkteret 1/8, 1/8 eller 1/16, og regnes om til cyklusser ud fra taktarten, så den følger tempoet: i 4/4 er en punkteret 1/8 `3/16`, i 3/4 `1/4`. Det står med `.delaysync()`, for `.delaytime()` er i sekunder.
- **Rumklang**: `.room(0.5).roomsize(4)`
- **Forvrængning**: `.distort(2).distortvol(0.3)`. Forvrængning gør lyden meget kraftigere, så styrken bagefter starter lavt.
- **Crusher**: `.crush(6).coarse(4)`, færre bits og færre samples.

Ekko og rumklang hører til kanalen (`orbit`) i Strudel, så alle lyde på samme kanal deler dem. En oscillator med ekko eller rumklang spiller derfor på sin egen kanal fra `.orbit(3)` og op. Pumper den også med stortrommen, trykker stortrommen den kanal ned, og pumper flere, står de alle i `.duckorbit("3:4")`. Modulernes rækkefølge er kun visning; Strudel kører effekterne i sin egen faste rækkefølge.

**Trommer** er en trommemaskine. Den starter med stortromme, lilletromme, hihat, åben hihat og klap, og under rækkerne kan du tilføje kant (`rim`), bækken (`cr`) og tre tammer (`ht`, `mt`, `lt`); krydset ved navnet fjerner en række igen. Hver får en række trin, 8, 12 eller 16 pr. takt, som du tænder og slukker; pilene flytter mellem trinene. Koden bliver ét mønster, `trommer: s("[bd ~]*4, [~ ~ sd ~]*2, [~ hh]*4")`, hvor en række, der gentager sig, skrives kort, og `.bank("RolandTR909")` vælger trommemaskinen: TR-909, TR-808, TR-707 eller LinnDrum. Lydene er de samme som på strudel.cc. **Fjern** tager trommerne væk, og **Tilføj trommer** sætter dem på igen.

**Sidechain**: slå **Pump med stortrommen** til på en oscillator, så dykker den, hver gang stortrommen slår. Oscillatoren spiller på sin egen kanal, `.orbit(2)`, og stortrommen bliver sit eget mønster, `stortromme: s("[bd ~]*4").bank("RolandTR909").duckorbit(2).duckdepth(0.8).duckattack(0.2)`, så kun den trykker kanalen ned. Dybden og hvor hurtigt lyden kommer op igen, sætter du på trommerne. Sangen **Start** har en bas, der pumper sådan.

**MIDI-keyboard**: med **Tilslut MIDI-keyboard** over klaviaturet spiller et USB-keyboard, fx et Arturia, på klaviaturet som computerens taster: tonen lander på det valgte trin, og taster holdt nede sammen bliver en akkord. Slå **Skriv tonerne ind** fra for kun at spille lyden. Det bruger browserens Web MIDI (`app/composables/useMidiInput.ts`), som Chrome, Edge og Firefox har; Safari og Mac-appen har det ikke.

**Optag og MIDI**: **Optag** ved siden af Spil optager det, der spiller, efter effekterne, fra Strudels master-udgang (`getSuperdoughAudioController().output.destinationGain`). En AudioWorklet kopierer lyden, og når du stopper, bliver den en 16-bit WAV, der hedder som sangen og tempoet, fx `Neonregn 130 BPM.wav` (`app/composables/useRecorder.ts`). Optagelsen stopper selv efter ti minutter. **Eksportér MIDI** under sporene skriver en Standard MIDI File, type 1, med tempo og taktart og ét spor pr. oscillator, navngivet som sporet. Trommerne ligger på kanal 10 med General MIDI-noder (stortromme 36, lilletromme 38, hihat 42, åben hihat 46, klap 39). Tonerne hentes ved at spørge sporets eget Strudel-mønster med `queryArc`, så mini-notationen er regnet med, og `.gain()` bliver anslagsstyrke (`app/utils/midi.ts`). Længden er løkken, det længste spor, eller 4, 8 eller 16 takter. I Ableton: træk .mid-filen ind på et MIDI-spor, eller læg lydfilen på et lydspor. I Mac-appen gemmes filerne i Overførsler.

**Sange** er færdige opsætninger, du kan starte fra. Den første er åbningen af Debussys *Clair de lune* (1905) i 9/8, med tre stemmer. Noderne er skrevet efter [Mutopia-udgaven](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=1778) af Fromont-udgaven fra 1905. Den anden er Saties *Gymnopédie nr. 1* (1888) i 3/4, med én oscillator til bas, én til akkorder og én til melodien, skrevet efter [Mutopia-udgaven](https://www.mutopiaproject.org/ftp/SatieE/gymnopedie_1/). Trinene kan nu også være 3, 6, 9 eller 12 pr. takt, til 3/4, 6/8, 9/8 og 12/8. **Neonregn** er kold synthpop i 80er-stil på 130 BPM: en bas i 16.-dele, der hopper mellem oktaverne, et kort tema med ekko i punkterede ottendedele, en mørk pad med rumklang, der pumper med stortrommen, og LinnDrum med en hurtig rulle i stortrommen på sidste slag. Den er skrevet til siden. **Tomt lærred** starter forfra med én oscillator uden toner, uden trommer og uden filterfunktioner, på 120 BPM i 4/4.

**Filterfunktion** er en blok, der laver dit eget filter med `register()`, så alle oscillatorer kan genbruge det. Det er et filter med sin egen envelope, der åbner på hver tone og lukker igen, ligesom den kvækkende acid-bas. Koden bliver `register('acid', (x, pat) => pat.lpf(200).lpenv(x * 8).lpa(0.01).lpd(0.15).lps(0.2).lpq(8))`, og en oscillator, der slår den til under **Filter**, kalder den med `.acid(0.5)` i stedet for sit eget filter. x går fra 0 til 1 og bestemmer, hvor meget filteret åbner. Du kan tilføje så mange filterfunktioner, du vil, op til otte. Hver får sit eget navn (`acid`, `acid2` …) og sine egne indstillinger, og hver oscillator vælger under **Filter**, om den bruger sit eget filter eller en af funktionerne. Du kan vælge lavpas, højpas eller båndpas og omdøbe en funktion, men ikke til et navn, Strudel eller en anden funktion allerede bruger. Idéen er den samme som `acidenv` i [Switch Angels scripts](https://github.com/switchangel/strudel-scripts). Den er bare skrevet med Strudels egne funktioner, så koden spiller på strudel.cc uden ekstra scripts.

**Samples** er dine egne lydfiler, fx en kick, en stemme eller en akkord. Vælg dem med **Tilføj samples**, eller træk dem ind på blokken (wav, mp3, ogg eller flac, op til 16 filer på højst 20 MB hver). Filerne bliver i din browser i IndexedDB og gemmes til næste gang. De bliver ikke sendt nogen steder hen. Hver sample får et navn efter filen, som du kan ændre, og en grundtone, den tone den lyder i, som den er. En oscillator vælger en sample under **Bølgeform** og spiller den med `s("navn")` i stedet for bølgeformen, højere eller lavere fra grundtonen. Envelope, filter og gain virker som på en bølgeform. Fordi filerne kun findes i din browser, skriver koden en kommentar øverst om, at de skal hentes ind under *sounds* på strudel.cc.

**Symboler** (`/symboler`) er et snydeark til mini-notationen. Det forklarer mellemrum, `~`, `[ ]`, `.`, `*`, `/`, `!`, `@`, `_`, `..`, `,`, `< >`, `{ }`, `%`, `( , )`, `?`, `|` og `:`, og tegnene uden om dem: `"…"`, kæden med punktum, `$:`, `//` og `register`. Hvert symbol har et eksempel, du kan afspille eller åbne i strudel.cc.

**Rytmeboks** (`/rytmeboks`) er en trommemaskine bygget som en 808, med tolv lyde, en instrumentvælger og 16 trinknapper. Hver tromme har sin LEVEL-knap og, hvor maskinen har dem, TONE, DECAY, SNAPPY og TUNING. Samplerne er optaget med knapperne i fem stillinger (0, 10, 25, 50 og 75), og knappen vælger den nærmeste med `.n()`. Skiftet over tammerne bytter til conga, claves og maracas. Rytmen har to variationer, A og B, og en fill-in, der tager hver 2., 4., 8. eller 16. takt, skrevet som `"<[…]!3 […]>"`. ACCENT bliver `.velocity()` på alle trommer, og shuffle bliver `.swingBy()`; begge står i `all(x => x…)`. Hver tromme er sit eget mønster: `bd: s("bd ~ ~ ~ bd ~ ~ ~").bank("RolandTR808").n(12).gain(0.8)`. Rytmeboksen er et frit hobbyprojekt og har intet med Roland at gøre.

**Mellemrum** starter og stopper. **Tempo** sættes i BPM for det hele, 40–240. Ved siden af vælger du, hvor mange slag en takt har (2, 3 eller 4), og koden starter med `setcpm(120/4)`, som i Strudels workshop. En vals i 3/4 på 69 slag i minuttet bliver `setcpm(69/3)`.

**Sprog**: Hele siden findes på dansk (`/`, `/rytmeboks`, `/symboler`) og engelsk (`/en`, `/en/rytmeboks`, `/en/symboler`), med hreflang mellem dem. Teksten står på begge sprog, hvor den bruges, som `t('Afspil', 'Play')` (`app/composables/useLang.ts`). Indlejringen `/embed/rytmeboks` viser engelsk med `?lang=en`.

**Fejl og forslag**: Footeren linker til GitHubs formularer, [Meld en fejl](https://github.com/allanasp/strudel-blokke/issues/new?template=fejl.yml) og [Foreslå en funktion](https://github.com/allanasp/strudel-blokke/issues/new?template=forslag.yml).

**Statistik**: Besøg tælles med Matomo uden cookies, og Do Not Track respekteres (`app/plugins/matomo.client.ts`). Det er samme Matomo-site som allanasp.dk (site 3), så sidetitlen starter med domænet. Indlejringen tælles ikke, for allanasp.dk tæller siden, den står på.

Koden på skærmen er præcis den, der spiller. Kopier den til strudel.cc, så lyder den ens.

Bygget med Nuxt 4 og [`@strudel/web`](https://www.npmjs.com/package/@strudel/web). Siden genereres statisk.

```bash
npm install
npm run dev
```

## Mac-app

Siden findes også som app til Mac, bygget med [Tauri](https://tauri.app). Appen er den samme statiske side i et vindue, så den spiller og skriver koden præcis som på strudel.allanasp.dk. Links til strudel.cc, GitHub og andre sider åbner i din browser (`app/plugins/tauri.client.ts`), og Matomo tæller ikke i appen, for den tæller kun på strudel.allanasp.dk.

Trommerne og Strudels lyde hentes fra nettet som på siden, så appen skal have net for at spille trommer. Dine egne samples ligger i appen og virker uden net.

Det kræver Rust (`brew install rust` eller [rustup](https://rustup.rs)) og Xcodes kommandolinjeværktøjer.

```bash
npm run app:dev     # appen med Nuxt dev-serveren bag
npm run app:build   # bygger Strudel-blokke.app i src-tauri/target/release/bundle/macos
npm run app:dmg     # en .dmg til at dele appen
```

`.dmg`'en sætter sit vindue op via Finder, så Terminal skal have lov til at styre Finder (Systemindstillinger, Anonymitet og sikkerhed, Automatisering).

Appen er ikke signeret. Første gang skal du højreklikke på den og vælge Åbn. Skal andre kunne installere den uden advarsel, skal den signeres og notariseres med en Apple Developer-konto.

## Licens

Koden i dette repo er MIT-licenseret, se [LICENSE](LICENSE). Den bygger på Strudel, som er AGPL-3.0, så den færdige side, hvor Strudel er bundlet med, er også underlagt AGPL-3.0. Kildekoden ligger her.
