# Lokal, ingrediensavgränsad OCR

OCR körs lokalt i webbläsaren med Tesseract.js och den svenska språkmodellen
`swe`. Ingen bild eller OCR-text skickas till en backend eller extern
bildanalystjänst.

Flödet är avsiktligt tvådelat:

1. `preprocessImage.ts` orienterar och storleksbegränsar källbilden.
2. `performLayoutOcr.ts` kör `PSM.AUTO` med block-, stycke-, rad-, ord- och
   bounding-box-data.
3. `detectIngredientRegion.ts` kräver en konservativ svensk/nordisk/engelsk
   ingrediensrubrik, följer relaterade rader och stoppar vid nästa tydliga
   förpackningssektion eller näringsdata.
4. Användaren bekräftar den föreslagna regionen eller justerar en manuell
   beskärning. Saknad rubrik ger aldrig analys av hela etiketten.
5. `cropIngredientRegion.ts` skalar upp den lilla textregionen och skapar en
   färgvariant samt en varsamt kontrastnormaliserad och skärpt gråskalevariant.
6. `performIngredientOcr.ts` kör `PSM.SINGLE_BLOCK` på beskärningen. Den förbättrade
   varianten körs bara när färgvariantens resultat är osäkert.
7. `extractIngredientSection.ts` tar bort rubrik, stopprubriker, näringstabell,
   streckkod och fristående förpackningsnummer men bevarar svenska tecken,
   procent, parenteser och E-nummer.
8. Endast typad `IngredientText` visas för granskning och kan lämnas till
   analyskomponenten. `RawOcrText` från layoutpasset är en separat, inkompatibel
   typ.

`tesseractWorker.ts` återanvänder en worker mellan de två passen och flera försök
under samma sidbesök. Workern avslutas vid `pagehide`. Worker, WebAssembly-kärna
och språkdata publiceras av Vite under `/ocr-assets/` från versionslåsta
npm-paket. `cacheMethod: "none"` hindrar beständig Tesseract-cache i IndexedDB.

En tillfällig objekt-URL används bara för förhandsvisning och återkallas när bilden
byts, tas bort eller komponenten avmonteras. Canvasytor krymps efter användning så
att mobilens bildminne kan frigöras.
