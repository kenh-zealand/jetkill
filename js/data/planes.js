// planes.js – flyenes data: 58 fly og helikoptre fra 1. verdenskrig til 5. generation (fase 5).
// Typerne er historiske, men tallene er forenklede og afstemt til spillet.
//
// Enheder: fart i px/s, acceleration i px/s², drejning i grader/s, tid i sekunder.
// "G" = drejning(rad/s) * fart / 60 (se flight.js). Tyngdekraften i fysikken er 38 px/s².
//
//   thrust     motorkraft ved fuld gas (uden efterbrænder), som acceleration
//   abThrust   ekstra kraft med efterbrænder (kun jets)
//   vmax       topfart i vandret flyvning ved havoverfladen, fuld gas (+ efterbrænder)
//   stall      under denne fart staller flyet og næsen falder
//   corner     bedste svingfart: her vender flyet skarpest
//   turnDeg    største drejning (grader/s) ved bedste svingfart
//   push       hvor meget flyet kan "skubbe" (negativ G) i forhold til at trække
//   torque     propelmoment: >0 betyder hurtigere sving med uret end mod uret
//   indK       hvor meget fart et hårdt sving koster (induceret modstand)
//   rollTime   tid for et halvrul (vende om på ryggen)
//   gLimit     G hvor piloten begynder at blive presset (mørke kanter, svagere styring)
//   flatTime   varighed af et fladt sving ved hjørnefart (dobbeltklik mod flyveretningen), sekunder;
//              lang tid = stor svingradius. Tiden skaleres med farten (0,75×–1,6×)
//   flatKeep   andel af farten der er tilbage efter det flade sving
//   irSig      varmesignatur (1 = jetmotor; efterbrænder ×1,8, tomgang ×0,6)
//   rcs        radarsignatur (1 = metalfly; lærred og træ er næsten usynligt)
//   gunners    skytter i tårne/bagskytter: [{ name, dir, arc, rate, dmg, speed, spread, life }]. dir = retning i forhold
//              til næsen (omgange: 0 frem, 0.25 op over cockpittet, 0.5 bagud, -0.25 ned under bugen), arc = hvor langt
//              skytten kan dreje fra dir. Når man skyder, skyder alle skytter: på en fjende inden for deres vinkel, ellers i dir.
//              Ammunitionen deles med kanonen.
//   missiles   flyets historiske standardbevæbning: højst 2 våbentyper (plus kanonerne)
//   ground     missionsvåben mod jordmål ([type, antal]), hvis missiles ikke allerede har et. arm: antiradarmissil (Iron Hand)
//   striker    bombefly (computeren flyver det som bombefly)
//   fuel       raketmotor (Me 163): sekunders brændstof ved fuld gas. Tom = ingen motorkraft (svævefly)
//   stealthR   stealth: radaren ser først flyet inden for denne afstand (px)
//   rwr        radaradvarsel: hører når fjendens radar ser/låser på flyet
//   missiles   op til to missiltyper: [{ type, count }] (flyets standardbevæbning)
//   loadouts   andre våbenvalg: [{ name, missiles, flares, chaff, turnK }] (turnK: lettere fly vender bedre)
//   stdName    navn foran standardvalget (fx 'F-15C LUFTKAMP')
//              Alle fly med missiler kan også vælge "KUN KANON" (lettere, vender lidt bedre).
//   radarK     radarens rækkevidde for radarmissiler (1 = normal)
//   flares/chaff  antal modtræk
//   hp         hvor meget skade flyet tåler
//   hitR       træfzone (radius i px)
//   gun        kanoner: rate (skud/s), speed (px/s oven i flyets fart), dmg (pr. træffer),
//              spread (spredning i omgange), life (s), ammo, heat (pr. skud, 1 = overophedet), cool (pr. s),
//              sound (lydløkke), sight ('lead' = sigte der viser hvor man skal skyde)

// kanoner, der går igen
const GUN = {
  vickers: { name: '2× VICKERS 7,7 MM', rate: 10, speed: 280, dmg: 5, spread: 0.006, life: 1.1, ammo: 400, heat: 0.045, cool: 0.25, sound: 'mg-let', sight: 'fixed' },
  spandau: { name: '2× SPANDAU 7,92 MM', rate: 10, speed: 280, dmg: 5, spread: 0.006, life: 1.1, ammo: 400, heat: 0.045, cool: 0.25, sound: 'mg-let', sight: 'fixed' },
  m61: { name: 'M61 VULCAN 20 MM', rate: 30, speed: 480, dmg: 5, spread: 0.004, life: 0.9, ammo: 150, heat: 0, cool: 1, sound: 'mg-gatling', sight: 'lead' },
  gsh30: { name: 'GSH-30 30 MM', rate: 25, speed: 460, dmg: 6.5, spread: 0.005, life: 0.9, ammo: 110, heat: 0, cool: 1, sound: 'mg-gatling', sight: 'lead' },
};
// helikoptrenes kanoner sidder i et drejeligt tårn: turret = hvor langt (omgange) kanonen kan dreje
// væk fra næsen for at sigte på et mål. Dørskytten i Huey'en kan dreje langt.
GUN.m60 = { name: '2× M60 DØRSKYTTE 7,62 MM', rate: 12, speed: 300, dmg: 3.5, spread: 0.012, life: 1.2, ammo: 600, heat: 0.03, cool: 0.3, sound: 'mg-let', sight: 'lead', turret: 0.2 };
GUN.m197 = { name: 'M197 20 MM I TÅRN', rate: 12, speed: 380, dmg: 5, spread: 0.008, life: 1.1, ammo: 300, heat: 0, cool: 1, sound: 'mg-gatling', sight: 'lead', turret: 0.1 };
GUN.yakb = { name: 'YAKB 12,7 MM I TÅRN', rate: 16, speed: 360, dmg: 4, spread: 0.01, life: 1.1, ammo: 400, heat: 0, cool: 1, sound: 'mg-gatling', sight: 'lead', turret: 0.1 };
GUN.m230 = { name: 'M230 30 MM I TÅRN', rate: 9, speed: 360, dmg: 7, spread: 0.008, life: 1.2, ammo: 240, heat: 0, cool: 1, sound: 'mg-tung', sight: 'lead', turret: 0.13 };
GUN.a42 = { name: '2A42 30 MM', rate: 10, speed: 400, dmg: 7, spread: 0.006, life: 1.1, ammo: 240, heat: 0, cool: 1, sound: 'mg-tung', sight: 'lead', turret: 0.04 };
// fly uden kanon (F-4 Phantom, A-6, F-117): kun missiler/bomber
GUN.none = { name: 'INGEN KANON', none: true, rate: 1, speed: 300, dmg: 0, spread: 0, life: 0.1, ammo: 0, heat: 0, cool: 1, sound: '', sight: 'fixed' };
const M = (type, count) => ({ type, count });

// Helikopter (heli: true): svæver. Sidetasten i næsens retning flyver fremad, slippes den, bremser
// helikopteren op og svæver. Sidetasten mod næsen (eller halvrul) = pedalsving: vender om på stedet.
// Træk/skub = stig/dyk. Felter: vmax (fart fremad), climb (stigning px/s), accel (px/s²),
// flatTime (pedalsvingets varighed). Resten (corner, turnDeg, rollTime) bruges kun til visning.

export const PLANES = [
  // ---------------- 1. verdenskrig ----------------
  {
    id: 'camel', name: 'Sopwith Camel', era: '1. verdenskrig', engine: 'prop',
    thrust: 46, abThrust: 0, vmax: 112, stall: 34, corner: 70, turnDeg: 150, push: 0.5, torque: 0.22, indK: 3.2,
    rollTime: 0.4, gLimit: 6, flatTime: 0.45, flatKeep: 0.88, irSig: 0.22, rcs: 0.12, rwr: false,
    missiles: [], flares: 0, chaff: 0, hp: 60, hitR: 9, gun: GUN.vickers,
    ground: ['bomb_s', 4],
    pros: 'Vender ekstremt skarpt, især med uret',
    cons: 'Langsom. Kun små Cooper-bomber, men radaren ser den næsten ikke',
  },
  {
    id: 'dr1', name: 'Fokker Dr.I', era: '1. verdenskrig', engine: 'prop',
    thrust: 48, abThrust: 0, vmax: 104, stall: 30, corner: 62, turnDeg: 158, push: 0.5, torque: 0.1, indK: 3.4,
    rollTime: 0.45, gLimit: 6, flatTime: 0.4, flatKeep: 0.88, irSig: 0.2, rcs: 0.12, rwr: false,
    missiles: [], flares: 0, chaff: 0, hp: 55, hitR: 9, gun: GUN.spandau,
    pros: 'Tredækker: stiger og vender fremragende',
    cons: 'Langsomste fly i spillet. Skrøbelig',
  },
  {
    id: 'spad', name: 'SPAD S.XIII', era: '1. verdenskrig', engine: 'prop',
    thrust: 56, abThrust: 0, vmax: 132, stall: 40, corner: 85, turnDeg: 122, push: 0.5, torque: 0.05, indK: 3.0,
    rollTime: 0.5, gLimit: 6.5, flatTime: 0.55, flatKeep: 0.86, irSig: 0.25, rcs: 0.14, rwr: false,
    missiles: [], flares: 0, chaff: 0, hp: 78, hitR: 9, gun: GUN.vickers,
    pros: 'Hurtigst i 1. verdenskrig, robust, god i dyk',
    cons: 'Vender bredere end de andre dobbeltdækkere',
  },
  {
    id: 'dvii', name: 'Fokker D.VII', era: '1. verdenskrig', engine: 'prop',
    thrust: 52, abThrust: 0, vmax: 122, stall: 34, corner: 76, turnDeg: 136, push: 0.55, torque: 0.05, indK: 3.1,
    rollTime: 0.45, gLimit: 6, flatTime: 0.5, flatKeep: 0.87, irSig: 0.23, rcs: 0.13, rwr: false,
    missiles: [], flares: 0, chaff: 0, hp: 70, hitR: 9, gun: GUN.spandau,
    pros: 'Stabil og god hele vejen rundt. Kan hænge på næsen',
    cons: 'Middelmådig fart',
  },
  // ---------------- 1930'erne og 2. verdenskrig ----------------
  {
    id: 'i16', name: 'Polikarpov I-16', era: "1930'erne", engine: 'prop',
    thrust: 66, abThrust: 0, vmax: 160, stall: 50, corner: 105, turnDeg: 114, push: 0.5, torque: 0.08, indK: 3.4,
    rollTime: 0.3, gLimit: 6, flatTime: 0.7, flatKeep: 0.82, irSig: 0.3, rcs: 0.35, rwr: false,
    missiles: [M('rs82', 6)], flares: 0, chaff: 0, hp: 70, hitR: 9,
    gun: { name: '4× SHKAS 7,62 MM', rate: 18, speed: 300, dmg: 4, spread: 0.008, life: 1.0, ammo: 500, heat: 0.02, cool: 0.3, sound: 'mg-let', sight: 'fixed' },
    pros: 'Lille, billig og lynhurtig til at rulle. RS-82-raketter',
    cons: 'Nervøs: staller let og mister hurtigt farten',
  },
  {
    id: 'spitfire', name: 'Spitfire Mk IX', era: '2. verdenskrig', engine: 'prop',
    thrust: 80, abThrust: 0, vmax: 190, stall: 55, corner: 125, turnDeg: 105, push: 0.5, torque: 0, indK: 3.2,
    rollTime: 0.55, gLimit: 6, flatTime: 0.9, flatKeep: 0.8, irSig: 0.32, rcs: 0.45, rwr: false,
    missiles: [], flares: 0, chaff: 0, hp: 90, hitR: 10,
    gun: { name: '2× 20 MM + 2× 12,7 MM', rate: 16, speed: 340, dmg: 6, spread: 0.008, life: 1.0, ammo: 300, heat: 0.029, cool: 0.3, sound: 'mg-tung', sight: 'fixed' },
    ground: ['gp500', 2],
    pros: 'Skarpe sving med god fart',
    cons: 'Mister kraft højt oppe. Kun 500 lb bomber i missioner',
  },
  {
    id: 'bf109', name: 'Messerschmitt Bf 109G', era: '2. verdenskrig', engine: 'prop',
    thrust: 86, abThrust: 0, vmax: 198, stall: 58, corner: 132, turnDeg: 97, push: 0.5, torque: 0.04, indK: 3.2,
    rollTime: 0.55, gLimit: 6, flatTime: 0.95, flatKeep: 0.8, irSig: 0.34, rcs: 0.45, rwr: false,
    missiles: [M('wgr21', 2)], flares: 0, chaff: 0, hp: 88, hitR: 10,
    gun: { name: 'MK 108 30 MM + 2× 13 MM', rate: 12, speed: 300, dmg: 8, spread: 0.009, life: 1.0, ammo: 220, heat: 0.03, cool: 0.3, sound: 'mg-tung', sight: 'fixed' },
    ground: ['bomb', 1],
    pros: 'Stiger stærkt. Tung kanon i næsen',
    cons: 'Stiv styring ved høj fart',
  },
  {
    id: 'fw190', name: 'Focke-Wulf Fw 190A', era: '2. verdenskrig', engine: 'prop',
    thrust: 82, abThrust: 0, vmax: 200, stall: 62, corner: 140, turnDeg: 92, push: 0.5, torque: 0.03, indK: 3.3,
    rollTime: 0.3, gLimit: 6.5, flatTime: 1.0, flatKeep: 0.8, irSig: 0.36, rcs: 0.5, rwr: false,
    missiles: [M('wgr21', 2)], flares: 0, chaff: 0, hp: 108, hitR: 10,
    gun: { name: '4× 20 MM + 2× 13 MM', rate: 20, speed: 330, dmg: 6, spread: 0.009, life: 1.0, ammo: 280, heat: 0.025, cool: 0.3, sound: 'mg-tung', sight: 'fixed' },
    ground: ['bomb', 2],
    pros: 'Hurtigste rulning og tungeste bevæbning i sin tid',
    cons: 'Vender bredt. Dårlig højt oppe',
  },
  {
    id: 'p51', name: 'P-51D Mustang', era: '2. verdenskrig', engine: 'prop',
    thrust: 82, abThrust: 0, vmax: 215, stall: 60, corner: 140, turnDeg: 92, push: 0.5, torque: 0.04, indK: 3.6,
    rollTime: 0.5, gLimit: 6, flatTime: 1.0, flatKeep: 0.78, irSig: 0.34, rcs: 0.5, rwr: false,
    missiles: [M('hvar', 6)], flares: 0, chaff: 0, hp: 92, hitR: 10,
    gun: { name: '6× 12,7 MM', rate: 24, speed: 340, dmg: 4, spread: 0.009, life: 1.0, ammo: 420, heat: 0.02, cool: 0.3, sound: 'mg-tung', sight: 'fixed' },
    ground: ['gp500', 2],
    pros: 'Hurtigste propelfly. Meget ammunition',
    cons: 'Mister farten i lange sving',
  },
  {
    id: 'p47', name: 'P-47D Thunderbolt', era: '2. verdenskrig', engine: 'prop',
    thrust: 80, abThrust: 0, vmax: 210, stall: 64, corner: 145, turnDeg: 84, push: 0.5, torque: 0.05, indK: 3.8,
    rollTime: 0.42, gLimit: 6, flatTime: 1.1, flatKeep: 0.8, irSig: 0.38, rcs: 0.6, rwr: false,
    missiles: [M('hvar', 10)], flares: 0, chaff: 0, hp: 125, hitR: 11,
    gun: { name: '8× 12,7 MM', rate: 30, speed: 340, dmg: 4, spread: 0.01, life: 1.0, ammo: 450, heat: 0.02, cool: 0.3, sound: 'mg-tung', sight: 'fixed' },
    ground: ['gp500', 2],
    pros: 'Tung og robust. 8 maskingeværer og HVAR-raketter. Dykker hurtigt',
    cons: 'Tung: vender dårligere end Mustang og Spitfire',
  },
  {
    id: 'zero', name: 'Mitsubishi A6M Zero', era: '2. verdenskrig', engine: 'prop',
    thrust: 70, abThrust: 0, vmax: 175, stall: 45, corner: 105, turnDeg: 126, push: 0.5, torque: 0.04, indK: 3.1,
    rollTime: 0.6, gLimit: 6, flatTime: 0.75, flatKeep: 0.83, irSig: 0.3, rcs: 0.4, rwr: false,
    missiles: [], flares: 0, chaff: 0, hp: 60, hitR: 10,
    gun: { name: '2× 20 MM + 2× 7,7 MM', rate: 14, speed: 300, dmg: 5.5, spread: 0.009, life: 1.0, ammo: 300, heat: 0.03, cool: 0.3, sound: 'mg-tung', sight: 'fixed' },
    ground: ['jp60', 2],
    pros: 'Vender bedst af alle fly fra 2. verdenskrig',
    cons: 'Intet panser: få træffere er nok',
  },
  {
    id: 'yak3', name: 'Yakovlev Yak-3', era: '2. verdenskrig', engine: 'prop',
    thrust: 86, abThrust: 0, vmax: 195, stall: 52, corner: 120, turnDeg: 110, push: 0.5, torque: 0.04, indK: 3.1,
    rollTime: 0.45, gLimit: 6, flatTime: 0.85, flatKeep: 0.81, irSig: 0.32, rcs: 0.42, rwr: false,
    missiles: [], flares: 0, chaff: 0, hp: 78, hitR: 9,
    gun: { name: '20 MM + 2× 12,7 MM', rate: 14, speed: 320, dmg: 5, spread: 0.008, life: 1.0, ammo: 320, heat: 0.028, cool: 0.3, sound: 'mg-tung', sight: 'fixed' },
    pros: 'Let og adræt. Accelererer hurtigt',
    cons: 'Svag bevæbning',
  },
  {
    id: 'il2', name: 'Iljusjin Il-2 Sjturmovik', era: '2. verdenskrig', engine: 'prop', striker: true,
    thrust: 66, abThrust: 0, vmax: 170, stall: 52, corner: 120, turnDeg: 80, push: 0.5, torque: 0.03, indK: 3.5,
    rollTime: 0.65, gLimit: 6, flatTime: 1.0, flatKeep: 0.8, irSig: 0.36, rcs: 0.6, rwr: false,
    missiles: [M('rs82', 8), M('fab100', 4)], flares: 0, chaff: 0, hp: 170, hitR: 11,
    gun: { name: '2× VJA 23 MM', rate: 10, speed: 300, dmg: 7, spread: 0.008, life: 1.0, ammo: 300, heat: 0.03, cool: 0.3, sound: 'mg-tung', sight: 'fixed' },
    gunners: [{ name: 'BAGSKYTTE UBT 12,7 MM', dir: 0.45, arc: 0.11, rate: 8, dmg: 4, speed: 290, spread: 0.012, life: 1.0 }],
    pros: 'Pansret "flyvende kampvogn": RS-82-raketter, FAB-100-bomber, 23 mm kanoner og bagskytte',
    cons: 'Langsom og tung. Vender dårligt',
  },  {
    id: 'hs129', name: 'Henschel Hs 129 B-3', era: '2. verdenskrig', engine: 'prop', striker: true,
    thrust: 60, abThrust: 0, vmax: 165, stall: 55, corner: 118, turnDeg: 74, push: 0.5, torque: 0, indK: 3.6,
    rollTime: 0.6, gLimit: 6, flatTime: 1.1, flatKeep: 0.8, irSig: 0.4, rcs: 0.65, rwr: false,
    missiles: [], flares: 0, chaff: 0, hp: 160, hitR: 12,
    // BK 7,5: en panserværnskanon under bugen. Få, langsomme skud, men hvert skud gør enorm skade
    gun: { name: 'BK 7,5 CM', rate: 1.1, speed: 520, dmg: 45, spread: 0.002, life: 1.5, ammo: 26, heat: 0, cool: 1, sound: 'mg-tung', sight: 'fixed', bigGun: true },
    ground: ['bomb', 2],
    pros: 'Pansret jagerbomber med en 7,5 cm panserværnskanon: hvert skud gør enorm skade',
    cons: 'Kun 26 granater, og kanonen skyder langsomt. Langsom og tung',
  },


  {
    id: 'me110', name: 'Messerschmitt Bf 110', era: '2. verdenskrig', engine: 'prop',
    thrust: 78, abThrust: 0, vmax: 185, stall: 62, corner: 140, turnDeg: 76, push: 0.5, torque: 0, indK: 3.4,
    rollTime: 0.65, gLimit: 6, flatTime: 1.15, flatKeep: 0.78, irSig: 0.45, rcs: 0.7, rwr: false,
    missiles: [M('wgr21', 4)], flares: 0, chaff: 0, hp: 140, hitR: 12,
    gun: { name: '2× 20 MM + 4× 7,92 MM', rate: 22, speed: 320, dmg: 5.5, spread: 0.009, life: 1.0, ammo: 420, heat: 0.022, cool: 0.3, sound: 'mg-tung', sight: 'fixed' },
    gunners: [{ name: 'BAGSKYTTE MG 15', dir: 0.47, arc: 0.12, rate: 9, dmg: 3.5, speed: 280, spread: 0.012, life: 1.0 }],
    ground: ['bomb', 2],
    pros: 'Tung kanon i næsen og en bagskytte. Tåler meget',
    cons: 'Tung tomotorers jager: vender og ruller dårligt',
  },
  {
    id: 'ju87', name: 'Junkers Ju 87 Stuka', era: '2. verdenskrig', engine: 'prop', striker: true, dive: true,
    thrust: 62, abThrust: 0, vmax: 160, stall: 48, corner: 112, turnDeg: 86, push: 0.5, torque: 0.03, indK: 3.4,
    rollTime: 0.7, gLimit: 6, flatTime: 0.9, flatKeep: 0.8, irSig: 0.34, rcs: 0.55, rwr: false,
    missiles: [M('bomb', 6)], flares: 0, chaff: 0, hp: 125, hitR: 11,
    gun: { name: '2× MG 17 7,92 MM', rate: 11, speed: 290, dmg: 4.5, spread: 0.007, life: 1.1, ammo: 500, heat: 0.03, cool: 0.3, sound: 'mg-let', sight: 'fixed' },
    gunners: [{ name: 'BAGSKYTTE MG 15', dir: 0.45, arc: 0.11, rate: 8, dmg: 3.5, speed: 280, spread: 0.012, life: 1.0 }],
    pros: 'Styrtbombefly med SC 250-bomber. Bagskytte. Tåler meget',
    cons: 'Langsom og svagt bevæbnet. Let bytte for jagere',
  },
  {
    id: 'he111', name: 'Heinkel He 111', era: '2. verdenskrig', engine: 'prop', striker: 3,
    thrust: 55, abThrust: 0, vmax: 150, stall: 55, corner: 115, turnDeg: 56, push: 0.45, torque: 0, indK: 3.8,
    rollTime: 1.0, gLimit: 4, flatTime: 1.5, flatKeep: 0.78, irSig: 0.5, rcs: 1.1, rwr: false,
    missiles: [M('bomb', 8)], flares: 0, chaff: 0, hp: 230, hitR: 15,
    gun: { name: 'MG 15 I NÆSEN', rate: 9, speed: 280, dmg: 3.5, spread: 0.012, life: 1.0, ammo: 900, heat: 0, cool: 1, sound: 'mg-let', sight: 'lead', turret: 0.1 },
    gunners: [
      { name: 'RYGSKYTTE', dir: 0.36, arc: 0.12, rate: 9, dmg: 3.5, speed: 280, spread: 0.012, life: 1.0 },
      { name: 'BUGSKYTTE', dir: -0.38, arc: 0.1, rate: 9, dmg: 3.5, speed: 280, spread: 0.012, life: 1.0 },
    ],
    pros: 'Bombefly: 8 SC 250-bomber. Skytter i næse, ryg og bug',
    cons: 'Langsom og stor. Vender meget dårligt',
  },
  {
    id: 'b17', name: 'Boeing B-17G Flying Fortress', era: '2. verdenskrig', engine: 'prop', striker: 3,
    thrust: 56, abThrust: 0, vmax: 155, stall: 58, corner: 118, turnDeg: 50, push: 0.45, torque: 0, indK: 3.9,
    rollTime: 1.2, gLimit: 4, flatTime: 1.7, flatKeep: 0.78, irSig: 0.6, rcs: 1.3, rwr: false,
    missiles: [M('gp500', 12)], flares: 0, chaff: 0, hp: 300, hitR: 17,
    gun: { name: 'HAGETÅRN 2× 12,7 MM', rate: 12, speed: 320, dmg: 4, spread: 0.01, life: 1.1, ammo: 1400, heat: 0, cool: 1, sound: 'mg-tung', sight: 'lead', turret: 0.12 },
    gunners: [
      { name: 'TOPTÅRN', dir: 0.25, arc: 0.22, rate: 12, dmg: 4, speed: 320, spread: 0.01, life: 1.1 },
      { name: 'BOLDTÅRN', dir: -0.25, arc: 0.22, rate: 12, dmg: 4, speed: 320, spread: 0.01, life: 1.1 },
      { name: 'HALESKYTTE', dir: 0.5, arc: 0.1, rate: 12, dmg: 4, speed: 320, spread: 0.01, life: 1.1 },
    ],
    pros: 'Den flyvende fæstning: skyder i alle retninger, tåler mest. 12 bomber',
    cons: 'Langsomst og største mål. Vender som en lade',
  },
  {
    id: 'me163', name: 'Messerschmitt Me 163 Komet', era: '2. verdenskrig', engine: 'jet', fuel: 60,
    thrust: 135, abThrust: 0, vmax: 285, stall: 70, corner: 170, turnDeg: 96, push: 0.5, torque: 0, indK: 2.0,
    rollTime: 0.35, gLimit: 7, flatTime: 1.4, flatKeep: 0.75, irSig: 1.1, rcs: 0.4, rwr: false,
    missiles: [], flares: 0, chaff: 0, hp: 70, hitR: 8,
    gun: { name: '2× MK 108 30 MM', rate: 11, speed: 290, dmg: 9, spread: 0.012, life: 0.9, ammo: 120, heat: 0.04, cool: 0.3, sound: 'mg-tung', sight: 'fixed' },
    pros: 'Raketmotor: stiger og accelererer som intet andet. 2× 30 mm',
    cons: 'Brændstof til 60 s fuld gas, så er den et svævefly. Lidt ammunition',
  },
  {
    id: 'me262', name: 'Messerschmitt Me 262', era: '2. verdenskrig', engine: 'jet',
    thrust: 60, abThrust: 0, vmax: 255, stall: 75, corner: 175, turnDeg: 84, push: 0.45, torque: 0, indK: 2.2,
    rollTime: 0.6, gLimit: 6, flatTime: 1.6, flatKeep: 0.76, irSig: 0.8, rcs: 0.8, rwr: false,
    missiles: [M('r4m', 24)], flares: 0, chaff: 0, hp: 100, hitR: 11,
    gun: { name: '4× MK 108 30 MM', rate: 14, speed: 280, dmg: 9, spread: 0.01, life: 1.0, ammo: 200, heat: 0.02, cool: 0.4, sound: 'mg-tung', sight: 'fixed' },
    ground: ['bomb', 2],
    pros: 'Langt hurtigere end propelfly. 4 tunge kanoner og R4M-raketter mod bombefly',
    cons: 'Accelererer langsomt og vender bredt',
  },
  // ---------------- tidlige jetfly og Koreakrigen ----------------

  {
    id: 'meteor', name: 'Gloster Meteor F.8', era: 'Koreakrigen', engine: 'jet',
    thrust: 64, abThrust: 0, vmax: 240, stall: 70, corner: 165, turnDeg: 90, push: 0.45, torque: 0, indK: 2.1,
    rollTime: 0.55, gLimit: 6, flatTime: 1.5, flatKeep: 0.76, irSig: 0.8, rcs: 0.8, rwr: false,
    missiles: [M('rp3', 8)], flares: 0, chaff: 0, hp: 105, hitR: 11,
    gun: { name: '4× HISPANO 20 MM', rate: 18, speed: 340, dmg: 6, spread: 0.009, life: 1.0, ammo: 300, heat: 0.02, cool: 0.35, sound: 'mg-tung', sight: 'fixed' },
    pros: 'Pålidelig. God stigning for en tidlig jet',
    cons: 'Vender bredt',
  },
  {
    id: 'f86', name: 'F-86 Sabre', era: 'Koreakrigen', engine: 'jet',
    thrust: 66, abThrust: 0, vmax: 275, stall: 78, corner: 190, turnDeg: 100, push: 0.45, torque: 0, indK: 1.8,
    rollTime: 0.35, gLimit: 6.5, flatTime: 1.8, flatKeep: 0.74, irSig: 0.85, rcs: 0.85, rwr: false,
    missiles: [], flares: 0, chaff: 0, hp: 95, hitR: 11,
    gun: { name: '6× 12,7 MM', rate: 26, speed: 400, dmg: 3.5, spread: 0.006, life: 0.9, ammo: 400, heat: 0.015, cool: 0.35, sound: 'mg-tung', sight: 'lead' },
    ground: ['gp500', 2],
    pros: 'Stabil. Sigte med afstandsmåler',
    cons: 'Lette maskingeværer',
  },
  {
    id: 'mig15', name: 'MiG-15', era: 'Koreakrigen', engine: 'jet',
    thrust: 72, abThrust: 0, vmax: 270, stall: 76, corner: 185, turnDeg: 103, push: 0.45, torque: 0, indK: 1.9,
    rollTime: 0.45, gLimit: 6, flatTime: 1.7, flatKeep: 0.74, irSig: 0.85, rcs: 0.8, rwr: false,
    missiles: [], flares: 0, chaff: 0, hp: 105, hitR: 11,
    gun: { name: '37 MM + 2× 23 MM', rate: 9, speed: 300, dmg: 11, spread: 0.01, life: 1.0, ammo: 120, heat: 0.02, cool: 0.4, sound: 'mg-tung', sight: 'fixed' },
    pros: 'Stiger stærkt. Meget tunge kanoner',
    cons: 'Få og langsomme skud. Svære at ramme med',
  },
  // ---------------- 1960'erne ----------------
  {
    id: 'draken', name: 'Saab 35 Draken', era: "1960'erne", engine: 'jet',
    thrust: 66, abThrust: 55, vmax: 300, stall: 72, corner: 205, turnDeg: 114, push: 0.45, torque: 0, indK: 1.7,
    rollTime: 0.3, gLimit: 7, flatTime: 1.6, flatKeep: 0.68, irSig: 0.95, rcs: 0.8, rwr: true,
    missiles: [M('aim9b', 2)], flares: 0, chaff: 0, hp: 100, hitR: 11,
    gun: { name: '2× ADEN 30 MM', rate: 20, speed: 420, dmg: 6, spread: 0.006, life: 0.9, ammo: 180, heat: 0, cool: 1, sound: 'mg-tung', sight: 'lead' },
    ground: ['b250', 4],
    pros: 'Dobbelt deltavinge: kort fladt sving og god ved lav fart',
    cons: 'Mister fart hurtigt. Kun gamle IR-missiler',
  },
  {
    id: 'mig21', name: 'MiG-21', era: "1960'erne", engine: 'jet',
    thrust: 66, abThrust: 62, vmax: 320, stall: 88, corner: 225, turnDeg: 108, push: 0.45, torque: 0, indK: 1.7,
    rollTime: 0.3, gLimit: 7, flatTime: 2.0, flatKeep: 0.7, irSig: 0.95, rcs: 0.45, rwr: true,
    missiles: [M('r3s', 2), M('s5', 32)], flares: 0, chaff: 0, hp: 88, hitR: 10,
    gun: { name: 'GSH-23 23 MM', rate: 25, speed: 450, dmg: 5, spread: 0.005, life: 0.9, ammo: 120, heat: 0, cool: 1, sound: 'mg-gatling', sight: 'lead' },
    pros: 'Lille, hurtig og svær at se på radar',
    cons: 'Kun 2 missiler. Tåler ikke meget',
  },
  {
    id: 'mirage', name: 'Dassault Mirage III', era: "1960'erne", engine: 'jet',
    thrust: 64, abThrust: 66, vmax: 330, stall: 92, corner: 230, turnDeg: 100, push: 0.45, torque: 0, indK: 2.0,
    rollTime: 0.3, gLimit: 7, flatTime: 2.1, flatKeep: 0.68, irSig: 0.95, rcs: 0.8, rwr: true,
    missiles: [M('aim9b', 2), M('r530', 1)], flares: 0, chaff: 6, hp: 95, hitR: 11,
    gun: { name: '2× DEFA 30 MM', rate: 20, speed: 420, dmg: 6, spread: 0.006, life: 0.9, ammo: 170, heat: 0, cool: 1, sound: 'mg-tung', sight: 'lead' },
    ground: ['b250', 4],
    pros: 'Høj topfart og god stigning. IR- og radarmissil',
    cons: 'Deltavingen bløder fart i sving',
  },
  {
    id: 'f4', name: 'F-4 Phantom II', era: "1960'erne", engine: 'jet',
    thrust: 80, abThrust: 70, vmax: 330, stall: 95, corner: 240, turnDeg: 92, push: 0.45, torque: 0, indK: 1.6,
    rollTime: 0.45, gLimit: 7, flatTime: 2.6, flatKeep: 0.7, irSig: 1.3, rcs: 1.3, rwr: true,
    missiles: [M('aim9d', 4), M('aim7', 4)], flares: 15, chaff: 15, hp: 130, hitR: 12,
    gun: GUN.none,
    ground: ['mk82', 6],
    arm: ['shrike', 2],
    pros: 'Mange missiler, stærke motorer, tåler meget',
    cons: 'Ingen kanon: kun missiler. Tung, varm og stor på radar',
  },
  {
    id: 'a4', name: 'Douglas A-4 Skyhawk', era: "1960'erne", engine: 'jet',
    thrust: 56, abThrust: 0, vmax: 275, stall: 68, corner: 190, turnDeg: 124, push: 0.5, torque: 0, indK: 1.25,
    rollTime: 0.22, gLimit: 7, flatTime: 1.8, flatKeep: 0.74, irSig: 0.8, rcs: 0.7, rwr: true,
    // let angrebsfly fra hangarskibe i Vietnam: Mk 82-bomber og Sidewinder til selvforsvar
    missiles: [M('aim9d', 2), M('mk82', 6)], flares: 10, chaff: 15, hp: 95, hitR: 10,
    gun: { name: '2× COLT MK 12 20 MM', rate: 16, speed: 420, dmg: 5, spread: 0.006, life: 0.9, ammo: 200, heat: 0, cool: 1, sound: 'mg-tung', sight: 'lead' },
    pros: 'Lille og let: ruller hurtigst af jetflyene og vender godt. Bomber og AIM-9',
    cons: 'Ingen efterbrænder. Tåler ikke meget',
  },
  {
    id: 'a6', name: 'A-6 Intruder', era: "1960'erne", engine: 'jet', striker: true,
    thrust: 52, abThrust: 0, vmax: 255, stall: 80, corner: 190, turnDeg: 88, push: 0.45, torque: 0, indK: 1.5,
    rollTime: 0.5, gLimit: 6, flatTime: 2.4, flatKeep: 0.7, irSig: 0.75, rcs: 1.3, rwr: true,
    // i Vietnam fløj A-6 med Mk 82-bomber og AGM-45 Shrike mod luftværnets radarer
    missiles: [M('mk82', 10), M('shrike', 2)], flares: 20, chaff: 30, hp: 150, hitR: 12,
    gun: GUN.none,
    arm: ['shrike', 2],
    pros: 'Bombefly: 10 Mk 82-bomber og 2 Shrike mod radarer. Tåler meget',
    cons: 'Ingen kanon og ingen våben mod fly. Langsom uden efterbrænder',
  },
  {
    id: 'buccaneer', name: 'Blackburn Buccaneer S.2', era: "1960'erne", engine: 'jet', striker: true,
    thrust: 62, abThrust: 0, vmax: 300, stall: 82, corner: 210, turnDeg: 82, push: 0.4, torque: 0, indK: 1.6,
    rollTime: 0.48, gLimit: 6, flatTime: 2.5, flatKeep: 0.7, irSig: 1.0, rcs: 1.3, rwr: true,
    // lavtflyvende bombefly fra hangarskibe; bomberne sad i en drejelig bombelem
    missiles: [M('gp500', 8), M('aim9l', 2)], flares: 20, chaff: 30, hp: 150, hitR: 13,
    gun: GUN.none,
    arm: ['alarm', 2],
    pros: 'Bombefly: 8 bomber og hurtig helt nede ved jorden. AIM-9L til selvforsvar',
    cons: 'Ingen kanon. Vender dårligt',
  },
  {
    id: 'f111', name: 'General Dynamics F-111', era: "1960'erne", engine: 'jet', striker: true,
    thrust: 78, abThrust: 80, vmax: 365, stall: 90, corner: 250, turnDeg: 70, push: 0.4, torque: 0, indK: 1.7,
    rollTime: 0.6, gLimit: 6, flatTime: 2.8, flatKeep: 0.7, irSig: 1.4, rcs: 1.4, rwr: true,
    missiles: [M('mk82', 12)], flares: 15, chaff: 30, hp: 140, hitR: 14,
    gun: { ...GUN.m61, ammo: 120 },
    pros: 'Svingvinger: hurtigst af alle lavt nede. 12 Mk 82-bomber',
    cons: 'Tung og vender dårligst af jetflyene. Ingen missiler',
  },
  {
    id: 'mig23', name: 'MiG-23ML', era: "1970'erne", engine: 'jet',
    thrust: 80, abThrust: 70, vmax: 350, stall: 90, corner: 240, turnDeg: 100, push: 0.45, torque: 0, indK: 1.6,
    rollTime: 0.4, gLimit: 7, flatTime: 2.4, flatKeep: 0.7, irSig: 1.15, rcs: 1.0, rwr: true,
    missiles: [M('r60', 2), M('r23', 2)], flares: 8, chaff: 8, hp: 100, hitR: 12,
    gun: { name: 'GSH-23L 23 MM', rate: 25, speed: 450, dmg: 5, spread: 0.005, life: 0.9, ammo: 200, heat: 0, cool: 1, sound: 'mg-gatling', sight: 'lead' },
    pros: 'Svingvinger: meget hurtig ligeud. R-23-radarmissiler og R-60',
    cons: 'Vender dårligt i luftkamp. Få modtræk',
  },
  {
    id: 'mig25', name: 'MiG-25P Foxbat', era: "1970'erne", engine: 'jet',
    thrust: 95, abThrust: 90, vmax: 420, stall: 100, corner: 260, turnDeg: 62, push: 0.4, torque: 0, indK: 1.8,
    rollTime: 0.55, gLimit: 5, flatTime: 3.0, flatKeep: 0.68, irSig: 1.6, rcs: 1.6, rwr: true, radarK: 1.3,
    missiles: [M('r40t', 2), M('r40r', 2)], flares: 0, chaff: 0, hp: 120, hitR: 14,
    gun: GUN.none,
    pros: 'Hurtigste fly i spillet, stiger som en raket. Store R-40-missiler med lang rækkevidde',
    cons: 'Ingen kanon og ingen modtræk. Vender elendigt. Varm og stor',
  },

  {
    id: 'viggen', name: 'Saab 37 Viggen', era: "1970'erne", engine: 'jet',
    thrust: 82, abThrust: 75, vmax: 350, stall: 72, corner: 225, turnDeg: 106, push: 0.45, torque: 0, indK: 1.6,
    rollTime: 0.33, gLimit: 7, flatTime: 2.2, flatKeep: 0.7, irSig: 1.2, rcs: 1.1, rwr: true,
    // JA 37: Rb 74 (AIM-9L) og Rb 71 Sky Flash (radarmissil som AIM-7)
    missiles: [M('aim9l', 2), M('aim7', 2)], flares: 12, chaff: 12, hp: 115, hitR: 12,
    gun: { name: 'OERLIKON KCA 30 MM', rate: 22, speed: 480, dmg: 7, spread: 0.005, life: 0.95, ammo: 150, heat: 0, cool: 1, sound: 'mg-tung', sight: 'lead' },
    ground: ['b250', 4],
    pros: 'Canards og dobbelt deltavinge: lander og letter på kort plads, stærk motor. IR- og radarmissiler',
    cons: 'Stor og varm. Mister fart i lange sving',
  },
  {
    id: 'jaguar', name: 'SEPECAT Jaguar GR.1', era: "1970'erne", engine: 'jet', striker: true,
    thrust: 62, abThrust: 52, vmax: 320, stall: 84, corner: 220, turnDeg: 96, push: 0.45, torque: 0, indK: 1.55,
    rollTime: 0.36, gLimit: 7, flatTime: 2.3, flatKeep: 0.7, irSig: 1.0, rcs: 0.9, rwr: true,
    // angrebsfly med Sidewinder på skinner oven på vingerne
    missiles: [M('aim9l', 2), M('b250', 6)], flares: 15, chaff: 20, hp: 120, hitR: 11,
    gun: { name: '2× ADEN 30 MM', rate: 20, speed: 440, dmg: 7, spread: 0.006, life: 0.9, ammo: 150, heat: 0, cool: 1, sound: 'mg-tung', sight: 'lead' },
    pros: 'Hurtig ved jorden. Bomber, to 30 mm-kanoner og AIM-9L oven på vingerne',
    cons: 'Svage motorer: stiger dårligt og vender dårligt',
  },
  // ---------------- 4. generation ----------------

  {
    id: 'f14', name: 'Grumman F-14 Tomcat', era: "1970'erne", engine: 'jet',
    thrust: 78, abThrust: 76, vmax: 350, stall: 78, corner: 230, turnDeg: 122, push: 0.45, torque: 0, indK: 1.2,
    rollTime: 0.34, gLimit: 7.5, flatTime: 2.3, flatKeep: 0.72, irSig: 1.25, rcs: 1.5, rwr: true, radarK: 1.4,
    missiles: [M('aim9m', 2), M('aim54', 4)], flares: 15, chaff: 15, hp: 130, hitR: 13, gun: { ...GUN.m61, ammo: 160 },
    ground: ['mk82', 4],
    pros: 'AWG-9-radar og AIM-54 Phoenix: låser og skyder på meget lang afstand. Svingvinger',
    cons: 'Stor og varm. Phoenix svinger dårligt mod en jager, der drejer',
  },
  {
    id: 'a10', name: 'Fairchild A-10 Thunderbolt II', era: "1970'erne", engine: 'jet', striker: true,
    thrust: 50, abThrust: 0, vmax: 230, stall: 62, corner: 160, turnDeg: 118, push: 0.5, torque: 0, indK: 1.3,
    rollTime: 0.36, gLimit: 6.5, flatTime: 1.8, flatKeep: 0.72, irSig: 0.8, rcs: 1.2, rwr: true,
    // tre våbentyper: Sidewinder til selvforsvar, Mk 82-bomber og Maverick mod panser
    missiles: [M('aim9m', 2), M('mk82', 6), M('agm65', 2)], flares: 30, chaff: 20, hp: 190, hitR: 12,
    gun: { name: 'GAU-8 AVENGER 30 MM', rate: 40, speed: 500, dmg: 12, spread: 0.007, life: 0.95, ammo: 300, avenger: true, heat: 0, cool: 1, sound: 'mg-gatling', sight: 'lead' },
    pros: 'Panserbeskyttet: tåler mest af jetflyene. GAU-8-kanonen er enorm. Mk 82-bomber, Maverick mod panser og AIM-9 til selvforsvar',
    cons: 'Langsom uden efterbrænder',
  },  {
    id: 'harrier', name: 'BAe Sea Harrier FRS.1', era: "1980'erne", engine: 'jet',
    thrust: 70, abThrust: 0, vmax: 290, stall: 45, corner: 190, turnDeg: 120, push: 0.5, torque: 0, indK: 1.4,
    rollTime: 0.35, gLimit: 7.5, flatTime: 1.2, flatKeep: 0.8, irSig: 1.0, rcs: 0.7, rwr: true,
    missiles: [M('aim9l', 2), M('sneb', 36)], flares: 15, chaff: 15, hp: 100, hitR: 11,
    gun: { name: '2× ADEN 30 MM', rate: 20, speed: 440, dmg: 7, spread: 0.006, life: 0.9, ammo: 130, heat: 0, cool: 1, sound: 'mg-gatling', sight: 'lead' },
    pros: 'Drejelige dyser (VIFF): hurtigste flade sving af jetflyene og meget lav stallfart. AIM-9L og SNEB-raketter',
    cons: 'Ingen efterbrænder: langsom ligeud',
  },
  {
    id: 'tornado', name: 'Panavia Tornado GR.1', era: "1980'erne", engine: 'jet', striker: true,
    thrust: 80, abThrust: 70, vmax: 360, stall: 80, corner: 240, turnDeg: 95, push: 0.45, torque: 0, indK: 1.5,
    rollTime: 0.45, gLimit: 7, flatTime: 2.4, flatKeep: 0.72, irSig: 1.2, rcs: 1.0, rwr: true,
    missiles: [M('aim9l', 2), M('mk82', 8)], flares: 15, chaff: 30, hp: 135, hitR: 13,
    gun: { name: '2× MAUSER BK-27 27 MM', rate: 28, speed: 480, dmg: 6, spread: 0.005, life: 0.9, ammo: 180, heat: 0, cool: 1, sound: 'mg-gatling', sight: 'lead' },
    arm: ['alarm', 2],
    pros: 'Svingvinger og terrænfølgende radar: hurtig helt nede ved jorden. Bomber og AIM-9L. ALARM på Iron Hand',
    cons: 'Vender dårligt. Stor',
  },
  {
    id: 'su25', name: 'Sukhoj Su-25 Frogfoot', era: "1980'erne", engine: 'jet', striker: true,
    thrust: 58, abThrust: 0, vmax: 250, stall: 64, corner: 170, turnDeg: 112, push: 0.5, torque: 0, indK: 1.3,
    rollTime: 0.38, gLimit: 6.5, flatTime: 1.9, flatKeep: 0.72, irSig: 0.85, rcs: 1.1, rwr: true,
    missiles: [M('r60', 2), M('b250', 8)], flares: 40, chaff: 10, hp: 180, hitR: 12,
    gun: { name: 'GSH-30-2 30 MM', rate: 30, speed: 460, dmg: 8, spread: 0.006, life: 0.9, ammo: 250, heat: 0, cool: 1, sound: 'mg-gatling', sight: 'lead' },
    pros: 'Pansret: tåler meget og har mange flares. GSh-30-2, 250 kg bomber og R-60',
    cons: 'Langsom uden efterbrænder',
  },
  {
    id: 'f16', name: 'F-16 Fighting Falcon', era: '4. generation', engine: 'jet',
    thrust: 75, abThrust: 70, vmax: 330, stall: 85, corner: 230, turnDeg: 135, push: 0.45, torque: 0, indK: 1.1,
    rollTime: 0.25, gLimit: 7.5, flatTime: 2.2, flatKeep: 0.72, irSig: 1, rcs: 0.9, rwr: true,
    missiles: [M('aim9m', 2), M('aim120', 2)], flares: 12, chaff: 12, hp: 110, hitR: 11, gun: GUN.m61,
    ground: ['mk82', 4],
    arm: ['harm', 2],
    pros: 'Holder farten bedst i sving, 9 G. IR- og radarmissiler',
    cons: 'Store sving. Stor varme med efterbrænder',
  },  {
    id: 'fa18', name: 'McDonnell Douglas F/A-18C Hornet', era: "1980'erne", engine: 'jet',
    thrust: 74, abThrust: 68, vmax: 325, stall: 74, corner: 215, turnDeg: 132, push: 0.5, torque: 0, indK: 1.15,
    rollTime: 0.28, gLimit: 7.5, flatTime: 1.9, flatKeep: 0.74, irSig: 1.05, rcs: 0.9, rwr: true,
    // tre våbentyper: Hornet er bygget som både jager og angrebsfly (F/A)
    missiles: [M('aim9m', 2), M('aim7', 2), M('rkt', 14)], flares: 15, chaff: 15, hp: 115, hitR: 11, gun: { ...GUN.m61, ammo: 160 },
    arm: ['harm', 2],
    pros: 'Jager og angrebsfly: AIM-9, AIM-7 og 70 mm raketter. Vender godt ved lav fart',
    cons: 'Lavere tophastighed end F-15 og F-16',
  },



  {
    id: 'mig29', name: 'MiG-29', era: '4. generation', engine: 'jet',
    thrust: 78, abThrust: 72, vmax: 335, stall: 82, corner: 220, turnDeg: 138, push: 0.45, torque: 0, indK: 1.2,
    rollTime: 0.3, gLimit: 7.5, flatTime: 2.0, flatKeep: 0.72, irSig: 1.05, rcs: 0.95, rwr: true,
    missiles: [M('r73', 2), M('r27', 2)], flares: 15, chaff: 15, hp: 110, hitR: 11, gun: GUN.gsh30,
    ground: ['s8', 40],
    pros: 'Hjelmsigte: R-73 låser langt ud til siden',
    cons: 'Lidt ammunition. Radarmissilet kræver at låsen holdes',
  },
  {
    id: 'f15', name: 'F-15C Eagle', era: '4. generation', engine: 'jet',
    thrust: 82, abThrust: 75, vmax: 345, stall: 88, corner: 235, turnDeg: 128, push: 0.45, torque: 0, indK: 1.15,
    rollTime: 0.3, gLimit: 7.5, flatTime: 2.4, flatKeep: 0.72, irSig: 1.15, rcs: 1.3, rwr: true, radarK: 1.3,
    // ren luftkampversion; jordangrebsversionen er F-15E (eget fly nedenfor)
    missiles: [M('aim9m', 4), M('aim120', 4)], flares: 15, chaff: 15, hp: 125, hitR: 12, gun: { ...GUN.m61, ammo: 180 },
    pros: 'Stærkeste radar. Hurtig og stiger stærkt. 4 + 4 missiler',
    cons: 'Stor på radar. Ingen våben mod jordmål',
  },
  {
    id: 'f15e', name: 'F-15E Strike Eagle', era: '4. generation', engine: 'jet', striker: true,
    thrust: 84, abThrust: 72, vmax: 335, stall: 92, corner: 235, turnDeg: 118, push: 0.45, torque: 0, indK: 1.15,
    rollTime: 0.33, gLimit: 7.5, flatTime: 2.4, flatKeep: 0.72, irSig: 1.2, rcs: 1.4, rwr: true, radarK: 1.25,
    // tosædet jagerbomber: GBU-12-laserbomber og 2 + 2 missiler til selvforsvar
    missiles: [M('aim9m', 2), M('aim120', 2), M('gbu12', 8)], flares: 25, chaff: 25, hp: 140, hitR: 12, gun: { ...GUN.m61, ammo: 180 },
    pros: 'Jagerbomber: 8 GBU-12-laserbomber og stadig AIM-9 og AMRAAM. Stærk radar og tåler mere',
    cons: 'Tungere end F-15C: drejer og accelererer dårligere. Stor på radar',
  },
  {
    id: 'su27', name: 'Su-27', era: '4. generation', engine: 'jet',
    thrust: 80, abThrust: 75, vmax: 340, stall: 72, corner: 205, turnDeg: 142, push: 0.5, torque: 0, indK: 1.25,
    rollTime: 0.32, gLimit: 8, flatTime: 1.8, flatKeep: 0.74, irSig: 1.2, rcs: 1.4, rwr: true,
    missiles: [M('r73', 2), M('r27', 4)], flares: 18, chaff: 18, hp: 125, hitR: 12, gun: { ...GUN.gsh30, ammo: 130 },
    pros: 'Ekstremt manøvredygtig ved lav fart. Mange missiler',
    cons: 'Stor og nem at låse på',
  },
  {
    id: 'rafale', name: 'Dassault Rafale', era: '4,5. generation', engine: 'jet',
    thrust: 80, abThrust: 66, vmax: 335, stall: 70, corner: 205, turnDeg: 145, push: 0.5, torque: 0, indK: 1.05,
    rollTime: 0.25, gLimit: 9, flatTime: 1.8, flatKeep: 0.76, irSig: 0.95, rcs: 0.6, rwr: true,
    missiles: [M('micair', 2), M('micaem', 2)], flares: 14, chaff: 14, hp: 115, hitR: 11,
    gun: { name: 'GIAT 30 MM', rate: 25, speed: 470, dmg: 6.5, spread: 0.005, life: 0.9, ammo: 125, heat: 0, cool: 1, sound: 'mg-gatling', sight: 'lead' },
    ground: ['gbu12', 2],
    pros: 'Deltavinge med canards: vender fremragende, 9 G. MICA i IR- og radarudgave',
    cons: 'Lidt ammunition. Mister fart i lange sving',
  },
  {
    id: 'gripen', name: 'Saab JAS 39 Gripen', era: '4,5. generation', engine: 'jet',
    thrust: 76, abThrust: 64, vmax: 330, stall: 68, corner: 205, turnDeg: 142, push: 0.5, torque: 0, indK: 1.05,
    rollTime: 0.24, gLimit: 9, flatTime: 1.7, flatKeep: 0.76, irSig: 0.85, rcs: 0.5, rwr: true,
    missiles: [M('irist', 2), M('aim120', 2)], flares: 16, chaff: 16, hp: 100, hitR: 10,
    gun: { name: 'MAUSER BK-27 27 MM', rate: 28, speed: 480, dmg: 6, spread: 0.005, life: 0.9, ammo: 120, heat: 0, cool: 1, sound: 'mg-gatling', sight: 'lead' },
    ground: ['gbu12', 2],
    pros: 'Lille deltavinge med canards: vender fremragende, 9 G, lille på radar. IRIS-T og AIM-120',
    cons: 'Lidt ammunition. Tåler ikke meget',
  },
  {
    id: 'f117', name: 'F-117 Nighthawk', era: "1980'erne", engine: 'jet', striker: true,
    thrust: 55, abThrust: 0, vmax: 265, stall: 95, corner: 210, turnDeg: 80, push: 0.4, torque: 0, indK: 1.6,
    rollTime: 0.45, gLimit: 6, flatTime: 2.6, flatKeep: 0.68, irSig: 0.55, rcs: 0.5, stealthR: 240, rwr: true,
    missiles: [M('gbu27', 2)], flares: 6, chaff: 0, hp: 100, hitR: 12,
    gun: GUN.none,
    pros: 'Radaren ser den først helt tæt på (240 px). Kold motor',
    cons: 'Ingen kanon og ingen våben mod fly: kun 2 laserbomber',
  },
  {
    id: 'typhoon', name: 'Eurofighter Typhoon', era: '4,5. generation', engine: 'jet',
    thrust: 84, abThrust: 66, vmax: 345, stall: 70, corner: 210, turnDeg: 146, push: 0.5, torque: 0, indK: 1.0,
    rollTime: 0.24, gLimit: 9, flatTime: 1.7, flatKeep: 0.77, irSig: 0.95, rcs: 0.55, rwr: true, radarK: 1.15,
    missiles: [M('irist', 2), M('aim120', 4)], flares: 14, chaff: 14, hp: 115, hitR: 11,
    gun: { name: 'MAUSER BK-27 27 MM', rate: 28, speed: 480, dmg: 6, spread: 0.005, life: 0.9, ammo: 150, heat: 0, cool: 1, sound: 'mg-gatling', sight: 'lead' },
    ground: ['gbu12', 2],
    pros: 'Deltavinge med canards og meget kraft: stiger og accelererer bedst af 4,5. generation. IRIS-T og AIM-120',
    cons: 'Ikke stealth. Holder ikke farten i lange sving',
  },

  // ---------------- 5. generation ----------------
  {
    id: 'f35', name: 'F-35A Lightning II', era: '5. generation', engine: 'jet',
    thrust: 80, abThrust: 60, vmax: 320, stall: 85, corner: 225, turnDeg: 124, push: 0.45, torque: 0, indK: 1.2,
    rollTime: 0.3, gLimit: 7.5, flatTime: 2.2, flatKeep: 0.72, irSig: 0.9, rcs: 0.15, rwr: true,
    missiles: [M('aim9x', 2), M('aim120', 2)], flares: 10, chaff: 10, hp: 115, hitR: 11,
    gun: { name: 'GAU-22 25 MM', rate: 25, speed: 470, dmg: 6, spread: 0.004, life: 0.9, ammo: 150, heat: 0, cool: 1, sound: 'mg-gatling', sight: 'lead' },
    ground: ['gbu12', 2],
    pros: 'Næsten usynlig for radar. Bedste IR-missil',
    cons: 'Få missiler indvendigt. Vender middelmådigt',
  },
  {
    id: 'f22', name: 'F-22 Raptor', era: '5. generation', engine: 'jet',
    thrust: 88, abThrust: 70, vmax: 360, stall: 70, corner: 210, turnDeg: 148, push: 0.5, torque: 0, indK: 1.0,
    rollTime: 0.25, gLimit: 9, flatTime: 1.6, flatKeep: 0.78, irSig: 1.0, rcs: 0.08, rwr: true,
    missiles: [M('aim9x', 2), M('aim120', 6)], flares: 6, chaff: 6, hp: 115, hitR: 12, gun: GUN.m61,
    ground: ['jdam', 2],
    pros: 'Vektorstyring, supercruise og stealth',
    cons: 'Få flares og chaff. Det dyreste fly',
  },
  {
    id: 'su57', name: 'Sukhoj Su-57', era: '5. generation', engine: 'jet',
    thrust: 86, abThrust: 72, vmax: 355, stall: 66, corner: 200, turnDeg: 150, push: 0.55, torque: 0, indK: 1.0,
    rollTime: 0.24, gLimit: 9, flatTime: 1.5, flatKeep: 0.78, irSig: 1.1, rcs: 0.3, rwr: true,
    missiles: [M('r74', 2), M('r77', 4)], flares: 12, chaff: 12, hp: 120, hitR: 12, gun: { ...GUN.gsh30, name: 'GSH-30-1 30 MM', ammo: 150 },
    ground: ['b250', 4],
    pros: 'Vektorstyring: vender ekstremt skarpt ved lav fart. Delvis stealth',
    cons: 'Mindre stealth end F-22 og F-35. Varm motor',
  },




  // ---------------- helikoptre ----------------
  {
    id: 'uh1', name: 'Bell UH-1 Huey', era: 'Helikopter: Vietnam', engine: 'heli', heli: true,
    vmax: 105, climb: 55, accel: 70, flatTime: 0.6, thrust: 0, abThrust: 0, stall: 0, corner: 60, turnDeg: 90, push: 1, indK: 0,
    rollTime: 0.6, gLimit: 4, flatKeep: 1, irSig: 0.35, rcs: 0.9, rwr: false,
    missiles: [M('rkt', 14)], flares: 0, chaff: 0, hp: 85, hitR: 11, gun: GUN.m60,
    pros: 'Svæver. Dørskytterne kan skyde langt til siden',
    cons: 'Langsom og stor. Kun ustyrede raketter',
  },
  {
    id: 'ah1', name: 'Bell AH-1 Cobra', era: 'Helikopter: Vietnam/80\'erne', engine: 'heli', heli: true,
    vmax: 125, climb: 62, accel: 85, flatTime: 0.5, thrust: 0, abThrust: 0, stall: 0, corner: 75, turnDeg: 110, push: 1, indK: 0,
    rollTime: 0.5, gLimit: 4, flatKeep: 1, irSig: 0.3, rcs: 0.6, rwr: true,
    missiles: [M('tow', 4), M('rkt', 14)], flares: 4, chaff: 0, hp: 80, hitR: 10, gun: GUN.m197,
    pros: 'Slank og hurtig. 20 mm i tårn, TOW og raketter',
    cons: 'Tynd panser. Få flares',
  },
  {
    id: 'mi24', name: 'Mil Mi-24 Hind', era: 'Helikopter: 1970-80\'erne', engine: 'heli', heli: true,
    vmax: 150, climb: 48, accel: 70, flatTime: 0.75, thrust: 0, abThrust: 0, stall: 0, corner: 90, turnDeg: 80, push: 1, indK: 0,
    rollTime: 0.7, gLimit: 4, flatKeep: 1, irSig: 0.45, rcs: 1.0, rwr: true,
    missiles: [M('shturm', 4), M('s5', 32)], flares: 6, chaff: 0, hp: 135, hitR: 12, gun: GUN.yakb,
    pros: 'Den flyvende kampvogn: hurtigst og bedst pansret',
    cons: 'Tung: stiger langsomt og vender langsomt',
  },
  {
    id: 'ah64', name: 'AH-64 Apache', era: 'Helikopter: moderne', engine: 'heli', heli: true,
    vmax: 135, climb: 70, accel: 90, flatTime: 0.5, thrust: 0, abThrust: 0, stall: 0, corner: 80, turnDeg: 115, push: 1, indK: 0,
    rollTime: 0.5, gLimit: 4, flatKeep: 1, irSig: 0.25, rcs: 0.7, rwr: true,
    missiles: [M('hellfire', 8), M('rkt', 19)], flares: 8, chaff: 8, hp: 110, hitR: 11, gun: GUN.m230,
    pros: '30 mm i tårn, Hellfire, raketter og kold udstødning',
    cons: 'Ikke hurtigere end andre helikoptre',
  },
  {
    id: 'ka52', name: 'Kamov Ka-52 Alligator', era: 'Helikopter: moderne', engine: 'heli', heli: true,
    vmax: 145, climb: 76, accel: 95, flatTime: 0.35, thrust: 0, abThrust: 0, stall: 0, corner: 85, turnDeg: 125, push: 1, indK: 0,
    rollTime: 0.45, gLimit: 4, flatKeep: 1, irSig: 0.3, rcs: 0.8, rwr: true,
    missiles: [M('vikhr', 6), M('s8', 20)], flares: 8, chaff: 8, hp: 110, hitR: 11, gun: GUN.a42,
    pros: 'Koaksial rotor: vender hurtigst og stiger bedst',
    cons: 'Kanonen sidder næsten fast: skal pege på målet',
  },
];

/** Tidsperioder i flyvalget. Flyene står i PLANES i samme rækkefølge, så hver periode er et sammenhængende stykke. */
export const PERIODS = [
  { name: '1. VERDENSKRIG', short: '1. VK', ids: ['camel', 'dr1', 'spad', 'dvii'] },
  { name: "1930'ERNE OG 2. VERDENSKRIG", short: '2. VK', ids: ['i16', 'spitfire', 'bf109', 'fw190', 'p51', 'p47', 'zero', 'yak3', 'il2', 'hs129', 'me110', 'ju87', 'he111', 'b17', 'me163', 'me262'] },
  { name: 'KOREAKRIGEN', short: 'KOREA', ids: ['meteor', 'f86', 'mig15'] },
  { name: "1960'ERNE, 70'ERNE OG VIETNAM", short: "60-70'ER", ids: ['draken', 'mig21', 'mirage', 'f4', 'a4', 'a6', 'buccaneer', 'f111', 'mig23', 'mig25', 'viggen', 'jaguar'] },
  { name: '4. OG 4,5. GENERATION (1974-2005)', short: '4. GEN', ids: ['f14', 'a10', 'harrier', 'tornado', 'su25', 'f16', 'fa18', 'mig29', 'f15', 'f15e', 'su27', 'rafale', 'gripen', 'f117', 'typhoon'] },
  { name: '5. GENERATION', short: '5. GEN', ids: ['f35', 'f22', 'su57'] },
  { name: 'HELIKOPTRE', short: 'HELI', ids: ['uh1', 'ah1', 'mi24', 'ah64', 'ka52'] },
];
for (const p of PERIODS) {
  p.start = PLANES.findIndex((pl) => pl.id === p.ids[0]);
  p.count = p.ids.length;
}

/** Hvilken periode flyet med indeks sel (i PLANES) hører til. */
export function periodOf(sel) {
  return Math.max(0, PERIODS.findIndex((p) => sel >= p.start && sel < p.start + p.count));
}

/**
 * Fly, der kan trækkes tilfældigt i en periode (tilfældig kamp): alle undtagen bombe- og angrebsfly
 * (striker) og fly uden våben mod fly.
 */
export function randomPool(pi) {
  const P = PERIODS[pi] || PERIODS[0];
  return P.ids.filter((id) => {
    const pl = PLANES.find((p) => p.id === id);
    return pl && !pl.striker && ((pl.gun && pl.gun.rate > 0) || (pl.missiles || []).length);
  });
}

export function planeById(id) {
  return PLANES.find((p) => p.id === id) || PLANES[0];
}

/** Alle våbenvalg for et fly: standard, flyets egne alternativer og "KUN KANON". */
export function loadoutsOf(pl) {
  const auto = pl.missiles.length ? pl.missiles.map((m) => `${m.count}× ${missileName(m.type)}`).join(' + ') : 'KANONER';
  const std = { name: pl.stdName ? `${pl.stdName}: ${auto}` : auto, missiles: pl.missiles };
  const list = [std, ...(pl.loadouts || [])];
  if (!pl.gun.none && pl.missiles.length) list.push({ name: 'KUN KANON (LETTERE)', missiles: [], turnK: 1.06, thrK: 1.03 });
  return list;
}

import { MISSILES } from './missiles.js';
function missileName(id) {
  const m = MISSILES.find((x) => x.id === id);
  return m ? m.name : id;
}

const loadCache = new Map();
/** Flyets data med våbenvalg nr. idx (0 = standard). Samme objekt hver gang (preparePlane gemmer konstanter i det). */
export function withLoadout(pl, idx) {
  const list = loadoutsOf(pl);
  const i = idx > 0 && idx < list.length ? idx : 0;
  if (i === 0) return pl;
  const key = `${pl.id}:${i}`;
  if (!loadCache.has(key)) {
    const L = list[i];
    loadCache.set(key, {
      ...pl,
      missiles: L.missiles,
      flares: L.flares !== undefined ? L.flares : pl.flares,
      chaff: L.chaff !== undefined ? L.chaff : pl.chaff,
      turnDeg: pl.turnDeg * (L.turnK || 1),
      thrust: pl.thrust * (L.thrK || 1),
      cd0: undefined,
      loadName: L.name,
    });
  }
  return loadCache.get(key);
}

const specCache = new Map();
/**
 * Flyet med et missionsvåben (bomber, raketter, antiradar- eller panserværnsmissiler).
 * Våbnet erstatter flyets anden våbenplads (eller kommer til, hvis der kun er én).
 */
export function withSpecial(pl, type, count) {
  if (!type) return pl;
  const key = `${pl.id}:${pl.loadName || ''}:${type}:${count}`;
  if (!specCache.has(key)) {
    const list = pl.missiles || [];
    // har flyet allerede missionsvåbnet (eller egne bomber, når missionen giver bomber), beholder det hele sin
    // bevæbning (fx A-10: AIM-9, Mk 82 og Maverick; F-15E: AIM-9, AIM-120 og GBU-12);
    // ellers tager missionsvåbnet anden plads, og en eventuel tredje plads bliver
    const kindOf = (t) => (MISSILES.find((x) => x.id === t) || {}).kind;
    const has = list.findIndex((m) => m.type === type || (kindOf(m.type) === 'bomb' && kindOf(type) === 'bomb'));
    const missiles = has >= 0
      ? list.map((m, k) => (k === has ? { type: m.type, count: Math.max(m.count, count) } : m))
      : list.slice(0, 1).concat([{ type, count }], list.slice(2));
    specCache.set(key, { ...pl, missiles, cd0: undefined, special: type });
  }
  return specCache.get(key);
}
