# Arkitektur

HistaminKoll är en statisk React-applikation byggd med Vite och TypeScript.
Ingen data skickas till en backend i denna grundversion.

## Ansvarsfördelning

- `src/components/` innehåller återanvändbara layout-, informations- och
  analyskomponenter för det manuella flödet.
- `src/features/analyzer/` innehåller analysflödets React-fria domänlogik och dess
  parsning, matchning och totalbedömning.
- `src/features/ocr/` innehåller filvalidering, bildförbehandling, typad
  dokumentlayout, ingrediensregionsdetektion, näringsavvisning, beskärning och
  lazy-loadad lokal OCR med Tesseract.js.
- `src/data/` innehåller en minimerad publik projektion av genererad SIGHI-data
  samt ett typat importlager. Ett runtimefilter kontrollerar källmetadata,
  postantal och medicinskt relevanta fält innan standardindexet får användas.
- `src/lib/` innehåller generell applikationslogik och konstanter.
- `src/types/` innehåller delade TypeScript-typer.
- `src/styles/` innehåller designtokens och globala stilar.
- `tests/unit/` körs med Vitest och React Testing Library.
- `tests/e2e/` körs med Playwright mot Vites utvecklingsserver.

## Domänspråk

SIGHI-värdet modelleras som ett histaminkompatibilitetsindex. Det ska inte
presenteras som ett mått på faktisk histaminkoncentration. Visuella statusfärger
kompletteras alltid med index, textetikett och en tillgänglig etikett.

## Datapipeline

`scripts/extract-sighi-data.py` använder linjer och cellkoordinater i den lokala
SIGHI-PDF:en. Fullständigt resultat och granskningsdata skrivs till
`data/generated/`. `src/data/sighi.sv.json` får endast den validerade publika
projektion som analysmotorn behöver. Alla källrader bokförs som datapost, kategori,
tomrad eller uttrycklig granskningsrad. Valideringen är oberoende och kontrollerar
åter mot PDF-strukturen och den publika projektionen.

## Analysmotor

Analysmotorn i `src/features/analyzer/` är ren TypeScript och importerar inte
React. Flödet är uppdelat i formatnormalisering, parentesmedveten parsning,
deterministisk indexmatchning och separat totalbedömning. Okända och möjliga
träffar behålls i resultatet. Spårsektioner analyseras separat och påverkar inte
huvudingrediensernas totalindex.

Matchningsprioriteten är explicit namn, explicit alias, E-nummer, konservativ
härledning, sammansatt härledning, frasmatchning och slutligen försiktig kandidat
eller unknown. Explicita SIGHI-poster skrivs aldrig över av härledning.
`deriveBaseIngredient.ts` kan för ett begränsat antal tydliga svenska
produktformer identifiera exakta basposter. Flera föräldrar kombineras med högsta
bekräftade numeriska rating och ärvda källflaggor; de medelvärdesberäknas aldrig.
Saknad eller tvetydig data blir aldrig rating 0.

Det manuella gränssnittet i `src/components/analyzer/` ansvarar enbart för
inmatning, interaktion och presentation. Analys startas uttryckligen av användaren;
redigering efter analys markeras som inaktuell tills en ny analys begärs.

## Lokal OCR och integritet

Tesseract-API:t importeras dynamiskt när en vald bild ska undersökas. Första passet
kör svensk dokument-OCR med layoutdata. En ingrediensrubrik, radpositioner,
kolumnöverlapp, stopprubriker och kontextuell näringsdetektion avgränsar ett
föreslaget område. Saknas en tillförlitlig rubrik får användaren markera området
manuellt; hela OCR-resultatet används aldrig som reservtext.

Det bekräftade området skalas upp och läses en andra gång som ett tätt textblock.
En färgvariant jämförs vid låg säkerhet med varsamt kontrastnormaliserad och skärpt
gråskala. Rubriker, näringstabeller, streckkoder och fristående förpackningsnummer
städas bort konservativt. E-nummer, procent, parenteser och svenska tecken bevaras.
`RawOcrText` och `IngredientText` är skilda TypeScript-typer; skanningskomponenten
kan bara lämna granskad `IngredientText` till analysen.

Worker, WebAssembly-kärna och svensk språkmodell byggs som statiska resurser under
`/ocr-assets/` och hämtas från samma origin. En worker återanvänds under sidbesöket
och avslutas vid `pagehide`. `cacheMethod: "none"` förhindrar Tesseracts
IndexedDB-cache. Bilden hålls i arbetsminne via `File`, `Blob`, canvas och en
tillfällig objekt-URL som återkallas när bilden byts eller komponenten avmonteras.
Ingredienstext analyseras först efter användarens granskning och uttryckliga klick.

Applikationen använder inga beständiga webbläsarlager eller analytics-verktyg.
Netlifys innehållssäkerhetspolicy begränsar anslutningar till samma origin. Se
`docs/PRIVACY.md` för den fullständiga integritetsgranskningen.
