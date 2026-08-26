# Utvecklingsmanual – HistaminKoll

Den här manualen beskriver den implementation som finns i repositoryt. Den är
avsedd för utveckling, datagranskning, testning och produktionsbyggnad av
HistaminKoll. Generella React-koncept behandlas bara när de behövs för att förstå
projektets faktiska kod.

## 1. Projektöversikt

HistaminKoll är en svensk, statisk webbapplikation som jämför ingredienstext med
en SIGHI-baserad lista för histaminkompatibilitet. Användaren kan antingen skriva
eller klistra in en ingredienslista, eller läsa text från en ingrediensbild med
lokal OCR. Användaren startar alltid analysen uttryckligen.

Applikationen beskriver ett **histaminkompatibilitetsindex**. Indexet är inte en
mätning av faktisk histaminkoncentration och är inte en individuell medicinsk
bedömning. Okända och osäkra ingredienser behålls i resultatet. Bilder och
ingredienstext behandlas i webbläsaren och skickas inte till en analysserver.

Projektet har ingen backend, databas, autentisering, serverfunktion eller extern
OCR-tjänst. Produktionsmålet är en statisk Netlify-webbplats.

## 2. Arkitektur

### Teknik och ansvar

- **React 19** renderar gränssnittet och håller tillfälligt formulär-, bild- och
  OCR-tillstånd i komponentminnet.
- **TypeScript** används i strikt läge. Analysmotorn är ren TypeScript och har
  inga React-importer.
- **Vite 8** sköter utvecklingsserver, produktionsbundle och publicering av
  lokala OCR-resurser.
- **SIGHI-datasetet** genereras från en lokalt lagrad svensk PDF. En fullständig
  auditversion finns under `data/generated/`; frontend använder en minimerad
  projektion i `src/data/sighi.sv.json`.
- **Analysmotorn** normaliserar, parsar, matchar och beräknar totalindex i
  `src/features/analyzer/`.
- **OCR** sker lokalt med Tesseract.js, en svensk språkmodell, Web Worker och
  WebAssembly. Tesseract lazy-loadas först när OCR startas.
- **Vitest och React Testing Library** testar domänlogik och komponenter.
- **Playwright** testar hela produktionsflödet, responsivitet, tangentbord och
  riktig lokal OCR i Chromium.
- **Netlify** serverar endast statiska filer från `dist`. `netlify.toml` anger
  build, SPA-fallback, cache och säkerhetsrubriker.

### Körningsarkitektur

```text
+------------------------------ Webbläsare -------------------------------+
|                                                                         |
|  React-gränssnitt                                                       |
|  src/components/                                                        |
|       |                                                                 |
|       +--> manuell text -----------+                                    |
|       |                            |                                    |
|       +--> bild -> canvas -> OCR --+                                    |
|                    |          |                                         |
|                    |          +--> lazy Tesseract.js                    |
|                    |               /ocr-assets/worker.min.js            |
|                    |               /ocr-assets/core/*.wasm.js           |
|                    |               /ocr-assets/lang/swe.traineddata.gz  |
|                    |                                                    |
|                    +-- File/Blob/objekt-URL endast i arbetsminnet        |
|                                  |                                      |
|                                  v                                      |
|                     Ren TypeScript-analysmotor                           |
|                     normalisera -> parsa -> matcha -> totalindex         |
|                                  |                                      |
|                                  v                                      |
|                     validerat src/data/sighi.sv.json                     |
|                                                                         |
+-------------------------------------------------------------------------+
                     inga anrop med användarinnehåll

Lokal käll-PDF
      |
      v
scripts/extract-sighi-data.py --pdfplumber--> data/generated/*
      |                                           |
      +--> src/data/sighi.sv.json                 +--> docs/DATA_AUDIT.md
                       |
scripts/validate-sighi-data.py <------------------+

Vite build -> dist-audit -> dist -> statisk Netlify-publicering
```

`src/features/analyzer/` och `src/features/ocr/` är separata. OCR producerar
redigerbar text; först efter användarens granskning skickas texten till samma
analysmotor som det manuella textläget använder.

## 3. Repositorystruktur

Följande struktur motsvarar repositoryt. `node_modules/`, `dist/`,
`playwright-report/` och `test-results/` är lokala eller genererade kataloger och
visas inte här.

```text
histaminkoll/
├── config/
│   └── securityHeaders.ts
├── data/
│   └── generated/
│       ├── extraction-review.json
│       └── sighi.sv.json
├── docs/
│   ├── ACCESSIBILITY.md
│   ├── ANVANDARMANUAL.md
│   ├── architecture.md
│   ├── DATA_AUDIT.md
│   ├── DEPLOYMENTMANUAL.md
│   ├── PRIVACY.md
│   └── UTVECKLINGSMANUAL.md
├── public/
│   └── favicon.svg
├── reference/
│   └── SIGHI-FoodList_SV_Histamin_alphabetisch_inKategorien.pdf
├── scripts/
│   ├── audit-dist.mjs
│   ├── extract-sighi-data.py
│   ├── README.md
│   ├── sighi_public_dataset.py
│   └── validate-sighi-data.py
├── src/
│   ├── assets/
│   │   └── brand/
│   │       └── histaminkoll-logo.png
│   ├── components/
│   │   ├── analyzer/
│   │   │   ├── AnalysisResults.tsx
│   │   │   ├── AnalyzerTool.tsx
│   │   │   ├── IngredientResultCard.tsx
│   │   │   ├── RatingBadge.tsx
│   │   │   ├── ScanIngredientPanel.tsx
│   │   │   └── SymbolLegend.tsx
│   │   ├── AppFooter.tsx
│   │   ├── AppHeader.tsx
│   │   ├── InformationSection.tsx
│   │   └── StatusBadge.tsx
│   ├── data/
│   │   ├── compatibilityLevels.ts
│   │   ├── sighi.sv.json
│   │   ├── sighi.ts
│   │   └── validateSighiDataset.ts
│   ├── features/
│   │   ├── analyzer/
│   │   │   ├── analyzeIngredients.ts
│   │   │   ├── calculateOverallRating.ts
│   │   │   ├── derivativeRules.ts
│   │   │   ├── deriveBaseIngredient.ts
│   │   │   ├── index.ts
│   │   │   ├── matchIngredient.ts
│   │   │   ├── normalizeIngredientText.ts
│   │   │   ├── parseIngredients.ts
│   │   │   └── types.ts
│   │   └── ocr/
│   │       ├── cropIngredientRegion.ts
│   │       ├── detectIngredientRegion.ts
│   │       ├── detectNutritionSection.ts
│   │       ├── extractIngredientSection.ts
│   │       ├── index.ts
│   │       ├── ocrTypes.ts
│   │       ├── performIngredientOcr.ts
│   │       ├── performLayoutOcr.ts
│   │       ├── preprocessImage.ts
│   │       ├── README.md
│   │       ├── tesseractWorker.ts
│   │       ├── types.ts
│   │       └── validateImageFile.ts
│   ├── lib/
│   │   ├── appMetadata.ts
│   │   ├── compatibilityPresentation.ts
│   │   └── normalizeIngredient.ts
│   ├── styles/
│   │   ├── global.css
│   │   └── tokens.css
│   ├── types/
│   │   ├── compatibility.ts
│   │   ├── histamineItem.ts
│   │   └── tesseract-js-esm.d.ts
│   ├── App.tsx
│   └── main.tsx
├── tests/
│   ├── e2e/
│   │   └── smoke.spec.ts
│   ├── unit/
│   │   ├── accessibilityStyles.test.ts
│   │   ├── analyzerMatching.test.ts
│   │   ├── analyzerOverall.test.ts
│   │   ├── analyzerParsing.test.ts
│   │   ├── App.test.tsx
│   │   ├── netlifyConfig.test.ts
│   │   ├── OcrFlow.test.tsx
│   │   ├── ocrImageProcessing.test.ts
│   │   └── sighiData.test.ts
│   └── setup.ts
├── .gitignore
├── .nvmrc
├── eslint.config.js
├── index.html
├── netlify.toml
├── package.json
├── package-lock.json
├── playwright.config.ts
├── README.md
├── requirements-data.txt
├── tsconfig.app.json
├── tsconfig.json
├── tsconfig.node.json
├── vite.config.ts
└── vitest.config.ts
```

Viktiga filer och gränser:

- `src/App.tsx` komponerar header, introduktion, analysverktyg, information och
  footer. Den innehåller inte domänlogik.
- `src/components/analyzer/AnalyzerTool.tsx` äger textläge, skanningsläge,
  analysstart och felstatus.
- `src/data/sighi.ts` validerar det bundlade datasetet innan standardindexet får
  användas. Vid fel används en tom reservstruktur och analysen kastar ett
  kontrollerat `SighiDatasetUnavailableError`.
- `src/data/sighi.sv.json` är genererad frontenddata och ska inte handredigeras.
- `data/generated/sighi.sv.json` är det fullständiga genererade datasetet med
  intern käll- och granskningsmetadata.
- `data/generated/extraction-review.json` innehåller radbokföring, koordinater,
  avvikelser, manuella kontrollprov och aliasaudit.
- `docs/DATA_AUDIT.md` genereras av extraktionsscriptet och ska inte användas som
  primär redigeringsyta.
- `reference/**/*.pdf` är gitignorerat och får inte publiceras.
- `scripts/audit-dist.mjs` är en obligatorisk del av `npm run build`.

## 4. Systemkrav

### JavaScriptverktyg

- Node.js `>=22.12.0 <23`, enligt `package.json`.
- `.nvmrc` innehåller `22`.
- npm används tillsammans med `package-lock.json` i lockfile-format 3. Någon
  separat exakt npm-version är inte låst; använd npm-versionen som följer med en
  aktuell Node 22-installation.
- En modern webbläsare med ES2022, Web Worker, WebAssembly, Canvas, `Blob`,
  objekt-URL:er och `createImageBitmap` där det stöds. Det finns en bildfallback
  när `createImageBitmap` saknas.

### Pythonverktyg för datapipelinen

Python behövs endast för SIGHI-extraktion och datavalidering, inte för vanlig
frontendutveckling eller Netlify-build. Projektets dokumenterade miniminivå är
Python 3.11.

`requirements-data.txt` låser följande versioner:

- `pdfplumber==0.11.10`, som används direkt för PDF-tabeller och koordinater.
- `pdfminer.six==20260107`.
- `Pillow==12.3.0`.
- `pypdfium2==5.13.0`.
- `cryptography==50.0.0`.
- `cffi==2.1.1`.
- `charset-normalizer==3.5.1`.
- `pycparser==3.0`.

De senare paketen är låsta beroenden i den reproducerbara PDF-miljön även när de
inte importeras direkt av HistaminKolls scripts.

### Playwright

Playwrights Chromium behöver installeras lokalt en gång innan E2E-testerna körs.

## 5. Installation

Kör från repositoryroten.

```sh
nvm install 22
nvm use
node --version
npm --version
npm ci
```

`node --version` ska visa Node 22 och uppfylla intervallet `>=22.12.0 <23`.
`npm ci` använder den incheckade låsfilen och är förstahandsvalet för en ren,
reproducerbar installation.

Installera Chromium för E2E-tester:

```sh
npx playwright install chromium
```

Om datapipelinen ska användas, skapa gärna en separat Pythonmiljö. På macOS och
Linux:

```sh
python -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements-data.txt
python --version
```

I Windows PowerShell:

```powershell
python -m venv .venv
.venv\Scripts\Activate.ps1
python -m pip install -r requirements-data.txt
python --version
```

Det viktiga är att `python` som kör npm-scripten hittar de låsta paketen i
`requirements-data.txt`.

## 6. Lokal utveckling

Starta Vites utvecklingsserver:

```sh
npm run dev
```

Vite skriver den lokala adressen i terminalen. Utvecklingsservern exponerar även
Tesseracts lokala filer under `/ocr-assets/` genom pluginen
`histaminkoll-local-ocr-assets` i `vite.config.ts`. Samma
Content-Security-Policy används lokalt och i Vite-preview som på Netlify.

Kör TypeScript, lint och en engångskörning av enhetstester:

```sh
npm run typecheck
npm run lint
npm run test:run
```

Starta Vitest i bevakningsläge:

```sh
npm run test
```

Granska ett lokalt produktionsbygge:

```sh
npm run build
npm run preview
```

`npm run preview` förutsätter att `dist/` har skapats. Det ersätter inte
utvecklingsservern när källkod ska redigeras med snabb omladdning.

Samtliga npm-kommandon som projektet definierar är:

| Kommando | Faktisk uppgift |
| --- | --- |
| `npm run dev` | Startar Vite. |
| `npm run build` | Kör `tsc -b`, Vite-build och dist-audit. |
| `npm run audit:dist` | Granskar ett redan byggt `dist/`. |
| `npm run preview` | Serverar ett redan byggt `dist/` med Vite preview. |
| `npm run lint` | Kör ESLint med noll tillåtna varningar. |
| `npm run typecheck` | Kör TypeScripts project references utan emit. |
| `npm run test` | Startar Vitest i interaktivt bevakningsläge. |
| `npm run test:run` | Kör alla Vitest-tester en gång. |
| `npm run test:e2e` | Kör Playwright; dess webbserver bygger och förhandsvisar appen. |
| `npm run test:e2e:ui` | Öppnar Playwrights UI-läge. |
| `npm run data:extract` | Kör `python scripts/extract-sighi-data.py`. |
| `npm run data:validate` | Kör `python scripts/validate-sighi-data.py`. |

## 7. Datamodell

### Datasetnivå

Frontendtypen `SighiDataset` finns i `src/types/histamineItem.ts`:

- `schemaVersion: 1` – nuvarande schemaserie.
- `language: "sv"` – datasetets språk.
- `source.organization: "SIGHI"` – källorganisation.
- `source.documentDate: "2024-08-29"` – den nu granskade källversionen.
- `items: HistamineItem[]` – frontendens 936 validerade poster.

Runtimevalideringen i `src/data/validateSighiDataset.ts` kräver just nu 936
poster, unika id:n, giltiga källsidor 4–28 och exakt en publikt markerad post som
behöver granskas. Dessa invariants måste granskas vid en ny källversion.

### `HistamineItem`

| Fält | Typ | Betydelse |
| --- | --- | --- |
| `id` | `string` | Stabilt genererat id baserat på kategori, underkategori, namn, sida och tabellrad. |
| `category` | `string` | Källans huvudkategori. |
| `subcategory` | `string \| undefined` | Källans underkategori när en sådan är aktiv. |
| `name` | `string` | Källans svenska beteckning, bevarad med å, ä och ö. |
| `aliases` | `string[]` | Konservativa, källnära alternativa sökformer. |
| `rating` | `0 \| 1 \| 2 \| 3 \| "?" \| "-"` | Histaminkompatibilitetsindexet. `?` och `-` är egna värden och aldrig tal. |
| `triggers` | `HistamineTriggers` | Boolesk frontendprojektion av definierade H!/H/A/L/B-markeringar. |
| `sourceColumns` | `SighiSourceColumns` | Källkolumnerna bevarade med sina faktiska symbolvärden. |
| `uncertainTriggerColumns` | array eller `undefined` | Vilka symbolkolumner som innehöll `?`; dessa blir inte positiva triggerflaggor. |
| `notes` | `string \| undefined` | Källans svenska anmärkning. |
| `source.page` | `number` | PDF-sidan, för närvarande 4–28. |
| `reviewNeeded` | `true \| undefined` | Minimal publik markering för en källpost som kräver manuell granskning. |

### Rating

- `0`: tolereras väl enligt källistan; förenklad etikett **Låg risk**.
- `1`: måttlig tolerans; **Viss risk**.
- `2`: dålig tolerans; **Hög risk**.
- `3`: mycket dålig tolerans; **Mycket hög risk**.
- `?`: otillräcklig eller motsägelsefull information; **Osäkert**.
- `-`: ingen generell bedömning möjlig; **Kan inte bedömas generellt**.

Ratingen beskriver tolerans/kompatibilitet enligt källistan. Den är inte ett mått
på faktisk histaminmängd.

### H!, H, A, L och B

`sourceColumns` och `triggers` ska läsas tillsammans:

| Källsymbol | `sourceColumns` | Booleskt triggerfält | UI-betydelse |
| --- | --- | --- | --- |
| `H!` | `richInHistamine: "H!"` | `highlyPerishable: true` | Färskhetskänslig |
| `H` | `richInHistamine: "H"` | `highHistamine: true` | Hög histaminhalt |
| `A` | `otherAmines: "A"` | `otherBiogenicAmines: true` | Andra biogena aminer |
| `L` | `liberator: "L"` | `liberator: true` | Histaminfrisättare |
| `B` | `blocker: "B"` | `daoBlocker: true` | DAO-/enzymblockerare |

Ett `?` i en symbolkolumn läggs i `uncertainTriggerColumns` och sätter inte
motsvarande booleska trigger till `true`. Det fristående `!` som finns i källans
liberator-kolumn för cornflakes är inte definierat av legenden. Det bevaras i den
fullständiga datan, ges ingen medicinsk tolkning och orsakar granskning.

### Alias

`aliases` byggs bara från källtextens toppnivåsegment, text utan parentesdel och
E-nummerformer. Kvalificerare som `färsk`, `torkad` eller `alla sorter` tillåts
inte ensamma som alias. Alias ska inte läggas till manuellt i frontendfilen.

### `notes`, kategori och källa

`notes` är ordagrant städad källtext, inte en kommentar från HistaminKoll.
`category` och `subcategory` hämtas från PDF:ens rubrikrader. `source.page` används
i ingrediensresultatets text `Källa: SIGHI, sida X`.

### `reviewStatus` och `reviewNeeded`

`reviewStatus` är **inte** ett fält på frontendtypen `HistamineItem`. Det finns i
det fullständiga interna datasetet `data/generated/sighi.sv.json` och har värdet
`verified` eller `review_needed`. En `review_needed`-post ska även ha
`reviewReasons` i auditdatan.

`scripts/sighi_public_dataset.py` översätter en intern
`reviewStatus: "review_needed"` till `reviewNeeded: true` i frontendprojektionen.
Intern `reviewStatus`, `reviewReasons`, tabellrad, PDF-sökväg, källhash och
extraktionsmetadata publiceras inte.

## 8. PDF-extraktion

`scripts/extract-sighi-data.py` läser exakt denna lokala fil:

```text
reference/SIGHI-FoodList_SV_Histamin_alphabetisch_inKategorien.pdf
```

Scriptet gör följande:

1. Kontrollerar att PDF-filen finns.
2. Beräknar SHA-256 och kräver den granskade hashen
   `ff3056b11b0f47af8f150d77f5dde5b14eecef11aab154e9f999fe95339745dd`.
3. Kräver 32 sidor och verifierar texten `Uppdaterad: 2024-08-29` på sida 1.
4. Läser sidorna 4–32 med pdfplumbers linjebaserade, koordinatstyrda
   tabellidentifiering.
5. Kräver exakt en tabell per sida och exakt åtta celler i tabellhuvudet.
6. Extraherar celler med `x_tolerance=1` och `y_tolerance=3`.
7. Identifierar kategori- och underrubrikrader via fonten `RobotoSlab,Bold` och
   rubrikens x-position. Huvudkategori har x-position under 27; underkategori
   ligger längre in men börjar före 45.
8. Slår ihop visuella radbrytningar och avstavningar utan att translitterera
   svenska tecken.
9. Skapar ingen post om namn, giltig rating eller aktiv kategori saknas. Sådana
   rader bokförs uttryckligen för granskning; värden gissas inte.
10. Bevarar rating, källsymboler, anmärkning, sida och tabellrad. Booleska
    triggerfält härleds bara från definierade symboler.
11. Skapar konservativa alias och stabila id:n. Id:t innehåller en läsbar slug
    och de första tolv tecknen av en SHA-256 över källposition och beteckning.
12. Bokför varje tabellrad som datapost, kategorirad, tomrad eller exkluderad
    granskningsrad. Bokföringen måste summera till sidans radantal.
13. Kräver att sidorna 29–32 är tomma tabellsidor och att data finns på 4–28.
14. Kör 13 hårdkodade manuella regressionsstickprov över bland annat ägg,
    mjölkprodukter, fisk, spannmål, frukt, E-nummer och sida 28.
15. Analyserar delade normaliserade alias och ratingkonflikter utan att slå ihop
    poster automatiskt.

Extraktionen skriver fyra filer:

- `data/generated/sighi.sv.json`: fullständigt dataset med intern metadata.
- `data/generated/extraction-review.json`: granskningsrapport i JSON.
- `src/data/sighi.sv.json`: minimerad publik frontendprojektion.
- `docs/DATA_AUDIT.md`: läsbar, genererad auditrapport.

Kör extraktionen med:

```sh
npm run data:extract
```

Extraktionen är avsiktligt fail-fast. Ändra inte förväntad hash, datum, sidantal,
tabellinställningar eller manuella kontrollprov bara för att få ett nytt dokument
att passera.

## 9. Datavalidering

`scripts/validate-sighi-data.py` är en separat kontroll av den genererade datan.
Den läser PDF, fullständigt dataset, frontendprojektion och reviewrapport på nytt.

Valideraren kontrollerar bland annat:

- att frontenddatasetet exakt motsvarar
  `build_frontend_dataset(fullständigt dataset)`;
- PDF-hash, schema, språk, sidantal och tomsidor;
- att varje post har unikt id, namn, kategori och tillåten rating;
- att `�` inte förekommer i namn;
- att triggernycklar är booleska och exakt motsvarar källsymbolerna;
- att `?` återges i `uncertainTriggerColumns`;
- aliasformat, aliasdubbletter och att hela namnet inte upprepas som alias;
- källa, datum, sidorna 4–28 och positiv tabellrad i den fullständiga datan;
- `reviewStatus`, `reviewReasons` och antal granskningsposter;
- att samtliga PDF-rader är redovisade i sidbokföringen;
- att namngivna källrader och datasetposter har samma antal;
- aliasdubbletter och alias med motstridiga ratings;
- att `E211`, `E 211`, `e211` och `e 211` normaliseras till samma term;
- att å, ä och ö förekommer i källnamnen.

Kör valideringen med:

```sh
npm run data:validate
```

Ett valideringsfel ger exitkod 1. Rapporterade kända konflikter skrivs som
varningar och finns detaljerat i `data/generated/extraction-review.json`.

Den aktuella auditen i `docs/DATA_AUDIT.md` redovisar 32 PDF-sidor, 1 127
inspekterade tabellrader, 936 poster, en `review_needed`-post, en exkluderad
granskningsrad, 498 delade alias och 21 alias med ratingkonflikt.

## 10. Uppdatera SIGHI-dataset

En källuppdatering är en medicinskt känslig ändring och ska göras i en separat,
granskningsbar ändring.

1. Säkerställ att arbetskopian är ren nog att genererade skillnader kan isoleras.
2. Ersätt PDF-filen i `reference/` men behåll det förväntade filnamnet om inte
   sökvägen avsiktligt ska ändras. PDF-filen är gitignorerad.
3. Kontrollera manuellt dokumentets avsändare, versionsdatum, sidantal, legend,
   tabellkolumner och språk. Beräkna därefter den nya hashen. I PowerShell:

   ```powershell
   Get-FileHash reference/SIGHI-FoodList_SV_Histamin_alphabetisch_inKategorien.pdf -Algorithm SHA256
   ```

4. Uppdatera först efter den manuella kontrollen `EXPECTED_PDF_SHA256`,
   `EXPECTED_DOCUMENT_DATE`, `EXPECTED_PAGE_COUNT`, tabellsidor och eventuella
   strukturella invariants i `scripts/extract-sighi-data.py`.
5. Uppdatera motsvarande oberoende förväntningar i
   `scripts/validate-sighi-data.py`. Kopiera inte blint ett misslyckat utfall till
   valideraren.
6. Om dokumentdatum eller postantal ändras, granska även de hårda runtimekraven i
   `src/types/histamineItem.ts`, `src/data/sighi.ts` och
   `src/data/validateSighiDataset.ts`, den synliga dataversionen i
   `src/components/InformationSection.tsx` samt berörda tester.
7. Uppdatera de manuella regressionsstickproven i `MANUAL_SAMPLE_EXPECTATIONS`
   genom faktisk avläsning av den nya PDF:en. Gissa inte värden från den gamla
   versionen.
8. Installera eller återställ den låsta Pythonmiljön och kör extraktionen:

   ```sh
   python -m pip install -r requirements-data.txt
   npm run data:extract
   ```

9. Läs hela `docs/DATA_AUDIT.md`. Kontrollera antal sidor, rader, poster,
   källversion, stickprov och aliasutfall.
10. Granska samtliga poster med `review_needed` och samtliga poster i `issues` i
    `data/generated/extraction-review.json`. En okänd källsymbol får bevaras men
    inte få en påhittad medicinsk betydelse.
11. Kör den oberoende valideringen:

    ```sh
    npm run data:validate
    ```

12. Jämför alla genererade förändringar:

    ```sh
    git diff -- data/generated/sighi.sv.json data/generated/extraction-review.json src/data/sighi.sv.json docs/DATA_AUDIT.md
    ```

    Granska särskilt rating, symbolkolumner, anteckningar, kategorier,
    underkategorier, borttagna/tillagda poster, alias och sidreferenser. En stor
    omordning eller oväntad aliasökning kan tyda på parserförändring.
13. Kör hela kvalitetspipelinen:

    ```sh
    npm run typecheck
    npm run lint
    npm run test:run
    npm run test:e2e
    npm run build
    ```

14. Kontrollera att `npm run build` godkänner publiceringsinnehållet och att ingen
    PDF-, review- eller auditmetadata finns i `dist/`.

Handredigera aldrig `src/data/sighi.sv.json` som en genväg. Valideraren kräver att
filen exakt kan reproduceras från det fullständiga datasetet.

## 11. Ingrediensparser

Parsern består av `normalizeIngredientText.ts`, `parseIngredients.ts` och den
delade termnormaliseringen i `src/lib/normalizeIngredient.ts`.

### Formatnormalisering

`normalizeIngredientText`:

- använder Unicode NFKC;
- normaliserar CRLF/CR till LF;
- fogar ihop enkla OCR-avstavningar över radbrytning;
- ersätter hårda och smala blanksteg med vanliga blanksteg;
- översätter vanliga punktlistetecken och `|` till kommatecken;
- tar bort en inledande `Ingredienser:` eller `Ingrediensförteckning:` och
  accepterar även ett enkelt OCR-fel med `o` i stället för `ö`;
- normaliserar blanksteg utan att skriva över användarens ursprungliga input.

`normalizeIngredientTerm` använder svensk gemenkonvertering, normaliserar olika
bindestreck, tar bort skiljetecken och gör `E 211` till `e211`. Å, ä och ö
translittereras inte.

### Uppdelning

Parsern delar på komma, semikolon och radbrytning endast på parentesdjup noll.
Komma mellan två siffror behandlas som svenskt decimalkomma och delar därför inte
`12,5 %`. Parentesinnehåll bevaras i användartexten men en separat matchform utan
parenteser skapas senare.

Varje `ParsedIngredient` innehåller:

- `originalText`;
- `normalizedText`;
- första identifierade procenttal eller `null`;
- eventuella processvarningar.

Tomma segment och text som bara består av skiljetecken blir inga ingredienser.

### Processord och spårsektion

Parsern känner igen dokumenterade böjningsformer av fermenterad/fermenterat,
jäst, lagrad, mogna/mognad, rökt, torkad, inlagd, syrad och kulturerad. Det skapar
endast varningen att bearbetning eller färskhet kan påverka resultatet. Ratingen
ändras aldrig av ett processord.

En toppnivåsektion som börjar med `kan innehålla spår av` eller `kan innehålla`
separeras till `traceIngredients`. Text inuti parenteser utlöser inte av misstag
en ny spårsektion. Spåringredienser kan visas och matchas men ingår inte i
huvudingrediensernas totalindex. HistaminKoll ersätter inte bedömning av
allergivarningar.

## 12. Matchningsmotor

`src/features/analyzer/matchIngredient.ts` bygger ett deterministiskt index över
normaliserade namn, alias, E-nummer och fraser. Poster sorteras stabilt efter
källsida, svenskt namn och id.

Matchningsordningen är fast:

1. **Exakt namn** (`exact_name`, confidence `1`).
2. **Exakt alias** (`exact_alias`, confidence `0.99`).
3. **Exakt E-nummer** (`exact_e_number`, confidence `0.99`). Former som `E211`,
   `E 211` och `e211` blir samma söknyckel.
4. **Konservativ härledning** (`derived_base` eller `compound_derived`). Detta får
   bara ske när den fullständiga termen saknar en explicit post och en eller flera
   basingredienser kan identifieras entydigt genom reglerna i
   `derivativeRules.ts` och `deriveBaseIngredient.ts`.
5. **Längsta kända fras** (`longest_phrase`). Den längsta normaliserade namn- eller
   aliasfrasen väljs först. Om resterande ord bara är en liten tillåten mängd
   format- eller processkvalificerare kan träffen bekräftas med confidence `0.9`.
   Annars blir den `possible_match` med confidence `0.72`.
6. **Mycket försiktig kandidat** (`cautious_candidate`). Endast en term med minst
   sju tecken, högst fyra ord, inga siffror, samma två första tecken, samma sista
   tecken och exakt en insättning, borttagning eller substitution kan föreslås.
   Det måste finnas exakt en unik kandidatterm. Confidence begränsas till högst
   `0.85` och resultatet blir alltid `possible_match`.

Om flera källposter delar en sökterm jämförs deras kategori, underkategori,
rating, triggers, källkolumner, osäkerhetskolumner, anmärkning och
granskningsmarkering. Endast materiellt likvärdiga poster kan ge en bekräftad
träff. En konflikt blir `possible_match` och kandidaterna visas; motorn väljer inte
den medicinskt mest fördelaktiga posten.

### Explicit och härledd bedömning

En **explicit bedömning** innebär att ingrediensen matchade ett namn, alias eller
E-nummer som faktiskt finns i SIGHI-datasetet. Den explicita posten vinner alltid,
även om en möjlig basingrediens har högre eller lägre rating. `citronsyra` och
`E330` är obligatoriska regressionsfall: de ska använda sina explicita
tillsatsposter och får aldrig härledas från `citron`.

En **härledd bedömning** innebär att den fullständiga ingrediensen saknas men att
en formrelation är tydlig, till exempel `tomatpuré → tomat`. Generiska regler är
begränsade till puré/puree, mos och pasta, plus ett litet granskat register för
exempelvis tomatkoncentrat. Extrakt, pulver, juice, saft, olja, vinäger och sås
ärver inte generiskt. Svenska sammansättningsstammar måste i slutänden slå upp ett
exakt SIGHI-namn eller alias; det görs ingen fri substringmatchning.

För `äppel- och jordgubbspuré` identifieras varje bas separat. Effektiv numerisk
rating är högsta bekräftade föräldrarating, aldrig ett medelvärde. Flaggorna H!, H,
A, L och B kombineras från källposterna och märks som ärvda. För deklarationer som
`tomatpuré (tomat, tonfisk)` läses även explicit angivna inre ingredienser; en
högre inre rating höjer resultatet. Okända inre delar sänker aldrig den kända
nivån men gör analysen ofullständig.

`MatchType` skiljer `exact`, `alias`, `e_number`, `modified_explicit`, `derived`,
`compound_derived`, `possible_match` och `unknown`. Härledda resultat innehåller
`effectiveRating`, `derivedFrom`, `derivationComplete` och eventuella
`unresolvedDerivedParts`. UI ska skriva **Härledd bedömning**, ange
basingrediens/källsida och får aldrig påstå att SIGHI explicit bedömt den härledda
produktformen.

Resultatstatusarna betyder:

- `matched`: tillförlitlig explicit eller fullständigt härledd träff; rating och
  källdata får användas i totalindex.
- `possible_match`: kandidat finns men får inte presenteras som bekräftad och
  påverkar inte totalindex.
- `unknown`: ingen tillförlitlig träff; ingrediensen behålls i resultatet och
  påverkar inte totalindex som rating 0 eller något annat värde.

Aggressiv fuzzy matching hör inte hemma i denna motor. Nya toleranser kräver nya
tester för falska positiva träffar och medicinsk riskgranskning.

## 13. Totalt index

`calculateOverallRating.ts` använder högsta bekräftade numeriska rating, inte
medelvärde. Skälet är att ett medelvärde skulle kunna späda ut en bekräftad
ingrediens med högre kompatibilitetsrisk med flera rating 0-poster.

Exempel:

- `0 + 0 + 1` ger `1`.
- `0 + 1 + 2` ger `2`.
- `0 + 3` ger `3`.

Endast `matchStatus === "matched"` och numeriska ratings 0–3 ingår i maximum.
`?` och `-` bevaras i `nonNumericRatings` och konverteras aldrig till siffror.
`possible_match` och `unknown` samlas som olösta ingredienser.

Analysen är komplett endast när det finns minst en ingrediens och varje
huvudingrediens är en bekräftad träff med numerisk rating. En härledd träff måste
dessutom ha `derivationComplete === true`; en okänd deklarerad underingrediens gör
analysen partiell även om en känd miniminivå kan visas. Om ett känt numeriskt
maximum finns tillsammans med okända, möjliga eller icke-numeriska resultat blir
statusen `partial`. Om inget känt numeriskt index finns blir statusen
`cannot_assess` och etiketten `Kan inte bedömas`; resultatet blir aldrig rating 0
som standard. Spårsektionen ingår inte i beräkningen.

## 14. OCR

OCR-flödet ligger i `src/features/ocr/` och
`src/components/analyzer/ScanIngredientPanel.tsx`.

### Filvalidering och förbehandling

- Tillåtna MIME-typer är JPEG, PNG och WebP. Om MIME-typ saknas accepteras
  filändelserna `.jpg`, `.jpeg`, `.png` och `.webp`.
- Maximal filstorlek är 15 MiB.
- Filinput använder `accept="image/*"`; kamerainput använder även
  `capture="environment"`.
- Bilden visas via en tillfällig objekt-URL.
- `createImageBitmap(file, { imageOrientation: "from-image" })` används när det
  stöds, med HTML-bild som fallback.
- Hela bilden skalas inte upp. Maximal dimension är 2 400 pixlar och maximalt
  pixelantal är 5 000 000.
- Den bekräftade ingrediensbeskärningen skalas vid behov upp cirka 1,65–2,5 gånger,
  dock högst 2 800 pixlar eller 5 000 000 pixlar.
- Ett varsamt alternativ skapas med gråskala, percentilbaserad
  kontrastnormalisering och modest skärpning. Ingen hård tröskling används som kan
  förstöra kantutjämnad liten text.

### Tesseract

`tesseractWorker.ts` importerar `tesseract.js/dist/tesseract.esm.min.js`
dynamiskt. Samma worker återanvänds för layoutpass, beskuret ingredienspass och
omläsning under sidbesöket. Den avslutas vid `pagehide`. Workern skapas med:

- språk `swe`;
- `OEM.LSTM_ONLY`;
- `PSM.AUTO` för dokumentlayout och `PSM.SINGLE_BLOCK` för den täta beskärningen;
- automatisk rotation vid igenkänning;
- bevarade mellanrum;
- `cacheMethod: "none"`;
- gzipad språkdata;
- `workerBlobURL: false`.

Vite-pluginen i `vite.config.ts` publicerar versionslåsta npm-resurser som:

```text
/ocr-assets/worker.min.js
/ocr-assets/core/tesseract-core-lstm.wasm.js
/ocr-assets/core/tesseract-core-simd-lstm.wasm.js
/ocr-assets/core/tesseract-core-relaxedsimd-lstm.wasm.js
/ocr-assets/lang/swe.traineddata.gz
```

Tesseract väljer lämplig kärnvariant efter webbläsarstöd. Layoutpasset begär
block-, stycke-, rad- och orddata med bounding boxes. En konservativ
ingrediensrubrik krävs för automatisk region: svenska varianter, begränsade
I/l/1- och Ö/O-fel samt nordisk/engelsk reserv stöds. Regionen avslutas vid tydlig
stopprubrik eller kontextuellt identifierad näringstabell. Saknad rubrik leder till
manuell beskärning, aldrig analys av hela råtexten.

Det beskurna passets färgvariant används direkt vid god säkerhet. Vid lägre
säkerhet körs även den förbättrade gråskalevarianten och den starkaste giltiga
ingredienssektionen väljs. UI visar kvalitativ hög-/kontrollvarning, inte ett
vetenskapligt säkerhetsmått. Efter lyckad OCR flyttas fokus till en redigerbar
textarea. Endast `IngredientText`, aldrig `RawOcrText`, kan passera
skanningskomponentens analyscallback. Användaren måste alltid granska texten och
trycka på `Analysera ingredienser`.

## 15. Bildintegritet

Vald bild och förbehandlad bild hanteras som `File`, `Blob`, canvas och tillfällig
objekt-URL i webbläsarens arbetsminne. Objekt-URL:en återkallas när bilden byts,
tas bort eller komponenten avmonteras. OCR-text och manuell text finns i Reacts
komponenttillstånd tills sidan lämnas eller laddas om.

Koden sparar inte bild eller text i `localStorage`, `sessionStorage`, IndexedDB,
cookies eller databas. Tesseracts IndexedDB-cache är avstängd. Det finns ingen
analytics, telemetri eller extern OCR-/AI-tjänst.

Webbläsaren hämtar worker, WASM och språkdata från samma origin. Dessa statiska
förfrågningar innehåller inte användarens bild eller ingredienstext. Netlifys CSP
har `connect-src 'self'`, `worker-src 'self' blob:` och den begränsade
`'wasm-unsafe-eval'` som WebAssembly-kärnan behöver.

Integritetstexten i UI får bara behållas så länge dessa egenskaper är sanna. Läs
och uppdatera `docs/PRIVACY.md` vid varje förändring av nätverk, lagring, OCR eller
analytics.

## 16. Styling

Projektet använder vanlig global CSS, inte CSS Modules eller CSS-in-JS.

- `src/styles/tokens.css` definierar typografi, färger, skuggor, radier och
  spacingsteg.
- `src/styles/global.css` innehåller reset, layout, komponentklasser,
  tillståndsfärger, fokus, responsivitet och reduced-motion-regler.
- `src/main.tsx` importerar först tokens och sedan globala stilar.
- `src/assets/brand/histaminkoll-logo.png` är den levererade logotypen och visas
  oförändrad i sidhuvudet. Beskärningen till den kompakta varumärkesytan görs med
  CSS; skapa inte en separat omritad variant utan ett uttryckligt designbeslut.

Det visuella systemet använder en varm neutral sidbakgrund, mörkgrön
varumärkesfärg, systemtypsnitt, tunna avdelare och få ytor. Resultaten presenteras
som en sammanhållen lista med separatorer. Undvik gradienter, dekorativa glödeffekter
och onödiga kort-i-kort-mönster; riskfärgerna ska vara reserverade för
indexinformation.

Färgsystemet är grönt för 0, gult för 1, orange för 2, rött för 3 och grått för
`?`, `-`, möjlig eller okänd träff. Färg får aldrig vara ensam informationsbärare.
`RatingBadge` visar index, risketikett och beskrivning och har ett komplett
`aria-label`.

Använd befintliga CSS-variabler för nya ytor. Lägg inte in nya medicinska
betydelser direkt i färgnamn eller dekorativa ikoner. Fokusfärgen är avsiktligt
separerad från riskfärgerna.

## 17. Responsive design

CSS är mobile first. Baslayouten fungerar från 20 rem, alltså 320 CSS-pixlar med
standardrotstorlek. E2E-profilerna är 320, 360, 390, 430, 768, 1 024 och 1 440
pixlar breda. 320-pixlarsprofilen används också som reflowkontroll.

Viktiga brytpunkter:

- Från `30rem` (480 px) kan formuläråtgärder och resultatradens övre del använda
  flera kolumner när utrymmet räcker.
- Från `40rem` (640 px) får sidan större marginaler. Resultatsammanfattning,
  bildgranskning och sidfot kan använda två kolumner och indexnyckeln tre.
- Från `64rem` (1 024 px) begränsas arbetsytan till `58rem` och indexnyckeln visas
  i sex kolumner. Ingrediensresultaten ligger kvar som en läsbar enkolumnslista.

Containern använder `min(100% - 2rem, 70rem)` på små skärmar och större sidmarginal
från 40 rem. Gridkolumner använder `minmax(0, 1fr)`, rubriker och innehåll får
radbrytas, och `body` blockerar oavsiktligt horisontellt överflöd. Nya komponenter
ska ändå testas för faktisk overflow; `overflow-x: hidden` får inte användas för
att dölja ett layoutfel.

## 18. Tillgänglighet

Projektets uttalade mål är WCAG 2.2 nivå AA, dokumenterat i
`docs/ACCESSIBILITY.md`. Det är ett mål och en granskningsgrund, inte en formell
certifiering.

Implementerade principer:

- `<html lang="sv">`, semantiska header/main/footer/section/aside-element och
  konsekvent rubrikhierarki;
- skipplänk till det fokuserbara huvudinnehållet;
- synliga labels och hjälptexter för text- och filinput;
- `role="alert"` för validerings-, dataset- och OCR-fel;
- `aria-live` för analysresultat och OCR-status;
- namngivet `<progress>` för OCR-förlopp;
- `aria-pressed` och `aria-controls` för inmatningsvalen;
- färg plus index, risketikett och beskrivning;
- minst 44 pixlar höga centrala interaktionsytor och tydlig
  `:focus-visible`-ram;
- tangentbordsanvändbart native-`details` för symbolförklaringen;
- viewport utan zoombegränsning;
- `prefers-reduced-motion: reduce` som minimerar övergångar och animationer.

Automatiserade tester ersätter inte VoiceOver/NVDA, zoom 200–400 procent,
högkontrastläge och prov på riktiga mobila kamera-/filväljare. Gör dessa manuella
kontroller vid större UI-förändringar.

## 19. Tester

### Enhetstester

Vitest kör `tests/unit/**/*.test.{ts,tsx}` i `jsdom`. `tests/setup.ts` laddar
Testing Library-matchers och gemensam testsetup.

Rena enhetstester täcker:

- svensk normalisering, parsning, procent, parenteser, processord och spårsektion;
- exakt matchning, alias, E-nummer, explicit-före-härledd prioritet,
  puré/mos/pasta, sammansatta baser, nästlade ingredienser, frasmatchning,
  försiktiga kandidater, källkonflikter och unknown;
- rating 0–3, `?`, `-`, totalindex och ofullständig analys;
- bildtyper, 15 MiB-gräns och bilddimensioner;
- runtimevalidering och publik projektion av SIGHI-data;
- Netlify-build, SPA-fallback, cache, CSP och frånvaro av Functions;
- tillgänglighetskritiska CSS-regler.

Kör en gång eller i bevakningsläge:

```sh
npm run test:run
npm run test
```

### Komponenttester

`App.test.tsx` och `OcrFlow.test.tsx` använder React Testing Library och
`user-event`. De testar explicit analysstart, felstatus, resultatpresentation,
granskningsmarkering, symboler, spårinformation, växling mellan lägen samt OCR
med mockad förbehandling och igenkänning. Vanliga komponenttester kör inte den
tunga riktiga OCR-motorn.

Komponenttesterna ingår i samma Vitest-kommandon:

```sh
npm run test:run
```

### E2E

`tests/e2e/smoke.spec.ts` körs i Playwright Chromium mot ett Vite-preview som
startas med `npm run build` och `npm run preview`. Konfigurationen provar desktop,
320, 360, 390, 768 och 1 024 pixlar. Den testar huvudflöde, horisontell overflow,
indexnavigering, skipplänk, tangentbord och skanningsvyn.

Det desktopmarkerade OCR-testet kör riktig worker, vald WASM-kärna och svensk
språkmodell från produktionsbygget. Det kontrollerar också att inga externa
nätverksanrop eller CSP-/runtimefel uppstår och att persistent lagring förblir
tom.

Kör E2E eller Playwright UI:

```sh
npm run test:e2e
npm run test:e2e:ui
```

I CI används två omförsök, en worker och GitHub-reporter. Lokalt körs testerna
parallellt utan automatiska omförsök.

## 20. Produktionsbuild

Skapa produktionsbygget med:

```sh
npm run build
```

Det faktiska scriptet kör i ordning:

1. `tsc -b`;
2. `vite build` med ES2022 som mål;
3. `node scripts/audit-dist.mjs`.

Vite bäddar in det minimerade frontenddatasetet i den hashade applikationsbundlen
och emitterar lokala OCR-resurser under `dist/ocr-assets/`. Tesseracts ESM-del är
en separat lazy-loadad, hashad Vite-chunk.

Dist-auditen tillåter endast `assets/`, `ocr-assets/`, `index.html` och
`favicon.svg`. Den kräver hashade Vite-assets och samtliga OCR-filer och stoppar
bygget vid bland annat `.env`, källkartor, Markdown, PDF, Python, TypeScript,
privata nycklar, troliga API-hemligheter, localhost-URL:er, lokal projektsökväg,
reference-sökväg eller intern auditmetadata.

Granska ett befintligt bygge separat med:

```sh
npm run audit:dist
npm run preview
```

`netlify.toml` använder `npm run build`, publicerar `dist`, väljer Node 22 och har
en SPA-fallback till `/index.html`. Hashade `/assets/*` får ett års immutable
cache. OCR-filerna har revaliderande cache eftersom deras filnamn inte är
innehållshashade. Projektet konfigurerar inga Netlify Functions och kräver inga
egna runtime-miljövariabler eller API-hemligheter.

## 21. Vanliga utvecklingsuppgifter

### Ändra parser eller matchning

1. Ändra endast ren TypeScript i `src/features/analyzer/` eller delad
   normalisering i `src/lib/normalizeIngredient.ts`.
2. Lägg till regressionsfall i `analyzerParsing.test.ts`,
   `analyzerMatching.test.ts` eller `analyzerOverall.test.ts`.
3. Kör:

   ```sh
   npm run typecheck
   npm run lint
   npm run test:run
   ```

Var extra försiktig med förändringar som kan öka antalet falska positiva träffar.

### Ändra analysergränssnittet

Ändra komponenterna i `src/components/analyzer/`, behåll domänlogiken utanför
React och uppdatera `App.test.tsx` eller `OcrFlow.test.tsx`. Kör även E2E om fokus,
rubriker, viewportlayout eller användarflöde ändras.

### Ändra indexpresentation

Synliga ratingtexter finns i `src/lib/compatibilityPresentation.ts` och
`src/data/compatibilityLevels.ts`. Färgtokens finns i `tokens.css`. Ändra båda
presentationsytorna konsekvent och kontrollera `RatingBadge`, `StatusBadge`,
komponenttester, kontrast och medicinsk terminologi.

### Ändra styling

Återanvänd tokens i `src/styles/tokens.css` och lägg komponentregler i
`src/styles/global.css`. Prova 320, 360, 390, 768, 1 024 pixlar och desktop och kör:

```sh
npm run test:run
npm run test:e2e
```

### Ändra OCR

Behåll Tesseract-importen dynamisk, resurserna på samma origin och persistent
cache avstängd. Uppdatera filvaliderings-, OCR-flödes- och E2E-tester samt
`docs/PRIVACY.md` om nätverk eller lagring påverkas. Verifiera alltid riktig OCR:

```sh
npm run test:e2e
npm run build
```

### Regenerera samma SIGHI-version

Med den granskade PDF-filen på plats:

```sh
npm run data:extract
npm run data:validate
git diff -- data/generated/sighi.sv.json data/generated/extraction-review.json src/data/sighi.sv.json docs/DATA_AUDIT.md
```

En oförändrad källa och oförändrade scripts ska ge semantiskt samma data.

## 22. Felsökning

### Fel Node-version

Symtom är `engines`-varning, oväntade Vite-/TypeScriptfel eller skillnader mot
CI/Netlify.

```sh
nvm use
node --version
```

Använd Node `>=22.12.0 <23`. Radera inte låsfilen för att kringgå ett
versionsproblem.

### npm fungerar inte

Kontrollera npm och gör en ren installation:

```sh
npm --version
npm ci
```

På Windows kan PowerShells körningspolicy blockera `npm.ps1`; `npm.cmd` kör samma
installerade npm-binär. `EPERM` under `npm ci` betyder ofta att en lokal Vite- eller
previewprocess låser en fil i `node_modules`; stoppa endast de projektprocesserna
och försök igen.

### Vite startar inte eller OCR-resurser ger 404

Kontrollera att installationen är komplett och att `vite.config.ts` kan läsa
Tesseractpaketen från `node_modules`. Starta om med:

```sh
npm ci
npm run dev
```

OCR-resurser ska svara under `/ocr-assets/`, inte från en CDN. Ändra inte
`import.meta.env.BASE_URL`-baseringen till en hårdkodad localhost- eller
filsökväg.

### PDF-parsern avbryter på hash, datum eller tabell

Det är en säkerhetsspärr, inte ett transient parserfel. Kontrollera att rätt
gitignorerad PDF ligger på exakt förväntad sökväg. Om källan verkligen har bytts,
följ hela avsnitt 10 och gör en ny manuell dataaudit. Sänk inte tabellkraven eller
ersätt hashen enbart för att göra körningen grön.

Om `pdfplumber` saknas eller har fel version:

```sh
python -m pip install -r requirements-data.txt
npm run data:extract
```

### Felaktiga svenska tecken

Alla käll-, JSON- och Markdownfiler ska vara UTF-8. Python-scripten skriver JSON
med `ensure_ascii=False`, UTF-8 och LF samt ställer om stdout/stderr till UTF-8
när det stöds. Spara inte om genererade filer med en editor som använder äldre
Windowskodning. `npm run data:validate` avvisar ersättningstecknet `�` i namn och
rapporterar om å, ä eller ö saknas.

### Dataset validation misslyckas

Kör först extraktion och därefter validering:

```sh
npm run data:extract
npm run data:validate
```

Läs det första felet och kontrollera sedan `docs/DATA_AUDIT.md` och
`data/generated/extraction-review.json`. Handredigera inte frontenddatasetet;
valideraren kräver en exakt publik projektion.

### OCR worker startar inte

Kontrollera i nätverkspanelen att `/ocr-assets/worker.min.js` svarar från samma
origin. Kör ett produktionsbygge och riktig E2E:

```sh
npm run build
npm run test:e2e
```

Kontrollera även CSP: `worker-src 'self' blob:` krävs och `workerBlobURL` är
avsiktligt `false`.

### OCR WASM laddas inte

Kontrollera att de tre `tesseract-core-*-lstm.wasm.js`-filerna finns under
`dist/ocr-assets/core/`. CSP måste tillåta `'wasm-unsafe-eval'` i `script-src`.
Ändra inte `corePath` till en extern URL. `npm run build` misslyckas om någon
obligatorisk kärnfil saknas.

### Språkdata laddas inte

Kontrollera `dist/ocr-assets/lang/swe.traineddata.gz`, `gzip: true` och att
`@tesseract.js-data/swe` är installerat. Vites plugin anger innehållstyp
`application/gzip` under utveckling; Netlify serverar filen statiskt.

### Produktionsbuild misslyckas

Läs vilken av de tre faserna som misslyckades:

- TypeScriptfel: kör `npm run typecheck`.
- Vite-/resursfel: kontrollera installation och `vite.config.ts`.
- `DIST-AUDIT MISSLYCKADES`: ta bort orsaken från buildkedjan; försvaga inte
  allowlist eller hemlighetssökning utan säkerhetsgranskning.

Kör därefter hela sekvensen:

```sh
npm run typecheck
npm run lint
npm run test:run
npm run build
```

## 23. Integritet och säkerhet

Följande invariants gäller för produkten:

- ingen ingrediensbild eller ingredienstext får skickas till en server,
  serverfunktion, analyticsleverantör, OCR-tjänst eller AI-API;
- bild och text får inte sparas permanent i webbläsaren;
- OCR-worker, WASM och språkdata ska hämtas från samma origin;
- Tesseracts beständiga cache ska vara avstängd;
- `reference/`, käll-PDF, `scripts/`, fullständigt generated dataset,
  reviewrapport och utvecklardokument ska inte finnas i `dist/`;
- inga API-hemligheter behövs eller ska läggas i klienten;
- Netlify Functions ska inte införas för analysflödet;
- analytics får inte införas utan uttryckligt produktbeslut, dokumentation,
  integritetsgranskning och uppdaterad användartext.

`config/securityHeaders.ts` är den gemensamma CSP-källan för Vite dev/preview.
`netlify.toml` ska hållas semantiskt synkron med den. CSP begränsar bland annat
anslutningar, bilder, workers, formulär, inramning och objekt. Ändringar ska täckas
av `tests/unit/netlifyConfig.test.ts` och riktig OCR-E2E.

`.gitignore` utesluter `.env`, lokala editorfiler, Pythonmiljö,
testartefakter och alla PDF-filer under `reference/`. Lägg aldrig en hemlighet i
ett `VITE_*`-värde; sådana värden blir publik klientkod.

## 24. Medicinska formuleringar

Medicinska texter och domänregler får inte ändras som vanlig marknadsföring eller
mikrocopy. Granska alltid följande principer:

- Använd termen **Histaminkompatibilitetsindex**.
- Säg att indexet beskriver tolerans/kompatibilitet **enligt källistan**.
- Säg uttryckligen att indexet inte mäter faktisk histaminmängd eller
  histaminkoncentration.
- Behåll att individuell tolerans varierar och att mängd, färskhet, förvaring,
  bearbetning och fermentering kan påverka.
- `0` får beskrivas som `Tolereras väl enligt källistan`, aldrig som ett löfte om
  säkerhet.
- `unknown` betyder endast att ingrediensen inte kunde matchas tillförlitligt.
  Det betyder varken låg risk, hög risk, säkert eller farligt.
- `possible_match` får aldrig presenteras som bekräftad.
- `?` och `-` får aldrig konverteras till siffror.
- Processord får skapa varning men får inte ändra rating automatiskt.
- Spårinformation ska hållas separat och får inte användas för en rekommendation
  att ignorera allergivarningar.
- Ansvarsfriskrivningen om generell information, medicinsk bedömning och
  individuell rådgivning ska finnas kvar.

Formuleringar som inte får införas:

- `säkert att äta`;
- `helt säkert`;
- `du kommer få symtom`;
- `du är histaminintolerant`;
- `histaminnivån är`;
- andra löften om diagnos, faktisk koncentration, garanterat utfall eller att alla
  personer reagerar lika.

Godtagbara mönster är exempelvis `tolereras väl enligt källistan`,
`hög kompatibilitetsrisk enligt källistan` och `individuell tolerans varierar`.
Källsymbolens etikett `Hög histaminhalt` är en återgivning av SIGHI-legendens `H`
och får inte generaliseras till ett påstående om uppmätt halt i den analyserade
produkten.

De centrala texterna finns framför allt i
`src/lib/compatibilityPresentation.ts`, `src/data/compatibilityLevels.ts`,
`src/components/InformationSection.tsx`, `src/components/AppFooter.tsx` och
analyskomponenterna. Sök igenom hela repositoryt efter medicinska formuleringar
vid varje ändring av dessa filer.

## 25. Definition of Done

En ändring är klar först när relevanta punkter nedan är uppfyllda.

- [ ] Ändringen motsvarar ett uttryckligt produktbehov och lägger inte till
      onödig funktionalitet.
- [ ] Reactkomponenter hanterar presentation/interaktion och ny analyslogik är
      ren TypeScript utan Reactberoende.
- [ ] Okända och möjliga träffar bevaras och presenteras konservativt.
- [ ] `?`, `-`, källsymboler, anmärkningar och sidreferenser har inte förvanskats.
- [ ] Totalindex använder högsta bekräftade numeriska rating, aldrig medelvärde.
- [ ] Medicinska formuleringar följer avsnitt 24 och innehåller inga löften,
      diagnoser eller koncentrationspåståenden.
- [ ] Integritetsinvariants är oförändrade eller har granskats och dokumenterats.
- [ ] Ingen bild eller ingredienstext skickas externt eller lagras permanent.
- [ ] Färg kompletteras med index, text och tillgängligt namn.
- [ ] Semantik, rubriker, labels, fokus, tangentbord, aria-live och reduced motion
      är kontrollerade.
- [ ] Layouten är kontrollerad vid 320, 360, 390, 768 och 1 024 pixlar samt
      desktop utan horisontell overflow.
- [ ] Nya eller ändrade beteenden har enhets- eller komponenttester.
- [ ] Kritiska flödes-, OCR-, integritets- eller layoutändringar har E2E-täckning.
- [ ] Vid dataändring har PDF-källa, version, hash, audit, `review_needed`,
      exkluderade rader, alias och genererad diff granskats manuellt.
- [ ] Genererade datafiler har skapats via scripts, inte handredigerats.
- [ ] Följande kommandon är gröna:

  ```sh
  npm run data:validate
  npm run typecheck
  npm run lint
  npm run test:run
  npm run test:e2e
  npm run build
  ```

  `npm run data:validate` kräver den privata referens-PDF:en och Pythonmiljön och
  kan därför bara hoppas över för en miljö som uttryckligen saknar datakällan;
  det ska då anges i granskningen.
- [ ] `dist` godkänns av dist-auditen och innehåller bara nödvändiga
      frontend- och OCR-resurser.
- [ ] Dokumentationen är uppdaterad där arkitektur, data, tillgänglighet,
      integritet eller utvecklarflöde har förändrats.
