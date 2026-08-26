# HistaminKoll

HistaminKoll är en svensk, statisk webbapplikation som jämför ingredienslistor
med ett SIGHI-baserat histaminkompatibilitetsindex. Ingredienser kan skrivas in
manuellt eller läsas från en bild med lokal OCR. Appen körs helt i webbläsaren och
behöver ingen backend, databas eller användarinloggning.

## Huvudfunktioner

- Manuell analys av svenska ingredienslistor med stöd för bland annat
  skiljetecken, parenteser, procenttal och E-nummer.
- Konservativ och deterministisk matchning mot ett validerat SIGHI-dataset.
- Explicit SIGHI-matchning har alltid företräde; tydliga olistade produktformer
  kan ärva högsta basingrediensrating utan att unknown någonsin blir index 0.
- Tydligt totalindex baserat på högsta bekräftade numeriska indexvärde, aldrig
  medelvärde.
- Separat presentation av okända och möjliga träffar, processvarningar och
  spårinformation.
- Visning av index, risketikett, kategori, källsida, anmärkningar och symbolerna
  H!, H, A, L och B.
- Tvåstegs lokal svensk OCR som avgränsar ingrediensregionen, avvisar näringsdata
  och erbjuder manuell beskärning före redigerbar text och analys.
- Mobilanpassat och tangentbordsanvändbart gränssnitt med färgoberoende
  resultatetiketter.

## Teknikstack

- React och TypeScript
- Vite
- vanlig CSS med designtokens
- Tesseract.js med svensk språkmodell
- Vitest och React Testing Library
- Playwright
- Python och pdfplumber för den reproducerbara datapipelinen
- Netlify för statisk publicering

## Installation

Projektet kräver Node.js `>=22.12.0 <23`; `.nvmrc` väljer Node 22.

```sh
nvm use
npm ci
```

Installera Playwrights Chromium en gång om E2E-tester ska köras:

```sh
npx playwright install chromium
```

Python 3.11 eller senare behövs endast för extraktion och fullständig validering
av SIGHI-data:

```sh
python -m pip install -r requirements-data.txt
```

## Lokal utveckling

Starta Vites utvecklingsserver:

```sh
npm run dev
```

Vite skriver den lokala adressen i terminalen. Analysen startar aldrig automatiskt
när användaren skriver eller efter OCR; användaren måste alltid begära analysen.

## Tester och kvalitetskontroller

Kör projektets ordinarie kontroller:

```sh
npm run typecheck
npm run lint
npm run test:run
```

Vitest i bevakningsläge startas med `npm run test`.

E2E-paketet kör produktionsbygget i Chromium vid flera skärmbredder och innehåller
en riktig kontroll av lokal worker, WASM och svensk OCR-data:

```sh
npm run test:e2e
```

## Produktionsbuild

```sh
npm run build
```

Buildscriptet kör TypeScript, Vite och `scripts/audit-dist.mjs`. Auditen stoppar
bygget om förbjudet eller onödigt material, exempelvis käll-PDF, intern auditdata,
lokala sökvägar eller hemligheter, hamnar i `dist/`.

Granska den färdiga builden lokalt med:

```sh
npm run preview
```

## Netlify

`netlify.toml` anger den versionshanterade produktionskonfigurationen:

- Node-version: `22`
- build command: `npm run build`
- publish directory: `dist`
- SPA-fallback till `index.html`
- cache för hashade Vite-assets
- säkerhetsrubriker och stöd för lokal OCR-worker/WASM

Applikationen använder inga Netlify Functions och kräver inga runtime-hemligheter
eller API-nycklar.

## OCR och integritet

Tesseract.js importeras när en vald bild undersöks. Första passet använder lokal
dokumentlayout för att hitta ingrediensrubriken; användaren bekräftar eller
justerar regionen och ett andra pass läser bara beskärningen. Om regionen inte kan
identifieras visas manuell beskärning i stället för att analysera hela etiketten.
Worker, WASM-kärna och svensk språkdata byggs som statiska resurser och hämtas
från samma origin.

Ingrediensbild och ingredienstext behandlas lokalt i webbläsaren. De skickas inte
till en analysserver och sparas inte permanent av HistaminKoll. Tesseracts
beständiga cache är avstängd, och appen använder inga webbanalysverktyg.

## SIGHI-datakälla

- Datakälla: **SIGHI – Lista över livsmedelskompatibilitet**
- Dataversion: **2024-08-29**

Det publika frontenddatasetet är en minimerad projektion av den granskade,
genererade datan. Den privata referens-PDF:en under `reference/` är gitignorerad
och ska inte publiceras.

Dataflödet körs med:

```sh
npm run data:extract
npm run data:validate
```

Extraktionen kontrollerar bland annat källhash, dokumentdatum, sidantal,
tabellstruktur och manuella regressionsstickprov. Se dataauditen och
utvecklingsmanualen innan datasetet uppdateras.

## Medicinsk ansvarsfriskrivning

Histaminkompatibilitetsindexet är inte en mätning av faktisk histaminhalt.
HistaminKoll ger generell information och ersätter inte medicinsk bedömning eller
individuell rådgivning. Toleransen kan skilja sig mellan personer och påverkas
bland annat av mängd, färskhet och bearbetning.

## Dokumentation

- [Utvecklingsmanual](docs/UTVECKLINGSMANUAL.md)
- [Deploymentmanual](docs/DEPLOYMENTMANUAL.md)
- [Användarmanual](docs/ANVANDARMANUAL.md)
- [Dataaudit](docs/DATA_AUDIT.md)
- [Tillgänglighet](docs/ACCESSIBILITY.md)
- [Integritet](docs/PRIVACY.md)
