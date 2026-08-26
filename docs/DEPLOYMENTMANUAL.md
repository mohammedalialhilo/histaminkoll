# Deploymentmanual – HistaminKoll

Den här manualen beskriver deployment av det faktiska HistaminKoll-repositoryt
till Netlify. Projektet är en statisk Vite-applikation utan backend, databas eller
Netlify Functions. Buildinställningar och OCR-resurser kommer från repositoryts
`package.json`, `netlify.toml` och `vite.config.ts`.

Manualen beskriver två arbetssätt:

1. rekommenderad kontinuerlig deployment via GitHub och Netlify;
2. manuell eller initial deployment via Netlify CLI.

Netlifys gränssnitt använder numera ofta ordet **project**. I vissa vyer står det
fortfarande **site**. `Add new project` och `Add new site` avser därför samma steg
i den här manualen.

## Förutsättningar och aktuellt repositoryläge

Du behöver:

- Git;
- ett GitHub-konto;
- ett Netlify-konto;
- Node.js 22, närmare bestämt `>=22.12.0 <23` enligt `package.json`;
- npm;
- Python 3.11 eller senare och paketen i `requirements-data.txt` om
  SIGHI-datavalideringen ska köras;
- den privata referens-PDF:en lokalt om `npm run data:validate` ska köras.

Vid manualens senaste repositorykontroll var följande redan sant:

- Git var initialiserat;
- aktuell branch var `main`;
- ingen commit fanns ännu;
- `origin` pekade på
  `https://github.com/mohammedalialhilo/histaminkoll.git`;
- käll-PDF:en var ignorerad och inte Git-spårad.

Kontrollera alltid på nytt i din egen arbetskopia. Kör inte `git init` eller
`git remote add origin` blint om repositoryt redan är konfigurerat.

## Buildinställningar

HistaminKolls produktionsvärden är:

| Inställning | Värde | Källa |
| --- | --- | --- |
| Node-version | `22` | `.nvmrc` och `netlify.toml`; `package.json` kräver `>=22.12.0 <23` |
| Build command | `npm run build` | `netlify.toml` |
| Publish directory | `dist` | `netlify.toml` |
| Base directory | repositoryroten, alltså lämnas tom | projektets nuvarande en-repo-struktur |
| Produktionsbranch | `main` | aktuell Git-branch |
| Netlify Functions | inga | ingen functions-konfiguration finns |

Det faktiska buildscriptet är:

```text
tsc -b && vite build && node scripts/audit-dist.mjs
```

Builden typkontrollerar först, bygger därefter Vite-applikationen och avslutas med
en publiceringsaudit. Auditen stoppar bygget om `dist/` innehåller exempelvis
käll-PDF, scripts, intern auditdata, lokala sökvägar, source maps eller troliga
hemligheter.

`netlify.toml` finns i repositoryroten och innehåller dessutom:

- SPA-fallback från `/*` till `/index.html` med status 200;
- säkerhetsrubriker och Content-Security-Policy;
- ett års immutable cache för hashade filer under `/assets/*`;
- revaliderande cache och same-origin-policy för `/ocr-assets/*`.

Ändra inte buildinställningarna i Netlify till `vite build` direkt. Då hoppas
TypeScriptkontrollen och `scripts/audit-dist.mjs` över.

## Environment variables

**Den nuvarande versionen kräver inga runtime-hemligheter eller API-nycklar.**

Lägg inte till påhittade `VITE_*`-variabler, OCR-nycklar eller API-token i
Netlify. Ett `VITE_*`-värde bäddas in i publik klientkod och ska aldrig användas
som hemlighet.

`netlify.toml` innehåller två buildvärden, inte runtime-hemligheter:

- `NODE_VERSION = "22"`;
- `NPM_FLAGS = "--no-audit --no-fund"`.

Netlify CLI:s inloggning och lokala sitekoppling är verktygsmetadata och inte
applikationsvariabler. Lägg aldrig CLI-token i repositoryt.

# Del 1 – GitHub + Netlify

## 1. Kontrollera projektet

Kör från repositoryroten. Välj Node 22 och gör en ren installation:

```sh
nvm use
node --version
npm ci
```

`node --version` ska visa en version inom `>=22.12.0 <23`.

Kör därefter kvalitetspipelinen:

```sh
npm run data:validate
npm run typecheck
npm run lint
npm run test:run
npm run test:e2e
npm run build
```

`npm run data:validate` behöver Pythonmiljön och den lokala referens-PDF:en. Om
datakällan avsiktligt inte finns i en viss arbetskopia ska detta dokumenteras i
granskningen; inför den första riktiga produktionsdeployen bör valideringen köras
i en miljö där PDF:en finns.

Kontrollera buildens sista rader. De ska innehålla `Dist-audit GODKÄND`. `dist/`
ska endast ha följande typer av innehåll:

```text
dist/
├── assets/       # hashad CSS, app-JavaScript och lazy Tesseract-chunk
├── ocr-assets/   # worker, kärnvarianter och svensk språkdata
├── favicon.svg
└── index.html
```

Granska ett befintligt `dist/` separat vid behov:

```sh
npm run audit:dist
```

## 2. Kontrollera `.gitignore`

Öppna `.gitignore` och verifiera minst följande befintliga regler:

```gitignore
node_modules/
dist/
.env
.env.*
!.env.example
reference/**/*.pdf
reference/**/*.PDF
```

Filen ignorerar även coverage, Playwright-resultat, loggar, Pythoncache och
`.venv/`. En framtida `.env.example` får versionshanteras men får inte innehålla
verkliga hemligheter. Ta inte bort PDF-reglerna. `src/data/sighi.sv.json` och
`data/generated/*.json` ska däremot kunna versionshanteras; de är granskade,
genererade dataleveranser och inte själva PDF-källan.

Se vad Git ignorerar:

```sh
git status --ignored --short
```

Ignorerade poster visas med `!!`. Git kan sammanfatta hela `reference/` i stället
för att skriva ut filnamnet.

## 3. Kontrollera att käll-PDF:en inte commitas

Den aktuella lokala källan heter:

```text
reference/SIGHI-FoodList_SV_Histamin_alphabetisch_inKategorien.pdf
```

Verifiera att en ignore-regel träffar filen:

```sh
git check-ignore -v reference/SIGHI-FoodList_SV_Histamin_alphabetisch_inKategorien.pdf
```

Kommandot ska skriva ut en regel från `.gitignore`. Kontrollera sedan att ingen
PDF eller fil under `reference/` redan är spårad:

```sh
git ls-files -- '*.pdf' '*.PDF'
git ls-files -- reference
```

Båda kommandona ska vara tomma. Om filen någon gång redan har blivit Git-spårad
räcker inte `.gitignore`. Ta då bort den **endast ur Git-indexet**, behåll den
lokalt och kontrollera på nytt:

```sh
git rm --cached -- reference/SIGHI-FoodList_SV_Histamin_alphabetisch_inKategorien.pdf
git status --short
```

Kontrollera repositoryhistoriken separat om PDF:en tidigare har pushats. Att ta
bort den i en ny commit raderar den inte automatiskt från äldre commits.

## 4. Initiera Git om det behövs

Kontrollera först:

```sh
git rev-parse --is-inside-work-tree
git branch --show-current
```

I det nuvarande checkoutet ska detta visa `true` och `main`. Om den första
kontrollen misslyckas i en ny kopia, initiera då:

```sh
git init -b main
```

Om Git saknar användaridentitet anger du din egen identitet, inte exempelvärden:

```sh
git config user.name "DITT NAMN"
git config user.email "DIN GITHUB-E-POST"
```

## 5. Lägg till filer

Lägg till repositoryts icke-ignorerade filer:

```sh
git add .
git status --short
git diff --cached --stat
```

Verifiera efter `git add` att inget under `reference/` har stagingstatus:

```sh
git diff --cached --name-only -- reference
git ls-files -- '*.pdf' '*.PDF'
```

Utdata ska vara tom. Kontrollera även att `node_modules/`, `dist/`, `.env` och
Playwrightresultat inte finns i staged-listan.

## 6. Skapa första commit

När staged-listan är granskad:

```sh
git commit -m "Initial produktionsklar version av HistaminKoll"
git log -1 --oneline
```

Commiten ska innehålla appkod, tester, dokumentation, genererad frontenddata,
auditdata och konfiguration, men inte den privata PDF:en eller `dist/`.

## 7. Skapa GitHub-repository

1. Logga in på GitHub.
2. Öppna menyn med plustecken uppe till höger och välj **New repository**.
3. Välj avsedd ägare.
4. Ange repositorynamnet `histaminkoll`.
5. Välj **Private** eller **Public** enligt projektets publiceringspolicy. Netlify
   kan använda båda när GitHub-appen får rätt behörighet.
6. Lägg inte till GitHubs README, `.gitignore` eller license i formuläret. De
   lokala filerna finns redan och en separat initial commit kan skapa onödiga
   mergekonflikter.
7. Välj **Create repository**.

Det nuvarande lokala `origin`-värdet förutsätter repositoryt
`mohammedalialhilo/histaminkoll`. Om en annan ägare används måste remoten ändras i
nästa steg.

## 8. Anslut remote

Kontrollera först befintliga remotes:

```sh
git remote -v
```

I det nuvarande checkoutet finns redan:

```text
origin  https://github.com/mohammedalialhilo/histaminkoll.git
```

Om detta är rätt repository behövs inget `remote add`. Om `origin` saknas och det
avsedda GitHub-repositoryt är det som redan är förkonfigurerat för projektet, lägg
till den så här:

```sh
git remote add origin https://github.com/mohammedalialhilo/histaminkoll.git
```

Om `origin` finns men pekar fel:

```sh
git remote set-url origin https://github.com/mohammedalialhilo/histaminkoll.git
```

Verifiera igen med `git remote -v`. Om repositoryt skapades under en annan ägare
ska `mohammedalialhilo` ersättas med den faktiska GitHub-ägaren i kommandot.

## 9. Pusha till GitHub

Pusha `main` och sätt upstream:

```sh
git push -u origin main
```

Öppna repositoryt på GitHub och kontrollera:

- att senaste commit visas;
- att `netlify.toml`, `package-lock.json`, `src/`, `scripts/`, `tests/` och `docs/`
  finns;
- att PDF-filen och `dist/` inte finns;
- att ingen `.env` eller hemlighet finns.

## 10–17. Importera GitHub-projektet i Netlify

1. Logga in på Netlify och öppna rätt teams projektöversikt.
2. Välj **Add new project**. Om din vy säger **Add new site**, välj den.
3. Välj **Import an existing project**.
4. Välj **GitHub** som Git-provider.
5. Godkänn eller justera Netlify GitHub-appens åtkomst. Ge minst åtkomst till
   repositoryt `histaminkoll`.
6. Välj repositoryt `histaminkoll`.
7. Välj branch `main` om Netlify frågar efter produktionsbranch.
8. Kontrollera att base directory är tom/repositoryroten. Projektet är inte ett
   monorepo.
9. Verifiera **Build command** exakt:

   ```text
   npm run build
   ```

10. Verifiera **Publish directory** exakt:

    ```text
    dist
    ```

11. Kontrollera att inga Functions-kataloger har lagts till automatiskt.
12. Lägg inte till environment variables; den nuvarande appen behöver inga.
13. Starta deployment med **Deploy site**, **Publish** eller den motsvarande
    deployknapp som den aktuella Netlify-vyn visar.

`netlify.toml` i repositoryroten anger Node 22 och är den versionshanterade
sanningskällan för build, publish directory, redirects och headers. UI-värdena ska
ändå kontrolleras så att en gammal eller manuell projektinställning inte pekar på
fel katalog.

## 18. Kontrollera den första sajten

1. Öppna Netlifys deploylogg.
2. Kontrollera att installationen använder Node 22.
3. Kontrollera att `npm run build` körs.
4. Kontrollera att Vite bygger appen och OCR-resurserna.
5. Kontrollera att loggen avslutas med `Dist-audit GODKÄND`.
6. Öppna den genererade HTTPS-adressen på `*.netlify.app`.
7. Kontrollera webbkonsolen efter JavaScript-, CSP- eller resursfel.
8. Genomför hela checklistan i avsnittet **Verifiering efter deployment**.

När GitHub-repositoryt är länkat skapar Netlify normalt en ny deployment vid
varje push till den konfigurerade produktionsbranchen. Pull requests kan få Deploy
Previews beroende på teamets Netlify-inställningar.

# Del 2 – Netlify CLI

Netlify CLI kan antingen koppla repositoryt till kontinuerlig deployment eller
ladda upp ett lokalt, granskat `dist/`. CLI behövs inte i applikationens
`package.json` och ska inte installeras som runtime dependency.

## Installera eller kör CLI

Officiellt installationssätt:

```sh
npm install --global netlify-cli
netlify --version
netlify login
```

Om du inte vill installera CLI globalt fungerar samma CLI via npm:

```sh
npx netlify-cli@latest --version
npx netlify-cli@latest login
```

Inloggningen öppnar webbläsaren. Commit eller dela inte CLI:s lokala token.

## Alternativ A: skapa Git-kopplad Netlify-site via CLI

Förutsättningar är en commitad och pushad GitHub-repository med korrekt `origin`.
Kör från HistaminKolls repositoryrot:

```sh
netlify init
```

Följ frågorna för att välja team, skapa eller välja projekt och konfigurera
kontinuerlig deployment. CLI läser `netlify.toml`; verifiera ändå
`npm run build` och `dist` när de visas. `netlify init` behöver GitHub-behörighet
för att skapa deploy key/webhook.

Med npx är motsvarande kommando:

```sh
npx netlify-cli@latest init
```

Använd inte `netlify init` för att av misstag skapa en andra site om projektet
redan importerades via Netlify UI. Länka då den befintliga siten i stället.

## Alternativ B: länka till en befintlig Netlify-site

Om siten redan skapats via UI:

```sh
netlify link
```

Eller med npx:

```sh
npx netlify-cli@latest link
```

Välj rätt team och HistaminKoll-site. CLI skapar normalt lokal kopplingsmetadata
i `.netlify/state.json`. Den filen innehåller site-id, inte en runtimehemlighet,
men är maskinspecifik och ska inte commitas. Kontrollera `git status`; om CLI inte
själv lagt till regeln ska `/.netlify/` läggas i `.gitignore` före nästa commit.

## Bygg och skapa en draft-deployment

Det här flödet gör det explicit att exakt den lokalt granskade builden laddas upp:

```sh
npm ci
npm run typecheck
npm run lint
npm run test:run
npm run build
netlify deploy --dir=dist --no-build
```

`netlify deploy` utan `--prod` skapar en draft-URL. `--no-build` är här
avsiktligt, eftersom `npm run build` redan har kört TypeScript, Vite och
dist-auditen. `--dir=dist` matchar `netlify.toml` uttryckligen.

Kontrollera draft-URL:en enligt efterkontrollistan. Publicera därefter samma
lokala `dist/` till produktion:

```sh
netlify deploy --dir=dist --no-build --prod
```

Motsvarande npx-kommandon är:

```sh
npx netlify-cli@latest deploy --dir=dist --no-build
npx netlify-cli@latest deploy --dir=dist --no-build --prod
```

Aktuell Netlify CLI kan även bygga automatiskt från `netlify.toml`:

```sh
netlify deploy
netlify deploy --prod
```

För HistaminKoll rekommenderas ändå det explicita `npm run build` plus
`--no-build`-flödet ovan när en redan verifierad artifact ska publiceras. Kör inte
`netlify deploy --dir=.`; det riskerar att välja fel publiceringsinnehåll.

Projektet har inga Functions, så använd inga `--functions`-flaggor.

## Tesseract och OCR efter deployment

Tesseract.js ligger inte i den initiala applikationskoden. När användaren väljer
en bild laddar webbläsaren den lazy Vite-chunken och lokala OCR-resurser från samma
Netlify-origin för layoutpasset. Samma worker återanvänds för det bekräftade
ingrediensområdets andra OCR-pass.

`vite.config.ts` emitterar:

```text
dist/assets/tesseract.esm.min-<hash>.js
dist/ocr-assets/worker.min.js
dist/ocr-assets/core/tesseract-core-lstm.wasm.js
dist/ocr-assets/core/tesseract-core-simd-lstm.wasm.js
dist/ocr-assets/core/tesseract-core-relaxedsimd-lstm.wasm.js
dist/ocr-assets/lang/swe.traineddata.gz
```

Webbläsaren väljer lämplig Tesseract-kärna efter WASM-/SIMD-stöd. Svensk
språkdata hämtas gzipad. Följande är avsiktligt:

- resurserna hämtas med GET från HistaminKolls egen domän;
- `workerBlobURL: false` använder den lokala workerfilen;
- `cacheMethod: "none"` förhindrar Tesseracts beständiga IndexedDB-cache;
- Tesseract importeras dynamiskt och belastar inte textlägets initiala laddning;
- CSP tillåter endast same-origin-anslutningar samt nödvändiga workers och
  `'wasm-unsafe-eval'`;
- inga bilder eller OCR-texter ingår i resursförfrågningarna.

Hashade `/assets/*` har lång cache. De icke-hashade `/ocr-assets/*` revalideras vid
användning så att en framtida språk- eller workerversion inte fastnar bakom en
ettårscache.

## Verifiering efter deployment

Gör kontrollen mot produktionens HTTPS-URL, inte bara Vite preview. Öppna gärna
DevTools Console och Network innan du börjar.

### Grundflöde och ratings

| Kontroll | Inmatning eller åtgärd | Förväntat resultat |
| --- | --- | --- |
| Startsida | Öppna rot-URL:en | Headern `HistaminKoll`, båda inmatningssätten och svensk information visas utan konsolfel. |
| Textinput | Skriv `broccoli` | Ingen analys sker medan texten skrivs. |
| Rating 0 | Analysera `broccoli` | Index 0, `Låg risk`, `Tolereras väl enligt källistan`, källa sida 9. |
| Rating 1 | Analysera `lök` | Index 1, `Viss risk`, `Måttlig tolerans`, källa sida 10. |
| Rating 2 | Analysera `tomat` | Index 2, `Hög risk`, `Dålig tolerans`, källa sida 11. |
| Rating 3 | Analysera `valnötter` | Index 3, `Mycket hög risk`, `Mycket dålig tolerans`, källa sida 8. |
| Okänd | Analysera `xyzokändingrediens` | Ingrediensen visas som okänd; UI lovar varken att den är säker eller farlig. |
| Blandad lista | Analysera `broccoli, lök, tomat, valnötter, xyzokändingrediens` | Alla fem visas. Totalens kända index är 3 och analysen markeras som delvis. |
| Totalindex | Analysera `broccoli, lök, tomat` | Totalindex är 2, alltså högsta bekräftade rating, inte medelvärde. |

Tryck **Rensa** mellan separata prov när det behövs. Kontrollera också att ändrad
text efter en analys markeras som inaktuell tills användaren analyserar igen.

### Symboler och processvarning

| Kontroll | Inmatning | Förväntat |
| --- | --- | --- |
| H! | `räkor` | Flaggan `H! – Färskhetskänslig`, index 2, sida 6. |
| H | `tomat` | Flaggan `H – Hög histaminhalt`. |
| A | `banan` | Flaggan `A – Andra biogena aminer`. |
| L | `lök` | Flaggan `L – Histaminfrisättare`. |
| B | `Grönt Te` | Flaggan `B – DAO-/enzymblockerare`. |
| Processvarning | `rökt fisk (all)` | Index 3 och processvarning om bearbetning/färskhet; ordet `rökt` ändrar inte källratingen. |

Öppna **Vad betyder symbolerna?** och kontrollera att samtliga fem förklaringar
finns och kan nås med tangentbord.

### Information och medicinska gränser

Kontrollera att sidan visar:

- att indexet inte är en mätning av faktisk histaminhalt;
- att individuell tolerans varierar;
- att mängd, färskhet, bearbetning och fermentering kan påverka;
- `Datakälla: SIGHI – Lista över livsmedelskompatibilitet`;
- `Dataversion: 2024-08-29`;
- ansvarsfriskrivningen
  `HistaminKoll ger generell information och ersätter inte medicinsk bedömning eller individuell rådgivning. Toleransen kan skilja sig mellan personer.`

Sidan får inte presentera ett resultat som garanterat säkert eller som diagnos.

### Mobil, kamera och bilduppladdning

1. Testa minst 360 och 390 CSS-pixlars bredd i DevTools.
2. Testa även en riktig mobiltelefon; DevTools kan inte fullt verifiera systemets
   kamera- och filväljare.
3. Kontrollera att sidan inte får horisontell scroll.
4. Växla till **Skanna ingredienslista**.
5. Kontrollera texten att bilden behandlas lokalt i webbläsaren.
6. Välj **Välj bild** och använd JPG/JPEG, PNG eller WebP under 15 MiB.
7. Kontrollera preview, filnamn och storlek.
8. På en fysisk mobil, välj **Ta foto** och kontrollera att webbläsaren
   erbjuder bakre kamera där plattformen stöder `capture="environment"`.
9. Prova även ett felaktigt filformat och en fil över 15 MiB; svenska fel ska
   visas utan att OCR startar.

### OCR och redigering

1. Välj en skarp bild med svensk ingredienstext.
2. Kontrollera att layoutpassets progress visas.
3. Bekräfta det automatiskt markerade området. Om det inte hittas, kontrollera
   att den manuella beskärningen visas och markera bara ingredienslistan.
4. Välj **Använd markerat område** och kontrollera att det andra OCR-passets
   progress visas och når avslutat läge.
5. Kontrollera Network enligt nästa avsnitt.
6. Kontrollera att endast ingredienslistan visas i den redigerbara textarean och
   att produktnamn, näringsvärden och streckkod saknas.
7. Kontrollera den kvalitativa hög-/kontrollvarningen och ändra minst ett OCR-fel.
8. Kontrollera att ingen ingrediensanalys startade automatiskt.
9. Tryck **Analysera ingredienser** och kontrollera att den korrigerade texten,
   inte den ursprungliga OCR-texten, analyseras.
10. Ta bort eller byt bild och kontrollera att gammal OCR-status återställs.

## Network test: kontrollera att bilden inte laddas upp

Gör testet i Chromium/Chrome eller annan webbläsare med motsvarande DevTools:

1. Öppna produktionssidan.
2. Öppna **DevTools → Network**.
3. Aktivera **Preserve log** om du vill behålla hela flödet och rensa sedan
   listan.
4. Växla till skanningsläget och välj en särskild testbild utan känsliga
   personuppgifter.
5. Kontrollera preview. En `blob:`-URL i DOM eller bildpreview är en lokal
   webbläsarreferens och inte en uppladdning.
6. Vänta på layoutpasset, bekräfta ingrediensmarkeringen och välj **Använd markerat
   område**. Vänta tills det beskurna OCR-passet är klart.
7. Sortera eller filtrera på **Fetch/XHR** och kontrollera även hela requestlistan.
8. Det får inte finnas någon `POST`, `PUT`, WebSocket eller request till OpenAI,
   Google, AWS, extern OCR, analytics eller annan tredjepart som innehåller bilden
   eller texten.
9. Förväntade nya requests är GET-anrop till samma HistaminKoll-origin för ungefär:

   ```text
   /assets/tesseract.esm.min-<hash>.js
   /ocr-assets/worker.min.js
   /ocr-assets/core/tesseract-core-*-lstm.wasm.js
   /ocr-assets/lang/swe.traineddata.gz
   ```

10. Markera varje relevant request och kontrollera **Headers**, **Initiator** och
    **Payload**. OCR-resursanropen ska sakna filpayload och ingredienstext.
11. Kontrollera att alla resursdomäner är samma `netlify.app`-domän eller den
    anslutna egna domänen.
12. Öppna **Application → Storage** och verifiera att appen inte har lagt bilden
    eller texten i Local Storage, Session Storage, IndexedDB eller cookies.

Det räcker inte att bara leta efter filnamnet; en uppladdning kan skicka binärdata
utan originalnamn. Kontrollera därför metod, målhost och request payload. Den
nuvarande CSP:n `connect-src 'self'` är ett extra skydd, men Network-granskningen
ska fortfarande göras efter ändringar i OCR-, lagrings- eller analyskod.

## Egen domän

1. Öppna HistaminKoll-projektet i Netlify.
2. Gå till **Domain management**.
3. Välj **Add a domain → Add a domain you already own**.
4. Ange domänen och följ verifieringen.
5. Välj Netlify DNS eller behåll extern DNS.
6. Vid extern DNS: använd instruktionerna under **Pending DNS verification** för
   just den aktuella domänen. Kopiera inte gamla generiska DNS-värden från denna
   manual.
7. Vänta på DNS-propagation och kontrollera både avsedd primärdomän och eventuell
   `www`-alias.

Sätt inte domänen som primär förrän DNS pekar rätt och HTTPS-certifikatet är
utfärdat.

## HTTPS

Netlifys genererade `*.netlify.app`-URL får HTTPS direkt. När en egen domän pekar
korrekt på Netlify försöker Netlify automatiskt utfärda och förnya ett kostnadsfritt
Netlify-hanterat Let's Encrypt-certifikat.

Kontrollera certifikatstatus under **Domain management → HTTPS**. Om certifikatet
står som väntande är felaktig eller ofullständigt propagerad DNS en vanlig orsak.
Ändra inte CSP eller lägg in egna certifikatfiler i repositoryt för att lösa ett
DNS-fel.

## Deploy history och rollback

Netlifydeployments är atomiska versioner. För rollback:

1. Öppna projektets **Deploys**-vy.
2. Välj en tidigare lyckad deployment som har verifierats.
3. Öppna deploymentens detaljsida.
4. Välj **Publish Deploy** och bekräfta.
5. Kontrollera produktionens startsida, textanalys och OCR efter rollback.

Netlify gör den tidigare deploymenten live utan en ny build. HistaminKoll har
ingen databas, så rollbacken gäller hela den statiska appen och dess bundlade
dataset/OCR-resurser. En senare Git-triggerad produktionsdeployment kan skriva
över rollbacken. Gör därför även en korrigerande eller återställande Git-commit
om den felaktiga koden ligger kvar på `main`.

## Deployment när SIGHI-data uppdateras

Käll-PDF:en ska fortfarande vara lokal och gitignorerad. Det som deployas är den
granskade frontendprojektionen och inte PDF-filen.

1. Följ hela dataflödet i `docs/UTVECKLINGSMANUAL.md`, avsnitt 10.
2. Byt den lokala PDF:en och granska legitim källa, dokumentdatum, sidantal,
   tabellstruktur, legend och SHA-256.
3. Uppdatera förväntade källinvariants och synlig dataversion endast efter
   manuell kontroll.
4. Kör:

   ```sh
   python -m pip install -r requirements-data.txt
   npm run data:extract
   npm run data:validate
   ```

5. Läs hela `docs/DATA_AUDIT.md`.
6. Granska alla `review_needed`, exkluderade rader, källsymboler,
   ratingkonflikter och manuella stickprov i
   `data/generated/extraction-review.json`.
7. Jämför genererade filer:

   ```sh
   git diff -- data/generated/sighi.sv.json data/generated/extraction-review.json src/data/sighi.sv.json docs/DATA_AUDIT.md
   ```

8. Kör hela test- och buildpipelinen:

   ```sh
   npm run typecheck
   npm run lint
   npm run test:run
   npm run test:e2e
   npm run build
   ```

9. Commit och pusha genererad data, audit, kod och teständringar. Commit inte
   käll-PDF:en.
10. GitHub-kopplad Netlify bygger automatiskt. Använd annars CLI-flödet med ett
    nytt granskat `dist/`.
11. Kontrollera deployloggen, synlig `Dataversion`, ratings, symboler, källsidor,
    okända ingredienser, processvarning, Network och OCR på den nya deploymenten.
12. Rolla tillbaka om builden går igenom men efterkontrollen visar en
    datamässig eller medicinsk avvikelse.

Publicera inte en ny datafil bara för att extraktionsscriptet kunde läsa PDF:en.
Audit och manuell granskning är en del av deploymentbeslutet.

## Felsökning

### `npm run build` misslyckas

Builden består av TypeScript, Vite och dist-audit. Identifiera fasen i loggen:

```sh
npm run typecheck
npm run lint
npm run test:run
npm run build
```

- TypeScriptfel ska rättas i källan; stäng inte av strict-regler.
- Vitefel runt Tesseract betyder ofta ofullständig `npm ci` eller ändrade
  paketsökvägar.
- `DIST-AUDIT MISSLYCKADES` betyder att nödvändig OCR-fil saknas eller att något
  förbjudet håller på att publiceras. Försvaga inte auditen utan granskning.

### Fel Node-version

Netlify ska läsa `NODE_VERSION = "22"` från `netlify.toml`. Lokalt:

```sh
nvm use
node --version
```

Versionen måste ligga inom `>=22.12.0 <23`. Om Netlify använder en annan version,
kontrollera att `netlify.toml` ligger i repositoryroten och att fel base directory
inte valts.

### `dist` saknas

`dist/` skapas först av builden och är korrekt gitignorerat.

```sh
npm ci
npm run build
```

För UI-deployment ska Netlify bygga `dist` själv. För CLI med `--no-build` måste
du köra `npm run build` först. Ladda aldrig upp repositoryroten som publish
directory.

### Blank sida

1. Öppna Console och Network.
2. Kontrollera att `index.html` och den hashade appfilen under `/assets/` svarar
   med 200 och rätt innehållstyp.
3. Kontrollera CSP-fel.
4. Kontrollera att publish directory är `dist`, inte `public`, `src` eller
   repositoryroten.
5. Kontrollera att Vite bygger för webbplatsroten och att inga lokala filvägar
   eller localhost-URL:er införts.
6. Kör samma artifact lokalt med:

   ```sh
   npm run build
   npm run preview
   ```

### SPA-länk ger 404

Kontrollera att följande redirect finns i den deployade `netlify.toml`:

```toml
[[redirects]]
  from = "/*"
  to = "/index.html"
  status = 200
```

Kontrollera att Netlify använder repositoryroten som base directory och att
`netlify.toml` inte ligger utanför den valda basen. Efter rättning, trigga en ny
deployment. Observera att en begäran till en fil som inte finns kan få SPA:ns
HTML med status 200; status 200 är därför inte bevis för att exempelvis en PDF
har publicerats.

### OCR worker error

Öppna Network och kontrollera:

```text
/ocr-assets/worker.min.js
```

Filen ska komma från samma origin, svara med JavaScript och inte blockeras av
CSP. Kontrollera att `worker-src 'self' blob:` finns i den deployade
Content-Security-Policy och att `workerBlobURL: false` fortfarande används.
`npm run build` ska stoppa deploymenten om workerfilen saknas i `dist`.

### WASM loading error

Kontrollera vilken av kärnvarianterna webbläsaren försöker hämta under:

```text
/ocr-assets/core/
```

Kontrollera 200-svar, rätt JavaScriptinnehåll och att CSP:s `script-src` innehåller
`'wasm-unsafe-eval'`. Alla tre kompatibilitetsvarianter ska finnas i `dist`.
Ändra inte `corePath` till en CDN som genväg; det bryter den lokala
integritetsmodellen.

### Cacheproblem

1. Prova hård omladdning med **Disable cache** aktiverat i DevTools.
2. Kontrollera om felet gäller en hashad `/assets/*`-fil eller en revaliderad
   `/ocr-assets/*`-fil.
3. Kontrollera att `index.html` inte serveras med lång immutable cache.
4. Kontrollera response headers mot `netlify.toml`.
5. Skapa en ny deployment i stället för att skriva över filer utanför Netlifys
   deployflöde.
6. Vid misstänkt gammal Netlify-buildcache, använd Netlifys möjlighet att rensa
   buildcache och göra om deploymenten; kontrollera därefter den nya deployloggen.

HistaminKoll registrerar ingen service worker, så en gammal appversion ska inte
felsökas som en PWA-cache.

### Datasetproblem

Symtom kan vara det svenska felet att ingrediensdatabasen inte kunde läsas,
felaktigt postantal eller oväntade ratings.

```sh
npm run data:validate
npm run test:run
npm run build
```

Frontendens runtimevalidering kräver för nuvarande version 936 poster,
dokumentdatum `2024-08-29`, sidorna 4–28 och en dokumenterad
granskningsmarkering. Handredigera inte `src/data/sighi.sv.json`. Regenerera via
`npm run data:extract`, läs auditrapporten och granska diffen enligt dataflödet.

### CLI är länkat till fel Netlify-site

Kontrollera valet innan produktion deployas. Koppla om interaktivt:

```sh
netlify link
```

Kör en draft-deployment först och kontrollera dess URL. Använd inte `--prod`
förrän rätt team, site och draft har verifierats.

## Slutkontroll före produktionspublicering

- [ ] Node 22 används.
- [ ] `npm ci` är genomförd från `package-lock.json`.
- [ ] Dataaudit och `review_needed` är granskade.
- [ ] Typecheck, lint, Vitest, E2E och build är gröna.
- [ ] Dist-auditen är godkänd.
- [ ] Käll-PDF, `reference/`, `.env`, `node_modules/` och `dist/` är inte Git-spårade.
- [ ] GitHub-repository och `origin` är rätt.
- [ ] Netlify bygger med `npm run build` och publicerar `dist`.
- [ ] Inga runtime-hemligheter eller API-nycklar har lagts till.
- [ ] Startsida, ratings, okänd ingrediens, blandad lista och totalindex är testade.
- [ ] H!, H, A, L, B och processvarning är testade.
- [ ] Mobil, kamera, bilduppladdning, OCR och OCR-redigering är testade.
- [ ] Network visar endast same-origin GET-anrop för OCR-resurser och ingen
      bilduppladdning.
- [ ] Disclaimer, datakälla och dataversion är korrekta.
- [ ] HTTPS och eventuellt custom domain fungerar.
- [ ] En känd tidigare deployment finns tillgänglig för rollback.

## Officiell plattformsdokumentation

UI- och CLI-benämningar kan ändras över tid. Kontrollera vid behov mot:

- [GitHub: skapa ett repository](https://docs.github.com/en/repositories/creating-and-managing-repositories/creating-a-new-repository)
- [GitHub: hantera remotes](https://docs.github.com/en/get-started/git-basics/managing-remote-repositories)
- [Netlify: importera ett befintligt repository](https://docs.netlify.com/welcome/add-new-site/)
- [Netlify CLI: komma igång](https://docs.netlify.com/api-and-cli-guides/cli-guides/get-started-with-cli/)
- [Netlify CLI: deploy-kommandot](https://cli.netlify.com/commands/deploy/)
- [Netlify: anslut egen domän](https://docs.netlify.com/manage/domains/manage-domains/assign-a-domain-to-your-site-app/)
- [Netlify: HTTPS](https://docs.netlify.com/manage/domains/secure-domains-with-https/https-ssl/)
- [Netlify: deployhistorik och rollback](https://docs.netlify.com/deploy/manage-deploys/manage-deploys-overview/)
