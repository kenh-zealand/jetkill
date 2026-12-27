// options.js – version, versionslog og indstillinger (F10). Indstillingerne gemmes i browseren.

import { drawText, drawTextShadow } from './render/font.js';
import { SCREEN_W, SCREEN_H } from './render/scene.js';
import { ACTIONS, defaultKey, keyName, RESERVED } from './input.js';

export const VERSION = '1.19.1';

/** Versionslog, nyeste først. */
export const CHANGELOG = [
  ['1.19.1', [
    'LUFTVÆRNET GIVER HALV SKADE: KANONER, FLAK OG SAM-MISSILER',
  ]],
  ['1.19.0', [
    'NYE FLY: A-4 SKYHAWK, BUCCANEER S.2, SAAB 37 VIGGEN, JAGUAR GR.1 OG SAAB JAS 39 GRIPEN',
    'FLYVALGET: LAVERE FELTER, NÅR TO PERIODER VISES PÅ ÉN GANG',
  ]],
  ['1.18.0', [
    'LANDINGSSTEL: FLYENE FOLDER HJULENE UD, NÅR DE ER LAVT OG LANGSOMT OG PÅ BANEN',
    'PILOTEN SKYDES UD I KATAPULTSÆDE (JETFLY, KA-52) ELLER SPRINGER UD (2. VERDENSKRIG) OG DALER I FALDSKÆRM',
    'MOTORBRAND: FLAMMER BAG HÅRDT RAMTE FLY',
  ]],
  ['1.17.1', [
    'DUEL OVER NETVÆRK VIRKER OVER INTERNETTET (WEBRTC VIA PEERJS), OGSÅ PÅ HVER SIT NETVÆRK',
    'SPILLET LIGGER PÅ KEHA.DK/JETKILL',
  ]],
  ['1.17.0', [
    'NYT BOMBESIGTE: PIL OG AFSTAND TIL MÅLET, "SLIP OM ... S" MED BIP, "SLIP!" MED TONE',
    'TÆT PÅ JORDEN: BOMBENS BANE SOM STIPLET RØD BUE (GRØN NÅR DEN RAMMER); KAMERAET VISER NEDSLAGET',
    'SIGTET REGNER MED KØRETØJER I BEVÆGELSE OG ADVARER VED FORHINDRINGER; INGEN FALSKE "SLIP!"',
    'RAKETSIGTE: GRØNT MED "SKYD!", NÅR RAKETTERNE RAMMER ET MÅL',
    'COMPUTERENS BOMBEFLY BRUGER SAMME MÅLSØGNING',
    'MISSIONER: NY BØLGE = KANON, MISSILER OG MODTRÆK FYLDT OP',
    'A-10: AIM-9M, MK 82 OG AGM-65 MAVERICK',
    'F-15C EAGLE: 4 + 4 MISSILER TIL LUFTKAMP',
    'NYT FLY: F-15E STRIKE EAGLE (4. GEN) MED 8 GBU-12 OG 2 + 2 MISSILER',
    'VIETNAM: DE HØJE KALKSTENSTÅRNE ER FJERNET; SA-2 RÆKKER 1300 PX',
  ]],
  ['1.16.1', [
    'LUFTVÆRN: FULD VIRKNING I DEN NEDERSTE TREDJEDEL AF HIMLEN, SVAGERE JO HØJERE OPPE',
    'HØJT OPPE: FLAK SPREDER MERE, RAMMER SVAGERE OG LADER LANGSOMMERE; SAM LÅSER LANGSOMMERE',
    'P-51 MUSTANG: KØLERINDTAGET ER NU EN DEL AF BUGEN (INTET LØST VEDHÆNG)',
  ]],
  ['1.16.0', [
    'JORDMÅL TEGNET FORFRA: KONTUR, SKYGGE, BÆLTER, HJUL OG MUNDINGSGLIMT',
    'ØDELAGTE ENHEDER BLIVER TIL UDBRÆNDTE VRAG MED GLØD OG RØG',
    'BYGNINGER, SKYSKRABER, MAST, KIRKE, SKORSTEN, RUIN OG KALKSTENSTÅRNE MED DETALJER',
    'BLØD RØG, FLAK, ILD OG MISSILSPOR I FULD OPLØSNING',
  ]],
  ['1.15.1', [
    'A-6 INTRUDER: 10 MK 82 OG 2 AGM-45 SHRIKE (OGSÅ PÅ IRON HAND)',
  ]],
  ['1.15.0', [
    'FLYENES FORM RETTET EFTER TREPLANSTEGNINGER: LIGE RYG, HØJ HALE, RIGTIGE NÆSER',
    'SPITFIRE, BF 109, FW 190, P-51, P-47, JU 87, MIG-15, F-16 OG F-4 HAR NØJAGTIGE PROFILER',
    'MINDRE, MØRKERE COCKPITGLAS; BOBLECOCKPIT PÅ DE FLY, DER HAR DET',
    'STØRRE OG SKARPERE FLY I FLYVALGET',
  ]],
  ['1.14.1', [
    'FLYVETEST OG DUEL: FLYVALGET STARTER I BANENS ÆRA',
    'FX SPITFIRE MOD BF 109 I NORMANDIET, CAMEL MOD DR.I PÅ VESTFRONTEN',
  ]],
  ['1.14.0', [
    'NY FLYGRAFIK: ALLE 47 FLY ER SMÅ 3D-MODELLER I PIXELSTIL, BYGGET EFTER RIGTIGE MÅL',
    'VINGERNE SES I HALVRUL, I HÅRDE SVING (FLYET KRÆNGER) OG I PEDALSVING',
    'DOBBELT OPLØSNING: SKARPERE FLY I LUFTEN OG I MENUERNE',
    'TEKST I FULD OPLØSNING MED TYDELIG SKRIFT OG MØRK KANT I STEDET FOR SKYGGE',
  ]],
  ['1.13.1', [
    'MISSIONER: STARTVALGET ER ET FLY FRA BANENS ÆRA, DER PASSER TIL MISSIONEN',
    'FX STUKA TIL BOMBNING I NORMANDIET, F-4 TIL LUFTKAMP I VIETNAM',
  ]],
  ['1.13.0', [
    'TILFÆLDIG KAMP I FLY MOD FLY: Q (SPILLER 2: PUNKTUM) I FLYVALGET',
    'NYT TILFÆLDIGT FLY FRA DEN VALGTE PERIODE I HVER RUNDE',
    'ALDRIG BOMBE- ELLER ANGREBSFLY. VIRKER OGSÅ OVER NETVÆRK',
  ]],
  ['1.12.0', [
    'F/A-18C HORNET: 2 AIM-9, 2 AIM-7 OG 14 RAKETTER (TRE VÅBEN, C SKIFTER)',
    'KANONBÆLTE: HE OG AP SKIFTER SKUD FOR SKUD (SER ENS UD)',
    'HE: MEST SKADE PÅ FLY OG BLØDE MÅL. AP: GÅR IGENNEM PANSER',
  ]],
  ['1.11.0', [
    'NYE FLY: IL-2, HS 129 (7,5 CM KANON), MIG-23, MIG-25, HARRIER, TORNADO, SU-25',
    'A-10 HAR NU AIM-9 OG MK 82-BOMBER',
    'NYE VÅBEN: R-23, R-40, FAB-100 OG ALARM',
    'DET ÆGTE WILHELM-SKRIG VED STYRT (CC0, SUNSET EDITORIAL)',
  ]],
  ['1.10.0', [
    'DUEL: HVER SPILLER STARTER FRA SIN EGEN FLYBASE I HVER SIN ENDE',
    'AUTOMATISK LANDING: KOM LAVT OG LANGSOMT IND OVER EGEN BANE',
    'PÅ BASEN: FULD AMMUNITION, MISSILER, FLARES OG REPARATION PÅ 3 S',
    'BANERNE ER LAGT OM, SÅ DER ER PLADS TIL FLYVEPLADSERNE',
  ]],
  ['1.9.0', [
    'NYE FLY: P-47 THUNDERBOLT, F-14 TOMCAT, A-10, EUROFIGHTER, SU-57',
    'F-14: AWG-9-RADAR OG AIM-54 PHOENIX MED MEGET LANG RÆKKEVIDDE',
    'A-10: GAU-8 30 MM: MEST SKADE AF ALLE KANONER',
    'FLYENE STALLER I DE ØVERSTE 5 % UNDER LOFTET (TYND LUFT)',
    'SKRIG, NÅR FLYET STYRTER I JORDEN (KAN SLÅS FRA)',
    'F10 → TASTER: SKIFT TASTER FOR SPILLER 1 OG 2',
  ]],
  ['1.8.1', ['BACKSPACE ER TILBAGE/MENU (ESC FORLADER KUN FULDSKÆRM)', 'NETVÆRK: KODEN VISES NU, NÅR MAN OPRETTER EN KAMP']],
  ['1.8.0', [
    'HISTORISK BEVÆBNING: HØJST 2 VÅBENTYPER PR. FLY PLUS KANONER',
    'BOMBEFLY HAR BOMBER (HE 111, B-17, JU 87, A-6, F-111, F-117)',
    'RAKETTER: RS-82, WFR.GR. 21, R4M, HVAR, RP-3, S-5, S-8, 70 MM',
    'BOMBESIGTE: BEREGNET BANE, NEDSLAG, "MÅL OM ... S" OG "SLIP!"',
    'ME 262 FLYTTET TIL 2. VERDENSKRIG, F-117 TIL 1980ERNE',
    'MASKINGEVÆRER PÅ JORDEN SKYDER SJÆLDNERE OG KUN LAVT',
    'LAVERE KIRKETÅRNE, SKORSTENE, HØJHUSE OG MASTER',
  ]],
  ['1.7.0', [
    'INDSTILLINGER PÅ F10: LYD, MUSIK, SKÆRMRYSTEN, SKARP GRAFIK, FULDSKÆRM',
    'TIDSTYPISK MUSIK: MARCH, SWING, FILMAVIS, SURFROCK, SYNTH',
    'NYE LYDE: BOMBEFLØJT, FLAKKANON, FLAKBRAG OG SKUD FRA JORDEN',
    'SPÆRREBALLONER OG OBSERVATIONSBALLONER KAN SKYDES NED',
    'SKARPE SPORLYS FRA KANONER OG SYNLIGE FLAKGRANATER',
  ]],
  ['1.6.0', [
    'B-17, HE 111, BF 110, RAFALE OG F-111',
    'SKYTTER I TÅRNE OG BAGSKYTTER (B-17, HE 111, BF 110, STUKA)',
    'MICA-MISSILER. EGNE BALLONER ER UFARLIGE',
  ]],
  ['1.5.0', [
    'JU 87 STUKA (STYRTBOMBER) OG ME 163 KOMET (RAKETFLY)',
    'FLYVALG DELT I TIDSPERIODER. SKARPERE FLY',
  ]],
  ['1.4.0', ['A-6 INTRUDER, F-117 (NÆSTEN USYNLIG FOR RADAR). PHANTOM UDEN KANON']],
  ['1.3.0', ['HELIKOPTERSTYRING, HELIKOPTERTUTORIAL OG 6 MISSIONSTYPER']],
  ['1.2.0', ['5 HELIKOPTRE OG 6 ÆRAVERDENER MED LUFTVÆRN, BALLONER OG SAM']],
  ['1.1.0', ['TUTORIAL, LUFTBREMSE, GAS PÅ SIDETASTERNE']],
  ['1.0.0', ['25 FLY, MISSILER MED IR OG RADAR, FLARES OG CHAFF, DUEL OVER NETVÆRK']],
];

const KEY = 'jetkill.options';
export const options = {
  sfx: 1, // lydeffekter 0..1
  music: 0.6, // musik 0..1 (0 = fra)
  shake: true, // skærmrystelser
  sharp: true, // fly og skud i fuld opløsning
  scream: true, // pilotens skrig, når flyet styrter i jorden
  keys: [{}, {}], // egne taster pr. spiller: { handling: tast }
};
try {
  Object.assign(options, JSON.parse(localStorage.getItem(KEY) || '{}'));
} catch (e) {
  /* ugyldige gemte indstillinger: brug standard */
}
const save = () => {
  try {
    localStorage.setItem(KEY, JSON.stringify(options));
  } catch (e) {
    /* privat vindue: gem ikke */
  }
};

const pct = (v) => (v <= 0 ? 'FRA' : `${Math.round(v * 100)} %`);
const ROWS = [
  { label: 'LYDEFFEKTER', val: () => pct(options.sfx), step: (d) => (options.sfx = clamp01(options.sfx + d * 0.1)) },
  { label: 'MUSIK', val: () => pct(options.music), step: (d) => (options.music = clamp01(options.music + d * 0.1)) },
  { label: 'SKÆRMRYSTEN VED EKSPLOSIONER', val: () => (options.shake ? 'TIL' : 'FRA'), step: () => (options.shake = !options.shake) },
  { label: 'SKARP GRAFIK (FLY OG SPORLYS)', val: () => (options.sharp ? 'TIL' : 'FRA'), step: () => (options.sharp = !options.sharp) },
  { label: 'SKRIG VED STYRT', val: () => (options.scream ? 'TIL' : 'FRA'), step: () => (options.scream = !options.scream) },
  { label: 'TASTER', val: () => '', act: 'keys' },
  { label: 'FULDSKÆRM', val: () => (document.fullscreenElement ? 'TIL' : 'FRA'), act: 'fullscreen' },
  { label: 'VERSIONSLOG', val: () => '', act: 'log' },
  { label: 'NULSTIL INDSTILLINGER', val: () => '', act: 'reset' },
  { label: 'LUK', val: () => '', act: 'close' },
];
const clamp01 = (v) => Math.round(Math.max(0, Math.min(1, v)) * 10) / 10;

/** Indstillingsvinduet. handle() returnerer 'close', 'fullscreen' eller 'changed' (eller intet). */
export class OptionsMenu {
  constructor() {
    this.open = false;
    this.sel = 0;
    this.log = false;
    this.scroll = 0;
    this.keys = false;  // tastevinduet er åbent
    this.krow = 0;      // valgt handling (sidste række = standardtaster)
    this.kcol = 0;      // spiller 1 eller 2
    this.waiting = false; // venter på en tast
  }

  toggle() {
    if (this.waiting) {
      this.waiting = false; // F10 mens der ventes på en tast: annuller kun
      return;
    }
    this.open = !this.open;
    this.log = false;
    this.keys = false;
  }

  /** Tastevinduet: vælg handling og spiller, ENTER og tryk den nye tast. */
  handleKeys(code, { up, down, left, right, ok, back }) {
    if (this.waiting) {
      if (code === 'Backspace' || code.startsWith('Pad')) {
        this.waiting = false;
        return 'move';
      }
      if (RESERVED.has(code)) return undefined;
      const action = ACTIONS[this.krow][0];
      const own = options.keys[this.kcol] || (options.keys[this.kcol] = {});
      // tasten fjernes fra andre handlinger hos samme spiller
      for (const a of Object.keys(own)) if (own[a] === code) delete own[a];
      own[action] = code;
      this.waiting = false;
      save();
      return 'changed';
    }
    const n = ACTIONS.length + 1;
    if (back) {
      this.keys = false;
      return 'move';
    }
    if (up) this.krow = (this.krow + n - 1) % n;
    if (down) this.krow = (this.krow + 1) % n;
    if (left || right) this.kcol = 1 - this.kcol;
    if (ok) {
      if (this.krow === ACTIONS.length) {
        options.keys = [{}, {}];
        save();
        return 'changed';
      }
      this.waiting = true;
    }
    return up || down || left || right || ok ? 'move' : undefined;
  }

  handle(code) {
    const up = ['ArrowUp', 'KeyW', 'Pad0:Up', 'Pad1:Up'].includes(code);
    const down = ['ArrowDown', 'KeyS', 'Pad0:Down', 'Pad1:Down'].includes(code);
    const left = ['ArrowLeft', 'KeyA', 'Pad0:Left', 'Pad1:Left'].includes(code);
    const right = ['ArrowRight', 'KeyD', 'Pad0:Right', 'Pad1:Right'].includes(code);
    const ok = ['Enter', 'NumpadEnter', 'Space', 'Pad0:A', 'Pad1:A'].includes(code);
    const back = ['Backspace', 'Pad0:B', 'Pad1:B', 'F10'].includes(code);
    if (!Array.isArray(options.keys)) options.keys = [{}, {}];
    if (this.keys) return this.handleKeys(code, { up, down, left, right, ok, back });
    if (this.log) {
      if (up) this.scroll = Math.max(0, this.scroll - 1);
      if (down) this.scroll = Math.min(logLines().length - 1, this.scroll + 1);
      if (back || ok) this.log = false;
      return 'move';
    }
    if (back) {
      this.open = false;
      return 'close';
    }
    if (up) this.sel = (this.sel + ROWS.length - 1) % ROWS.length;
    if (down) this.sel = (this.sel + 1) % ROWS.length;
    const r = ROWS[this.sel];
    if ((left || right || ok) && r.step) {
      r.step(left ? -1 : 1);
      save();
      return 'changed';
    }
    if (ok && r.act) {
      if (r.act === 'log') {
        this.log = true;
        this.scroll = 0;
        return 'move';
      }
      if (r.act === 'keys') {
        this.keys = true;
        this.krow = 0;
        this.waiting = false;
        return 'move';
      }
      if (r.act === 'reset') {
        Object.assign(options, { sfx: 1, music: 0.6, shake: true, sharp: true, scream: true });
        save();
        return 'changed';
      }
      if (r.act === 'close') {
        this.open = false;
        return 'close';
      }
      return r.act;
    }
    return up || down ? 'move' : undefined;
  }

  draw(ctx, time) {
    ctx.fillStyle = 'rgba(10,12,24,0.72)';
    ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);
    const w = 380;
    const h = 276;
    const x = (SCREEN_W - w) >> 1;
    const y = 40;
    ctx.fillStyle = 'rgba(26,28,44,0.96)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#ffcd75';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    drawTextShadow(ctx, this.log ? 'VERSIONSLOG' : this.keys ? 'TASTER' : 'INDSTILLINGER', SCREEN_W / 2, y - 22, '#ffcd75', 'center', 2);
    if (this.keys) {
      const c1 = x + w - 150;
      const c2 = x + w - 62;
      drawText(ctx, 'SPILLER 1', c1, y + 8, '#94b0c2', 'center');
      drawText(ctx, 'SPILLER 2', c2, y + 8, '#94b0c2', 'center');
      const own = options.keys || [{}, {}];
      ACTIONS.forEach(([a, label], i) => {
        const yy = y + 22 + i * 15;
        const on = i === this.krow;
        if (on) {
          ctx.fillStyle = 'rgba(41,54,111,0.95)';
          ctx.fillRect(x + 8, yy - 4, w - 16, 14);
        }
        drawText(ctx, label, x + 16, yy, on ? '#ffcd75' : '#f4f4f4');
        for (let p = 0; p < 2; p++) {
          const cx = p ? c2 : c1;
          const mine = own[p] && own[p][a];
          const sel = on && p === this.kcol;
          let txt = keyName(mine || defaultKey(p, a));
          if (sel && this.waiting) txt = Math.floor(time * 3) % 2 ? 'TRYK EN TAST' : '';
          if (sel) {
            ctx.strokeStyle = '#ffcd75';
            ctx.strokeRect(cx - 40.5, yy - 3.5, 81, 13);
          }
          drawText(ctx, txt, cx, yy, sel ? '#ffcd75' : mine ? '#a7f070' : '#73eff7', 'center');
        }
      });
      const ry = y + 22 + ACTIONS.length * 15 + 2;
      if (this.krow === ACTIONS.length) {
        ctx.fillStyle = 'rgba(41,54,111,0.95)';
        ctx.fillRect(x + 8, ry - 4, w - 16, 14);
      }
      drawText(ctx, 'STANDARDTASTER FOR BEGGE', x + 16, ry, this.krow === ACTIONS.length ? '#ffcd75' : '#f4f4f4');
      drawText(ctx, this.waiting ? 'TRYK DEN NYE TAST    BACKSPACE = FORTRYD' : '↑ ↓ HANDLING    ← → SPILLER    ENTER = SKIFT TAST    BACKSPACE = TILBAGE', SCREEN_W / 2, y + h - 14, '#94b0c2', 'center');
      drawText(ctx, 'GRØN = DIN EGEN TAST. I FLYVETEST VIRKER BEGGE SPILLERES TASTER.', SCREEN_W / 2, y + h - 26, '#566c86', 'center');
      return;
    }
    if (this.log) {
      const lines = logLines();
      const shown = lines.slice(this.scroll, this.scroll + 21);
      shown.forEach((l, i) => drawText(ctx, l.text, x + 14 + (l.head ? 0 : 10), y + 12 + i * 10, l.head ? '#ffcd75' : '#f4f4f4'));
      drawText(ctx, '↑ ↓ RUL    BACKSPACE = TILBAGE', SCREEN_W / 2, y + h - 12, '#94b0c2', 'center');
    } else {
      ROWS.forEach((r, i) => {
        const yy = y + 14 + i * 22;
        const on = i === this.sel;
        if (on) {
          ctx.fillStyle = 'rgba(41,54,111,0.95)';
          ctx.fillRect(x + 8, yy - 5, w - 16, 18);
        }
        const col = on ? '#ffcd75' : '#f4f4f4';
        drawText(ctx, r.label, x + 18, yy, col);
        const v = r.val();
        if (v) drawText(ctx, r.step && on ? `← ${v} →` : v, x + w - 18, yy, on ? '#ffcd75' : '#73eff7', 'right');
      });
      drawText(ctx, '↑ ↓ VÆLG    ← → ÆNDR    ENTER = VÆLG    F10 / BACKSPACE = LUK', SCREEN_W / 2, y + h - 30, '#94b0c2', 'center');
    }
    if (!this.log) drawText(ctx, `JETKILL VERSION ${VERSION}`, SCREEN_W / 2, y + h - 14, '#566c86', 'center');
    void time;
  }
}

function logLines() {
  const out = [];
  for (const [v, items] of CHANGELOG) {
    out.push({ text: `VERSION ${v}`, head: true });
    for (const it of items) out.push({ text: `- ${it}` });
    out.push({ text: '' });
  }
  return out;
}
