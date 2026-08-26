# HistaminKoll

## Användarmanual

HistaminKoll hjälper dig att få en tydlig översikt över ingredienser i livsmedel.
Du kan skriva in en ingredienslista eller läsa text från ett foto. Manualen visar
hur du använder båda sätten och hur resultatet ska tolkas.

## 1. Vad är HistaminKoll?

HistaminKoll jämför ingredienser med ett svenskt, SIGHI-baserat dataset för
histaminkompatibilitet. För varje ingrediens försöker appen hitta en tillförlitlig
träff och visar sedan informationen som finns i källistan.

Appen kan hjälpa dig att:

- få en samlad översikt över en ingredienslista;
- se histaminkompatibilitetsindex för ingredienser som hittas;
- se vilka ingredienser som inte kunde identifieras;
- uppmärksamma symboler och anmärkningar från källistan;
- läsa ingredienstext från en bild och rätta texten före analys.

HistaminKoll diagnostiserar inte histaminintolerans. Resultatet är generell
information och inte en medicinsk bedömning av dig eller dina symtom.

## 2. Histaminkompatibilitetsindex

Indexet visar tolerans och kompatibilitet enligt källistan. Färg, index och text
visas tillsammans, så att du inte behöver tolka resultatet enbart från färgen.

| Index | Färg | Förenklad risknivå | Förklaring |
| --- | --- | --- | --- |
| 0 | Grön | Låg risk | Tolereras väl enligt källistan |
| 1 | Gul | Viss risk | Måttlig tolerans |
| 2 | Orange | Hög risk | Dålig tolerans |
| 3 | Röd | Mycket hög risk | Mycket dålig tolerans |
| ? | Grå | Osäkert | Otillräcklig eller motsägelsefull information |
| - | Grå | Kan inte bedömas generellt | Ingen generell bedömning möjlig |

**Indexet är inte en mätning av hur mycket histamin ett livsmedel innehåller.**
Det är ett kompatibilitetsindex baserat på uppgifter i källistan. Det säger inte
med säkerhet hur just du kommer att reagera.

## 3. Skriva ingredienser

Så här analyserar du en ingredienslista som text:

1. Öppna HistaminKoll.
2. Välj **Skriv ingredienser**.
3. Kopiera ingrediensförteckningen från den källa du använder. Du kan också skriva
   ingredienserna själv.
4. Klistra in texten i fältet **Ingrediensförteckning**.
5. Kontrollera att texten är fullständig och läsbar.
6. Tryck på **Analysera ingredienser**. Appen analyserar inte automatiskt medan
   du skriver.
7. Läs totalindexet i kortet **Histaminkompatibilitetsindex**.
8. Läs resultatet för varje ingrediens längre ned på sidan.

Du kan klistra in en vanlig ingrediensförteckning, till exempel:

```text
Ingredienser: vatten, vetemjöl, tomat, citronsyra (E330)
```

Kommatecken, semikolon och radbrytningar kan användas mellan ingredienser.
Procenttal och text inom parentes kan också finnas med.

Tryck på **Rensa** om du vill tömma textfältet och börja om. Om du ändrar texten
efter en analys talar appen om att resultatet är inaktuellt. Tryck då på
**Analysera ingredienser** igen.

## 4. Skanna ingredienslista

HistaminKoll kan läsa ingredienstext från JPG-, JPEG-, PNG- och WebP-bilder som är
högst 15 MB.

1. Välj **Skanna ingredienslista**.
2. Tryck på **Välj bild** för att välja ett foto från enheten, eller **Ta foto**
   för att använda kameran där webbläsaren stöder det.
3. Vänta medan appen söker efter ingredienslistan lokalt i bilden.
4. Om listan hittas: kontrollera markeringen och välj **Använd markerat område**
   eller **Justera område**.
5. Om listan inte hittas: flytta markeringen och finjustera vänsterkant,
   överkant, bredd och höjd så att bara ingredienslistan är med. Välj sedan
   **Använd markerat område**.
6. Läs texten i fältet **Avlästa ingredienser**.
7. Rätta fel, saknade tecken och felaktiga radbrytningar.
8. Tryck på **Analysera ingredienser**.
9. Läs totalindexet och resultaten per ingrediens.

OCR betyder optisk textigenkänning, alltså att text läses från en bild. OCR kan
göra fel även om bilden ser tydlig ut. Appen analyserar därför aldrig den avlästa
texten automatiskt. Du får alltid möjlighet att kontrollera och ändra texten
först.

Om textigenkänningen är osäker visas varningen:

> Kontrollera texten noggrant – delar av texten kunde vara svåra att läsa.

För bättre avläsning:

- fotografera etiketten rakt framifrån;
- använd jämnt och bra ljus;
- undvik reflexer och skuggor;
- håll texten skarp och tillräckligt stor i bilden;
- försök få med bara den del som innehåller ingrediensförteckningen.

Du kan använda **Rensa text** för att tömma OCR-texten eller **Ta bort bild** för
att ta bort den valda bilden från arbetsvyn.

## 5. Resultatet

### Totalindex

Den tydliga resultatsammanfattningen visar produktens kända
histaminkompatibilitetsindex. Totalindexet bygger på det högsta bekräftade
numeriska indexvärdet bland huvudingredienserna. Det är inte ett medelvärde.

Exempel:

- index 0, 0 och 1 ger totalindex 1;
- index 0, 1 och 2 ger totalindex 2;
- index 0 och 3 ger totalindex 3.

Om ingen ingrediens kan få ett känt numeriskt index visas **Kan inte bedömas** i
stället för index 0.

### Resultat per ingrediens

Varje identifierad ingrediens kan visa:

- namnet i källistan;
- texten som du skrev eller som OCR läste;
- index, risketikett och förklaring;
- kategori och eventuell underkategori;
- procenttal om ett sådant fanns i din text;
- symboler från källistan;
- källans anmärkning, om en sådan finns;
- hänvisning till SIGHI och källsida.

Ingredienserna grupperas efter resultat, från mycket hög risk till låg risk samt
osäkra och okända resultat.

### Färger

Grön, gul, orange, röd och grå hjälper till att skilja indexnivåerna åt. Läs
alltid även indexet och textetiketten. Färgen är inte en individuell rekommendation.

### Okända och möjliga träffar

En okänd ingrediens visas alltid och kastas inte bort. Om appen hittar en möjlig
men inte tillräckligt säker träff visas den som **Möjlig matchning** tillsammans
med möjliga kandidater. En möjlig träff räknas inte som bekräftad och påverkar
inte totalindexet.

### Härledda bedömningar

Om en produktform saknar en egen källpost men har en tydlig basingrediens kan den
visas som **Härledd bedömning**. Exempel: om `tomat` har index 2 kan
`tomatpuré` bedömas från tomat och behålla index 2. Resultatet visar
**Härledd från**, ärvda symboler samt den verkliga SIGHI-posten och källsidan.
Det betyder inte att SIGHI uttryckligen har en post för tomatpuré.

En explicit SIGHI-post vinner alltid över härledning. Flera tydligt identifierade
basingredienser använder den högsta ratingen, aldrig ett genomsnitt. Om någon del
är okänd sänks inte den kända nivån, men analysen markeras som ofullständig.

### Delvis analys

Om en eller flera ingredienser inte hittas visas rubriken **Delvis analys** och
antalet ingredienser som inte kunde matchas tillförlitligt, exempelvis:

> 1 ingrediens kunde inte matchas tillförlitligt.

Det kända totalindexet kan fortfarande visas, men analysen omfattar då inte alla
ingredienser. Om källistan innehåller `?` eller `-` kan appen också tala om att
resultatet innehåller information utan numeriskt index.

### Kommentarer och varningar

En anmärkning märkt **Källans anmärkning** kommer från källistan. En
processvarning berättar att bearbetning eller färskhet kan påverka resultatet.
Sådana texter ändrar inte automatiskt ingrediensens källindex och är inte en
personlig rekommendation.

## 6. Symboler

Öppna **Vad betyder symbolerna?** i resultatet för att se förklaringarna.

| Symbol | Betydelse |
| --- | --- |
| H! | Färskhetskänslig |
| H | Hög histaminhalt |
| A | Andra biogena aminer |
| L | Histaminfrisättare |
| B | DAO-/enzymblockerare |

Symbolerna återger information från källistan. De är inte i sig ett besked om att
du kommer eller inte kommer att få symtom.

### H! – Färskhetskänslig

H! uppmärksammar att färskhet och förvaring är särskilt viktiga för den aktuella
källposten.

### H – Hög histaminhalt

H återger källistans markering för hög histaminhalt. Det är inte en mätning av
histaminhalten i just den förpackning eller maträtt som du analyserar.

### A – Andra biogena aminer

A betyder att källistan markerar andra biogena aminer.

### L – Histaminfrisättare

L betyder att källistan markerar ingrediensen som histaminfrisättare.

### B – DAO-/enzymblockerare

B betyder att källistan markerar en möjlig blockering av DAO eller andra enzymer
som deltar i histaminnedbrytning.

## 7. Okända ingredienser

**Okänd betyder inte säker eller farlig.**

En saknad källpost betyder framför allt inte index 0. Index 0 visas bara för en
explicit post med index 0 eller en tydlig härledning från en verifierad
basingrediens med index 0.

Det betyder bara att HistaminKoll inte kunde matcha ingrediensen tillförlitligt
mot databasen. Det kan bland annat bero på att:

- ingrediensen saknas i den aktuella källversionen;
- ett varumärkesnamn eller en sammansatt beteckning används;
- texten innehåller ett stavfel;
- OCR har läst texten fel;
- flera möjliga källposter finns och appen inte kan välja en säkert.

Kontrollera stavningen och jämför med originaletiketten. Om du använde en bild kan
du rätta OCR-texten och analysera igen. Gissa inte ett index för en ingrediens som
fortfarande visas som okänd.

## 8. Färskhet och bearbetning

Toleransen kan påverkas av mer än ingrediensens namn. Exempel på faktorer är:

- färskhet;
- förvaring och lagring;
- fermentering;
- mognad;
- torkning, rökning, syrning och annan bearbetning;
- mängden som används.

HistaminKoll känner igen vissa processord, till exempel `fermenterad`, `lagrad`,
`rökt`, `torkad`, `inlagd` och `syrad`. När ett sådant ord hittas kan appen visa
en processvarning. Varningen ändrar inte automatiskt SIGHI-indexet.

En ingrediens med samma grundnamn kan därför behöva bedömas olika beroende på
färskhet, produktionssätt, förvaring och individuell tolerans. HistaminKoll känner
inte till den verkliga åldern eller förvaringshistoriken för din produkt.

## 9. Kan innehålla spår av

Text efter **kan innehålla spår av** eller **kan innehålla** hålls separat från
huvudingredienserna. Spårinformationen påverkar inte huvudingrediensernas
totalindex.

HistaminKoll är inte ett allergiverktyg. Tolka aldrig HistaminKolls
histaminanalys som en ersättning för allergivarningar på förpackningen. Om du
behöver undvika ett ämne på grund av allergi ska du följa den fullständiga
allergiinformationen och relevant individuell rådgivning, oavsett vilket
histaminresultat appen visar.

## 10. Integritet

Bildanalysen sker lokalt i din webbläsare med Tesseract.js. I den nuvarande
versionen gäller följande:

- bilden behandlas lokalt på din enhet;
- bilden skickas inte till en server eller extern OCR-tjänst för analys;
- inget konto eller någon inloggning krävs;
- bilden sparas inte permanent av HistaminKoll;
- ingredienstexten skickas inte till en analysserver;
- HistaminKoll använder inga webbanalysverktyg eller annonser.

Den valda bilden och den avlästa texten finns tillfälligt i webbläsarens
arbetsminne medan du använder sidan. Bildens lokala förhandsvisning tas bort när
du byter eller tar bort bilden eller när sidan stängs eller laddas om.
HistaminKoll skriver inte bilden till webbläsarens lokala lagring, IndexedDB,
databas eller annat permanent applager.

När OCR startar hämtar webbläsaren själva textigenkänningsprogrammet och den
svenska språkmodellen som statiska filer från samma webbplats. Bilden följer inte
med i de hämtningarna.

## 11. Begränsningar

Tänk på följande när du läser ett resultat:

- individuell tolerans varierar mellan personer;
- mängden av en ingrediens kan spela roll;
- färskhet och förvaring kan spela roll;
- fermentering, mognad och annan bearbetning kan spela roll;
- vissa ingredienser saknas eller kan inte matchas tillförlitligt;
- sammansatta ingrediensnamn kan vara svåra att tolka;
- OCR kan läsa bokstäver, siffror, procenttal och skiljetecken fel;
- källistan och HistaminKolls dataset kan uppdateras;
- appen känner inte till din medicinska historia, dina symtom eller din
  individuella tolerans;
- appen mäter inte innehållet i den verkliga produkten.

Kontrollera alltid ingredienstexten, särskilt när den kommer från ett foto. Läs
även okända, osäkra och delvisa resultat i stället för att bara titta på
totalindexet.

## 12. Medicinsk ansvarsfriskrivning

HistaminKoll ger generell information och ersätter inte medicinsk bedömning eller
individuell rådgivning. Toleransen kan skilja sig mellan personer.

Använd inte appen för att själv ställa diagnos eller som garanti för att ett
livsmedel kan ätas utan besvär. Om du behöver hjälp att bedöma symtom, allergier,
kost eller behandling ska du vända dig till kvalificerad hälso- och sjukvård för
individuell vägledning.

## 13. Datakälla

**Datakälla:** SIGHI – Lista över livsmedelskompatibilitet

**Källversion:** 2024-08-29

HistaminKoll återger ett SIGHI-baserat histaminkompatibilitetsindex och
källsymboler. Källversionen visas också i appens avsnitt **Så fungerar indexet**
som **Dataversion: 2024-08-29**.

## 14. Vanliga frågor

### Betyder index 0 att produkten är garanterat säker?

Nej. Index 0 betyder **Tolereras väl enligt källistan** och visas med den
förenklade nivån **Låg risk**. Det är ingen garanti för individuell tolerans.
Mängd, färskhet, bearbetning och personliga förutsättningar kan påverka.

### Kommer alla reagera på index 3?

Nej. Index 3 betyder **Mycket dålig tolerans** enligt källistan och visas som
**Mycket hög risk**. Det förutsäger inte med säkerhet hur en viss person kommer
att reagera. Individuell tolerans varierar.

### Varför hittas inte en ingrediens?

Ingrediensen kan saknas i datasetet, vara skriven på ett annat sätt, ingå i ett
sammansatt produktnamn eller innehålla ett stav- eller OCR-fel. Appen använder
försiktig matchning för att undvika att en osäker kandidat presenteras som säker
träff.

### Varför blev texten från bilden fel?

OCR kan påverkas av oskärpa, liten text, böjd förpackning, reflexer, svagt ljus,
ovanligt typsnitt och täta textrader. Jämför alltid med originalbilden och rätta
texten innan du analyserar.

### Varför kan samma typ av mat tolereras olika?

Mängd, färskhet, lagring, mognad, fermentering, bearbetning och den enskilda
personens tolerans kan skilja sig. Appen känner inte till alla dessa omständigheter
för den produkt du har framför dig.

### Kan HistaminKoll diagnostisera histaminintolerans?

Nej. HistaminKoll jämför ingredienser med ett dataset. Appen undersöker inte dig,
bedömer inte symtom och kan inte ställa diagnos.

### Laddas mitt foto upp?

Nej. I den nuvarande versionen behandlas fotot lokalt i webbläsaren och skickas
inte till en server för analys. Bilden sparas inte permanent av HistaminKoll.

### Vad gör jag om jag hittar ett datafel?

Kontrollera först stavningen, originaletiketten och om OCR-texten blev rätt.
Anteckna sedan ingrediensens namn, det visade indexet, källsidan och
källversionen. Kontakta den som ansvarar för den HistaminKoll-webbplats du
använder via den kontaktväg där du fick tillgång till appen. Den nuvarande appen
har ingen inbyggd rapportknapp. Utgå inte från den misstänkta uppgiften innan den
har kontrollerats mot källistan.

## 15. Snabbstart

1. Välj **Skriv ingredienser** och klistra in listan, eller välj
   **Skanna ingredienslista**, välj en bild och bekräfta ingrediensmarkeringen.
2. Kontrollera texten och rätta eventuella OCR-fel.
3. Tryck **Analysera ingredienser**.
4. Läs totalindexet, varje ingrediens samt okända och delvisa resultat.
5. Kom ihåg att indexet beskriver kompatibilitet enligt källistan och inte är en
   diagnos eller garanti för individuell tolerans.
