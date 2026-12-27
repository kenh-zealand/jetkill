# Jetkill – spilplan

Et 2D-luftkampspil for **2 spillere på hver sin computer**, set fra siden. Banen fortsætter rundt i begge ender. Spillet handler om **dogfights**: at flyve sin modstander ud, vende skarpere end ham, holde på farten og få missil-lås før han gør. Der er 25 fly fra 1. verdenskrig til i dag. Flyene er pixelgrafik i 8-bit-stil, og de flyver rundt i **kæmpestore hverdagsmiljøer**, så de ligner legetøjsfly på et køkkenbord.

---

## 1. Kernen: hvad gør det spændende?

1. **Fart og højde er kampens valuta.** Et skarpt sving æder fart, og stiger man, bliver fart til højde (og omvendt, når man dykker). Den der bruger sin energi bedst, vinder. Den der svinger for længe, ender langsomt og sårbart.
2. **Hvert fly har sin bedste fart for sving.** Flyet vender skarpest ved en bestemt fart. Er man hurtigere, bliver svinget bredt. Er man langsommere, staller flyet. Det skaber hele tiden valget mellem at vende skarpt nu eller samle fart først.
3. **Lås og modtræk med lyd.** IR-søgeren brummer, når den søger, og hyler, når den har låst. Radaren bipper, når man bliver ramt af den, og bipper hurtigt, når der er lås. Begge spillere hører hinandens trusler. Man har få sekunder til at bruge flares, chaff eller et hårdt sving, før missilet rammer.
4. **Missiler kan flyves fra.** De har begrænset brændetid og kan kun svinge så og så meget. Hvis man svinger hårdt på det rigtige tidspunkt, flyver missilet forbi. Her mødes fly-evner og våbenvalg.
5. **Kort og intenst.** En runde varer 1–3 minutter, og en kamp spilles bedst af 5 runder. Man er hurtigt i gang igen.

---

## 2. Grafik og stemning

### Synsvinkel og størrelse
- Siden ses ude fra, som i klassiske sidescrollende flyspil. Banen er 4–6 skærmbredder lang og fortsætter rundt i begge ender. Der er jord i bunden og et loft for hvor højt man kan flyve.
- Spillet tegnes i **480×270 px** og skaleres op til fuld skærm med skarpe pixels. Et fly er **24–32 px langt**, så der er god plads omkring det.
- Kameraet følger ens eget fly. En pil ved kanten viser hvor modstanderen er. Et smalt minikort øverst viser hele banen.

### Pixelfly
- Hvert fly har en håndtegnet sprite i 8-bit-stil med en begrænset palet (ca. 16–24 farver i alt).
- Rotationen tegnes på forhånd i **32 vinkler** med "nærmeste pixel", så flyet ikke bliver udtværet. Der er også en udgave på ryggen, til halvrul.
- Flyene har tydelige silhuetter, så man kan kende dobbeltdækker, propelfly, deltavinge og jet fra hinanden.
- Røg, ild, kuglespor, flares og chaff er små pixelpartikler.

### Legetøjsfly i et stort hjem (inspireret af Micro Machines' idé)
Flyene er små, og verden er gigantisk og farverig. Konturerne er tykke, og farverne er mættede og legende. Alle baner er egne og nye:

| Bane | Miljø | Forhindringer og taktik |
|---|---|---|
| **Køkkenbordet** | Kaffekopper, brødrister, køkkenrulle | Damp fra kedlen giver opvind. Man kan gemme sig bag kopper. |
| **Børneværelset** | Klodsetårne, bamser, legetøjsborg | Høje tårne man skal sno sig imellem |
| **Haven** | Græsstrå, vandkande, solsikker | Sprinklerens vandstråle forstyrrer IR-lås |
| **Skrivebordet** | Bøger, lampe, blyanter | Lampen er en varmekilde, som IR-missiler kan blive narret af |
| **Badeværelset** | Badekar, skumbobler, tandbørster | Damp giver dårligt udsyn. Bobler er bløde forhindringer. |

Forhindringerne er en del af selve kampen: man kan flyve tæt forbi en lampe og få et missil til at ramme den eller miste låsen. Det giver en spiller, der kan flyve, mulighed for at slippe væk.

---

## 3. Flymodel (2D, enkel at forstå men dyb)

Flyet har en **vinkel** og en **fart** og påvirkes af tyngdekraft, motorkraft og luftmodstand. Hver tik (60 Hz):

- **Pitch op/ned** drejer flyet. Hvor hurtigt det drejer afhænger af farten. Det går hurtigst ved flyets *bedste svingfart* og langsommere over og under den.
- **Sving koster fart.** Luftmodstanden vokser jo hårdere man svinger.
- **Stall:** Under minimumsfarten mister flyet styringen og næsen falder. Man retter op ved at dykke.
- **Gas:** Man kan sætte gassen trinløst op og ned. Jetfly med efterbrænder bruger mere brændstof og bliver lettere at låse med IR.
- **Halvrul:** Vender flyet om på ryggen, så man kan svinge den anden vej. Det tager 0,3–0,8 sekunder afhængigt af flyet og er sårbart i den tid.
- **Højde:** Højt oppe er luften tyndere. Motoren yder mindre, og man vender dårligere. Propelfly mister mest.
- **G-belastning:** Svinger man hårdt længe, opbygges G. Over flyets grænse bliver skærmen mørkere i kanten og styringen langsommere i kort tid. Det sker især med moderne jets, hvor flyet tåler mere end piloten.

Værdier per fly: `vægt, motorkraft, topfart, bedsteSvingFart, maxDrejning, stallFart, luftmodstand, rulletid, gGrænse, robusthed, varmesignatur, radarsignatur`.

---

## 4. Våben og modforanstaltninger

### Kanoner
| Type | Æra | Egenskaber |
|---|---|---|
| Lette maskingeværer (2×7,7 mm) | 1. verdenskrig og tidlig 2. verdenskrig | Høj skudhastighed, lav skade, overophedes |
| Tunge maskingeværer (4–6×12,7 mm) | 2. verdenskrig | God balance |
| Kanon (20–37 mm) | 2. verdenskrig og frem | Få men tunge skud, langsommere projektiler |
| Roterende kanon (20 mm Gatling) | Moderne | Ekstrem skudhastighed, lille ammunitionsbeholdning |

Kugler har kort levetid og spredning. Der er et sigtekors der viser hvor man skal sigte foran modstanderen. Det følger med fra Koreakrigs-jets og frem.

### Missiler
| Type | Søger | Svagheder |
|---|---|---|
| **IR, 1. generation** (fx AIM-9B-agtig) | Kun bagfra, smal kegle | Bliver let narret af flares og sol/varme. Svinger dårligt. |
| **IR, all-aspect** (AIM-9L/R-73-agtig) | Kan låse fra alle vinkler | Flares virker stadig nogenlunde |
| **IR, moderne** (AIM-9X-agtig) | Bred kegle, svinger skarpt | Flares virker sjældnere, kort rækkevidde |
| **Halvaktiv radar** (AIM-7-agtig) | Man skal **holde låsen** til missilet rammer | Chaff og "notching" (flyve vinkelret på missilet) |
| **Aktiv radar** (AIM-120-agtig) | Skyd og glem efter midtvejsfasen | Lang låsetid. Chaff og notching virker i den sidste fase. |
| Ustyrede raketter | – | Til tidlige fly: tung skade hvis de rammer |

**Låseforløb:** målet skal være i søgekeglen → søgeren arbejder (0,5–2,5 sek., kortere ved kraftig varmesignatur eller tæt på) → **lås** → affyr.
**Missilet i luften:** begrænset brændetid, derefter glider det og taber fart. Det har en maksimal drejning og prøver at styre mod hvor målet *vil* være. Hvis man svinger skarpt, når missilet er tæt på, kan man undvige det.

### Modforanstaltninger
- **Flares (mod IR):** Chancen for at narre missilet afhænger af missilets generation og af vinklen. Hvis man skyder flares *og* skærer gassen ned, er chancen bedst.
- **Chaff (mod radar):** Bryder låsen i kort tid. Virker bedst, når man samtidig flyver vinkelret på radaren (notch).
- Der er et begrænset antal af begge, valgt sammen med våbnene.
- Tidlige fly har **ingen** modforanstaltninger, men lav varmesignatur og lav radarsignatur (lærred og træ). De er derfor svære at låse på og skal bekæmpes med kanoner.

### Våbenvalg
Hvert fly har faste kanoner og et antal **ophængspunkter** (0–6), som man vælger våben til før runden:
missiltyper som flyets æra tillader, ekstra flares/chaff, ekstra brændstof eller ingenting (lettere fly = bedre sving).
Valget er skjult for modstanderen, indtil runden starter.

---

## 5. De 25 fly

Typerne er historiske flytyper. Sprites og tal laves fra bunden og er forenklede af hensyn til spillet.

| # | Fly | Æra | Fordele | Ulemper |
|---|---|---|---|---|
| 1 | Sopwith Camel | 1. verdenskrig | Vender ekstremt skarpt til højre (motorens drejningsmoment) | Langsom, vender dårligt til venstre, skrøbelig |
| 2 | Fokker Dr.I | 1. verdenskrig | Stiger og vender fremragende | Meget langsom, falder fra hinanden ved dyk |
| 3 | SPAD S.XIII | 1. verdenskrig | Hurtig og robust, god til dyk | Vender bredt |
| 4 | Fokker D.VII | 1. verdenskrig | God i højden, stabil | Middelmådig fart |
| 5 | Polikarpov I-16 | 1930'erne | Lynhurtig rulning, billig og lille | Ustabil, nem at stalle |
| 6 | Supermarine Spitfire IX | 2. verdenskrig | Vender skarpt med god fart | Lille ammunitionsbeholdning |
| 7 | Messerschmitt Bf 109G | 2. verdenskrig | Stiger stærkt, har kanon | Stiv styring ved høj fart |
| 8 | Focke-Wulf Fw 190A | 2. verdenskrig | Hurtigste rulning, tung bevæbning | Dårlig i stor højde |
| 9 | North American P-51D | 2. verdenskrig | Høj fart, lang rækkevidde, god i højden | Mister energi i lange sving |
| 10 | Mitsubishi A6M Zero | 2. verdenskrig | Vender bedst af alle 2. verdenskrigsfly | Ingen panser, stiv ved høj fart |
| 11 | Yakovlev Yak-3 | 2. verdenskrig | Let og adræt i lav højde | Svag bevæbning, dårlig højt oppe |
| 12 | Messerschmitt Me 262 | Tidlig jet | Langt hurtigere end propelfly, 4 kanoner | Langsom acceleration, motoren kan sætte ud ved brat gas |
| 13 | Gloster Meteor | Tidlig jet | Pålidelig, god stigning | Vender bredt |
| 14 | North American F-86 Sabre | Koreakrigen | Stabil, sigtekors med radar, god rulning | Lette maskingeværer |
| 15 | MiG-15 | Koreakrigen | Stiger stærkt, tunge kanoner | Spinder ved for hårde sving |
| 16 | Saab 35 Draken | 1960'erne | Kan bremse kraftigt (cobra-lignende), dobbelt deltavinge | Taber fart hurtigt ved høj vinkel |
| 17 | MiG-21 | 1960'erne | Lille, hurtig, svær at se på radar | Lidt brændstof, få missiler |
| 18 | Dassault Mirage III | 1960'erne | Høj topfart, god stigning | Deltavingen bløder fart i sving |
| 19 | F-4 Phantom II | 1960'erne | Mange missiler, stærke motorer | Tung, stor varmesignatur, vender dårligt |
| 20 | F-16 Fighting Falcon | 4. generation | Holder farten bedst i sving, 9 G | Færre ophængspunkter i kamp-opsætning |
| 21 | MiG-29 | 4. generation | Søger i alle vinkler med hjelmsigte (tidlig IR-lås) | Lidt brændstof, kort rækkevidde |
| 22 | F-15C Eagle | 4. generation | Stærkeste radar, hurtig stigning | Stor radarsignatur |
| 23 | Su-27 | 4. generation | Ekstrem manøvredygtighed ved lav fart, mange missiler | Stor og nem at låse på |
| 24 | F-35A Lightning II | 5. generation | Svær at låse på med radar, bedste sensorer | Begrænset våbenlast internt, vender middelmådigt |
| 25 | F-22 Raptor | 5. generation | Vektorstyring, supercruise, stealth | Få modforanstaltninger, "dyrt" i point |

### Balance mellem æraer
To spillere kan vælge frit, så balancen bygger på tre ting:
1. **Signaturer:** Propelfly og især lærredsfly er næsten usynlige for radar og har lav varme. Moderne missiler har svært ved dem, så jets må tage en dogfight med kanon mod et fly der vender meget skarpere.
2. **Point-budget (valgfrit):** Hvert fly og hvert våben koster point. Før kampen vælger man fx 100 point. Et WW1-fly med mange point tilovers får ekstra robusthed og ekstra liv.
3. **Kamptyper:** *Fri duel*, *Samme æra* og *Tilfældigt fly* (begge får et tilfældigt fly fra samme æra).

Balancen justeres løbende med en testbane, hvor computeren flyver kampe mellem alle flypar og skriver statistik.

---

## 6. Lyd

Vi bruger det CC0-lydbibliotek, der allerede ligger i `~/projekter/spil/game-assets/` (**Juhani Junkala – The Essential Retro Video Game Sound Effects Collection, 512 lyde**). De valgte filer kopieres ind i spillets egen `assets/sfx/` og konverteres til `.ogg`. Brugen noteres i `ASSET_MANIFEST.json`.

| Hændelse | Lyd |
|---|---|
| Propelmotor | `Movement/Vehicles/sfx_vehicle_plainloop.wav`, tonehøjde følger gas og fart |
| Jetmotor | `sfx_vehicle_engineloop.wav` + syntetisk støj (WebAudio), efterbrænder = mere bas |
| Maskingevær | `Weapons/Machinegun/sfx_wpn_machinegun_loop*.wav` (forskellig per kaliber) |
| Kanon | `Weapons/Cannon/sfx_wpn_cannon*.wav` |
| Træffere | `General Sounds/Simple Damage Sounds/sfx_damage_hit*.wav` |
| Lavt helbred | `General Sounds/Alarms/Low health …` |
| Eksplosioner | `Explosions/Long` (fly) og `Explosions/Short` (missiler) |
| Menuer | `General Sounds/Menu Sounds` og `Buttons` |
| Sejr eller nederlag | `General Sounds/Fanfares` og `Negative Sounds` |

### Lås-lydene (det vigtigste i spillet)
Lydene for lås **syntetiseres med WebAudio**. De skal reagere med det samme og ændre sig glidende med søgerens tilstand, og det kan færdige lydfiler ikke:
- **IR søger:** en lav, brummende tone (savtakket bølge, ca. 400 Hz, modulering).
- **IR låst:** en skarp, høj tone (ca. 1.200 Hz), der bliver kraftigere jo bedre låsen er.
- **Radar søger (hos ens egen):** korte blip hvert sekund.
- **Ramt af radar (hos målet):** advarselsblip. **Låst:** hurtige dobbeltblip. **Missil affyret:** vedvarende alarmtone + blinkende "MISSIL" i HUD'en.
- **Missil tæt på:** tonen stiger i tonehøjde, efterhånden som missilet nærmer sig.
- Blip fra `Simple Bleeps` kan bruges til radarblip, hvis de lyder bedre end de syntetiske.

---

## 7. Styring (én spiller per computer)

| Handling | Tastatur | Gamepad |
|---|---|---|
| Pitch op/ned | ↑ / ↓ (eller W/S) | Venstre stik |
| Gas op/ned | A / Z | Højre/venstre trigger |
| Halvrul | ← / → (eller Q) | B |
| Kanon | Mellemrum | A |
| Missil (hold = lås, slip = affyr) | X | Højre skulderknap |
| Skift missiltype | C | Y |
| Flares / chaff | F / G | Venstre skulderknap / X |

Tasterne kan ændres i et menupunkt.

---

## 8. Netværk: to computere

### Forbindelse
- **Rum med kode:** Den ene spiller trykker *Opret kamp* og får en kode på 4 bogstaver. Den anden trykker *Deltag* og skriver koden.
- **Genbrug fra Byknuserne:** `spil/byknuserne/server.js` (lokal Node-server med WebSocket-rum) og `worker/worker.js` (Cloudflare Durable Object med samme rum-protokol) videresender allerede beskeder mellem vært og gæst. De kopieres over og bygges om til 1 mod 1.
- **To måder at køre på:**
  1. **Hjemme på samme netværk:** `node server.js` på den ene computer. Den anden åbner `http://<ip>:8000`.
  2. **Over internettet:** Spillet lægges på Cloudflare (som Byknuserne), og begge åbner adressen i en browser.
- **Senere:** Når rummet er forbundet, kan spillet prøve at oprette en direkte **WebRTC**-forbindelse mellem de to computere. Det giver lavere forsinkelse. Serveren bruges så kun til at finde hinanden, og virker WebRTC ikke, kører spillet videre over serveren.

### Synkronisering: rollback (som i kampspil)
En 1-mod-1-dogfight er hurtig og præcis, så forsinkelse må ikke ødelægge sving og skud. Derfor bruges **rollback-netkode**:
- Begge computere kører **den samme simulering** med 60 tik i sekundet. Det eneste der sendes, er **tasternes tilstand** for hvert tik (få bytes).
- Spillet regner med, at modstanderen bliver ved med at trykke det samme. Viser det sig forkert, når hans input ankommer, **spoles der tilbage** og regnes forfra (op til ca. 8 tik). Det mærkes ikke ved almindelig forsinkelse.
- 1–2 tiks inputforsinkelse udjævner det værste.
- **Krav til deterministisk kode:** fast tik-længde, ingen `Math.random` (et fælles seed i stedet), sin/cos fra en tabel, ingen afhængighed af billedrate, og al spil-tilstand skal kunne kopieres og gendannes.
- En **kontrolsum** af tilstanden sendes hvert sekund. Hvis de to computere er kommet ud af trit, logges det og staten synkroniseres igen.
- Lyd og grafik (partikler) ligger uden for simuleringen, så de ikke skal spoles tilbage.

Hvis rollback viser sig for tungt, er reserveplanen, at hver computer styrer sit eget fly og sender position 30 gange i sekundet. Træffere afgøres så hos den der skyder. Det er mere uretfærdigt, men enklere.

---

## 9. Teknik og mappestruktur

- **HTML5 Canvas + JavaScript (ES-moduler)**, uden build-trin, ligesom Byknuserne. Spillet kører i enhver moderne browser på Linux, Windows og Mac.
- En genvej til GNOME-appoversigten (mappen *Spil*) kan tilføjes, når spillet kan spilles.

```
spil/jetkill/
  index.html
  server.js              # lokal server + WebSocket-rum (fra Byknuserne)
  worker/worker.js       # Cloudflare-udgave
  wrangler.jsonc
  js/
    main.js              # spil-løkke, skærme
    sim/                 # deterministisk simulering
      flight.js          # flymodel
      weapons.js         # kugler, missiler, søgere
      countermeasures.js
      world.js           # baner, forhindringer, kollisioner
      state.js           # kopier/gendan tilstand, kontrolsum
      fixedmath.js       # sin/cos-tabeller, seedet RNG
    net/
      rollback.js
      transport.js       # WebSocket nu, WebRTC senere
    data/
      planes.js          # de 25 fly
      loadouts.js
      arenas.js
    render/
      sprites.js         # pixelsprites + forudberegnede rotationer
      hud.js
      particles.js
    audio/
      sfx.js             # afspilning af lydfiler
      tones.js           # syntetiske låse- og RWR-lyde
  assets/sfx/            # udvalgte .ogg fra lydbiblioteket
  tools/
    balance-sim.js       # computeren flyver alle flypar mod hinanden → statistik
  test/
    determinism.test.js  # samme input → samme kontrolsum
```

---

## 10. Udviklingsfaser

| Fase | Indhold | Færdig når |
|---|---|---|
| **1. Flymodel** ✅ | Ét fly på en tom bane, fart, sving, stall, halvrul og højde. Testværdier for 3 fly (Camel, Spitfire, F-16). | Det føles godt at flyve, og forskellen mellem de 3 fly kan mærkes |
| **2. Lokal duel** ✅ | To fly på samme computer (delt skærm, til test), kanoner, skade, runder | Kanonkampe er sjove |
| **3. Missiler og lyd** ✅ | IR og radar, låsefaser, flares og chaff, alle låselyde, RWR, HUD | Man kan *høre* faren og undvige med sving |
| **4. Netværk** ✅ | Deterministisk simulering, rollback, rum-kode, lokal server | To computere på hjemmenettet spiller flydende med 100 ms kunstig forsinkelse |
| **5. Alle fly og baner** ✅ | De 25 sprites og værdier, 5 baner med forhindringer, våbenvalg | Alle fly kan vælges, og de føles forskellige |
| **6. Balance** | `balance-sim.js`, point-budget, kamptyper, justering efter testkampe | Intet fly vinder over 65 % af sine kampe i *Samme æra* |
| **7. Finpudsning og udgivelse** | Menuer, tastevalg, gamepad, Cloudflare, appgenvej, eventuelt WebRTC | Kan spilles over internettet med en kode |

Faserne 1–3 er de vigtigste: hvis flyvning, lås og lyd ikke er sjove på én computer, hjælper netværk ikke.

---

## 11. Beslutninger (2026-12-26)

1. **Navn:** Jetkill.
2. **Delt skærm:** Ja. 2 spillere på samme computer er en fast spiltilstand ved siden af netværk (Spiller 2: I/K pitch, J/L halvrul, O kanon osv.).
3. **Netværk:** Både hjemmenet og internet. Hjemmenettet (`node server.js`) laves først i fase 4. Cloudflare-udgaven følger i fase 7.
4. **Point-budget:** Ikke afklaret. Indtil videre er det et valg i menuen og slået fra som standard.

## 12. Status

- **2026-12-26: Fase 1 er færdig.** Flymodellen virker for Camel, Spitfire og F-16 med fart, sving, stall, halvrul, højde, G-pres og efterbrænder. Der er menu, HUD, motorlyd og stall-advarsel. Simuleringen er deterministisk (testet).
  Tyngdekraften (38 px/s²) holdes adskilt fra G-skalaen (60 px/s² pr. G), så langsomme fly kan loope.
  Camels propelmoment er lavet som hurtigere sving **med uret** på skærmen.
- **2026-12-26: Fase 2 er færdig.** Der er duel på delt skærm (640×360, hver spiller har 640×180) med kanoner, projektiler, skade, overophedning og nedskudte fly i frit fald. Runderne har nedtælling, og kampen er først til 3. Der er omkamp, en pil mod modstanderen, et sigte der viser hvor man skal skyde (F-16), lyd for begge spillere panoreret venstre og højre, og gamepad-støtte.
  Styringen er ændret: spiller 1 bruger WASD + Q + Mellemrum, og spiller 2 piletaster + Højre Shift + Enter. I flyvetest virker begge.
  Spillet startes fra **Jetkill** i app-oversigten (mappen Spil) eller med `./start.sh`. `serve.py` sender `no-store`, så browseren ikke kører en gammel version.
- **2026-12-26: Ændret styring (ønsket af brugeren).** Sidetasterne (A/D, ←/→) bruges nu til at vende flyet: **hold** = flyv mod den side. Det sker med en indbygget autopilot, der laver Immelmann, split-S og at rette op. **Dobbeltklik** i flyveretningen giver fuld gas, og mod flyveretningen tomgang. Gassen kan finjusteres med R/F og Page Up/Down. Autopiloten ligger i simuleringen (`sideInput`/`sidePilot` i `flight.js`), så den er deterministisk og virker over netværk.
- **2026-12-26: Skarp baggrund og fladt sving.** Baggrunden tegnes nu i fuld opløsning med bløde forløb (`render/backdrop.js`), mens fly, skud og HUD stadig er pixelgrafik ovenpå. Dobbeltklik mod flyveretningen giver et **fladt sving**: flyet vender om i samme højde, ses forfra midt i svinget og trækker svingspor, men taber 15–30 % fart og kan ikke skyde imens.
- **2026-12-26: Det flade sving afhænger af fly og fart.** Ved hjørnefart: Camel 0,45 s og radius ca. 12 px, Spitfire 0,9 s og ca. 38 px, F-16 2,2 s og ca. 158 px. Tiden skaleres med v/hjørnefart (0,75×–1,6×), så et hurtigt fly svinger bredere. Når alle 25 fly laves, skal `flatTime` følge æraen: biplaner kortest, jetfly længst.
- **2026-12-26: Fase 3 færdig.**
  - IR-missil (AIM-9M) og radarmissil (AIM-120) på F-16. Data ligger i `data/missiles.js`, simuleringen i `sim/missiles.js`, og en deterministisk atan2 i `fixedmath.js`.
  - Lås ud fra IR-signatur (aspekt og gas) og radarsignatur (notch og chaff).
  - Radarmissilet styres midtvejs af flyets radar og har derefter egen radar.
  - Missilet styrer mod det punkt, hvor målet vil være, med reaktionstid og en grænse for søgerens sporingshastighed. Derfor virker et hårdt sving på det rigtige tidspunkt.
  - Flares (chance afhænger af gas), chaff (virker næsten kun i notch), RWR, missiladvarsel og syntetiske låselyde (`audio/tones.js`).
  - Flyvetesten har et målfly (`sim/bot.js`), og B skifter mellem passiv og angriber.
  - Taster: X/C/V og . , L (Num 1–3). Halvrul ligger nu kun på B på gamepad, så RB bruges til missil.
  - Spillets regel: et missil, der har mistet målet, er forvildet og kan ikke ramme. Undtagelsen er, når et IR-missil mister sporingen helt tæt på (< 250 px), for så kan nærhedsbrandrøret stadig gå af.
  - Kendt balancepunkt til fase 6: Spitfire og Camel kan ikke flyve fra et moderne IR-missil. Deres forsvar er lav varme og at holde afstand, og de har ingen flares.
- **2026-12-26: Ingen sammenstød i luften (ønsket af brugeren).** Flyene flyver igennem hinanden, fordi sammenstød gjorde spillet for svært.
- **2026-12-26: Fase 4 færdig.**
  - `server.js` er Byknusernes server tilpasset: én gæst, `/net-info` med computerens adresser, port 8100 på alle netkort. `start.sh` bruger den, når Node findes.
  - `js/net/link.js` håndterer rum og kode. `js/net/rollback.js` er rollback-netkoden:
    - 2 tiks inputforsinkelse og gæt på modstanderens taster.
    - Tilbagespoling på højst 12 tik, ellers venter spillet.
    - Den, der er foran, sætter farten lidt ned.
    - Kontrolsum hvert 60. tik, og værten sender fuld tilstand ved fejl.
    - Ved tilbagespoling afspilles kun vigtige hændelser, der ikke allerede er hørt.
  - Menuen har "DUEL OVER NETVÆRK" med OPRET KAMP / DELTAG (kode), fælles flyvalg og omkamp. Hver spiller har hele skærmen og hører kun sine egne lyde.
  - Testet:
    - `test/net.test.js`: 20/60/120 ms med jitter giver ens tilstand.
    - Browser mod Node over den rigtige server, som både vært og gæst: ens kontrolsummer, og resync virkede.
  - Ikke testet: to fysiske computere og gamepad over netværk.
- **2026-12-26: Luftbremse (ønsket af brugeren: "man kan ikke tage farten af").**
  - Gassen går dobbelt så hurtigt ned (1,4 pr. s).
  - Holder man gas-ned i tomgang, kommer luftbremsen ud: farten falder 40 % pr. sekund, og HUD viser BREMSE.
  - Spiller 2 har fået + / ´ til gas (dansk tastatur, til bærbare uden Page Up/Down).
- **2026-12-26: Tutorial (ønsket af brugeren).**
  - "LÆR AT FLYVE" er første punkt i menuen: 14 trin med manøvrer og våben (`js/tutorial.js`).
  - En test kører en elev igennem alle trin med de taster, forklaringen nævner.
- **2026-12-26: Fase 5 færdig.**
  - **Fly:** alle 25 fly med tal, kanoner, pixelgrafik (side og forfra) og våbenvalg (`loadouts` + "KUN KANON").
  - **Missiler:** 11 nye typer, også halvaktiv radar (`sarh`: flyets radar skal se målet hele vejen).
  - **Baner:** 6 baner (`data/arenas.js`, `sim/arena.js`, `render/arenas.js`), alle deterministiske, så de virker over netværket.
    - Forhindringer, der styrter fly og stopper skud og missiler.
    - Forhindringer skjuler et fly for søgere og radar.
    - Opvind, vandstråle (kold for IR), damp (skjuler) og sæbebobler (bremser).
    - Lampen er en fast varmekilde, der kan narre IR.
  - **Menuer:** banevalg før flyvalg. Flyvalget er et gitter med detaljepanel pr. spiller. Over netværket vælger værten banen.
  - **Målflyet** forudsiger sin bane og undgår forhindringer. Det styrter højst 2 gange på 90 s på den sværeste bane.
  - **Mangler til fase 6:**
    - Balance mellem flyene.
    - Point-budget og kamptyper.
    - Ustyrede raketter.
    - Særlige egenskaber som Camels drejningsmoment findes allerede, men ikke Me 262's motorstop, MiG-15's spind eller Drakens cobra.
- **2026-12-26: Sidetasterne styrer gassen (ønsket af brugeren).**
  - Brugerens krav: sidetasterne må ikke få flyet til at flyve op og ned, og man skal kunne gasse ned på piletasterne.
  - Autopiloten er fjernet.
  - Hold i flyveretningen = gas op. Hold mod flyveretningen = gas ned, og i tomgang luftbremse.
  - Dobbeltklik er uændret: med = fuld gas, mod = fladt sving.
  - Vending sker nu med træk op og over plus halvrul. Målflyet gør det samme.
- **2026-12-26: Helikoptre og æraverdener (ønsket af brugeren).**
  - Hjemmets rum er erstattet af 5 slagmarker: Vestfronten 1917, Normandiet 1944, MiG Alley 1951, Vietnam 1967 og Ørkenbyen i dag. Hver side har sit eget land, og hver bane er spejlet omkring fronten.
  - Luftværn på jorden (`data/ground.js`, `sim/ground.js`) skyder kun på fjenden:
    - Maskingeværer og maskinkanoner skyder med sporlys.
    - Flak sender granater med tidsrør.
    - SAM'er bygger lås op og affyrer. SA-2 og Tor er radarstyret fra stationen.
    - Balloner og spærreballoners wirer er forhindringer.
    - Alt luftværn kan skydes i stykker.
  - 5 helikoptre (UH-1, AH-1, Mi-24, AH-64, Ka-52) har egen flymodel (`stepHeli`), tårnkanon og helikopter-missiler (Stinger, Igla-V, AIM-9 fra Cobra).
  - Målflyet i flyvetest er fra banens æra.
  - Skadeværdierne fra luftværnet er sat ned (kanoner ×0,6, flak ×0,7), så det er farligt men overleveligt at krydse fronten.
- **2026-12-26: Helikopterstyring og missioner (ønsket af brugeren).**
  - Helikoptre har egen styring i skærmretning: ←/→ flyv den vej (bremser og drejer selv rundt), ↑/↓ stig/synk (slip = hold højden), R/F vipper næsen ±25° for at sigte, Q/E tryk = vend på stedet, Q/E holdt + pil bagud = baglæns (45 %). Egen tutorial: "LÆR AT FLYVE HELIKOPTER" (11 trin, Apache mod Mi-24).
  - Hold: hver spiller har `team`. Al træf- og målsøgning går på hold, så der kan være flere fjender ad gangen.
  - 6 missioner (`sim/mission.js`, `MODE.MISSION`): Luftherredømme, Bomb depotet, Iron Hand, Konvojen, Forsvar basen og Redningen (kun helikoptre). Fjender og luftværn kommer fra banens æra, med op til 5 fjendtlige fly ad gangen. 3 liv.
  - Våben mod jordmål: bomber (ren kastebane med sigte på jorden), raketter, antiradarmissiler (låser kun på radarer) og panserværnsmissiler. Nye jordenheder: radar, depot, ammunitionslager, base, lastbil, kampvogn, pilot og landingsplads.
  - Computerens bombefly flyver lavt og langsomt ind, smider en række bomber hen over målet og flyver hjem, når de er tomme.
  - `test/mission.test.js` tester helikopterstyring, våben, alle missioner og determinisme.
- **2026-12-26: A-6, F-117 og Phantom uden kanon (ønsket af brugeren).**
  - F-4 Phantom II har ingen kanon (og intet "kun kanon"-valg).
  - A-6 Intruder (1960'erne) og F-117 Nighthawk: bombefly uden kanon, med 2 AIM-9 og dobbelt missionsvåben.
  - F-117 er stealth (`stealthR: 240`): radarmissiler, radar-SAM og radarstyret luftværn ser den først inden for 240 px.
  - I alt 32 fly og helikoptre.
- **2026-12-26: Skarpe fly, Stuka, Me 163 og flyvalg i perioder (ønsket af brugeren).**
  - Flyene drejes og tegnes nu i skærmens fulde opløsning (`scene.hiDraw`), oven på den skarpe baggrund. Resten af pixellaget lægges ovenpå.
  - Ju 87 Stuka: styrtbombefly (`dive: true`). Computerens Stukaer dykker stejlt og slipper lavt. Fjendens bombefly i 2. verdenskrig.
  - Me 163 Komet: raketmotor med 60 s brændstof ved fuld gas (`fuel`). Derefter ingen motorkraft og næsten ingen varme. (Brugeren skrev "Me-168 Meteor", som ikke findes. Fortolket som Me 163 Komet.)
  - Flyvalget er delt i 7 tidsperioder (`PERIODS` i `data/planes.js`) med faner og et gitter med 4 fly pr. række. Piletasterne fortsætter ind i næste periode.
  - Missionernes "generation" bestemmes nu af flyets æra i stedet for dets plads i listen.
- **2026-12-26: B-17, He 111, Bf 110, Rafale og F-111 med skytter (ønsket af brugeren).**
  - Skytter (`gunners` i `data/planes.js`, `fireGunners` i `sim/weapons.js`): B-17 (hage, top, bold, hale), He 111 (næse, ryg, bug), Bf 110 og Ju 87 (én bagskytte). Alle skyder, når man skyder. Hver sigter på en fjende inden for sin vinkel, ellers ligeud. Fælles ammunition. Computerens fly med skytter skyder, når en fjende er inden for 330 px.
  - `striker` kan være et tal: B-17 og He 111 har 3× bomber i missionerne. Fjendens bombefly i 2. verdenskrig er nu Ju 87 og He 111, og jagerne Bf 109, Fw 190 og Bf 110.
  - Rafale med MICA IR/EM (nye missiler). F-111 med svingvinger: hurtigst lavt nede.
  - Ens egne balloner og wirer er ufarlige (`unitCrash` med hold). Bombefly flyver over fjendens spærreballoner.
  - I alt 39 fly og helikoptre.
- **2026-12-26: Version 1.7.0 (ønsket af brugeren).**
  - Spærreballoner og observationsballoner kan skydes ned (træfprøve i ballonens ellipse, `bulletHitsUnit`).
  - Sporlys og flakgranater tegnes skarpt (`drawBullets`/`drawShells` i `scene.js` med `hiBegin`).
  - Lydbiblioteket gennemgået igen: bombefløjt, flakkanon, skud fra jorden og flakbrag er tilføjet. Biblioteket har ingen musik, så musikken er egne kompositioner spillet live (`audio/music.js`).
  - Version, versionslog og indstillinger på F10 (`options.js`): lydeffekter, musik, skærmrystelse, skarp grafik, fuldskærm og nulstil. Gemmes i `localStorage`.
- **2026-12-26: Version 1.8.0 (ønsket af brugeren).**
  - Historisk tjek af alle fly: højst 2 våbentyper plus kanoner (`missiles`), og flyets eget jordvåben i missioner (`ground`, `arm` til Iron Hand). Våbenvalg (loadouts) er fjernet, så der kun er standard og "kun kanon".
  - Nye våben: bomber (SC 250, 500 lb, 60 kg, 250 kg, GBU-12/27/32) og raketter (RS-82, Wfr.Gr. 21, R4M, HVAR, RP-3, S-5, SNEB, Zuni, S-8). Raketter rammer også fly (`air`).
  - Æraer rettet: Me 262 er nu under 2. verdenskrig, Meteor er F.8 fra Koreakrigen, og F-117 hører til 1980'erne (4. gen-fanen). F-4 har AIM-9D i stedet for AIM-9L.
  - Bombesigte (`predictBomb` i `sim/missiles.js`, `drawBombSight` i `hud.js`): præcis bane, nedslag med sprængradius, nedtælling til målet og SLIP!
  - Luftværn: maskingeværer og maskinkanoner skyder sjældnere og har en loftshøjde (`maxAlt`). Bygninger og forhindringer er sænket til realistiske højder.
- **2026-12-26: Version 1.8.1 (ønsket af brugeren).** Backspace er tilbage/menu overalt (Esc bruges af browseren til at forlade fuldskærm). Rettet fejl: værtens kode blev ikke vist ved "opret kamp" (koden lå i `net.link.code`, men skærmen viste `net.code`).
- **2026-12-26: Version 1.9.0 (ønsket af brugeren).**
  - Nye fly: P-47D, F-14 (AIM-54 Phoenix, `radarK` forlænger nu radarmissilers låseafstand), A-10 (GAU-8 dmg 12, `avenger`-lyd og tykke spor), Eurofighter Typhoon (IRIS-T), Su-57 (R-74M/R-77). Nu 44 i alt.
  - Tynd luft: over `THIN_AIR` (95 % af `CEILING`) staller flyene.
  - Skrig (`assets/sfx/skrig.ogg`, Juhani Junkala) ved styrt i jorden, kan slås fra i F10.
  - F10 → TASTER: `options.keys` og `activeKeymaps()` i input.js.
- **2026-12-26: Version 1.10.0 (ønsket af brugeren).** Flybaser i duel: `base: [x, længde]` pr. bane i `data/arenas.js` (spejlet for spiller 2), `baseOf()` og `stepBase()` i `sim/state.js`, `stepRunway()`/`parkPlane()`/`touchDown()` i `sim/flight.js` (nye tilstandsfelter `gnd`, `gHold`, `svc`). Automatisk landing, genladning og reparation på 3 s. Banerne er lagt lidt om (Normandiets fabrik, Koreas ås, Vietnams kalkstenstårn, Ørkenbyens radiomast, Vestfrontens ballon), så banen og udflyvningen er fri. `opts.air` i `makeWorld` slår baserne fra (testene).
- **2026-12-26: Version 1.11.0 (ønsket af brugeren).** Nye fly: Il-2, Hs 129 B-3 (BK 7,5: rate 1,1, dmg 45, 26 granater), MiG-23ML, MiG-25P (ingen kanon), Sea Harrier FRS.1, Tornado GR.1 (ALARM på Iron Hand), Su-25. A-10 har nu AIM-9M + Mk 82 (ikke raketter). Nye våben: R-23R, R-40R/T, FAB-100, ALARM. 60'erne-fanen hedder nu 60-70'ER.
- **2026-12-26: Version 1.12.0 (ønsket af brugeren).** F/A-18C med tre våbenpladser (`s.m2`, `countOf`/`spendSelected` i `sim/missiles.js`, C skifter rundt). Kanonbælte: `s.belt` skifter `ap` på hvert projektil (også skytternes). HE 1,15 / AP 0,85 mod fly; mod enheder med `armor` (kampvogn, Shilka, kanonvogn, Tor, base) AP 1,6 / HE 0,5, ellers AP 0,85 / HE 1,15. Wilhelm-skriget (CC0, Sunset Editorial) er gemt i lav kvalitet.
- **2026-12-26: Version 1.13.0 (ønsket af brugeren).** Tilfældig kamp: `players[i].rnd` = periode + 1 (fra `makeWorld` opts.rnd og net-'start'). `drawRandomPlanes` i `spawnAll` trækker med verdens egen rng, så begge computere får samme fly. `randomPool(pi)` i data/planes.js udelader `striker`. Flyvalget: Q / punktum slår til og fra (`c.rnd`, sendes i 'pick').
- **2026-12-26: Version 1.13.1 (ønsket af brugeren).** Missioner: `missionDefault(mission, era)` i main.js vælger startflyet ud fra banens æra (jager til luftkamp/forsvar, angrebsfly til bombning/konvoj, P-47/F-4/F-16 til Iron Hand). Åben himmel beholder det sidst valgte fly.
- **2026-12-26: Version 1.14.0 (ønsket af brugeren).** Ny flygrafik: `render/models.js` beskriver hvert fly i meter (krop, cockpit, vinger med knæk/ellipse, haler, motorer, propel, stræbere, hjul, kendingsmærker). `render/model3d.js` bygger trekanter og tegner dem med z-buffer, tre lystoner og sort kontur (`rasterModel`, virker også i Node). `sprites.planeView(id, phi, psi, S)` gemmer billeder pr. 15° rul/kurs; `scene.drawModelPlane` vælger rul (halvrul), krængning efter g (`view.n`) og pedalsving (kurs + krængning). Kampstart tegner rul-billederne på forhånd (`warmPlane`). Tekst: `font.js` samler tekst i skala 1-2 og tegner den i fuld opløsning (`flushText` i `present`), menuernes fly i 2×/4× via `drawHiImage`. Paletten er flyttet til `render/palette.js`.
- **2026-12-26: Version 1.14.1 (ønsket af brugeren).** Flyvetest, duel og netværksværten: `ERA_PLANES` i main.js sætter startvalget efter banens æra (missioner bruger fortsat `missionDefault`).
- **2026-12-26: Version 1.15.0 (ønsket af brugeren).** Flyformer rettet efter treplanstegninger fra Wikipedia/Wikimedia Commons (kun brugt som reference til proportioner, intet kopieret ind i spillet): P-51D, Fw 190 A-3, MiG-15, F-16, F-4E, Ju 87B-2 m.fl. `body.prof` = eksplicit sideprofil [x, top, bund, halv bredde]; den generelle profil har nu lige ryglinje og bundlinje, der stiger mod en højtsiddende hale. Cockpit med skrå forrude og form 'b' (boble) eller overdækning, der glider over i ryggen. `sq` giver firkantet tværsnit (F-4). Flyvalget viser flyene 1,6× større i 4× opløsning.
- **2026-12-26: Version 1.15.1 (ønsket af brugeren).** A-6 Intruder: [mk82 ×10, shrike ×2] og arm: shrike på Iron Hand.
- **2026-12-26: Version 1.16.0 (ønsket af brugeren).** Grafisk løft: render/units.js (jordmål med kontur, tre toner, skygge, mundingsglimt; vrag = samme form sværtet), render/solids.js (forhindringer og bjerge), render/fx.js (partikler blødt på det skarpe lag, når skarp grafik er slået til). Kun udseende – simulering og kollisioner er uændrede.
- **2026-12-26: Version 1.16.1 (ønsket af brugeren).** `aaAltFactor(y)` i sim/ground.js: 1 op til CEILING/3, derefter 1 − 0,85·t(2−t) (0,15 ved loftet). Kanoner: sigtefejl ×(1+2(1−f)), skade ×f. Flak: ladetid ×(1+0,4(1−f)), retning ×(1+2(1−f)), tidsrør ×(1+1,2(1−f)), skade × f i målets højde. SAM: låsning ×(0,3+0,7f). Målt skade fra flak i Normandiet pr. 30 s: 650 px 92 (før 198), 900 px 14 (før 115). Forsvarstesten prøver nu 8 frø. P-51: kølerkassen er bygget ind i bugprofilen.
- **2026-12-26: Version 1.17.0 (ønsket af brugeren).** Bombning gennemgået: `bombAim` i sim/missiles.js (fælles for HUD, computerfly og test) regner med køretøjers fart, sprængradius som i `blastAt` og forhindringer; nedtællingen bruger faldtiden ned til målets højde. Målt før: 5 af 55 "SLIP!" ramte intet (kørende mål og tage over målet), nu 0. `predictBomb/bombAim/predictRocket` bruger verdens egen bane (ikke den globale AR, som først sættes i stepWorld). Nyt sigte: pil/afstand, "SLIP OM x S" med bip, stiplet bue, kamera med fokus på nedslaget. Missioner: våben fyldes op ved hver ny bølge (efter den første). A-10 får AGM-65 (3. plads); `withSpecial` beholder flyets egne bomber og 3. plads. F-15C har 4 + 4 missiler; F-15E er et eget fly (id f15e, model = F-15-skroget i mørkere grå). `stdName` (navn foran standardvåbenvalget) findes stadig i planes.js. Vietnam: karst fjernet, SA-2 rækkevidde 1900 → 1300 og stillingen flyttet til x 560, så basen ikke ligger under SAM-ild.
- **2026-12-27: Version 1.17.1 (ønsket af brugeren).** Spillet ligger på keha.dk/jetkill (temafil `page-jetkill.php`: henter index.html for nyeste commit på main og sætter `<base href>` til jsDelivr @commit). Netværksduel over internettet: `js/net/link.js` bruger PeerJS 1.5.5 (som Robotjagt) med peer-id `jetkill-duel-v1-<KODE>`; samme kontrolbeskeder som server.js (room/joined/peer-join/peer-leave/error), så resten af netkoden er uændret. WebSocket til server.js er reserve uden internet og bruges af net.test.js (url angivet).
- **2026-12-27: Version 1.18.0 (ønsket af brugeren: sammenligning med Jetstrike, 1994).** Jetstrike har udfældeligt landingsstel, katapultsæde/faldskærm og motorbrand; det er tilføjet i Jetkills egen grafik (intet kopieret). Landingsstel: `autoGear` i `js/render/sprites.js` laver hovedhjul + næsehjul (jet) eller halehjul (propel) for 3D-fly uden fast stel; `planeView(..., gear)` og `view.gear` i main.js (på banen, eller under 70 m og under 1,9 × stall). Faldskærm: `scene.eject` (partikel 'chute', tegnes i scene.js og fx.js) ved 'kill'; ikke 1. verdenskrig og ikke helikoptre undtagen Ka-52; piloten skriger ikke ved nedslaget, når han er sprunget ud. Motorbrand: ildpartikler bag flyet under 25 % hp. Kun grafik – simuleringen er uændret.
- **2026-12-27: Version 1.19.0 (ønsket af brugeren efter sammenligningen med Jetstrike).** Fem fly, som Jetstrike har og Jetkill manglede: A-4 Skyhawk, Buccaneer S.2 (bombefly, ingen kanon), Saab 37 Viggen og Jaguar GR.1 (perioden 60-70'erne) og Saab JAS 39 Gripen (4,5. generation). Egne 3D-modeller i `models.js`; pixellængden står i `LEN` i `sprites.js` (de har ingen pixeltegning i ART). 58 fly i alt. Flyvalget gør felterne lavere, når to perioder vises samtidig.
- **2026-12-27: Version 1.19.1 (ønsket af brugeren: luftværnet var stadig for effektivt).** Al skade fra luftværn halveret: kanoner og flak i `js/data/ground.js` og jord-SAM (SA-2, Tor, Strela, Igla) i `js/data/missiles.js`.
