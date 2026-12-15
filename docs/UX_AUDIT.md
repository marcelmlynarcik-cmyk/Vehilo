# Vizuální a uživatelský audit Vehila

Výchozí verze `ab4c7b2`. Cílem je rychle přidat první auto, najít poslední záznam, pochopit náklady a bezpečně spravovat účet.

## Rozsah a metoda

Lokální Chromium, syntetický účet, jeden Golf, čtyři tankování, výdaj, servis, doklad a připomínka. Celkem 102 zobrazení před úpravami. Veřejná část měla 10 adres při šířkách 390 a 1366 px, aplikace 19 adres a pět otevřených formulářů při 320, 390 a 1366 px, navíc 10 prázdných stavů při 390 px. Výška byla 812 px na mobilu a 768 px na desktopu. Měřili jsme rozměry stránky a přetečení, kontrolovali nadpisy, názvy ovládacích prvků, snímky a zdrojové kódy. Všechny adresy vrátily HTTP 200 a právě jeden H1. Měření výšky zahrnuje i obsah pod prvním zobrazením.

Jde o expertní kontrolu v prohlížeči. Chybí pozorování skutečných uživatelů, fyzický iPhone a Android, test čtečkou obrazovky a ověření produkčního přihlášení a doručení oznámení. Admin byl zobrazen s lokálně povoleným testovacím účtem bez produkčního servisního klíče, tedy včetně chybového stavu. Záznamy v produkci se při auditu nemění.

## Nálezy podle uživatelské cesty

| Oblast | Pozorování před opravami | Priorita a doporučení |
| --- | --- | --- |
| Úvod, přihlášení Google | Srozumitelná hlavní akce. Mobilní úvod má 5 233 px, v horní části se opakují výhody. | P2 Zkrátit první obrazovku a zachovat vysvětlení soukromí. |
| Správa auta, náklady, servisní historie, STK, tankování a dokumenty | Všech šest veřejných tém má čitelnou společnou šablonu a cestu zpět. Hlavní konverzní odkaz je až na konci. | P2 Ověřit cestu k přihlášení v etapě SEO. |
| Kontakt, podmínky, soukromí | Čitelné bloky a propojení. Slabý kontrast bílé na tyrkysové v kontaktním tlačítku. | P1 Sjednotit barvu textu akcí. P2 Rozcestník pro dlouhé právní texty. |
| Navigace, mobilní menu a rychlé přidání | Mobil postrádá odhlášení. Na desktopu je rychlé přidání dvakrát, obsah panelu s adminem má 819 px na 768 px vysokém displeji. | P0 Zpřístupnit účet na obou zařízeních a posuv panelu. P1 Označit aktuální stránku a uvolnit místo. |
| Přehled | Výběr auta nemá efekt, souhrny se opakují. Na mobilu 6 085 px bez auta a 6 272 px s daty. Neaktivní instalace a vývojové texty podrývají důvěru. | P0 Skutečný filtr podle ID. P1 První auto, souhrn, termíny a dostupné grafy. |
| Vozidla, nové vozidlo a úprava | Velký obrázek odsouvá seznam. Skrytý výběr fotografie přesahuje o 15 px na mobilu a 243 px na desktopu. Povinný nájezd je hluboko ve formuláři. | P0 Opravit šířku. P1 Seskupit povinné údaje nahoře a zkrátit záhlaví. |
| Detail auta a servisní knížka | Přehledné exportní volby včetně skrytí cen. Dlouhé detaily mají stejnou váhu pro všechny údaje. | P1 Zmenšit metriky na telefonu. P2 Prověřit dlouhé historie a návrat na předchozí filtr. |
| Výdaje, servis, palivo a energie | Před seznamem jsou filtry, grafy a ukazatele. S jedním autem 3 075, 2 917 a 5 734 px. Servis má trvale prázdný další termín a při 320 px se ořezávají akce. | P1 Posunout záznamy nahoru, sbalit analytiku a umožnit zalomení. Rozlišit servis a běžný výdaj. |
| Detail výdaje, servisu, tankování a dokumentu | Zpětný odkaz funguje, souhrny zabírají většinu první obrazovky. | P1 Kompaktnější společné karty, viditelný fokus odkazů. |
| Připomínky a dokumenty | Převaha nulových metrik, obecné seznamy kategorií a neaktuální popis push oznámení. | P1 Záznamy a akce dostanou přednost, odstranit vývojové texty. |
| Pět dialogů pro přidání | Zavření má anglický popisek. Na úzké obrazovce se může překrývat s titulkem. | P1 Lokalizovat a vyhradit prostor. P2 Samostatný průchod s mobilní klávesnicí. |
| Predikce | Odhady mají vysvětlení, ale kalendář je daleko od názvu vozidla. | P1 Přímý odkaz na kalendář každého auta. |
| Statistiky | Bez auta 6 547 px, včetně grafů bez dat. Jednobodový spojnicový graf bez značky vypadá prázdný. | P1 Prázdný stav s dalším krokem, zobrazit jednotlivý bod. |
| Nastavení | Neaktivní import, synchronizace a e-mail. Uložení nemá potvrzení, nastavení předstihu je pod tlačítkem. | P1 Zpětná vazba a lokální akce pro uložení. P2 Ověřit průchod preferencí jednotek a motivu všemi obrazovkami. |
| Administrace | Oddělená navigace a informace o chybě přístupu. Bez klíče nelze posoudit produkční metriky. | P2 Prověřit s oprávněným vlastníkem bez zveřejnění dat. |

## Kritéria převzetí

Na třech šířkách bez vodorovného posunu stránky, dosažitelné odhlášení, viditelné zaměření klávesnicí, volba auta mění data i při stejných názvech, prázdná garáž vede k přidání auta, seznamy jsou dostupné bez procházení grafů. Zopakovat průchod vytvořením a úpravou záznamů na testovacích datech.

## Výsledky po úpravách

Stejný model dat a rozměry oken. Všech 102 zobrazení znovu vrátilo HTTP 200 s jediným H1. Přesah stránky do strany klesl ze šesti případů na nulu. Délka se měří při výchozím stavu rozbalovacích sekcí, nevyjadřuje čas načtení ani spokojenost uživatelů.

| Mobil 390 × 812 px | Před (px) | Po (px) |
| --- | ---: | ---: |
| Prázdný přehled | 6 085 | 812 |
| Přehled s vozidlem | 6 272 | 1 576 |
| Výdaje | 3 075 | 854 |
| Servis | 2 917 | 812 |
| Palivo a energie | 5 734 | 1 335 |
| Připomínky | 2 333 | 1 288 |
| Dokumenty | 1 495 | 912 |
| Statistiky | 6 547 | 2 606 |

### Co se změnilo

- Přehled filtruje data podle ID vozidla. Ukazuje provozní náklady, naléhavé termíny, predikce a dvě hlavní vizualizace. Další analýzy jsou ve Statistikách.
- Bez vozidla vedou stránky přímo k jeho přidání. Povinná pole a pohon jsou u sebe. Uložení je oddělené od archivace. Opravené skryté pole pro fotografii nepřesahuje stránku.
- Mobilní menu nabízí odhlášení. Postranní panel lze posouvat i na nízkém displeji. Ovládání klávesnicí má viditelný fokus a odkaz pro přeskočení navigace.
- Tmavé písmo na hlavním tlačítku dosahuje v barevných bodech přechodu kontrastních poměrů 6,02 až 9,64 oproti původním 1,90 až 3,04. Jde o výpočet ze základních RGB hodnot, nikoli certifikaci WCAG.
- Záznamy jsou před grafy. Filtry lze otevřít a při aktivním omezení zůstávají rozbalené. Tankování používá na mobilu dvousloupcové řádky s přímým přístupem k úpravě a smazání.
- Statistiky mají čtyři tematické části. Z predikce lze přejít na finanční kalendář vybraného auta. Nastavení potvrzuje uložení a neukazuje nefunkční tlačítka importu ani chystané e-maily.

### Další kontrola

Ověřit na fyzickém telefonu, že klávesnice nezakrývá aktivní pole, a s uživateli změřit čas prvního zápisu. Načítání dlouhých historií a návrat z detailu do filtrovaných seznamů zůstávají samostatnými úkoly. U jednotek a vzhledu rozlišovat uložení preference od jejího použití ve výpočtech a rozhraní. Obsahové změny pro vyhledávače navazují podle projektového plánu.

Na lokálním serveru se simulovaným účtem následně prošel přechod k přihlášení Google, založení auta, přidání, úprava a smazání pěti druhů záznamů, rozlišení dvou stejně pojmenovaných aut, mobilní menu, dosažitelnost odhlášení při výšce 700 px, otevření filtrů a grafů při šířce 320 px a potvrzení uloženého nastavení. Po měření jsme ještě seskupili uložené předvolby profilu a zmenšili rozestupy na nízkém desktopu.
