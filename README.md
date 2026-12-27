# Jetkill

2D-luftkampspil for 2 spillere: dogfights med 47 fly og 5 helikoptre fra 1. verdenskrig til i dag, og 6 missioner for én spiller. Spillet er i 8-bit-pixelstil.
Hele planen står i [PLAN.md](PLAN.md).

**Status: fase 5 + helikoptre, æraverdener og missioner.** Spillet indeholder:
- **Lær at flyve:** en tutorial, der gennemgår manøvrer og våben trin for trin, og en tutorial for helikopterens egen styring.
- **Missioner:** 6 typer opgaver for én spiller mod computerstyrede fjender (se nedenfor).
- **Flyvetest** mod et målfly.
- **Duel** på delt skærm eller over netværket.
- **47 fly** fra 1. verdenskrig til 5. generation og **5 helikoptre**, hver med sin historiske standardbevæbning.
- **6 baner**: åben himmel og 5 slagmarker fra hver sin æra, med luftværn på jorden.

## Start

- Åbn **Jetkill** i app-oversigten (mappen *Spil*), eller
- kør `./start.sh` i denne mappe.

Spillet åbner derefter på **http://localhost:8100/**.

Starteren kører en lille webserver i baggrunden: `server.js` med Node, ellers `serve.py`. Den bliver kørende, til du
logger ud, så næste start går med det samme. Dobbeltklikker du på `index.html`, virker spillet ikke, fordi browseren ikke vil hente spillets filer
direkte fra disken.

**Fuldskærm:** tryk **F11** eller dobbeltklik på spillet. F11 eller Esc går ud igen (Esc bruges kun til det; **Backspace** er tilbage/menu i spillet). Spillet fylder skærmen ud, og musemarkøren skjules, når musen ikke bruges.

## Styring

| Handling | Spiller 1 | Spiller 2 | Gamepad |
|---|---|---|---|
| Træk (næsen mod cockpittet) | W | ↑ | stik/d-pad op |
| Skub | S | ↓ | stik/d-pad ned |
| **Hold** i flyveretningen: gas op. **Hold** mod flyveretningen: gas ned, og i tomgang luftbremse | A / D | ← / → | |
| **Dobbeltklik** i flyveretningen: fuld gas (+ efterbrænder) | A / D | ← / → | |
| **Dobbeltklik** mod flyveretningen: fladt sving (vender om i samme højde, koster fart) | A / D | ← / → | |
| Gas op / ned (finjustering) | R / F | Page Up / Page Down, Num + / −, eller + / ´ | RT / LT |
| **Luftbremse:** hold gas ned, når gassen er i tomgang | F | Page Down / ´ | LT |
| Halvrul (vend om på ryggen) | Q | Højre Shift / Num 0 / - | B |
| Skyd | Mellemrum | Enter / Højre Ctrl | A / LB |
| **Missil:** hold = lås, slip = affyr | X | . / Num 1 | RB |
| Skift missiltype (IR / radar) | C | , / Num 2 | Y |
| Flares + chaff (hold = en portion hvert 0,3 s) | V | L / Num 3 | X |
| Målfly passivt / angriber (kun flyvetest) | B | | |

Sidetasterne drejer aldrig næsen: de styrer kun gassen og det flade sving. Op og ned styres kun med træk og skub.
For at vende om trækker man op og over (et loop eller Immelmann) og ruller på ret køl med halvrul. Man kan også bruge et fladt sving.
Et kort tryk ændrer ikke gassen: tasten skal holdes i 0,1 sekund, så et dobbeltklik ikke rører gassen.

I flyvetest virker begge sæt taster, og H viser hjælp. M slår lyden til og fra, og **Backspace** går til menuen.

**F10 = indstillinger** (sætter spillet på pause, undtagen over netværk). Her kan man indstille lydeffekter og musik (0–100 %),
slå skærmrystelser og skarp grafik (fly og sporlys i fuld opløsning) til og fra, skifte til fuldskærm og se **versionsloggen**.
Indstillingerne gemmes i browseren. Versionen står nederst i vinduet (nu 1.19.1, se `js/options.js`).

**Styrt:** når flyet styrter i jorden, lyder det ægte Wilhelm-skrig (kan slås fra i F10). Se CREDITS.md.

**Musik:** hver æra har sit eget stykke, spillet live: march (1. verdenskrig), swing (2. verdenskrig), filmavis-fanfare (Korea),
surfrock (Vietnam) og synth (moderne). Menuerne har et roligt tæppe.
Gamepad 1 styrer spiller 1, og gamepad 2 styrer spiller 2.

Nogle tastaturer kan ikke registrere mange taster på én gang ("ghosting"). Hvis et skud eller sving udebliver,
mens begge spillere trykker på mange taster, kan I bruge en gamepad til den ene spiller.

## Lær at flyve (tutorial)

Første punkt i menuen. Man flyver en F-16 med et målfly, og en boks øverst forklarer hvert trin og de taster, der skal bruges.
Når trinnet er klaret, står der GODT!, og det næste trin begynder. **N** springer et trin over.

Trinene i rækkefølge:
1. Træk op og dyk.
2. Vend om (hold sidetasten).
3. Fuld gas (dobbeltklik).
4. Gas ned og luftbremse.
5. Stall og ret op.
6. Fladt sving.
7. Halvrul.
8. Kanonen.
9. IR-missil og skift til radarmissil.
10. Radarmissil.
11. Undvig et missil med flares og gas ned.
12. Skyd målflyet ned.

## Fly og våbenvalg

Flyvalget er delt i 7 tidsperioder (faner øverst): 1. verdenskrig, 2. verdenskrig, Korea, 1960'erne, 4. generation, 5. generation og helikoptre. Gitteret viser flyene i den periode, markøren står i (i duel også modstanderens). Piletasterne/WASD går videre til næste eller forrige periode ved kanten. Panelet viser tal, kanoner, fordele og ulemper.
**F10 → TASTER** lader hver spiller vælge sine egne taster (gemmes i browseren).
**C** skifter våbenvalg (spiller 2 i duel: **komma**): standardbevæbning eller kun kanon (lettere).

**Historisk bevæbning (version 1.8):** hvert fly har højst 2 våbentyper plus kanonerne, nemlig det, typen oftest brugte.
I missionerne erstatter flyets eget jordvåben våben nr. 2. Fly, der ikke havde bomber, må bruge kanonerne.

| Fly | Standard | I missioner (jordmål) |
|---|---|---|
| Camel | – | Cooper 20 lb bomber |
| Dr.I, SPAD, D.VII, Yak-3, Me 163, MiG-15, Su-27 | – (kun kanoner/missiler) | – |
| F-15C Eagle | 4× AIM-9M og 4× AIM-120 (ren luftkamp) | – |
| F-15E Strike Eagle | 2× AIM-9M, 2× AIM-120 og 8× GBU-12-laserbomber | beholder sine GBU-12 |
| I-16 | RS-82-raketter | – |
| Spitfire, F-86 | – | 500 lb bomber |
| Bf 109, Fw 190, Bf 110 | Wfr.Gr. 21-raketter (mod bombefly) | SC 250-bomber |
| P-51 | HVAR-raketter | 500 lb bomber |
| P-47 | HVAR-raketter | 500 lb bomber |
| Il-2 | RS-82-raketter og FAB-100-bomber (bagskytte) | – |
| Hs 129 | – (BK 7,5 cm kanon: 26 granater, 45 skade pr. skud) | SC 250 |
| Zero | – | 60 kg bomber |
| Ju 87, He 111 | SC 250-bomber | – |
| B-17 | 500 lb bomber | – |
| Me 262 | R4M-raketter | SC 250-bomber |
| Meteor F.8 | RP-3-raketter | – |
| Draken | 2× Rb 24 (AIM-9B) | 250 kg bomber |
| MiG-21 | R-3S og S-5-raketter | – |
| Mirage III | AIM-9B og R.530 | 250 kg bomber |
| F-4 | AIM-9D og AIM-7 | Mk 82 (Iron Hand: Shrike) |
| A-4 Skyhawk | AIM-9D og Mk 82-bomber | – |
| A-6 Intruder | 10× Mk 82 og 2× AGM-45 Shrike (anti-radar) | Iron Hand: Shrike |
| Buccaneer S.2 | 500 lb bomber og AIM-9L (ingen kanon) | Iron Hand: ALARM |
| F-111 | Mk 82-bomber | – |
| MiG-23 | R-60 og R-23 | – |
| MiG-25 | R-40T og R-40R (ingen kanon) | – |
| Viggen | AIM-9L og AIM-7 (Sky Flash) | 250 kg bomber |
| Jaguar GR.1 | AIM-9L og 250 kg bomber | – |
| F-14 | AIM-9M og AIM-54 Phoenix | Mk 82 |
| A-10 | AIM-9M, Mk 82-bomber og AGM-65 Maverick (styret mod panser) | – |
| Sea Harrier | AIM-9L og SNEB-raketter | – |
| Tornado GR.1 | AIM-9L og Mk 82-bomber | Iron Hand: ALARM |
| Su-25 | R-60 og 250 kg bomber | – |
| F-16 | AIM-9M og AIM-120 | Mk 82 (Iron Hand: HARM) |
| F/A-18C | AIM-9M, AIM-7 og 70 mm raketter (eneste fly med 3 våben) | Iron Hand: HARM |
| MiG-29 | R-73 og R-27 | S-8-raketter |
| Rafale | MICA IR og MICA EM | GBU-12 |
| Gripen | IRIS-T og AIM-120 | GBU-12 |
| Eurofighter | IRIS-T og AIM-120 | GBU-12 |
| Su-57 | R-74M og R-77 | 250 kg bomber |
| F-117 | GBU-27 laserbomber | – |
| F-35 / F-22 | AIM-9X og AIM-120 | GBU-12 / GBU-32 JDAM |
| UH-1 | 70 mm raketter | – |
| AH-1 / AH-64 | TOW / Hellfire og 70 mm raketter | – |
| Mi-24 / Ka-52 | Shturm / Vikhr og S-5 / S-8-raketter | – |

**Grafik:** flyene er små 3D-modeller (`js/render/models.js`, mål i meter), som tegnes som pixelgrafik i dobbelt
opløsning. Derfor kan de ses fra alle vinkler: vingerne kommer frem i halvrul, når flyet krænger i hårde sving,
og når det drejer ind i skærmen i et pedalsving. Helikopterne har stadig håndtegnede sprites.
Teksten tegnes i skærmens fulde opløsning med en fed skrift og mørk kant; store titler beholder pixelskriften. Jordmål (`js/render/units.js`), forhindringer (`js/render/solids.js`) og røg, ild og flak (`js/render/fx.js`) tegnes skarpt med kontur og skygge; ødelagte enheder bliver til udbrændte vrag.

**Tilfældig kamp** (fly mod fly, også over netværk): tryk **Q** i flyvalget (spiller 2 på delt skærm: **punktum**).
Stil markøren i den periode, du vil kæmpe i. Du får et nyt tilfældigt fly fra perioden i hver runde, aldrig det samme
to gange i træk og aldrig bombe- eller angrebsfly. Begge spillere kan vælge det hver for sig, også i hver sin periode.

**Kanonbæltet** skifter skud for skud mellem HE (sprængstof) og AP (panserbrydende). Sporene ser ens ud.
HE gør 15 % mere skade på fly og bløde mål. AP gør 15 % mindre på fly, men slår igennem panser
(kampvogne, Shilka, kanonvogne, Tor og baser): 1,6 × skade, hvor HE kun gør det halve.

Raketterne er ustyrede og rammer både fly og jordmål. Wfr.Gr. 21 og R4M blev lavet til at skyde bombefly ned.
Alle fly med missiler og kanon kan vælge **KUN KANON**: flyet er lettere og vender lidt bedre.
**F-15** findes i to udgaver: **F-15C Eagle** til luftkamp og **F-15E Strike Eagle**, en tosædet jagerbomber med GBU-12-laserbomber (tungere: drejer og accelererer lidt dårligere, men tåler mere og har flere modtræk).
**F-4 Phantom II, A-6 Intruder, Buccaneer og F-117 Nighthawk har ingen kanon**: de kæmper kun med missiler (og bomber i missionerne).

| Æra | Fly |
|---|---|
| 1. verdenskrig | Sopwith Camel, Fokker Dr.I, SPAD S.XIII, Fokker D.VII |
| 1930'erne og 2. verdenskrig | I-16, Spitfire IX, Bf 109G, Fw 190A, P-51D, A6M Zero, Yak-3, Bf 110, Ju 87 Stuka, He 111, B-17G, Me 163 Komet |
| Tidlige jetfly og Korea | Me 262, Meteor, F-86 Sabre, MiG-15 |
| 1960'erne og 70'erne | Saab 35 Draken, MiG-21, Mirage III, F-4 Phantom II, A-4 Skyhawk, A-6 Intruder, Buccaneer S.2, F-111, MiG-23, MiG-25, Saab 37 Viggen, Jaguar GR.1 |
| 4. og 4,5. generation | F-14 Tomcat, A-10, F-16, MiG-29, F-15C, F-15E Strike Eagle, Su-27, Rafale, Saab JAS 39 Gripen, F-117 Nighthawk (1983), Eurofighter Typhoon |
| 5. generation | F-35A, F-22, Su-57 |
| Helikoptre | Bell UH-1 Huey, Bell AH-1 Cobra, Mil Mi-24 Hind, AH-64 Apache, Kamov Ka-52 |

**Skytter:** B-17, He 111, Bf 110 og Ju 87 har skytter i tårne og bagtil. Når man skyder, skyder de alle med:
hver skytte sigter selv på en fjende inden for sin vinkel (ellers skyder den lige ud i sin retning). De deler ammunition med kanonen.
- **B-17G:** hagetårn frem, toptårn, boldtårn under bugen og haleskytte. Tåler mest af alle fly og har 12 bomber.
- **He 111:** næseskytte, rygskytte og bugskytte. 8 SC 250-bomber.
- **Bf 110** (tung tomotorers jager) og **Ju 87:** én bagskytte.
**F-14 Tomcat** har AWG-9-radaren og AIM-54 Phoenix: den låser på næsten dobbelt så lang afstand som andre radarmissiler, men Phoenix er tung og svinger dårligt mod en jager, der drejer.
**A-10** er langsom, men pansret, og GAU-8-kanonen giver mere skade end alle andre kanoner (tykke orange spor og et dybt BRRRT).
**P-47 Thunderbolt** er tung og robust med 8 maskingeværer.

**Tynd luft:** i de øverste 5 % under loftet staller alle fly, uanset fart. Dyk ned under ca. 92 % for at få styringen igen.

**F-111** er hurtigst af alle lavt nede, men vender dårligt, og har 12 Mk 82-bomber. **Rafale** har MICA-missiler i IR- og radarudgave og vender fremragende.
Ens egne balloner og spærreballoner er ufarlige for en selv (ligesom eget luftværn), men fjendens skærer flyet ned. Alle balloner kan skydes ned med kanonen.
Sporlys fra kanoner og maskingeværer og flakgranater på vej op tegnes skarpt, så man kan se dem komme.

**Ju 87 Stuka** er et langsomt, robust styrtbombefly med SC 250-bomber. Som fjende i 2. verdenskrig dykker den stejlt ned på målet.
**Me 163 Komet** har raketmotor: den stiger og accelererer som intet andet fly, men har kun brændstof til 60 s fuld gas (HUD: RAKET). Derefter er den et koldt svævefly. Brændstoffet fyldes op i hver runde og ved hvert nyt liv.

**A-6 Intruder**, **Buccaneer** og **F-117 Nighthawk** er bombefly: langsomme uden efterbrænder, ingen kanon og ingen våben mod fly (som de rigtige).
**Luftværnet er stærkest lavt:** i den nederste tredjedel af himlen virker det fuldt. Højere oppe spreder flakken mere, rammer svagere og lader langsommere, og SAM-stationer er længere om at låse; helt oppe ved loftet er det ca. en sjettedel så farligt.

**F-117** er stealth: radarmissiler, radar-SAM og radarstyret luftværn ser den først inden for 240 px.
IR-missiler og kanoner uden radar kan stadig se den, men motoren er kold.

### Helikoptre

Helikoptre har deres egen styring. Pilene virker på skærmen, uanset hvilken vej næsen peger:
- **← / →** = flyv den vej. Peger næsen den anden vej, bremser helikopteren og drejer selv rundt.
- **Slip** = brems og svæv på stedet.
- **↑ / ↓** = stig og synk. Slip = hold højden. Under ca. 90 px lander den blødt. Rammer den jorden for hurtigt, styrter den.
- **R / F** (PgUp/PgDn, gamepad-triggere) = vip næsen op/ned (±25°) for at sigte med missiler, raketter og kanon.
- **Q / E tryk** = drej rundt på stedet.
- **Q / E holdt + pil bagud** = flyv baglæns (45 % fart) og bliv ved med at sigte fremad.
- **LÆR AT FLYVE HELIKOPTER** i menuen gennemgår det hele trin for trin (Apache mod en Mi-24).
- Kanonen sidder i et **tårn** og sigter selv efter fjender inden for sin vinkel. Huey'ens dørskytte dækker mest, Ka-52's kanon mindst.
- De er langsomme og har lav loftshøjde (ca. 800 px), men kan gemme sig lavt bag bjerge og bygninger. Rotoren gør dem svære at holde radarlås på i notch.

Missiltyperne følger tiden:
- **Gamle IR-missiler** (AIM-9B, R-3S): kun bagfra, svinger dårligt og narres let af flares.
- **All-aspect IR-missiler** (AIM-9L, R-60) kan låse fra alle vinkler.
- **Moderne IR-missiler** (R-73, AIM-9X) har hjelmsigte: de låser langt ud til siden.
- **Halvaktive radarmissiler** (AIM-7, R-27R, R.530): flyets radar skal blive ved med at se målet, indtil missilet rammer.
- **Aktive radarmissiler** (AIM-120, R-77) styrer selv det sidste stykke.

## Flybaser i duel

I duel (delt skærm og netværk) starter hver spiller fra sin egen flybase i hver sin ende af banen.
Basen har landingsbane, hangar, kontroltårn med spillerens farve på flaget og en vindpose.

- **Start:** træk op, giv gas eller tryk sidetasten fremad. Flyet ruller og letter af sig selv ved ca. 1,45 × stallfarten.
- **Landing er automatisk:** kom ind over din egen bane under ca. 55 i højde og under ca. 2,2 × stallfarten,
  med næsen nogenlunde vandret. Så sætter flyet hjulene på banen og bremser. HUD'en hjælper ("SÆNK FARTEN", "LANDER...").
- **Genladning:** når flyet holder stille på banen, bliver det repareret og får fuld ammunition, missiler, flares, chaff
  og raketbrændstof på 3 s. Giver man gas før, letter man med det, der er nået.
- Står flyet med næsen den forkerte vej, vender **sidetasten bagud** det på stedet.
- Helikoptre sætter sig bare på banen. En markering viser **BASE**, og en pil ved kanten viser vejen til den.
- Flyet kan ikke rulle ind i en forhindring på jorden; det stopper.

## Missioner

**MISSIONER** i menuen: vælg mission, æra (bane) og fly. Du har 3 fly (liv) og kommer igen over dit eget land efter 3 s.
Fjenderne er computerstyrede fly og luftværn fra banens æra. Missionsvåbnet er flyets eget historiske jordvåben (se tabellen ovenfor)
og erstatter flyets anden våbenplads. Gule hjørner markerer målene, og en pil ved kanten viser vejen.

| Mission | Opgave | Fjender |
|---|---|---|
| **LUFTHERREDØMME** | Skyd 8 fly ned | Bølger med 1, 2, 2 og 3 jagere ad gangen |
| **BOMB DEPOTET** | Ødelæg 4 depoter og ammunitionslagre bag fronten | Luftværn ved målene, og 2 jagerbølger |
| **IRON HAND** | Slå luftværnet ud: radaren og alle stillinger | SAM og flak. Antiradarmissiler (Shrike/HARM) låser kun på radarer |
| **KONVOJEN** | Ødelæg mindst 6 af 8 køretøjer, før de når fronten | Eskorte med luftværn og jagere |
| **FORSVAR BASEN** | Skyd bombeflyene ned. Mister du 2 af 3 bygninger, er det tabt | 3 bølger bombefly med jagereskorte |
| **REDNINGEN** | Kun helikoptre: land ved den nedskudte pilot, vent til han er om bord, og land på din landingsplads | Luftværn og fjendtlige helikoptre og jagere |

- **Bomber:** tryk på missiltasten. Hold for flere. **Bombesigtet** har tre trin:
  1. **På vej mod målet:** en pil ved kanten (eller en pil nedad, når målet er under skærmen) peger på næste mål med afstand,
     og øverst står **SLIP OM 3,2 S** med en bjælke, der løber ud. Der bippes ved 3, 2 og 1 sekund.
  2. **Signal:** når en bombe sluppet nu rammer et mål, blinker **SLIP!** grønt, og der lyder en tone.
  3. **Tæt på jorden** (under ca. en tredjedel af højden over målet): bombens bane tegnes som en stiplet rød bue fra flyet ned til nedslaget og følger fart og højde. Krydset med klammer
     er nedslag og sprængradius. Buen er grøn, når den rammer, og orange med **FORHINDRING I VEJEN**, hvis en bygning eller bakke
     tager bomben først. Buen toner ind, og kameraet glider frem og ned, så buen og nedslaget kommer med på skærmen. Højere oppe vises kun pil, afstand og nedtælling.
  Sigtet regner med køretøjer i bevægelse (konvojer), og computerens bombefly bruger samme målsøgning.
- **Raketter:** hold missiltasten for en salve fremad. I et dyk viser et firkantsigte, hvor de sprænger; det er grønt med **SKYD!**,
  når de rammer et mål, og tager højde for bygninger og raketternes rækkevidde.
- **Antiradar- og panserværnsmissiler:** hold missiltasten til målet er låst, og slip for at affyre.
- Når missionen er slut: **Enter** = prøv igen, **Backspace** = menu.

## Baner

Banen vælges før flyvalget. Over netværket vælger den, der opretter kampen. Forhindringerne er rigtige forhindringer:
- Flyver man ind i dem, styrter man.
- De stopper skud og missiler.
- Man kan gemme sig bag dem, så søgere og radar ikke kan se én.

Hver side har sit eget land (venstre og højre halvdel af banen). **Luftværnet skyder kun på fjenden**, så over eget land er man i sikkerhed, mens det er farligt at krydse fronten lavt. Luftværn kan skydes i stykker med kanonen. I flyvetest bygges det op igen efter 40 s. Røg skjuler flyene, og brande forstyrrer IR-søgere.

| Bane | Særligt | Luftværn |
|---|---|---|
| Åben himmel | Ingen forhindringer | Intet |
| Vestfronten 1917 | Skyttegrave, kratere, pigtråd og en kirkeruin. Røg over ingenmandsland | Maskingeværreder, "Archie"-luftværn (hvide skyer) og observationsballoner, der kan skydes ned |
| Normandiet 1944 | Marker, hække, kirketårn og fabrik med høje skorstene. Byen brænder | 88 mm flak højt oppe, Bofors 40 mm lavt og spærreballoner med livsfarlige wirer |
| MiG Alley 1951 | Sneklædte bjerge, man kan gemme sig bag | Radarstyret 85 mm flak og 37 mm i dalene |
| Vietnam 1967 | Jungle og rismarker (kalkstensbjerge i baggrunden) | SA-2-raketter (radar, skal holde sigtelinje), ZPU, 37 mm og SA-7 skulderraketter (IR bagfra) |
| Ørkenbyen i dag | Højhuse, en radiomast og brændende oliebrønde | Tor-raketter (radar), Igla (IR fra alle vinkler) og radarstyrede maskinkanoner |

Maskingeværer og maskinkanoner på jorden skyder i korte, sjældnere byger og når kun op i lav højde
(maskingevær 280 px, ZPU 400, Shilka 480, 40 mm/37 mm/30 mm 520–560). Højere oppe er det kun flak og SAM, der kan ramme.
Kirketårne, skorstene, højhuse og master har realistiske højder (ca. 30–60 m).
Radarstyret luftværn giver RWR-alarm. SA-2 og Tor styres af stationens radar: ødelæg stationen, så mister raketten målet. Flyv lavt under SA-2 eller gem dig bag terræn.

## Missiler og modtræk

Hold missilknappen, så søgeren leder i en kegle foran næsen. Den prikkede kegle og firkanten om målet viser, hvad søgeren gør. Når der står **LÅST**, slipper du knappen, og missilet affyres. Slipper du før, sker der ingenting.

**IR-missiler (AIM-9M)**
- Låser på varme. Det går hurtigst bagfra og mod et fly med efterbrænder.
- Propelfly er kolde og skal være tæt på, før de kan låses.
- Søgeren brummer, når den leder, og giver en klar, høj tone, når den er låst.
- **Forsvar:** flares, og sæt gassen ned.

**Radarmissiler (AIM-120)**
- Rækker langt, men flyets radar skal blive ved med at se målet, indtil missilet tænder sin egen radar ca. 550 px fra målet.
- Fly af lærred og træ (Camel) kan slet ikke låses.
- **Forsvar:** chaff og *notch*. Notch betyder at flyve vinkelret på missilet, så radaren ikke kan skelne flyet fra jorden. Chaff alene virker sjældent.

**Alle missiler** kan flyves fra med et hårdt sving, når missilet er ca. 300 px væk. Svinger du for tidligt, retter missilet op. Svinger du for sent, rammer det.

**Advarsler**
- Fly med radaradvarsel (F-16) hører et blip, når fjendens radar ser dem, dobbeltblip ved lås og en vedvarende tone, når et radarmissil er på vej.
- Alle fly får missilalarmen: **MISSIL!**, en rød pil og en skrigende tone, der bliver hurtigere, jo tættere missilet er.

**Flyvetest:** Her flyver der et orange målfly (F-16) rundt. Det er passivt og forsvarer sig kun med flares, chaff og sving. Tryk **B**, så angriber det med missiler og kanoner.

## Duel over netværk (to computere)

Spillet ligger på **https://keha.dk/jetkill/** og virker over internettet, også når de to computere er på hver sit netværk.

1. **Computer A** åbner keha.dk/jetkill og vælger **DUEL OVER NETVÆRK** og derefter **OPRET KAMP**. Skærmen viser en kode på 4 bogstaver.
2. **Computer B** åbner keha.dk/jetkill og vælger **DUEL OVER NETVÆRK**, derefter **DELTAG I KAMP**, og skriver koden.
3. Begge vælger fly og trykker Enter (klar). Kampen starter, når begge er klar.

Hver spiller har hele skærmen og kan bruge alle taster (WASD eller piletaster) eller en gamepad. Svartiden vises øverst til højre.

Forbindelsen er WebRTC direkte mellem de to browsere via [PeerJS](https://peerjs.com), som i Robotjagt. PeerJS' gratis
offentlige server bruges kun til, at de to browsere finder hinanden. Begge skal køre samme version af spillet.
Kører spillet lokalt på Node-serveren (`./start.sh`), bruges også PeerJS; uden internetforbindelse falder det tilbage
til Node-serveren, og så skal begge computere være på samme netværk (computer B åbner adressen, skærmen viser).

**keha.dk/jetkill** henter den nyeste version fra GitHub (grenen main) inden for ca. 1 minut efter et push
(temafilen `page-jetkill.php` i keha.dk's tema; spillets filer kommer fra jsDelivr).

Sådan virker det:
- Begge computere kører præcis den samme simulering. Der sendes kun, hvilke taster der er trykket ned i hvert tik (60 gange i sekundet).
- Ens egne taster bruges med 2 tiks forsinkelse (33 ms).
- Er modstanderens taster ikke nået frem, gætter spillet på, at de er de samme som før. Var gættet forkert, spoles der tilbage og regnes forfra (rollback, højst 12 tik).
- Hvert sekund sammenlignes en kontrolsum. Er computerne kommet ud af trit, sender værten sin tilstand.
- Hænger forbindelsen, står spillet stille med "VENTER PÅ MODSTANDEREN".

## Duel

- Begge vælger fly samtidig. Spiller 1 bruger A/D og Mellemrum, og spiller 2 bruger ←/→ og Enter.
- Hver runde starter med en nedtælling, og flyene kommer ind fra hver sin side.
- En runde tabes, når man bliver skudt ned eller flyver i jorden. Flyene kan ikke støde sammen. De flyver igennem hinanden.
- Den, der først vinder 3 runder, har vundet. Tryk Enter for omkamp.
- Ældre kanoner overophedes ved lange salver og går i stå i et par sekunder. F-16 har kun ammunition til ca. 5 sekunders skydning.
- Er et fly hårdt skadet (under 35 % liv), har det mindre motorkraft. Det kan ses på røgen.
- F-16 har et sigte, der viser, hvor man skal skyde for at ramme et fly i bevægelse.
- Er modstanderen uden for skærmen, viser en farvet pil ved kanten retning og afstand.

## Test

```sh
node test/flight.test.js
node test/net.test.js
node test/mission.test.js
```

`mission.test.js` tjekker helikopterens styring og tutorial, bomber, antiradarmissiler, raketter, F-117's stealth,
at alle 6 missioner kører i alle æraer, at konvojen og bombeflyene vinder uden indgriben, redningen og determinisme.

`flight.test.js` tjekker også fase 5:
- Alle 39 fly og helikoptre på alle 6 baner er deterministiske, og flyvalgets perioder dækker dem alle.
- Luftværnet skyder kun over fjendens land, kan skydes i stykker, og SA-2 låser kun højt oppe.
- Helikoptre svæver, drejer og lander, og tårnkanonen rammer skråt over næsen.
- Bjerge blokerer lås, og brande ødelægger IR-lås.
- Alle våbenvalg er gyldige.
- Forhindringer, opvind, bobler, sigtelinje, lampe og vandstråle virker.
- Det halvaktive radarmissil mister målet, når skytten drejer væk.
- Målflyet undgår forhindringerne.
- Alle trin i tutorialen kan klares.

Testen tjekker følgende:
- **Determinisme:** samme input giver præcis samme resultat. Netværksspillet i fase 4 kræver det.
- **Flymodel:** fart, sving og stall.
- **Kamp:** træffere, nedskydning, runder, overophedning og kampens afslutning. Flyene kan ikke støde sammen.
- **Netværk** (`net.test.js`):
  - To rollback-sessioner med 20–120 ms kunstig forsinkelse og jitter ender med samme tilstand.
  - Kommer computerne ud af trit, opdages det og rettes.
  - Den rigtige server: rumkoder, forkert kode, fuld kamp, 4 sekunders kamp og en spiller, der forlader kampen.

## Filer

- `js/sim/`: deterministisk simulering. `flight.js` er flymodellen, `weapons.js` kanoner og projektiler, og `state.js` runder og point.
- `js/data/planes.js`: flyenes tal, med forklaring af hvert felt.
- `js/render/`: pixelfly, baggrund, HUD, menuer og skrift.
- `js/audio/sfx.js`: lyd pr. spiller (motor, efterbrænder, kanoner, alarm) og bip.
- `js/input.js`: taster og gamepads for begge spillere.
- `js/data/arenas.js` og `js/sim/arena.js`: banerne og deres forhindringer i simuleringen. `js/render/eras.js` tegner æraernes himmel, landskab, bygninger og luftværn.
- `js/data/ground.js` og `js/sim/ground.js`: luftværnets typer og deres sigte, flakgranater, SAM-lås og skade.
- `js/tutorial.js`: tutorialernes trin (fly og helikopter).
- `js/sim/mission.js`: missionerne, deres fjendebølger pr. æra, mål og sejr/nederlag. `js/sim/bot.js` styrer fjenderne, også bombefly.
- `js/net/`: `link.js` er forbindelsen til serveren (rum og kode), og `rollback.js` er rollback-netkoden.
- `server.js`: webserver og WebSocket-rum til netværksspil (Node, ingen pakker). Bygget på Byknusernes server.
- `serve.py` og `start.sh`: reserve-webserver uden netværk og starter.
