// net.test.js – kør med:  node test/net.test.js
//
// 1) To rollback-sessioner i samme proces med kunstig forsinkelse og jitter: begge skal ende
//    med præcis samme tilstand (kontrolsum), selv om de gætter forkert og spoler tilbage.
// 2) Rigtig server (server.js) og to WebSocket-klienter: rum, kode og kamp over netværket.

import { spawn } from 'node:child_process';
import { makeWorld, checksum, MODE } from '../js/sim/state.js';
import { NetSession } from '../js/net/rollback.js';
import { rngNext } from '../js/sim/fixedmath.js';
import { DT } from '../js/sim/flight.js';

let failed = 0;
function check(ok, msg) {
  console.log(`${ok ? '  ok ' : 'FEJL '} ${msg}`);
  if (!ok) failed++;
}

/** Tilfældige, men "menneskelige" taster: skifter ca. hvert 1/3 sekund. */
function player(seed) {
  let r = seed;
  let cur = 0;
  return (tick) => {
    if (tick % 20 === 0) {
      const o = rngNext(r);
      r = o.state;
      cur = Math.floor(o.value * 2048);
    }
    return cur;
  };
}

// ---------- 1. simuleret netværk ----------
function simulated(latencyMs, jitterMs, seconds, planes) {
  const seed = 1234;
  const A = new NetSession(makeWorld(planes, seed, MODE.DUEL), 0, (m) => queue(B, m));
  const B = new NetSession(makeWorld(planes, seed, MODE.DUEL), 1, (m) => queue(A, m));
  let now = 0;
  let net = 7;
  const inflight = [];
  function queue(to, m) {
    const o = rngNext(net);
    net = o.state;
    // TCP: rækkefølgen bevares, så leveringstiden må ikke gå baglæns
    const last = inflight.filter((x) => x.to === to).reduce((a, x) => Math.max(a, x.at), 0);
    inflight.push({ to, m: JSON.parse(JSON.stringify(m)), at: Math.max(last, now + latencyMs + o.value * jitterMs) });
  }
  const inA = player(11);
  const inB = player(22);
  // B starter lidt senere end A (som når startbeskeden er undervejs)
  let accA = 0;
  let accB = -latencyMs / 1000;
  const frame = 1000 / 60;
  for (let f = 0; f < seconds * 60; f++) {
    now += frame;
    for (let i = inflight.length - 1; i >= 0; i--) {
      if (inflight[i].at <= now) {
        const x = inflight.splice(i, 1)[0];
        x.to.receive(x.m, now);
      }
    }
    accA += (frame / 1000) * A.speed();
    accB += (frame / 1000) * B.speed();
    while (accA >= DT) { A.advance(inA(A.tick), now); accA -= DT; }
    while (accB >= DT) { B.advance(inB(B.tick), now); accB -= DT; }
  }
  // lad de sidste beskeder komme frem og regn til samme tik
  for (let k = 0; k < 200; k++) {
    now += frame;
    inflight.sort((a, b) => a.at - b.at);
    while (inflight.length) { const x = inflight.shift(); x.to.receive(x.m, now); }
    const t = Math.min(A.tick, B.tick);
    if (A.tick === B.tick && A.confirmed >= A.tick && B.confirmed >= B.tick) break;
    if (A.tick <= t) A.advance(inA(A.tick), now);
    if (B.tick <= t) B.advance(inB(B.tick), now);
  }
  A.resolve();
  B.resolve();
  // sammenlign tilstanden ved det seneste tik, begge kender alle taster for
  const k = Math.min(A.confirmed, B.confirmed, A.tick - 1, B.tick - 1);
  const sa = A.snaps.get(k);
  const sb = B.snaps.get(k);
  return { A, B, k, same: sa && sb && checksum(sa) === checksum(sb) };
}

console.log('Rollback (simuleret netværk)');
for (const [lat, jit, planes] of [[20, 10, ['f16', 'f16']], [60, 30, ['camel', 'f16']], [120, 60, ['spitfire', 'f16']]]) {
  const r = simulated(lat, jit, 40, planes);
  check(r.same && r.A.desync < 0 && r.B.desync < 0,
    `${lat} ms ±${jit / 2}: ens tilstand ved tik ${r.k}, ${r.A.stats.rollbacks + r.B.stats.rollbacks} rollbacks (dybest ${Math.max(r.A.stats.maxDepth, r.B.stats.maxDepth)} tik), ventet ${r.A.stats.stalls + r.B.stats.stalls} tik`);
}
{
  // ude af trit: ødelæg gæstens tilstand – værten sender fuld tilstand, og de følges ad igen
  const seed = 99;
  const inflight = [];
  const A = new NetSession(makeWorld(['f16', 'f16'], seed, MODE.DUEL), 0, (m) => inflight.push([B, JSON.parse(JSON.stringify(m))]));
  const B = new NetSession(makeWorld(['f16', 'f16'], seed, MODE.DUEL), 1, (m) => inflight.push([A, JSON.parse(JSON.stringify(m))]));
  const inA = player(5);
  const inB = player(6);
  for (let t = 0; t < 900; t++) {
    if (t === 300) B.world.players[1].s.x += 0.001; // lille fejl
    A.advance(inA(A.tick), t * 16);
    B.advance(inB(B.tick), t * 16);
    while (inflight.length) { const [to, m] = inflight.shift(); to.receive(m, t * 16); }
  }
  const k = Math.min(A.confirmed, B.confirmed) - 5;
  check(B.stats.syncs > 0 && checksum(A.snaps.get(k)) === checksum(B.snaps.get(k)), `ude af trit opdages og rettes med fuld tilstand (${B.stats.syncs} gang)`);
}

// ---------- 2. rigtig server ----------
console.log('\nServer');
const PORT = 18100 + Math.floor(Math.random() * 500);
const srv = spawn(process.execPath, ['server.js', String(PORT)], { cwd: new URL('..', import.meta.url).pathname, stdio: ['ignore', 'pipe', 'pipe'] });
await new Promise((res) => srv.stdout.once('data', res));
const base = `http://127.0.0.1:${PORT}/`;
try {
  const info = await (await fetch(base + 'net-info')).json();
  check(info.server === 'jetkill', `net-info svarer (${info.addrs.join(', ') || 'ingen netværksadresse'})`);
  const page = await (await fetch(base)).text();
  check(page.includes('<title>Jetkill</title>'), 'serverer spillet');
  const hidden = await fetch(base + '.git/config');
  check(hidden.status === 404, 'skjulte filer serveres ikke');

  const { Link } = await import('../js/net/link.js');
  const url = `ws://127.0.0.1:${PORT}/ws`;
  const host = new Link();
  const guest = new Link();
  const waitFor = (fn, ms = 3000) => new Promise((res, rej) => {
    const t0 = Date.now();
    const iv = setInterval(() => {
      if (fn()) { clearInterval(iv); res(); } else if (Date.now() - t0 > ms) { clearInterval(iv); rej(new Error('timeout')); }
    }, 10);
  });
  host.open('host', '', url);
  await waitFor(() => host.state === 'waiting');
  check(/^[A-Z]{4}$/.test(host.code), `værten får en kode: ${host.code}`);
  const bad = new Link();
  bad.open('guest', 'ZZZZ', url);
  await waitFor(() => bad.state === 'error');
  check(bad.error === 'UKENDT KODE', 'forkert kode afvises');
  guest.open('guest', host.code.toLowerCase(), url);
  await waitFor(() => guest.state === 'connected' && host.state === 'connected');
  check(true, 'gæsten deltager med koden (små bogstaver virker også)');
  const third = new Link();
  third.open('guest', host.code, url);
  await waitFor(() => third.state === 'error');
  check(third.error === 'KAMPEN ER FULD', 'en tredje spiller afvises');

  // kamp i 4 sekunder i realtid over serveren
  const seed = 4242;
  const A = new NetSession(makeWorld(['f16', 'camel'], seed, MODE.DUEL), 0, (m) => host.send(m));
  const B = new NetSession(makeWorld(['f16', 'camel'], seed, MODE.DUEL), 1, (m) => guest.send(m));
  host.onmsg = (m) => A.receive(m, performance.now());
  guest.onmsg = (m) => B.receive(m, performance.now());
  const inA = player(1);
  const inB = player(2);
  const t0 = performance.now();
  let last = t0;
  let accA = 0;
  let accB = 0;
  await new Promise((res) => {
    const iv = setInterval(() => {
      const now = performance.now();
      const dt = (now - last) / 1000;
      last = now;
      accA += dt * A.speed();
      accB += dt * B.speed();
      while (accA >= DT) { A.advance(inA(A.tick), now); accA -= DT; }
      while (accB >= DT) { B.advance(inB(B.tick), now); accB -= DT; }
      if (now - t0 > 4000) { clearInterval(iv); res(); }
    }, 8);
  });
  await new Promise((r) => setTimeout(r, 200));
  A.resolve();
  B.resolve();
  const k = Math.min(A.confirmed, B.confirmed, A.tick, B.tick) - 1;
  check(A.myCs.size > 0 && A.desync < 0 && B.desync < 0 && checksum(A.snaps.get(k)) === checksum(B.snaps.get(k)),
    `4 s kamp over serveren: ${A.tick} tik, ens tilstand, svartid ${A.rtt.toFixed(1)} ms`);
  host.close();
  await waitFor(() => guest.state === 'left');
  check(true, 'gæsten får besked, når værten går');
} catch (e) {
  check(false, 'servertest: ' + e.message);
} finally {
  srv.kill();
}

if (failed) {
  console.log(`\n${failed} test(s) fejlede`);
  process.exit(1);
}
console.log('\nAlle nettests bestået');
