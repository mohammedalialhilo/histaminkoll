# Dataaudit för SIGHI SV

Detta dokument genereras av `scripts/extract-sighi-data.py`. Den enda källan för
ratings, markeringar, svenska beteckningar och kommentarer är den lokala PDF-filen.

## Källa och omfattning

- Fil: `reference/SIGHI-FoodList_SV_Histamin_alphabetisch_inKategorien.pdf`
- Dokumentdatum: `2024-08-29`
- SHA-256: `ff3056b11b0f47af8f150d77f5dde5b14eecef11aab154e9f999fe95339745dd`
- PDF-sidor: 32
- Introduktionssidor: 1–3
- Relevanta tabellsidor: 4–28 (25 sidor)
- Tomma tabellsidor: 29, 30, 31, 32
- Inspekterade tabellrader, exklusive rubrikrader: 1127
- Extraherade poster: 936
- Poster med `review_needed`: 1
- Exkluderade källrader som kräver granskning: 1

## Extraktionsmetod

Tabellernas horisontella och vertikala linjer identifieras med pdfplumber. Varje
rad beskärs efter PDF-koordinater och de åtta cellerna läses separat. Kategori och
underkategori identifieras genom källans rubrikfont och indrag. Visuella radbrytningar
slås ihop, men den svenska beteckningens ord, skiftläge och diakritiska tecken bevaras.

Rating och alla H!/H/A/L/B-kolumner sparas både i den förenklade modellen och som
exakta källkolumner. Ett frågetecken i källan bevaras som osäker kolumninformation
och omvandlas inte till en positiv trigger.

## Granskningspunkter

- PDF-sida 6 innehåller ett fristående `!` i kolumnen Frisättare för cornflakes.
  Symbolen definieras inte i dokumentets legend. Den sparas ordagrant, ges ingen
  medicinsk tolkning och posten markeras `review_needed`.
- PDF-sida 16 innehåller en rad med rating `0` men utan svensk beteckning. Raden
  finns i granskningsrapporten men blir ingen datapost eftersom ett namn inte får
  gissas.

Fullständiga koordinater, råceller och sidbokföring finns i
`data/generated/extraction-review.json`.

## Aliasaudit

- Unika normaliserade söktermer: 1816
- Termer som delas av flera poster: 498
- Delade termer med olika ratings: 21

Delade alias och ratingkonflikter är rapporterade som källnära observationer, inte
automatiskt sammanslagna poster. Det minskar risken för falska träffar.

## Manuella regressionsstickprov

Förväntningarna nedan är manuellt avlästa mot PDF-tabellen och verifieras vid varje
extraktion, inklusive svenska å, ä och ö.

| Område | PDF-sida | Beteckning SV | Rating | Kontroll |
| --- | ---: | --- | ---: | --- |
| Ägg | 4 | ägg, hönsägg, hela ägg | 1 | Godkänd |
| Mjölkprodukter | 4 | mjölk, pastöriserad | 0 | Godkänd |
| Kött | 5 | nötkött (färsk) | 0 | Godkänd |
| Fisk | 6 | fisk (fryst eller nyfångad) | 0 | Godkänd |
| Skaldjur | 6 | räkor | 2 | Godkänd |
| Spannmål | 7 | havre, havreflingor, havregryn | 0 | Godkänd |
| Nötter | 8 | valnötter | 3 | Godkänd |
| Grönsaker | 9 | broccoli | 0 | Godkänd |
| Frukt | 12 | äpple | 0 | Godkänd |
| Drycker | 18 | Kaffe | 1 | Godkänd |
| E-nummer | 21 | E211,Natriumbensoat | 2 | Godkänd |
| Tillsatser | 19 | bensoesyra, E210 | 2 | Godkänd |
| Bredningar och mixar | 28 | Choklad, ljus/mörk | 2 | Godkänd |

## Reproducera

```sh
python -m pip install -r requirements-data.txt
npm run data:extract
npm run data:validate
```

`src/data/sighi.sv.json` skrivs som en validerad publik projektion. Den innehåller
de medicinska värden och källsidor som frontend behöver, men inte PDF-sökväg,
källhash, extraktionsbokföring, tabellrader eller interna granskningsorsaker.
Frontendanalys och OCR ingår inte i denna datapipeline.
