# Integritet

HistaminKoll är en statisk klientapplikation. Ingrediensanalys och
textigenkänning sker i användarens webbläsare; projektet har ingen backend,
databas eller serverfunktion för användarinnehåll.

## Uppgifter som behandlas

- Manuellt inskriven ingredienstext finns endast i React-komponentens arbetsminne.
- En vald bild finns tillfälligt som `File`, `Blob`, canvas och en objekt-URL i
  webbläsarens arbetsminne.
- OCR-texten finns endast i komponentens arbetsminne tills sidan lämnas eller
  laddas om.

Koden skriver inte bild eller ingredienstext till `localStorage`, `sessionStorage`,
IndexedDB, cookies eller någon databas. Objekt-URL:en återkallas när bilden tas
bort, ersätts eller komponenten avmonteras.

## Lokal OCR och nätverk

Tesseract.js importeras dynamiskt först när användaren väljer att läsa en bild.
Worker, WebAssembly-kärna och svensk språkmodell hämtas då som statiska filer från
samma origin under `/ocr-assets/`. Bilden eller den avlästa texten skickas inte med
i dessa förfrågningar. Tesseracts beständiga cache är avstängd med
`cacheMethod: "none"`.

Netlifys innehållssäkerhetspolicy begränsar nätverksanslutningar till samma origin.
Det finns ingen analytics, annonsering, telemetri eller tredjepartstagg i
applikationen.

Som för alla webbplatser behandlar webbhotellet vanliga anslutningsuppgifter när
HTML, JavaScript och andra statiska filer levereras, exempelvis IP-adress och
HTTP-metadata. Dessa förfrågningar innehåller inte ingrediensbilden eller
ingredienstexten.

## Verifiering

Det verkliga OCR-E2E-testet kör produktionsbyggets worker, WASM och språkmodell och
kontrollerar att inga externa nätverksanrop görs samt att `localStorage` och
IndexedDB förblir tomma. Kör:

```sh
npm run test:e2e
```

Vid framtida ändringar ska sökning efter nätverks-, lagrings- och analytics-API:er
ingå i granskningen. Integritetstexten i gränssnittet får bara behållas så länge
dessa egenskaper fortfarande verifieras.
