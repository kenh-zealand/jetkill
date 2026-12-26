// input.js – tastatur og gamepads → input-bits (IN) pr. spiller.
//
// Spiller 1 bruger venstre side af tastaturet, spiller 2 piletaster og tasterne omkring dem.
// I flyvetest (én spiller) virker begge sæt. Gamepad 1 → spiller 1, gamepad 2 → spiller 2.

import { IN } from './sim/flight.js';
import { options } from './options.js';

export const KEYMAPS = [
  {
    KeyW: IN.UP,
    KeyS: IN.DOWN,
    KeyA: IN.LEFT,      // hold = flyv mod venstre, dobbeltklik = gas
    KeyD: IN.RIGHT,
    KeyR: IN.THR_UP,    // finjustering af gas
    KeyF: IN.THR_DOWN,
    KeyQ: IN.ROLL,
    KeyE: IN.ROLL,
    Space: IN.FIRE,
    KeyX: IN.MSL,       // hold = lås, slip = affyr
    KeyC: IN.CYCLE,     // skift missiltype
    KeyV: IN.CM,        // flares + chaff
  },
  {
    ArrowUp: IN.UP,
    ArrowDown: IN.DOWN,
    ArrowLeft: IN.LEFT,
    ArrowRight: IN.RIGHT,
    PageUp: IN.THR_UP,
    PageDown: IN.THR_DOWN,
    Minus: IN.THR_UP,         // "+" på dansk tastatur (til bærbare uden PageUp/PageDown)
    Equal: IN.THR_DOWN,       // "´" ved siden af
    NumpadAdd: IN.THR_UP,
    NumpadSubtract: IN.THR_DOWN,
    ShiftRight: IN.ROLL,
    Numpad0: IN.ROLL,
    Slash: IN.ROLL, // "-" på dansk tastatur
    Enter: IN.FIRE,
    NumpadEnter: IN.FIRE,
    ControlRight: IN.FIRE,
    Period: IN.MSL,
    Numpad1: IN.MSL,
    Comma: IN.CYCLE,
    Numpad2: IN.CYCLE,
    KeyL: IN.CM,
    Numpad3: IN.CM,
  },
];

/** Handlinger, der kan få en anden tast i F10 → TASTER (navn i IN, tekst). */
export const ACTIONS = [
  ['UP', 'TRÆK OP (DREJ)'],
  ['DOWN', 'TRYK NED (DREJ)'],
  ['LEFT', 'VENSTRE / GAS'],
  ['RIGHT', 'HØJRE / GAS'],
  ['THR_UP', 'MERE GAS'],
  ['THR_DOWN', 'MINDRE GAS'],
  ['ROLL', 'RUL'],
  ['FIRE', 'KANON'],
  ['MSL', 'MISSIL (HOLD = LÅS)'],
  ['CYCLE', 'SKIFT VÅBEN'],
  ['CM', 'FLARES OG CHAFF'],
];

/** Standardtasten for en handling (den første i KEYMAPS). */
export function defaultKey(player, action) {
  const bit = IN[action];
  return Object.keys(KEYMAPS[player]).find((c) => KEYMAPS[player][c] === bit) || '';
}

/** Taster, der ikke kan bruges i spillet (menuer, fuldskærm, indstillinger). */
export const RESERVED = new Set(['Backspace', 'Escape', 'F10', 'F11', 'KeyM', 'KeyH', 'Tab']);

// tastaturkort med spillernes egne taster (options.keys = [{handling: tast}, {…}])
let mapsKey = '';
let maps = KEYMAPS;
export function activeKeymaps() {
  const k = JSON.stringify(options.keys || []);
  if (k === mapsKey) return maps;
  mapsKey = k;
  maps = KEYMAPS.map((base, p) => {
    const own = (options.keys && options.keys[p]) || {};
    const m = { ...base };
    for (const [action, code] of Object.entries(own)) {
      const bit = IN[action];
      if (!bit || !code) continue;
      // handlingens standardtaster forsvinder, og den nye tast tages fra en anden handling
      for (const c of Object.keys(m)) if (m[c] === bit) delete m[c];
      m[code] = bit;
    }
    // en tast, som en handling har fået, gælder kun den handling
    for (const [action, code] of Object.entries(own)) if (IN[action]) m[code] = IN[action];
    return m;
  });
  return maps;
}

/** Tastens navn til skærmen. */
export function keyName(code) {
  if (!code) return '-';
  const special = {
    ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Space: 'MELLEMRUM', Enter: 'ENTER',
    NumpadEnter: 'NUM ENTER', ShiftLeft: 'VENSTRE SHIFT', ShiftRight: 'HØJRE SHIFT', ControlLeft: 'VENSTRE CTRL',
    ControlRight: 'HØJRE CTRL', AltLeft: 'ALT', AltRight: 'ALT GR', PageUp: 'PGUP', PageDown: 'PGDN',
    Minus: '+', Equal: '´', Slash: '-', Period: '.', Comma: ',', Semicolon: 'Æ', Quote: 'Ø', BracketLeft: 'Å',
    Backquote: '½', IntlBackslash: '<', Backslash: "'",
  };
  if (special[code]) return special[code];
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Numpad')) return 'NUM ' + code.slice(6).toUpperCase();
  return code.toUpperCase();
}

const PREVENT = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Slash', 'Tab', 'PageUp', 'PageDown', 'F10', 'Backspace']);

export class Input {
  constructor() {
    this.down = new Set();
    this.pressed = [];
    this.padPrev = [0, 0];
    window.addEventListener('keydown', (e) => {
      if (PREVENT.has(e.code) || e.ctrlKey) e.preventDefault();
      if (!e.repeat) this.pressed.push(e.code);
      this.down.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.down.delete(e.code));
    window.addEventListener('blur', () => this.down.clear());
  }

  /** Taster trykket siden sidst (til menuer), inkl. gamepad-knapper som 'Pad0:A' osv. */
  takePressed() {
    this.pollPadButtons();
    const p = this.pressed;
    this.pressed = [];
    return p;
  }

  pads() {
    const list = navigator.getGamepads ? Array.from(navigator.getGamepads()) : [];
    return list.filter(Boolean);
  }

  pollPadButtons() {
    this.pads().slice(0, 2).forEach((gp, i) => {
      const b = (n) => (gp.buttons[n] && gp.buttons[n].pressed ? 1 : 0);
      const x = gp.axes[0] || 0;
      const y = gp.axes[1] || 0;
      const state =
        b(0) | (b(1) << 1) | (b(9) << 2) | ((b(14) || x < -0.6 ? 1 : 0) << 3) |
        ((b(15) || x > 0.6 ? 1 : 0) << 4) | ((b(12) || y < -0.6 ? 1 : 0) << 5) | ((b(13) || y > 0.6 ? 1 : 0) << 6);
      const prev = this.padPrev[i];
      const names = ['A', 'B', 'Start', 'Left', 'Right', 'Up', 'Down'];
      names.forEach((n, k) => {
        if (state & (1 << k) && !(prev & (1 << k))) this.pressed.push(`Pad${i}:${n}`);
      });
      this.padPrev[i] = state;
    });
  }

  /** Input-bits for spiller idx. solo = begge tastatursæt og alle gamepads virker. */
  bits(idx, solo) {
    let b = 0;
    const km = activeKeymaps();
    for (const code of this.down) {
      if (solo) b |= (km[0][code] || 0) | (km[1][code] || 0);
      else b |= km[idx][code] || 0;
    }
    const pads = this.pads();
    pads.forEach((gp, i) => {
      if (!solo && i !== idx) return;
      const y = gp.axes[1] || 0;
      const btn = (n) => gp.buttons[n] && (gp.buttons[n].pressed || gp.buttons[n].value > 0.3);
      if (y < -0.4 || btn(12)) b |= IN.UP;
      if (y > 0.4 || btn(13)) b |= IN.DOWN;
      const x = gp.axes[0] || 0;
      if (x < -0.5 || btn(14)) b |= IN.LEFT;
      if (x > 0.5 || btn(15)) b |= IN.RIGHT;
      if (btn(7)) b |= IN.THR_UP;
      if (btn(6)) b |= IN.THR_DOWN;
      if (btn(1)) b |= IN.ROLL;
      if (btn(0) || btn(4)) b |= IN.FIRE;
      if (btn(5)) b |= IN.MSL;
      if (btn(3)) b |= IN.CYCLE;
      if (btn(2)) b |= IN.CM;
    });
    return b;
  }
}
