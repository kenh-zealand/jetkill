// main.js – Jetkill: menuer, flyvetest og duel på delt skærm.
//
// Simuleringen kører med fast tik (60/s). Grafikken interpolerer mellem de to seneste
// tik, så bevægelsen er glat på skærme med andre opdateringsfrekvenser.

import { drawParticlesSharp } from './render/fx.js';
import { DT, IN, WORLD_W, preparePlane } from './sim/flight.js';
import { shortest } from './sim/fixedmath.js';
import { makeWorld, stepWorld, cloneWorld, planeOf, MODE, PHASE, baseOf } from './sim/state.js';
import { PLANES, planeById, loadoutsOf, periodOf } from './data/planes.js';
import { ARENAS } from './data/arenas.js';
import { UNIT_TYPES } from './data/ground.js';
import { Scene, Camera, SCREEN_W, SCREEN_H } from './render/scene.js';
import { drawTutorial, bombArcK } from './render/hud.js';
import { Tutorial, TUTORIAL_PLANE, TUTORIAL_HELI, TUTORIAL_HELI_TARGET, HELI_STEPS } from './tutorial.js';
import { drawHud, drawHelp, drawTitle, drawSelect, drawArenaSelect, drawMatchOverlay, drawBaseHud, drawNet, drawMissionSelect, drawMissionHud, MODES, PLAYER_COLORS, navSelect } from './render/hud.js';
import { MISSIONS } from './sim/mission.js';
import { planeSprites, warmPlane } from './render/sprites.js';
import { Input } from './input.js';
import { Sfx } from './audio/sfx.js';
import { Tones } from './audio/tones.js';
import { Music } from './audio/music.js';
import { OptionsMenu, options } from './options.js';
import { botInput, nearestFoe } from './sim/bot.js';
import { MISSILES } from './data/missiles.js';
import { selectedMissile, countOf, bombAim } from './sim/missiles.js';
import { Link, netInfo } from './net/link.js';
import { NetSession } from './net/rollback.js';
import { drawText, beginText, flushText } from './render/font.js';
import { C } from './render/hud.js';

const BOT_PLANE = 'f16';
const BOT_COLOR = '#ef7d57';

// To lag: det synlige lærred i fuld skærmopløsning (skarp baggrund) og et pixellag i
// 640×360 (fly, skud, røg, instrumenter), som skaleres op uden udglatning ovenpå.
const canvas = document.getElementById('game');
const out = canvas.getContext('2d');
const low = document.createElement('canvas');
low.width = SCREEN_W;
low.height = SCREEN_H;
const ctx = low.getContext('2d');
ctx.imageSmoothingEnabled = false;
beginText(ctx);

function resize() {
  const s = Math.min(window.innerWidth / SCREEN_W, window.innerHeight / SCREEN_H);
  // hele gange giver de skarpeste pixels; men mister vi over 6 % af skærmen, fylder vi den ud
  const whole = Math.floor(s);
  const scale = whole >= 1 && whole / s > 0.94 ? whole : s;
  const cssW = Math.floor(SCREEN_W * scale);
  const cssH = Math.floor(SCREEN_H * scale);
  const dpr = window.devicePixelRatio || 1;
  canvas.style.width = `${cssW}px`;
  canvas.style.height = `${cssH}px`;
  canvas.width = Math.round(cssW * dpr);
  canvas.height = Math.round(cssH * dpr);
}

/** Tegn den skarpe baggrund for et kamera i sit vindue (oy = vinduets top i 640×360). */
function drawBackdrop(cam, oy, ar, tick, ground = null, bases = null) {
  const k = canvas.width / SCREEN_W;
  out.save();
  out.setTransform(k, 0, 0, k, 0, 0);
  out.translate(0, oy);
  out.beginPath();
  out.rect(0, 0, cam.w, cam.h);
  out.clip();
  out.imageSmoothingEnabled = true;
  scene.drawBackground(out, cam, ar, tick, time, ground, bases);
  out.restore();
}

/** Læg pixellaget ovenpå den skarpe baggrund. */
function present() {
  out.setTransform(1, 0, 0, 1, 0, 0);
  out.imageSmoothingEnabled = false;
  out.drawImage(low, 0, 0, canvas.width, canvas.height);
  // teksten tegnes skarpt i fuld opløsning ovenpå
  flushText(out, canvas.width / SCREEN_W);
  beginText(ctx);
}
window.addEventListener('resize', resize);

// fuldskærm: dobbeltklik på spillet eller F11 (browserens egen fuldskærm virker også)
function toggleFullscreen() {
  if (document.fullscreenElement) document.exitFullscreen();
  else document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
}
canvas.addEventListener('dblclick', toggleFullscreen);
window.addEventListener('keydown', (e) => {
  if (e.code === 'F11') {
    e.preventDefault();
    toggleFullscreen();
  }
});
// skjul musemarkøren, når musen ikke har rørt sig i 2 sekunder
let mouseTimer = 0;
window.addEventListener('mousemove', () => {
  document.body.style.cursor = '';
  clearTimeout(mouseTimer);
  mouseTimer = setTimeout(() => (document.body.style.cursor = 'none'), 2000);
});
document.body.style.cursor = 'none';
resize();

PLANES.forEach((p) => {
  preparePlane(p);
  planeSprites(p.id); // forudberegn rotationer
});

const scene = new Scene();
const input = new Input();
const sfx = new Sfx();
const tones = new Tones(sfx);
const music = new Music(sfx);
const optsMenu = new OptionsMenu(); // F10: indstillinger og versionslog
sfx.vol = options.sfx;
let botAggro = false;
let tut = null; // tutorial i gang (LÆR AT FLYVE)
const menuCam = new Camera(SCREEN_W, SCREEN_H);
menuCam.y = 420;

let screen = 'title'; // 'title' | 'missions' | 'arena' | 'select' | 'net' | 'fly'
let missionSel = 0;     // valgt mission (indeks i MISSIONS)
let soloTarget = null;  // målfly i tutorialen (ellers banens)
let arenaSel = 0;       // valgt bane (indeks i ARENAS)
let arenaFor = 'solo';  // hvad banevalget er til: 'solo' | 'duel' | 'net'
let titleSel = 0;
let duel = false;
let cursors = [];
let readyTimer = 0;

let world = null;
let prev = null;
let cams = [];
let camPlayers = []; // hvilken spiller hvert kamera følger
let acc = 0;
let help = false;
let time = 0;
let last = performance.now();
const ui = { flash: [0, 0], goFlash: 0, lastRound: null, banner: null };
const banner = (text, col, t = 2.5) => (ui.banner = { text, col, t });

// ---------- netværk ----------
// view: checking | menu | code | connecting | wait | error
const net = { on: false, link: new Link(), info: null, view: 'menu', sel: 0, code: '', msg: '', local: 0, session: null, stallT: 0, left: false };
const CODE_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';

function toNetMenu() {
  screen = 'net';
  net.view = 'checking';
  net.msg = '';
  netInfo().then((info) => {
    // på Jetkill-serveren: dens adresser på netværket; ellers (fx keha.dk/jetkill) sidens egen adresse.
    // Kampen går over internettet (PeerJS) begge steder.
    net.info = info || { web: location.host + location.pathname.replace(/index\.html$/, '') };
    if (net.view === 'checking') net.view = 'menu';
  });
}

function leaveNet(msg) {
  net.link.onstate = null;
  net.link.send({ t: 'bye' });
  net.link.close();
  net.on = false;
  net.session = null;
  if (msg) {
    screen = 'net';
    net.view = 'error';
    net.msg = msg;
    sfx.silenceAll();
  }
}

net.link.onstate = onLinkState;
function onLinkState(st) {
  if (st === 'waiting') {
    net.view = 'wait';
    net.code = net.link.code; // værtens kode fra serveren (vises stort på skærmen)
  }
  else if (st === 'connected') {
    net.local = net.link.role === 'host' ? 0 : 1;
    net.on = true;
    net.left = false;
    sfx.play('select', 0.8);
    toNetSelect();
  } else if (st === 'error' || st === 'closed' || st === 'left') {
    const msg = net.link.error || 'FORBINDELSEN BLEV AFBRUDT';
    if (screen === 'fly' && net.on) {
      net.left = msg; // vises oven på kampen; ENTER/BACKSPACE går til menuen
      net.session = null;
    } else {
      net.on = false;
      screen = 'net';
      net.view = 'error';
      net.msg = msg;
    }
  }
}

net.link.onmsg = (m) => {
  switch (m.t) {
    case 'pick': {
      const c = cursors.find((k) => !k.me);
      if (c) {
        c.sel = m.sel | 0;
        c.load = m.load | 0;
        c.ready = !!m.ready;
        c.rnd = !!m.rnd;
      }
      break;
    }
    case 'start':
      if (net.local === 1) startNetGame(m);
      break;
    case 'bye':
      onLinkState('left');
      break;
    default:
      if (net.session) net.session.receive(m, performance.now());
  }
};

function toNetSelect() {
  duel = false;
  screen = 'select';
  // modstanderens valg kan allerede være kommet (han nåede først til flyvalget ved omkamp)
  const old = cursors.find((c) => c.me === false);
  net.session = null;
  const prevMe = cursors.find((c) => c.me);
  // værten kender banen: første gang starter markøren på et fly fra banens æra
  const eraPair = net.local === 0 && ERA_PLANES[ARENAS[arenaSel].era];
  const eraSel = eraPair ? PLANES.findIndex((p) => p.id === eraPair[0]) : -1;
  const mine = { sel: prevMe ? prevMe.sel : eraSel >= 0 ? eraSel : 5, load: prevMe ? prevMe.load | 0 : 0, ready: false, me: true, color: PLAYER_COLORS[net.local], label: 'DIG' };
  const theirs = { sel: old ? old.sel : 5, load: old ? old.load | 0 : 0, ready: old ? old.ready : false, me: false, color: PLAYER_COLORS[1 - net.local], label: 'MODSTANDER' };
  cursors = net.local === 0 ? [mine, theirs] : [theirs, mine];
  readyTimer = 0;
  sendPick();
}

function sendPick() {
  const me = cursors.find((c) => c.me);
  if (me) net.link.send({ t: 'pick', sel: me.sel, load: me.load | 0, ready: me.ready, rnd: !!me.rnd });
}

function startNetGame(m) {
  for (const c of cursors) c.ready = false; // klar til næste flyvalg (omkamp)
  arenaSel = m.arena | 0;
  world = makeWorld(m.planes, m.seed, MODE.DUEL, { arena: m.arena | 0, loads: m.loads || [0, 0], rnd: m.rnd || [0, 0] });
  world.players.forEach((p) => warmPlane(p.planeId));
  net.session = new NetSession(world, net.local, (o) => net.link.send(o));
  net.stallT = 0;
  net.left = false;
  prev = cloneWorld(world);
  cams = [new Camera(SCREEN_W, SCREEN_H)];
  camPlayers = [net.local];
  snapCams();
  scene.particles = [];
  ui.flash = [0, 0];
  ui.goFlash = 0;
  ui.lastRound = null;
  acc = 0;
  help = false;
  screen = 'fly';
  if (sfx.ctx) {
    sfx.setPan(0, 0);
    sfx.setPan(1, 0);
  }
}

function handleNetKeys(code) {
  if (net.view === 'menu' || (!net.info && net.view !== 'checking')) {
    if (isBack(code)) { screen = 'title'; return; }
    if (!net.info) return;
    if (['ArrowUp', 'KeyW', 'ArrowDown', 'KeyS', 'Pad0:Up', 'Pad0:Down'].includes(code)) { net.sel = 1 - net.sel; sfx.play('move', 0.6); }
    if (code === 'Digit1') net.sel = 0;
    if (code === 'Digit2') net.sel = 1;
    if (isConfirm(code) || code === 'Digit1' || code === 'Digit2') {
      sfx.play('select', 0.8);
      if (net.sel === 0) {
        toArena('net'); // værten vælger banen først
      } else {
        net.view = 'code';
        net.code = '';
        net.msg = '';
      }
    }
    return;
  }
  if (net.view === 'code') {
    // Backspace sletter et bogstav; er feltet tomt, går den tilbage
    if (code === 'Backspace' && net.code.length) { net.code = net.code.slice(0, -1); return; }
    if (isBack(code)) { net.view = 'menu'; return; }
    if (code === 'ArrowLeft') { net.code = net.code.slice(0, -1); return; }
    if (code.startsWith('Key') && net.code.length < 4) {
      const ch = code.slice(3);
      if (CODE_LETTERS.includes(ch)) { net.code += ch; net.msg = ''; sfx.play('move', 0.4); }
      return;
    }
    if ((code === 'Enter' || code === 'NumpadEnter') && net.code.length === 4) {
      net.view = 'connecting';
      net.link.onstate = onLinkState;
      net.link.open('guest', net.code);
    }
    return;
  }
  if (net.view === 'error') {
    if (isBack(code) || isConfirm(code)) { net.link.close(); net.view = 'menu'; net.msg = ''; }
    return;
  }
  // venter/forbinder: BACKSPACE afbryder
  if (isBack(code)) { net.link.close(); net.view = 'menu'; }
}

// måling af sving i flyvetest: tid for 360° og radius
const turn = { amount: 0, t: 0, idle: 0, circle: 0, radius: 0 };

// ---------- skærme ----------
function toSelect(isDuel) {
  duel = isDuel;
  screen = 'select';
  const f16 = PLANES.findIndex((p) => p.id === 'f16');
  cursors = isDuel
    ? [
        { sel: 5, load: 0, ready: false, color: PLAYER_COLORS[0], label: 'SPILLER 1' },
        { sel: f16, load: 0, ready: false, color: PLAYER_COLORS[1], label: 'SPILLER 2' },
      ]
    : [{ sel: cursors[0] ? cursors[0].sel : 5, load: cursors[0] ? cursors[0].load | 0 : 0, ready: false, color: PLAYER_COLORS[0], label: 'DIT FLY' }];
  // flyvetest og duel: startvalget er fly fra banens æra (åben himmel: som før)
  const pair = ERA_PLANES[ARENAS[arenaSel].era];
  if (pair && arenaFor !== 'mission') {
    cursors.forEach((c, i) => {
      const k = PLANES.findIndex((p) => p.id === pair[i % 2]);
      if (k >= 0) {
        c.sel = k;
        c.load = 0;
      }
    });
  }
  // mission: startvalget er et fly fra banens æra, der passer til missionen (andre fly kan stadig vælges)
  if (!isDuel && arenaFor === 'mission') {
    const id = missionDefault(MISSIONS[missionSel].id, ARENAS[arenaSel].era);
    const k = PLANES.findIndex((p) => p.id === id);
    if (k >= 0) {
      cursors[0].sel = k;
      cursors[0].load = 0;
    }
  }
  // redningsmissionen: kun helikoptre
  if (!isDuel && heliOnly() && !PLANES[cursors[0].sel].heli) cursors[0].sel = PLANES.findIndex((p) => p.heli);
  readyTimer = 0;
}

// standardfly pr. æra i flyvetest og duel: [spiller 1, spiller 2]
const ERA_PLANES = {
  ww1: ['camel', 'dr1'], ww2: ['spitfire', 'bf109'], korea: ['f86', 'mig15'],
  vietnam: ['f4', 'mig21'], modern: ['f16', 'mig29'],
};

// standardfly pr. mission og æra: angreb og konvoj får et angrebsfly, resten en jager
const MISSION_PLANES = {
  fighter: { ww1: 'camel', ww2: 'spitfire', korea: 'f86', vietnam: 'f4', modern: 'f16' },
  attack: { ww1: 'camel', ww2: 'ju87', korea: 'f86', vietnam: 'a6', modern: 'a10' },
  sead: { ww1: 'camel', ww2: 'p47', korea: 'f86', vietnam: 'f4', modern: 'f16' },
  heli: { ww1: 'uh1', ww2: 'uh1', korea: 'uh1', vietnam: 'uh1', modern: 'ah64' },
};
function missionDefault(mission, era) {
  const kind = mission === 'strike' || mission === 'convoy' ? 'attack' : mission === 'sead' ? 'sead' : mission === 'csar' ? 'heli' : 'fighter';
  return MISSION_PLANES[kind][era] || null; // åben himmel: behold det valgte fly
}

const heliOnly = () => arenaFor === 'mission' && MISSIONS[missionSel].heliOnly;

function startTutorial(heli = false) {
  arenaFor = 'solo';
  duel = false;
  arenaSel = 0;
  botAggro = false;
  cursors = [{ sel: PLANES.findIndex((p) => p.id === (heli ? TUTORIAL_HELI : TUTORIAL_PLANE)), load: 0, ready: false, color: PLAYER_COLORS[0], label: 'DIT FLY' }];
  soloTarget = heli ? TUTORIAL_HELI_TARGET : null;
  startGame();
  tut = new Tutorial(heli ? HELI_STEPS : undefined);
  tut.begin(world);
}

function toArena(kind) {
  arenaFor = kind;
  screen = 'arena';
}

/** Tilfældig kamp: markørens periode + 1 (0 = eget valg). */
function rndOf(c) {
  return c.rnd ? periodOf(c.sel) + 1 : 0;
}

function startGame() {
  const ids = cursors.map((c) => PLANES[c.sel].id);
  const loads = cursors.map((c) => c.load | 0);
  const mission = !duel && arenaFor === 'mission';
  if (!duel && !mission) { ids.push(soloTarget || ARENAS[arenaSel].bot || BOT_PLANE); loads.push(0); }
  soloTarget = null; // flyvetest: et målfly fra banens æra
  world = makeWorld(ids, (Math.random() * 1e9) | 0, mission ? MODE.MISSION : duel ? MODE.DUEL : MODE.SOLO, { arena: arenaSel, loads, mission: missionSel, rnd: duel ? cursors.map(rndOf) : null });
  world.players.forEach((p) => warmPlane(p.planeId));
  ui.banner = null;
  tut = null;
  prev = cloneWorld(world);
  cams = duel ? [new Camera(SCREEN_W, SCREEN_H / 2), new Camera(SCREEN_W, SCREEN_H / 2)] : [new Camera(SCREEN_W, SCREEN_H)];
  camPlayers = duel ? [0, 1] : [0];
  net.on = false;
  net.session = null;
  snapCams();
  scene.particles = [];
  Object.assign(turn, { amount: 0, t: 0, idle: 0, circle: 0, radius: 0 });
  ui.flash = [0, 0];
  ui.goFlash = 0;
  ui.lastRound = null;
  acc = 0;
  help = false;
  screen = 'fly';
  if (sfx.ctx) {
    sfx.setPan(0, duel ? -0.45 : 0);
    sfx.setPan(1, duel ? 0.45 : 0);
  }
}

/** Afstand fra et punkt i verden til nærmeste kamera (til lydstyrke for fjerne lyde). */
function nearestCamDist(x, y) {
  let best = 1e9;
  for (const c of cams) {
    let dx = x - c.x;
    dx -= Math.round(dx / WORLD_W) * WORLD_W;
    best = Math.min(best, Math.hypot(dx, y - c.y));
  }
  return best;
}

function snapCams() {
  cams.forEach((c, i) => {
    const s = world.players[camPlayers[i]].s;
    c.follow(s.x, s.y, s.a, s.v, 0, true);
  });
}

function toTitle() {
  if (net.on) leaveNet();
  tut = null;
  screen = 'title';
  help = false;
  sfx.silenceAll();
}

const isConfirm = (c) => c === 'Enter' || c === 'NumpadEnter' || c === 'Space' || c === 'Pad0:A' || c === 'Pad1:A' || c === 'Pad0:Start' || c === 'Pad1:Start';
// tilbage/menu: Backspace (Esc forlader browserens fuldskærm, så den bruges ikke)
const isBack = (c) => c === 'Backspace' || c === 'Pad0:B' || c === 'Pad1:B';

function handleKeys() {
  for (const code of input.takePressed()) {
    sfx.start();
    if (code === 'F10') {
      optsMenu.toggle();
      sfx.play('select', 0.6);
      continue;
    }
    if (optsMenu.open) {
      const r = optsMenu.handle(code);
      if (r === 'fullscreen') toggleFullscreen();
      if (r === 'changed') sfx.setVolume(options.sfx);
      if (r) sfx.play(r === 'close' ? 'select' : 'move', 0.6);
      continue;
    }
    if (code === 'KeyM') sfx.toggleMute();

    if (screen === 'title') {
      if (['ArrowUp', 'KeyW', 'Pad0:Up', 'Pad1:Up'].includes(code)) { titleSel = (titleSel + MODES.length - 1) % MODES.length; sfx.play('move', 0.6); }
      if (['ArrowDown', 'KeyS', 'Pad0:Down', 'Pad1:Down'].includes(code)) { titleSel = (titleSel + 1) % MODES.length; sfx.play('move', 0.6); }
      if (code.startsWith('Digit')) {
        const n = parseInt(code.slice(5), 10) - 1;
        if (n >= 0 && n < MODES.length) titleSel = n;
      }
      if (isConfirm(code) || code.startsWith('Digit')) {
        const m = MODES[titleSel];
        if (m.disabled) { sfx.play('click', 0.6); continue; }
        sfx.play('select', 0.8);
        if (m.id === 'net') toNetMenu();
        else if (m.id === 'tutorial') startTutorial();
        else if (m.id === 'tutorialHeli') startTutorial(true);
        else if (m.id === 'mission') screen = 'missions';
        else toArena(m.id);
      }
      continue;
    }

    if (screen === 'net') {
      handleNetKeys(code);
      continue;
    }

    if (screen === 'missions') {
      if (isBack(code)) { screen = 'title'; continue; }
      if (['ArrowUp', 'KeyW', 'Pad0:Up', 'Pad1:Up'].includes(code)) { missionSel = (missionSel + MISSIONS.length - 1) % MISSIONS.length; sfx.play('move', 0.6); }
      if (['ArrowDown', 'KeyS', 'Pad0:Down', 'Pad1:Down'].includes(code)) { missionSel = (missionSel + 1) % MISSIONS.length; sfx.play('move', 0.6); }
      if (code.startsWith('Digit')) {
        const n = parseInt(code.slice(5), 10) - 1;
        if (n >= 0 && n < MISSIONS.length) missionSel = n;
      }
      if (isConfirm(code)) {
        sfx.play('select', 0.8);
        if (arenaSel === 0) arenaSel = 1; // missionerne foregår helst i en æraverden
        toArena('mission');
      }
      continue;
    }

    if (screen === 'arena') {
      if (isBack(code)) {
        if (arenaFor === 'net') { screen = 'net'; net.view = 'menu'; } else screen = arenaFor === 'mission' ? 'missions' : 'title';
        continue;
      }
      if (['ArrowUp', 'KeyW', 'Pad0:Up', 'Pad1:Up'].includes(code)) { arenaSel = (arenaSel + ARENAS.length - 1) % ARENAS.length; sfx.play('move', 0.6); }
      if (['ArrowDown', 'KeyS', 'Pad0:Down', 'Pad1:Down'].includes(code)) { arenaSel = (arenaSel + 1) % ARENAS.length; sfx.play('move', 0.6); }
      if (code.startsWith('Digit')) {
        const n = parseInt(code.slice(5), 10) - 1;
        if (n >= 0 && n < ARENAS.length) arenaSel = n;
      }
      if (isConfirm(code)) {
        sfx.play('select', 0.8);
        if (arenaFor === 'net') {
          screen = 'net';
          net.view = 'connecting';
          net.link.onstate = onLinkState;
          net.link.open('host');
        } else toSelect(arenaFor === 'duel');
      }
      continue;
    }

    if (screen === 'select') {
      if (isBack(code)) {
        if (net.on) toTitle();
        else screen = 'arena';
        continue;
      }
      // hvilke taster styrer hvilken markør: delt skærm har to sæt, ellers styrer alt den ene
      const keySets = [
        { l: ['KeyA', 'Pad0:Left'], r: ['KeyD', 'Pad0:Right'], u: ['KeyW', 'Pad0:Up'], d: ['KeyS', 'Pad0:Down'], w: ['KeyC', 'Pad0:Y'], ok: ['Space', 'Pad0:A'], rnd: ['KeyQ', 'Pad0:Start'] },
        { l: ['ArrowLeft', 'Pad1:Left'], r: ['ArrowRight', 'Pad1:Right'], u: ['ArrowUp', 'Pad1:Up'], d: ['ArrowDown', 'Pad1:Down'], w: ['Comma', 'Pad1:Y'], ok: ['Enter', 'NumpadEnter', 'ControlRight', 'Pad1:A'], rnd: ['Period', 'Pad1:Start'] },
      ];
      const all = { l: [...keySets[0].l, ...keySets[1].l], r: [...keySets[0].r, ...keySets[1].r], u: [...keySets[0].u, ...keySets[1].u], d: [...keySets[0].d, ...keySets[1].d], w: [...keySets[0].w, ...keySets[1].w], ok: [...keySets[0].ok, ...keySets[1].ok], rnd: [...keySets[0].rnd, ...keySets[1].rnd] };
      const targets = duel ? [[cursors[0], keySets[0], -0.4], [cursors[1], keySets[1], 0.4]] : [[net.on ? cursors.find((c) => c.me) : cursors[0], all, 0]];
      for (const [c, K, pan] of targets) {
        const move = (d) => {
          if (c.ready) return;
          c.sel = navSelect(c.sel, d);
          c.load = 0;
          sfx.play('move', 0.6, 1, pan);
          if (net.on) sendPick();
        };
        if (K.l.includes(code)) move('l');
        if (K.r.includes(code)) move('r');
        if (K.u.includes(code)) move('u');
        if (K.d.includes(code)) move('d');
        // tilfældig kamp (kun fly mod fly): et nyt tilfældigt fly fra markørens periode i hver runde
        if (K.rnd.includes(code) && !c.ready && (duel || net.on)) {
          c.rnd = !c.rnd;
          sfx.play('select', 0.6, c.rnd ? 1.2 : 0.9, pan);
          if (net.on) sendPick();
        }
        if (K.w.includes(code) && !c.ready && !c.rnd) {
          const L = loadoutsOf(PLANES[c.sel]).length;
          c.load = ((c.load | 0) + 1) % L;
          sfx.play(L > 1 ? 'select' : 'click', 0.6, 1, pan);
          if (net.on) sendPick();
        }
        if (K.ok.includes(code)) {
          if (!duel && !net.on) {
            if (heliOnly() && !PLANES[c.sel].heli) { sfx.play('click', 0.8); break; }
            sfx.play('select', 0.8);
            startGame();
            break;
          }
          c.ready = !c.ready;
          sfx.play(c.ready ? 'select' : 'move', 0.8, 1, pan);
          if (net.on) sendPick();
        }
      }
      continue;
    }

    // i luften
    if (isBack(code) && !(code.startsWith('Pad') && world.phase !== PHASE.MATCH_END)) { toTitle(); continue; }
    if (net.on && net.left) {
      if (isConfirm(code) || isBack(code)) {
        const msg = net.left;
        leaveNet();
        screen = 'net';
        net.view = 'error';
        net.msg = msg;
      }
      continue;
    }
    if (world.mode === MODE.DUEL && world.phase === PHASE.MATCH_END && isConfirm(code)) {
      sfx.play('select', 0.8);
      if (net.on) toNetSelect();
      else startGame();
      continue;
    }
    if (tut && code === 'KeyN') { tut.skip(world); sfx.play('move', 0.7); continue; }
    if (world.mode === MODE.MISSION) {
      if (code === 'KeyH') help = !help;
      if (world.ms.state && world.ms.endT > 1.2 && isConfirm(code)) { sfx.play('select', 0.8); startGame(); }
      continue;
    }
    if (world.mode === MODE.SOLO) {
      if (code === 'KeyH') help = !help;
      if (code === 'KeyB') { botAggro = !botAggro; sfx.play('select', 0.6); }
    }
  }
}

// ---------- simulering ----------
function tick() {
  let events;
  let inputs;
  if (net.on) {
    if (!net.session) return false;
    const before = cloneWorld(world);
    const bits = input.bits(0, true); // alle taster og gamepads styrer ens eget fly
    events = net.session.advance(bits, performance.now());
    if (!events) return false; // venter på modstanderens taster
    prev = before;
    world = net.session.world;
    inputs = [0, 0];
  } else {
    prev = cloneWorld(world);
    const solo = world.mode === MODE.SOLO;
    const mission = world.mode === MODE.MISSION;
    const planesNow = world.players.map(planeOf);
    inputs = world.players.map((_, i) => (mission ? (i > 0 ? botInput(world, i, planesNow, true) : input.bits(0, true)) : solo && i > 0 ? botInput(world, i, planesNow, botAggro) : input.bits(i, solo)));
    events = stepWorld(world, inputs);
    if (tut && tut.update(world, events)) sfx.play('select', 0.9);
  }

  for (const e of events) {
    const pan = duel && e.p !== undefined ? (e.p ? 0.45 : -0.45) : 0;
    switch (e.t) {
      case 'hit':
        scene.spark(e.x, e.y);
        sfx.play(Math.random() < 0.5 ? 'hit1' : 'hit2', 0.5, 0.9 + Math.random() * 0.3, pan);
        ui.flash[e.p] = 0.25;
        break;
      case 'kill': {
        scene.explosion(e.x, e.y);
        sfx.play('boomAir', 0.9, 1, pan);
        // piloten kommer ud: katapultsæde i jetfly og Ka-52, udspring fra propelfly fra 2. verdenskrig
        // (piloterne i 1. verdenskrig havde ingen faldskærm)
        const vp = world.players[e.p];
        if (vp) {
          const vpl = planeOf(vp);
          const seat = vpl.engine !== 'prop' && (!vpl.heli || vpl.id === 'ka52');
          if (seat || (vpl.engine === 'prop' && vpl.era !== '1. verdenskrig')) {
            scene.eject(e.x, e.y, vp.s.vx || 0, vp.s.vy || 0, seat);
            ejected[e.p] = true;
          }
        }
        break;
      }
      case 'land':
        sfx.play('click', 0.7, 0.6, pan); // hjulene rammer banen
        break;
      case 'service':
        sfx.play('move', 0.5, 0.8, pan);
        break;
      case 'serviced':
        sfx.play('select', 0.7, 1, pan);
        break;
      case 'crash':
        scene.explosion(e.x, e.y);
        sfx.play('boom', 1, 1, pan);
        // piloten skriger, når flyet styrter i jorden (kan slås fra i F10)
        if (options.scream && !ejected[e.p]) sfx.play('scream', 0.8, 0.88 + Math.random() * 0.12, pan);
        ejected[e.p] = false;
        break;
      case 'collide':
        scene.explosion(e.x, e.y);
        sfx.play('boomAir', 1);
        break;
      case 'dust':
        if (e.solid) scene.spark(e.x, e.y);
        else scene.dust(e.x);
        break;
      case 'flak': {
        // flakgranat springer: sort røgsky (hvid for 1. verdenskrigs "Archie") og et brag i det fjerne
        scene.flak(e.x, e.y, e.k === 1);
        const d = nearestCamDist(e.x, e.y);
        if (d < 700) sfx.play('flakBurst', 0.55 * (1 - d / 700), 0.75 + Math.random() * 0.2);
        break;
      }
      case 'gfire': {
        scene.muzzle(e.x, e.y);
        const d = nearestCamDist(e.x, e.y);
        const T = UNIT_TYPES[e.k];
        if (d < 600 && world.tick % (T.wpn === 'gun' && T.rate > 6 ? 4 : 1) === 0) {
          sfx.play(T.wpn === 'flak' ? 'flakGun' : 'shot', (T.wpn === 'flak' ? 0.3 : 0.16) * (1 - d / 600), T.wpn === 'flak' ? 0.8 + Math.random() * 0.1 : 0.9 + Math.random() * 0.3);
        }
        break;
      }
      case 'glaunch':
        scene.pop(e.x, e.y + 4, false);
        sfx.play('mlaunch', 0.6, 0.8, pan);
        sfx.whoosh(pan);
        break;
      case 'ghit':
        scene.spark(e.x, e.y);
        break;
      case 'gkill':
        scene.explosion(e.x, e.y);
        sfx.play(e.air ? 'boomAir' : 'boom', 0.7, 0.9);
        if (world.mode === MODE.MISSION && world.ground[e.i] && world.ground[e.i].tgt) {
          scene.shake = Math.max(scene.shake, 0.4);
          banner(world.ground[e.i].side === 0 ? 'EN AF BASENS BYGNINGER ER RAMT!' : 'MÅL ØDELAGT!', world.ground[e.i].side === 0 ? C.red : C.green, 1.8);
        }
        break;
      case 'blast': {
        scene.pop(e.x, e.y, true);
        scene.explosion(e.x, e.y + 4);
        scene.dust(e.x);
        const d = nearestCamDist(e.x, e.y);
        if (d < 800) {
          sfx.play('boom', (e.r > 25 ? 0.9 : 0.5) * (1 - d / 800), e.r > 25 ? 0.8 : 1.1);
          scene.shake = Math.max(scene.shake, e.r > 25 ? 0.35 * (1 - d / 800) : 0.1);
        }
        break;
      }
      case 'bomb':
        sfx.play('click', 0.4, 0.6, pan);
        sfx.play('whistle', 0.35, 0.95 + Math.random() * 0.1, pan); // bomben fløjter på vej ned
        break;
      case 'rocket':
        sfx.play('mlaunch', 0.35, 1.5 + Math.random() * 0.2, pan);
        break;
      case 'wave':
        if (e.n > 0) {
          const msg = e.s ? 'BOMBEFLY PÅ VEJ MOD BASEN!' : e.n > 1 ? `${e.n} FJENDTLIGE FLY PÅ VEJ!` : 'FJENDTLIGT FLY PÅ VEJ!';
          banner(e.re ? `${msg} VÅBEN FYLDT OP` : msg, C.orange);
          sfx.play('alarm', 0.4, 1.2);
        }
        break;
      case 'mkill':
        sfx.play('select', 0.5, 1.2);
        break;
      case 'pickup':
        banner('PILOTEN ER OM BORD! FLYV HJEM', C.green, 3);
        sfx.play('round', 0.7);
        break;
      case 'escaped':
        banner('ET KØRETØJ NÅEDE FRONTEN!', C.red, 2);
        sfx.play('click', 0.8, 0.7);
        break;
      case 'mwin':
        sfx.play('match', 0.8);
        break;
      case 'mfail':
        sfx.play('round', 0.6, 0.6);
        break;
      case 'flat':
        sfx.whoosh(pan);
        break;
      case 'mlaunch':
        sfx.play('mlaunch', 0.7, 1, pan);
        sfx.whoosh(pan);
        break;
      case 'mhit':
        scene.pop(e.x, e.y, true);
        scene.shake = Math.max(scene.shake, 0.3);
        sfx.play('mboom', 0.9, 1, pan);
        ui.flash[e.p] = 0.5;
        break;
      case 'mpop':
      case 'mfizzle':
        scene.pop(e.x, e.y, false);
        sfx.play('mboom', 0.35, 1.3, pan);
        break;
      case 'mground':
        scene.pop(e.x, e.y, true);
        scene.dust(e.x);
        sfx.play('mboom', 0.5, 0.9, pan);
        break;
      case 'flare':
        sfx.play('flare', 0.35, 1.2 + Math.random() * 0.2, pan);
        break;
      case 'chaff':
        break;
      case 'msel':
        sfx.play('move', 0.5, 1.3, pan);
        break;
      case 'jam':
      case 'click':
        sfx.play('click', 0.7, 1, pan);
        break;
      case 'count':
        sfx.play('count', 0.7);
        break;
      case 'go':
        sfx.play('go', 0.8);
        ui.goFlash = 0.9;
        break;
      case 'roundWin':
        ui.lastRound = { p: e.p };
        sfx.play('round', 0.7);
        break;
      case 'roundDraw':
        ui.lastRound = { draw: true };
        break;
      case 'matchEnd':
        sfx.play('match', 0.8);
        break;
      case 'round':
        snapCams();
        prev = cloneWorld(world);
        scene.particles = [];
        break;
      case 'respawn':
        snapCams();
        prev = cloneWorld(world);
        break;
    }
  }

  // røgspor fra missiler og flares
  for (const m of world.missiles) {
    const def = MISSILES[m.type];
    if (def.kind === 'bomb') continue;
    const ca = Math.cos(m.a * Math.PI * 2);
    const sa = Math.sin(m.a * Math.PI * 2);
    if (m.t < def.burn) {
      scene.addParticle({ x: m.x - ca * 4, y: m.y - sa * 4, vx: 0, vy: 2, life: 1.4, max: 1.4, kind: 'mtrail' });
      scene.addParticle({ x: m.x - ca * 9, y: m.y - sa * 9, vx: 0, vy: 2, life: 1.4, max: 1.4, kind: 'mtrail' });
    } else if (world.tick % 3 === 0) {
      scene.addParticle({ x: m.x - ca * 4, y: m.y - sa * 4, vx: 0, vy: 1, life: 0.6, max: 1.4, kind: 'mtrail' });
    }
  }
  for (const d of world.decoys) {
    if (d.kind === 0 && world.tick % 2 === 0) scene.addParticle({ x: d.x, y: d.y, vx: 0, vy: 0, life: 0.5, max: 0.5, kind: 'ftrail' });
  }

  // partikler: kondensstriber, røg fra skader og fra nedskudte fly
  world.players.forEach((p, i) => {
    const s = p.s;
    const pl = planeOf(p);
    if (!s.alive) return;
    const ca = Math.cos(s.a * Math.PI * 2);
    const sa = Math.sin(s.a * Math.PI * 2);
    if (s.flat > 0) {
      const fp = 1 - s.flat / s.flatT;
      if (!pl.heli) scene.swoosh(s.x, s.y, 2 + 9 * Math.sin(Math.PI * fp));
      return;
    }
    // helikopter tæt på jorden: rotoren hvirvler støv op
    if (pl.heli && s.y < 60 && world.tick % 3 === 0) scene.dust(s.x + (Math.random() - 0.5) * 30);
    if (s.dying) {
      if (world.tick % 2 === 0) scene.smoke(s.x, s.y, true);
      scene.addParticle({ x: s.x, y: s.y, vx: 0, vy: 0, life: 0.3, max: 0.9, kind: 'fire' });
      return;
    }
    if (s.n > Math.max(2.5, pl.gLimit * 0.5)) {
      scene.vapor(s.x - ca * 6 - sa * 3, s.y - sa * 6 + ca * 3);
      scene.vapor(s.x - ca * 6 + sa * 3, s.y - sa * 6 - ca * 3);
    }
    const hpf = s.hp / pl.hp;
    // motorbrand: flammer slikker ud bag flyet, når det er hårdt ramt
    if (hpf < 0.25) scene.addParticle({ x: s.x - ca * 7 + (Math.random() - 0.5) * 2, y: s.y - sa * 7 + (Math.random() - 0.5) * 2, vx: -ca * 10, vy: -sa * 10 + 6, life: 0.18 + Math.random() * 0.12, max: 0.35, kind: 'fire' });
    if (hpf < 0.25 && world.tick % 3 === 0) scene.smoke(s.x - ca * 6, s.y - sa * 6, true);
    else if (hpf < 0.5 && world.tick % 6 === 0) scene.smoke(s.x - ca * 6, s.y - sa * 6, false);
    else if (pl.engine === 'prop' && s.thr > 0.85 && world.tick % 5 === 0) scene.smoke(s.x - ca * 10, s.y - sa * 10, false);
    else if (pl.fuel && s.fuel > 0 && s.thr > 0.2 && world.tick % 2 === 0) scene.smoke(s.x - ca * 9, s.y - sa * 9, false); // raketrøg
    if (s.stall && world.tick % 3 === 0) scene.smoke(s.x, s.y, false);
  });

  // sving-måling i flyvetest
  if (world.mode === MODE.SOLO) {
    const s = world.players[0].s;
    const ps = prev.players[0].s;
    const pitching = inputs[0] & (IN.UP | IN.DOWN);
    if (pitching && s.alive) {
      turn.amount += Math.abs(shortest(s.a - ps.a));
      turn.t += DT;
      turn.idle = 0;
      if (turn.amount >= 1) {
        turn.circle = turn.t;
        turn.amount -= 1;
        turn.t = 0;
      }
      if (Math.abs(s.omega) > 0.05) turn.radius = s.v / Math.abs(s.omega);
    } else {
      turn.idle += DT;
      if (turn.idle > 0.3) { turn.amount = 0; turn.t = 0; turn.radius = 0; }
    }
  }
}

function viewOf(i) {
  const ps = prev.players[i].s;
  const s = world.players[i].s;
  const pl = planeOf(world.players[i]);
  const t = acc / DT;
  let dx = s.x - ps.x;
  dx -= Math.round(dx / WORLD_W) * WORLD_W;
  const a = ps.a + shortest(s.a - ps.a) * t;
  return {
    x: ps.x + dx * t,
    y: ps.y + (s.y - ps.y) * t,
    a: a - Math.floor(a),
    inv: s.inv,
    roll: s.roll > 0 ? 1 - s.roll / pl.rollTime : 0,
    ab: s.thr > 1 && !s.dying ? (s.thr - 1) / 0.25 : pl.fuel && s.fuel > 0 && s.thr > 0.2 && !s.dying ? s.thr * 0.8 : 0,
    alive: s.alive,
    v: s.v,
    flat: s.flat > 0 ? Math.max(0, Math.min(1, 1 - (s.flat + DT - acc) / s.flatT)) : 0,
    flatA: s.flatA,
    flatInv: s.inv,
    n: s.n, // g-belastning (flyet krænger i hårde sving)
    // landingsstellet er ude på banen og lavt og langsomt (til landing og lige efter start)
    gear: !pl.heli && !s.dying && (s.gnd > 0 || (s.y < 70 && s.v < pl.stall * 1.9)),
  };
}

// ---------- tegning ----------
/**
 * Med bomber valgt: bombens nedslag { dx (afstand fra flyet), y } (så kameraet kan vise begge), ellers undefined.
 * Spiller også bombesigtets lydsignaler for spillerne på denne computer: et bip ved 3, 2 og 1 sekund før
 * udløsning og en tydelig tone, når "SLIP!" tænder.
 */
const bombCue = [];
/** Spillere hvis pilot er sprunget ud af det nedskudte fly (så skriget ved nedslaget udebliver). */
const ejected = [];
function bombFocus(i, local) {
  const s = world.players[i].s;
  const st = bombCue[i] || (bombCue[i] = { sec: 99, on: false });
  if (!s.alive || s.dying) return undefined;
  const pl = planeOf(world.players[i]);
  const def = selectedMissile(pl, s);
  if (!def || def.kind !== 'bomb' || countOf(s, s.msel) <= 0) {
    st.sec = 99;
    st.on = false;
    return undefined;
  }
  const aim = bombAim(world, i, pl, def);
  if (!aim) return undefined;
  if (local && sfx.ctx) {
    const sec = aim.best >= 0 && !aim.onTarget ? Math.ceil(aim.tgo) : 99;
    if (sec < st.sec && sec >= 1 && sec <= 3) sfx.play('count', 0.45, 1.3);
    st.sec = sec;
    if (aim.onTarget && !st.on) sfx.play('go', 0.5, 1.4);
    st.on = aim.onTarget;
  }
  // kameraet viser nedslaget, når buen er fremme (tæt på jorden)
  // (glidende, i takt med at buen toner ind, så kameraet ikke hopper)
  const k = bombArcK(s.y - aim.p.y);
  if (k <= 0) return undefined;
  let dx = aim.p.x - s.x;
  dx -= Math.round(dx / WORLD_W) * WORLD_W;
  return { dx: dx * k, y: s.y - (s.y - aim.p.y) * k };
}

function drawFlight(dtFrame) {
  const views = world.players.map((_, i) => viewOf(i));
  cams.forEach((cam, ci) => {
    const i = camPlayers[ci];
    const s = world.players[i].s;
    if (s.alive) cam.follow(views[i].x, views[i].y, views[i].a, views[i].v, dtFrame, false, bombFocus(i, true));
  });
  const vs = duel || net.on;
  scene.updateParticles(dtFrame);

  const ar = ARENAS[world.arena | 0];
  // flybaserne i duel (holdets farve på flaget)
  const bases = [0, 1].map((t) => {
    const b = baseOf(world, t);
    return b && { ...b, color: PLAYER_COLORS[t] };
  });
  cams.forEach((cam, i) => drawBackdrop(cam, i * cam.h, ar, world.tick, world.ground, bases));
  ctx.clearRect(0, 0, SCREEN_W, SCREEN_H);

  cams.forEach((cam, ci) => {
    const i = camPlayers[ci];
    const oy = ci * cam.h;
    ctx.save();
    ctx.translate(0, oy);
    ctx.beginPath();
    ctx.rect(0, 0, cam.w, cam.h);
    ctx.clip();

    // skud, granater, partikler og fly tegnes skarpt i fuld opløsning på baggrundslaget (resten af pixellaget lægges ovenpå)
    scene.hi = options.sharp ? { ctx: out, k: canvas.width / SCREEN_W, oy, w: cam.w, h: cam.h } : null;
    const hiFx = scene.hi;
    if (hiFx) drawParticlesSharp(hiFx, cam, scene.particles, 'back');
    else scene.drawParticles(ctx, cam, 'back');
    scene.drawBullets(ctx, cam, world.bullets);
    scene.drawDecoys(ctx, cam, world.decoys);
    scene.drawMissiles(ctx, cam, world.missiles, MISSILES);
    scene.drawShells(ctx, cam, world.shells);
    // modstanderen først, så ens eget fly ligger øverst
    const order = world.players.map((_, k) => k).sort((a, b) => (a === i ? 1 : 0) - (b === i ? 1 : 0));
    for (const k of order) {
      scene.drawPlane(ctx, cam, world.players[k].planeId, views[k], vs ? PLAYER_COLORS[k] : k > 0 ? BOT_COLOR : null);
    }
    scene.hi = null;
    if (hiFx) drawParticlesSharp(hiFx, cam, scene.particles, 'front');
    else scene.drawParticles(ctx, cam, 'front');
    scene.drawFog(ctx, cam, ar, time); // damp lægger sig over flyene

    const p = world.players[i];
    const mission = world.mode === MODE.MISSION;
    let enemy = null;
    if (mission) {
      const foe = nearestFoe(world, i);
      const k = foe ? world.players.findIndex((q) => q.s === foe) : -1;
      if (k >= 0) enemy = { s: foe, pl: planeOf(world.players[k]) };
    } else if (world.players.length > 1) enemy = { s: world.players[1 - i].s, pl: planeOf(world.players[1 - i]) };
    drawHud(ctx, cam, planeOf(p), p.s, {
      idx: i,
      duel: vs,
      color: PLAYER_COLORS[i],
      info: vs ? null : turn,
      enemy,
      enemyColor: vs ? null : BOT_COLOR,
      ping: net.on && net.session ? net.session.rtt : undefined,
      botAggro,
      world,
      time,
      flash: ui.flash[i],
      mission,
    });
    if (mission) drawMissionHud(ctx, cam, world, planeOf(p), ui, time);
    if (vs) drawBaseHud(ctx, cam, world, i, planeOf(p), p.s, time);
    if (vs) drawMatchOverlay(ctx, cam, world, ui, i, time);
    if (net.on) drawNetOverlay(cam);
    ctx.restore();
  });

  if (duel) {
    ctx.fillStyle = '#1a1c2c';
    ctx.fillRect(0, SCREEN_H / 2 - 1, SCREEN_W, 2);
  }
  if (tut && !help) drawTutorial(ctx, tut, time);
  if (help) drawHelp(ctx, !!(world && world.players[cams.length > 1 ? 0 : (net.on ? net.local : 0)] && planeById(world.players[net.on ? net.local : 0].planeId).heli));
}

/** Netværk: venter på modstanderen, eller forbindelsen er væk. */
function drawNetOverlay(cam) {
  const msg = net.left ? net.left : net.stallT > 0.5 ? 'VENTER PÅ MODSTANDEREN...' : '';
  if (!msg) return;
  ctx.fillStyle = 'rgba(26,28,44,0.85)';
  ctx.fillRect(0, cam.h / 2 - 22, cam.w, net.left ? 44 : 30);
  drawText(ctx, msg, cam.w / 2, cam.h / 2 - 14, net.left ? C.red : C.white, 'center', 2);
  if (net.left) drawText(ctx, 'ENTER / BACKSPACE = TIL MENUEN', cam.w / 2, cam.h / 2 + 6, C.grey, 'center');
}

function updateAudio() {
  if (!sfx.slots.length) return;
  if (screen !== 'fly') {
    sfx.silenceAll();
    tones.silence(0);
    tones.silence(1);
    return;
  }
  // [spiller, lydkanal]: delt skærm har en kanal pr. spiller, ellers kun ens eget fly
  const pairs = duel ? [[0, 0], [1, 1]] : [[net.on ? net.local : 0, 0]];
  for (const [i, slot] of pairs) {
    const p = world.players[i];
    const pl = planeOf(p);
    const s = p.s;
    const active = (world.phase !== PHASE.COUNTDOWN || world.mode === MODE.SOLO) && !net.left;
    sfx.update(slot, pl, s, active, duel ? 0.8 : 1);
    if (s.alive && !s.dying && active) {
      const level = s.stall ? 1 : s.v < pl.stall * 1.25 ? (pl.stall * 1.25 - s.v) / (pl.stall * 0.25) : 0;
      sfx.stallWarning(slot, level, duel ? (slot ? 0.45 : -0.45) : 0);
    }
    tones.update(slot, pl, s, active && world.phase !== PHASE.MATCH_END, time);
  }
  if (!duel && sfx.slots[1]) sfx.update(1, { vmax: 1, engine: 'none', hp: 1 }, { alive: 0, thr: 0, v: 0, firing: 0, hp: 1 }, false);
}

function frame(now) {
  const dtFrame = Math.min(0.25, (now - last) / 1000);
  last = now;
  time += dtFrame;
  handleKeys();

  // musik efter æra: banens æra under flyvning og banevalg, ellers den rolige menumusik
  music.vol = options.music;
  music.on = options.music > 0;
  music.set(screen === 'fly' ? ARENAS[world.arena | 0].id : screen === 'arena' || (screen === 'select' && !net.on) ? ARENAS[arenaSel].id : 'sky', screen === 'fly');
  if (!options.shake) scene.shake = 0;

  if (screen === 'fly') {
    // indstillingerne sætter spillet på pause (ikke over netværk, hvor modstanderen flyver videre)
    if (!(optsMenu.open && !net.session)) acc += dtFrame * (net.session ? net.session.speed() : 1);
    let stalled = false;
    while (acc >= DT) {
      if (tick() === false) {
        stalled = true;
        acc = Math.min(acc, DT);
        break;
      }
      acc -= DT;
    }
    net.stallT = stalled ? net.stallT + dtFrame : 0;
    ui.flash = ui.flash.map((f) => Math.max(0, f - dtFrame));
    ui.goFlash = Math.max(0, ui.goFlash - dtFrame);
    if (ui.banner) ui.banner.t -= dtFrame;
    drawFlight(dtFrame);
  } else {
    menuCam.x = (menuCam.x + dtFrame * (screen === 'arena' ? 90 : 30)) % WORLD_W;
    // banevalg og flyvalg viser banen helt nede ved gulvet, ellers himlen
    const wantY = screen === 'arena' || (screen === 'select' && !net.on) ? 175 : 420;
    menuCam.y += (wantY - menuCam.y) * Math.min(1, dtFrame * 4);
    scene.updateParticles(dtFrame);
    const menuArena = screen === 'arena' || (screen === 'select' && !net.on) ? ARENAS[arenaSel] : ARENAS[0];
    drawBackdrop(menuCam, 0, menuArena, Math.floor(time * 60));
    ctx.clearRect(0, 0, SCREEN_W, SCREEN_H);
    if (screen === 'title') drawTitle(ctx, titleSel, time);
    else if (screen === 'missions') drawMissionSelect(ctx, missionSel, time);
    else if (screen === 'net') drawNet(ctx, net, time);
    else if (screen === 'arena') drawArenaSelect(ctx, arenaSel, time, arenaFor === 'net' ? 'DU OPRETTER KAMPEN OG VÆLGER BANEN' : arenaFor === 'mission' ? `MISSION: ${MISSIONS[missionSel].name} - VÆLG ÆRA` : '');
    else if (net.on) {
      drawSelect(ctx, cursors, time, false, { code: net.link.code, ping: 0 }, net.local === 0 ? ARENAS[arenaSel].name : '');
      // værten starter kampen, når begge er klar
      if (net.local === 0 && cursors.every((c) => c.ready)) {
        readyTimer += dtFrame;
        if (readyTimer > 0.6) {
          const m = { t: 'start', seed: (Math.random() * 1e9) | 0, planes: cursors.map((c) => PLANES[c.sel].id), loads: cursors.map((c) => c.load | 0), rnd: cursors.map(rndOf), arena: arenaSel };
          net.link.send(m);
          startNetGame(m);
        }
      } else readyTimer = 0;
    } else {
      drawSelect(ctx, cursors, time, duel, null, arenaFor === 'mission' && !duel ? `${ARENAS[arenaSel].name}  -  MISSION: ${MISSIONS[missionSel].name}${heliOnly() ? '  (KUN HELIKOPTRE)' : ''}` : ARENAS[arenaSel].name, arenaFor === 'mission' && !duel);
      if (duel && cursors.every((c) => c.ready)) {
        readyTimer += dtFrame;
        if (readyTimer > 0.6) startGame();
      } else readyTimer = 0;
    }
  }
  if (optsMenu.open) {
    beginText(ctx); // spillets tekst ligger under indstillingerne
    optsMenu.draw(ctx, time);
  }
  present();
  updateAudio();
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);

// fejlsøgning fra browserens konsol: jetkill.world
window.jetkill = { get world() { return world; }, get net() { return net; }, music };
