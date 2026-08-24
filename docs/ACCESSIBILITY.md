# Tillgänglighet

HistaminKoll är byggd med WCAG 2.2 nivå AA som mål. Dokumentet beskriver det som
har kontrollerats i projektet; det är inte en certifiering av alla kombinationer av
webbläsare och hjälpmedel.

## Implementerat och granskat

- Svenskt sid- och gränssnittsspråk, semantiska landmärken och en konsekvent
  rubrikhierarki.
- Skipplänk till ett fokuserbart huvudinnehåll.
- Synliga etiketter för textfält och filväljare samt kompletterande hjälptext och
  svensk feltext.
- Analysresultat annonseras med `aria-live`; validerings-, data- och OCR-fel har
  `role="alert"`, och OCR-förlopp har `role="status"` och ett namngivet
  `progress`-element.
- Samtliga index visas med siffra eller tecken, textetikett och tillgängligt namn.
  Färg används inte som enda informationsbärare.
- Tydlig `:focus-visible`-markering och minst 44 pixlar höga primära
  interaktionsytor. Flödet kan användas med tangentbord.
- Sidzoom är inte begränsad i viewport-inställningen. Text och resultat kan radbrytas
  utan att innehåll klipps.
- Responsivt E2E-test körs vid 320, 360, 390, 430, 768, 1 024 och 1 440 pixlar och
  söker efter horisontellt överflöd. 320-pixlarsprofilen kontrollerar även reflow
  som proxy för 400 procent zoom på en 1280-pixlars vy.
- Rörelse stängs i praktiken av när `prefers-reduced-motion: reduce` är aktivt.
- Text-, status- och fokusfärgerna har granskats för kontrast mot sina avsedda
  bakgrunder.

## Tangentbordsflöde

Tabb flyttar fokus till skipplänk, inmatningsval, fält och knappar i visuell
ordning. Enter eller mellanslag aktiverar knappar. Den expanderbara
symbolförklaringen använder det inbyggda elementet `details`, vilket ger
webbläsarens normala tangentbordsbeteende.

När ett formulär skickas utan användbar text flyttas fokus tillbaka till det
felaktiga fältet. Ett lyckat resultat annonseras utan att fokus oväntat flyttas
från användarens aktuella kontroll.

## Fortsatt manuell kontroll

Inför större visuella eller interaktiva ändringar bör flödet provas med minst
VoiceOver/Safari och NVDA/Firefox eller NVDA/Chrome, vid 200–400 procent zoom och
med operativsystemets högkontrastläge. Den systemstyrda kamera- och filväljaren
ligger utanför applikationens kontroll och behöver provas på de mobila enheter som
ska stödjas.

Automatiska tester ersätter inte testning med faktiska hjälpmedel. Kör projektets
kontroller med:

```sh
npm run test:run
npm run test:e2e
```
