# Arkitektur

HistaminKoll är en statisk React-applikation byggd med Vite och TypeScript.
Ingen data skickas till en backend i denna grundversion.

## Ansvarsfördelning

- `src/components/` innehåller återanvändbara layout-, informations- och
  analyskomponenter för det manuella flödet.
- `src/features/analyzer/` innehåller analysflödets React-fria domänlogik och dess
  parsning, matchning och totalbedömning.
- `src/features/ocr/` innehåller filvalidering, minnessnål bildförbehandling och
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

Det manuella gränssnittet i `src/components/analyzer/` ansvarar enbart för
inmatning, interaktion och presentation. Analys startas uttryckligen av användaren;
redigering efter analys markeras som inaktuell tills en ny analys begärs.

## Lokal OCR och integritet

Tesseract-API:t importeras dynamiskt först när användaren väljer att läsa en bild.
Worker, WebAssembly-kärna och svensk språkmodell byggs som statiska resurser under
`/ocr-assets/` och hämtas från samma origin. `cacheMethod: "none"` förhindrar
Tesseracts IndexedDB-cache. Bilden hålls i arbetsminne via `File`, `Blob`, canvas och
en tillfällig objekt-URL som återkallas när bilden byts eller komponenten avmonteras.
OCR-text analyseras inte förrän användaren har granskat den och tryckt på
analysknappen.

Applikationen använder inga beständiga webbläsarlager eller analytics-verktyg.
Netlifys innehållssäkerhetspolicy begränsar anslutningar till samma origin. Se
`docs/PRIVACY.md` för den fullständiga integritetsgranskningen.
