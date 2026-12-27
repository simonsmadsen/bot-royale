# Bot Royale

Et battle royale, hvor I hver laver jeres egen AI-bot, slipper den ned på banen og ser, hvem der står tilbage. Alt kører i browseren over jeres eget WiFi. Grafikken er Three.js, lavet med kode.

## Start

```bash
npm install
```

```bash
npm run host
```

Den, der er vært, kører de to kommandoer. Terminalen viser den adresse, de andre åbner i deres browser. De andre behøver ikke installere noget for at være med.

## Spil

1. Én laver en server, og de andre går ind på den.
2. Vælg din bot fra mappen `bots`, eller træk din `.js`-fil ind i vinduet.
3. Værten vælger bane og hvor mange runder en bot skal vinde (1 til 10), og trykker på **J** eller **Start kampen**.
4. Alle lander i udkanten af banen med lige langt imellem sig. Pladserne bliver fordelt tilfældigt i hver runde, og våbnene ligger nye steder. Kameraet følger din egen bot fra start.
5. Stormen lukker sig sammen. Den sidste, der står, vinder runden. Næste runde starter af sig selv, til en bot har vundet nok runder. Du får 1 point for hver bot, du overlever, og 2 for hvert drab.

**Baner:** Arena er rund og 84 meter bred. Fight cage er ottekantet, 96 meter bred og lukket med hegn og låg.

**Se med:** Alle på serveren kan se kampen, også uden bot, og også hvis de først kommer, når den er i gang. Klik på en bot, eller brug **←** og **→** for at skifte mellem dem. Der er plads til 16 bots og 32 personer.

**Scoreboard og replay:** Hold **Tab** nede for at se scoreboardet. Når runden er slut, bliver det sidste drab vist igen i slowmotion.

**Styr selv:** Slår værten "Tillad at styre sin bot selv med E" til før kampen, kan du trykke **E** for at overtage din bot og **E** igen for at give den tilbage til dens AI. Du har samme HP, skade og fart som før. Du kan dog se hele banen, og det kan en bot ikke.

## Lav en bot

Læs [BOTS.md](BOTS.md) for alt, en bot kan, og [AGENTS.md](AGENTS.md) for reglerne. Vil du have din bot med i repoet, så send en pull request med din egen mappe, `bots/<dit-github-navn>/`.

## Kommandoer

| Kommando | Hvad den gør |
| --- | --- |
| `npm run host` | Bygger spillet og åbner det for WiFi'et |
| `npm run dev` | Det samme, mens man ændrer på selve spillet |
| `npm run scan bots/<navn>` | Tjekker, om dine bots følger reglerne. Spiller ingen kamp |

## Hvor tingene er

| Sted | Indhold |
| --- | --- |
| `bots/` | En mappe til hver spiller |
| `src/rules.js` | HP, våben, bevægelse, evner og storm |
| `src/sim/` | Kampen. Kører kun på serveren |
| `src/brain/` | Sandkassen, som botterne kører i |
| `src/render/` | Alt, man ser |
| `src/net/`, `server/` | Spil over WiFi, bygget på LAN FPS |

## På spilsiden

Spillet kan også bygges til en hjemmeside uden server. Så kører kampen i browseren hos den, der laver serveren (`src/net/hosting.js`), og botterne i `bots/` bliver pakket med, når siden bliver bygget.

## Er det sikkert?

Værtens computer afgør alt i kampen, så alle skal kunne stole på værten. En bot kører i en lukket sandkasse på værtens computer og kan ikke læse filer eller bruge nettet.
