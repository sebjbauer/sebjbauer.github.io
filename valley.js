/* =====================================================================
   VALLEY: more life in the valley. Cows and a UFO, the chairlift, the owl, the
   rowboat at night, the gravel road and its puddle, ice hockey, the penguin under
   the footer, the moose, the tent, and the snowman.

   One of eight files that were one (gadgets.js), loaded in this order:
   badges.js, penguin.js, farm.js, outings.js,
   passersby.js, maps.js, valley.js, schedule.js.
   The order matters: each file builds on the ones before it, and all of them on
   script.js and extras.js.
   ===================================================================== */

/* ---------------- cows on the meadow, and a UFO ---------------- */
// Three cows graze between the tree line and the valley road: they eat for a while (head
// down), then amble somewhere else. In the cold they wear scarves; at night they lie down.
// Very rarely, after dark, a UFO beams one up, has a look at it, and puts it back (facing
// the other way).
const cowSVG = `<g class="cow-flip"><g class="cow-body">
    <g class="legs back"><path d="M-3.8 -2.6 V0 M-2.5 -2.6 V0"/></g><g class="legs front"><path d="M2.4 -2.6 V0 M3.7 -2.6 V0"/></g>
    <path class="tail" d="M-5 -6.4 q-1.2 1.6 -.8 3.6"/>
    <rect class="body" x="-5.2" y="-7.2" width="9.8" height="4.9" rx="1.7"/>
    <path class="spot" d="M-3.4 -7.2 q.4 2.2 2.6 1.8 q1.7 -.5 1.1 -1.8 Z"/><path class="spot" d="M1.2 -4.6 q1.2 -1.5 2.6 -.4 q.3 1.7 -1.1 2 q-1.4 .2 -1.5 -1.6 Z"/>
    <ellipse class="udder" cx="1" cy="-2.2" rx="1" ry=".55"/>
    <g class="head"><path class="ear" d="M3.9 -8.4 l-1.1 -.2 .9 .9 Z"/><rect class="face" x="3.7" y="-9" width="2.9" height="2.7" rx=".8"/>
      <rect class="muzzle" x="5.5" y="-7.6" width="1.5" height="1.4" rx=".5"/><path class="horn" d="M4.2 -9 l-.4 -1 M5.8 -9 l.3 -1"/><circle class="eye" cx="5.4" cy="-8.2" r=".27"/></g>
    <path class="scarf" d="M3.6 -7.1 Q4.3 -5.5 5 -6.9 M4.4 -6.2 l-.4 2"/><circle class="bell" cx="4.3" cy="-5.2" r=".45"/>
  </g></g><rect class="hit" x="-6" y="-10.5" width="13.5" height="11"/>`;
const cowsEl = $('#cows'), ufo = $('#ufo'), ufoBeam = ufo.querySelector('.beam');
const roadAt = (() => { // y of the valley road at x, sampled once
  const len = road.getTotalLength(), ys = {};
  for (let s = 0; s <= 600; s++) { const p = road.getPointAtLength((s / 600) * len); ys[Math.round(p.x / 5)] = p.y; }
  return (x) => ys[Math.round(x / 5)] ?? 470;
})();
const cowBand = (x) => [groundY(x) + 9, roadAt(x) - 6]; // grass between the trees and the road
const herd = [[395, 447], [462, 455], [548, 444]].map(([x, y], i) => {
  cowsEl.insertAdjacentHTML('beforeend', `<g class="cow">${cowSVG}</g>`);
  const el = cowsEl.lastElementChild;
  return { el, flip: el.querySelector('.cow-flip'), head: el.querySelector('.head'), back: el.querySelector('.legs.back'), front: el.querySelector('.legs.front'),
    sh: shadowFor(el), x, y, tx: x, ty: y, dir: i === 1 ? -1 : 1, walking: false, until: performance.now() + 2000 + Math.random() * 6000, busy: false };
});
// now and then a cow swishes its tail
every(3, 8, () => { if (!heroVisible() || reduceMotion) return; const c = herd[Math.floor(Math.random() * herd.length)].el; c.classList.add('swish'); setTimeout(() => c.classList.remove('swish'), 1000); });
function drawCow(c, t = 0) {
  // the cow closest to us is drawn in front (rearranged only when that order changes)
  const order = herd.slice().sort((a, b) => a.y - b.y);
  if (order.some((o, i) => cowsEl.children[i] !== o.el)) order.forEach((o) => cowsEl.appendChild(o.el));
  const s = 0.95 + (c.y - 440) * 0.012; // a little bigger closer to us
  c.el.setAttribute('transform', `translate(${c.x.toFixed(2)} ${c.y.toFixed(2)}) scale(${(s * c.dir).toFixed(3)} ${s.toFixed(3)})`);
  const swing = c.walking ? Math.sin(c.gait || 0) * 14 * Math.min(1, 0.2 + (c.v || 0) / 2.6) : 0;
  c.back.setAttribute('transform', swing ? `rotate(${swing.toFixed(1)} -3.1 -2.6)` : '');
  c.front.setAttribute('transform', swing ? `rotate(${(-swing).toFixed(1)} 3 -2.6)` : '');
  const looking = performance.now() < (c.lookUntil || 0);
  castFigure(c.sh, c.x, 8, 5.2, c.dir);
  c.head.setAttribute('transform', looking ? 'rotate(-14 4.2 -6.8)' : c.walking || c.busy ? '' : 'rotate(38 4.2 -6.8)'); // grazing: head down
}
herd.forEach((c) => drawCow(c));
// The herd notices whoever comes along the road: the cows nearby stop grazing and lift their heads
// until they have passed (passersby.js calls this for the cyclist, the runner and the skier).
function herdNotices(x) {
  const now = performance.now();
  herd.forEach((c) => {
    if (Math.abs(c.x - x) > 80 || c.busy || c.walking || c.road || c.el.classList.contains('sleep') || now < (c.noticed || 0)) return;
    c.noticed = now + 250; // (checked a few times a second, not on every frame)
    const news = !(now < (c.lookUntil || 0));
    c.lookUntil = now + 700; c.until = Math.max(c.until, c.lookUntil + 1500 + Math.random() * 2500);
    if (news) drawCow(c);
    clearTimeout(c.lookT); c.lookT = setTimeout(() => drawCow(c), 760); // back to the grass
  });
}
let cowRaf = 0, cowLast = 0, cowDrawn = 0;
function cowStep(t) {
  const dt = Math.min(0.1, (t - (cowLast || t)) / 1000); cowLast = t;
  const asleep = lastSky.d > 0.82;
  herd.forEach((c) => {
    c.el.classList.toggle('sleep', asleep && !c.busy);
    if (c.busy || asleep || t < (c.lookUntil || 0)) return; // (moo: everyone stops and looks up)
    if (c.road === 'on' && (c.leave || t - c.roadSince > 30000)) { // back to the meadow
      c.tx = Math.max(350, Math.min(610, c.x + (Math.random() - 0.5) * 40));
      const [top, bottom] = cowBand(c.tx);
      c.ty = top + Math.random() * Math.max(0, bottom - top - 4);
      c.road = 'leaving'; c.leave = false; c.walking = true; c.dir = c.tx >= c.x ? 1 : -1;
    }
    if (!c.walking && t > c.until && !c.road) { // time to find fresh grass nearby
      c.tx = Math.max(350, Math.min(610, c.x + (Math.random() - 0.5) * 90));
      const [top, bottom] = cowBand(c.tx);
      c.ty = top + Math.random() * Math.max(0, bottom - top);
      c.walking = true; c.dir = c.tx >= c.x ? 1 : -1;
    }
    if (c.walking) {
      // it ambles off slowly and slows down again as it gets there (c.v), and its legs swing with the ground covered (c.gait)
      const dx = c.tx - c.x, dy = c.ty - c.y, d = Math.hypot(dx, dy);
      c.v = (c.v || 0) + (Math.min(2.6, 0.5 + d * 0.9) - (c.v || 0)) * (1 - Math.exp(-dt / 0.5));
      const v = c.v * dt;
      c.gait = (c.gait || 0) + v * 2.4;
      if (d <= Math.max(v, 0.05)) {
        c.x = c.tx; c.y = c.ty; c.walking = false; c.v = 0; c.until = t + 5000 + Math.random() * 9000;
        if (c.road === 'going') { c.road = 'on'; c.roadSince = t; setTimeout(() => ride(), 1500); } // here comes a cyclist…
        else if (c.road === 'leaving') c.road = null;
      }
      else { c.x += (dx / d) * v; c.y += (dy / d) * v; }
    }
  });
  if (t - cowDrawn > 32) { // 30 frames a second is plenty for cows
    cowDrawn = t;
    herd.forEach((c) => { if (!c.busy) drawCow(c, t); });
  }
  // every frame while someone moves; while they all just graze, a look twice a second is enough
  const moving = herd.some((c) => c.walking || c.busy);
  if (moving) cowRaf = requestAnimationFrame(cowStep);
  else cowRaf = setTimeout(() => { cowLast = 0; if (cowRaf) cowRaf = requestAnimationFrame(cowStep); }, 500);
}
const stopCows = () => { cancelAnimationFrame(cowRaf); clearTimeout(cowRaf); cowRaf = 0; };
setInterval(() => {
  const on = heroVisible() && !reduceMotion;
  if (on && !cowRaf) { cowLast = 0; cowRaf = requestAnimationFrame(cowStep); }
  if (!on && cowRaf) stopCows();
}, 1000);
const cowWeather = () => { const w = simulated || weatherNow; cowsEl.classList.toggle('cold', snowLying() || live.frozen || (w?.feels ?? w?.temp ?? (currentSeason() === 'winter' ? 0 : 10)) < 3); };
skyHooks.push(cowWeather);
cowWeather();

// now and then a cow wanders onto the road and stays there, until a cyclist rings the bell
const cowOnTheRoad = () => typeof herd !== 'undefined' && herd.some((c) => c.road);
function cowOnRoad(force = false) {
  if (!heroVisible() || reduceMotion || lastSky.d > 0.7 || cowOnTheRoad() || roadBusy || riding || mooseOut) return;
  if (!force && Math.random() > 0.35) return;
  const free = herd.filter((c) => !c.busy);
  const c = free[Math.floor(Math.random() * free.length)];
  if (!c) return;
  c.tx = Math.max(390, Math.min(590, c.x + (Math.random() - 0.5) * 30)); c.ty = roadAt(c.tx) + 0.8;
  c.road = 'going'; c.walking = true; c.dir = c.tx >= c.x ? 1 : -1;
}

// animate(ms, k => …): calls back with k from 0 to 1, resolves when done
const animate = (ms, fn) => new Promise((done) => {
  let t0 = 0;
  const step = (t) => { if (!t0) t0 = t; const k = Math.min(1, (t - t0) / ms); fn(k, t); if (k < 1) requestAnimationFrame(step); else done(); };
  requestAnimationFrame(step);
});
const ease = (k) => (k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2);
let ufoOut = false;
async function ufoVisit(force = false) {
  if (ufoOut || reduceMotion || !heroVisible()) return;
  if (!force && (lastSky.d < 0.6 || live.overcast > 0.7 || Math.random() > 0.3)) return;
  ufoOut = true;
  const cow = herd[Math.floor(Math.random() * herd.length)];
  cow.busy = true; cow.walking = false; cow.el.classList.remove('sleep'); drawCow(cow);
  const hx = cow.x, hy = cow.y - 78, from = [hx + 260, hy - 90];
  const place = (x, y, tilt = 0) => ufo.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${tilt.toFixed(1)})`);
  const beamTo = (depth) => ufoBeam.setAttribute('d', `M-4 1 L4 1 L${(4 + depth * 0.1).toFixed(1)} ${depth.toFixed(1)} L${(-4 - depth * 0.1).toFixed(1)} ${depth.toFixed(1)} Z`);
  ufo.classList.add('out');
  // swoop in and stop above the cow
  await animate(2600, (k) => { const e = ease(k); place(from[0] + (hx - from[0]) * e, from[1] + (hy - from[1]) * e, (1 - e) * -14); });
  await animate(700, (k, t) => place(hx, hy + Math.sin(t / 120) * 1.2));
  // beam it up
  beamTo(80); ufo.classList.add('beaming');
  const s0 = 0.95 + (cow.y - 440) * 0.012, y0 = cow.y;
  await animate(3600, (k, t) => {
    const e = ease(k), s = s0; // straight up, so it stays the same size (it is no further away)
    cow.el.setAttribute('transform', `translate(${(hx + Math.sin(t / 300) * 1.5).toFixed(1)} ${(y0 - 76 * e).toFixed(1)}) rotate(${(Math.sin(t / 250) * 12 * e).toFixed(1)}) scale(${(s * cow.dir).toFixed(3)} ${s.toFixed(3)})`);
    place(hx, hy + Math.sin(t / 120) * 1.2);
  });
  cow.el.style.opacity = 0; ufo.classList.remove('beaming');
  // a quick look at it on board
  await animate(2600, (k, t) => place(hx + Math.sin(t / 180) * 3, hy + Math.sin(t / 90) * 1.5, Math.sin(t / 200) * 5));
  // … and back it goes, facing the other way
  cow.dir *= -1; cow.el.style.opacity = 1; ufo.classList.add('beaming');
  await animate(3200, (k, t) => {
    const e = ease(k), s = s0;
    cow.el.setAttribute('transform', `translate(${hx.toFixed(1)} ${(y0 - 76 * (1 - e)).toFixed(1)}) rotate(${(Math.sin(t / 250) * 12 * (1 - e)).toFixed(1)}) scale(${(s * cow.dir).toFixed(3)} ${s.toFixed(3)})`);
    place(hx, hy + Math.sin(t / 120) * 1.2);
  });
  ufo.classList.remove('beaming');
  cow.busy = false; cow.until = performance.now() + 4000; drawCow(cow);
  await animate(400, () => {});
  // and off it goes
  await animate(1300, (k) => { const e = k * k; place(hx - 420 * e, hy - 160 * e, -16 * e); });
  ufo.classList.remove('out');
  ufoOut = false;
}
ufo.querySelector('.hit').addEventListener('click', () => earnBadge('ufo'));

// click a cow: it stops and looks at you
herd.forEach((c) => c.el.querySelector('.hit').addEventListener('click', () => {
  c.lookUntil = performance.now() + 3500; c.walking = false; c.until = c.lookUntil + 2000;
  drawCow(c); setTimeout(() => drawCow(c), 3600);
  earnBadge('moo');
}));

// the terminal's "moo": every cow stops, lifts its head and looks at you for a few seconds
COMMANDS.moo = () => {
  const until = performance.now() + 4500;
  herd.forEach((c) => { c.lookUntil = until + Math.random() * 600; c.walking = false; c.until = until + 1500 + Math.random() * 7000; drawCow(c); setTimeout(() => drawCow(c), 5200); });
  closeGps(); scrollTo({ top: 0, behavior: 'smooth' });
  earnBadge('moo');
  return 'Moo.';
};
HIDDEN.push('moo');

/* ---------------- the chairlift (winter) ---------------- */
// Chairs go up one cable and down the other; the skier rides up before skiing down.
const LIFT = { up: [[500, 228], [440, 134]], down: [[442.4, 133.4], [502.4, 227.4]] };
const liftAt = ([[x0, y0], [x1, y1]], k) => [x0 + (x1 - x0) * k, y0 + (y1 - y0) * k];
const liftChairs = [];
Object.values(LIFT).forEach((line) => {
  for (let i = 0; i < 6; i++) {
    $('#liftChairs').insertAdjacentHTML('beforeend', '<path class="lift-chair" d="M0 0 V3.2 M-1.3 3.2 H1.3 M1.3 3.2 V1.9"/>');
    liftChairs.push({ el: $('#liftChairs').lastElementChild, line, k: i / 6 });
  }
});
let liftRaf = 0, liftLast = 0, liftDrawn = 0;
function liftStep(t) {
  const dt = Math.min(0.1, (t - (liftLast || t)) / 1000); liftLast = t;
  liftChairs.forEach((c) => { c.k = (c.k + dt / 24) % 1; });
  if (t - liftDrawn > 60) {
    liftDrawn = t;
    liftChairs.forEach((c) => { const [x, y] = liftAt(c.line, c.k); c.el.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})`); });
  }
  liftRaf = requestAnimationFrame(liftStep);
}
liftDrawn = -1e9; liftStep(0); cancelAnimationFrame(liftRaf); liftRaf = 0; liftLast = 0;
setInterval(() => {
  const on = currentSeason() === 'winter' && heroVisible() && !reduceMotion;
  if (on && !liftRaf) { liftLast = 0; liftRaf = requestAnimationFrame(liftStep); }
  if (!on && liftRaf) { cancelAnimationFrame(liftRaf); liftRaf = 0; }
}, 1000);

/* ---------------- the owl ---------------- */
// At night two eyes blink in the Swedish forest. Tap them and the owl flies off (back in 2 minutes).
const owl = $('#owl');
// the owl blinks every few seconds (only when it's out)
every(4, 8, () => { if (getComputedStyle(owl).display === 'none' || !heroVisible()) return; owl.classList.add('blink'); setTimeout(() => owl.classList.remove('blink'), 160); });
owl.querySelector('.hit').addEventListener('click', async () => {
  if (owl.classList.contains('flying') || owl.classList.contains('gone') || reduceMotion) return;
  owl.classList.add('flying');
  earnBadge('owl');
  const bird = owl.querySelector('.owl-bird'), wings = owl.querySelectorAll('.owl-wing');
  await animate(2400, (k, t) => {
    bird.setAttribute('transform', `translate(${(-130 * k).toFixed(1)} ${(-50 * k - Math.sin(k * Math.PI) * 12).toFixed(1)}) scale(${(1 - 0.3 * k).toFixed(2)})`);
    const flap = Math.sin(t / 70) > 0 ? 1 : -0.5;
    wings.forEach((w) => w.setAttribute('transform', `translate(0 1.5) scale(1 ${flap}) translate(0 -1.5)`));
  });
  owl.classList.remove('flying'); owl.classList.add('gone');
  bird.removeAttribute('transform');
  setTimeout(() => owl.classList.remove('gone'), 120000);
});

/* ---------------- night fishing ---------------- */
// On mild nights (not in winter, not in rain or fog) a rowing boat with a lantern drifts on the lake.
const rowboat = $('#rowboat');
// the boat drifts slowly and rocks on the water: a few updates a second are plenty for movements this slow
const rbDrift = rowboat.querySelector('.rb-drift'), rbRock = rowboat.querySelector('.rb-rock');
setInterval(() => {
  if (!rowboat.classList.contains('show') || !heroVisible() || reduceMotion) return;
  const t = performance.now() / 1000, u = (1 - Math.cos((t / 110) * Math.PI)) / 2; // 0 → 1 → 0 over 220 s, eased like before
  const x = u < 0.5 ? -40 + 60 * (u * 2) : 20 + 70 * ((u - 0.5) * 2), y = u < 0.5 ? 1.5 * u * 2 : 1.5 - 2.5 * ((u - 0.5) * 2);
  rbDrift.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(2)})`);
  rbRock.style.transform = `rotate(${(Math.sin((t / 5) * Math.PI) * 1.6).toFixed(2)}deg)`;
}, 200);
const boatState = () => rowboat.classList.toggle('show', params.has('boat') ||
  (lastSky.d > 0.7 && currentSeason() !== 'winter' && !live.frozen && !live.particle && !live.fog));
skyHooks.push(boatState);
rowboat.querySelector('.hit').addEventListener('click', () => {
  if (rowboat.classList.contains('catch')) return;
  rowboat.classList.add('catch');
  setTimeout(() => rowboat.classList.remove('catch'), 3000);
  earnBadge('catch');
});
// gravel colour: sandy in daylight, dark at night
skyHooks.push(({ d }) => setVar('--gravel-sky', mix('#C9C2B2', '#34302A', Math.min(1, d * 1.1))));
if (lastSky.sunT) setVar('--gravel-sky', mix('#C9C2B2', '#34302A', Math.min(1, lastSky.d * 1.1)));
const puddle = $('.puddle');
// (the puddle also stays a while after the rain, as long as the ground is still soaked)
const puddleState = () => { const w = simulated || weatherNow, wet = (rainy() || (!!w?.recentRain && (w.soil ?? 0) > 0.38 && !live.particle)) && !live.frozen && !snowLying(); puddle.classList.toggle('wet', wet); setData('wet', wet ? 'yes' : 'no'); };
skyHooks.push(puddleState);
puddleState();
boatState();

/* ---------------- ice hockey on the frozen lake ---------------- */
// Now and then on a frozen day, two players (red and blue) play on the lake, each trying to get
// the puck into the other's net, and the penguin comes out to referee.
const hockey = $('#hockey'), hockeyPlayers = [...hockey.querySelectorAll('.player')], puckEl = hockey.querySelector('.puck');
let hockeyOn = false;
hockeyPlayers.forEach((pl) => pl.querySelector('.hit').addEventListener('click', () => earnBadge('hockey')));
function iceHockey(force = false) {
  if (hockeyOn || reduceMotion) return;
  if (!force && (!live.frozen || lastSky.d > 0.5)) return;
  return goOut('hockey', hockeyGame, { source: force ? 'ask' : 'auto' });
}
async function hockeyGame() {
  hockeyOn = true;
  try {
  $('#skater').classList.add('away');
  hockey.classList.add('on');
  const R = { x0: 1008, x1: 1264, y0: 464, y1: 482 }, mouth = [465.5, 474];
  const P = [{ x: 1085, y: 471, aim: 1264, speed: 24 }, { x: 1188, y: 474, aim: 1008, speed: 22 }].map((p) => ({ ...p, cool: 0, dir: Math.sign(p.aim - 1136), hop: 0, vx: 0, vy: 0, face: Math.sign(p.aim - 1136) }));
  const puck = { x: 1136, y: 472, vx: 0, vy: 0 };
  // the referee skates (well, waddles) out to the far side of the rink
  const referee = penguinRoute([
    ...toIce, { to: [1138, 463], ms: 3500, pose: 'walk' },
    { ms: 34000, pose: 'wait' },
    ...fromIce(3500),
  ]);
  await new Promise((done) => {
    let t0 = 0, last = 0;
    const step = (t) => {
      if (!t0) t0 = last = t;
      const dt = Math.min(0.05, (t - last) / 1000); last = t;
      // the puck slides and slows down, and bounces off the edges of the rink
      puck.x += puck.vx * dt; puck.y += puck.vy * dt;
      const f = Math.exp(-0.8 * dt); puck.vx *= f; puck.vy *= f;
      if (puck.y < R.y0 || puck.y > R.y1) { puck.vy *= -1; puck.y = Math.max(R.y0, Math.min(R.y1, puck.y)); }
      if (puck.x < R.x0 || puck.x > R.x1) {
        const inNet = puck.y > mouth[0] && puck.y < mouth[1];
        if (inNet) { // goal! the scorer jumps, the puck goes back to the middle
          const scorer = P.find((p) => Math.abs(p.aim - puck.x) < 30);
          if (scorer) scorer.hop = t;
          Object.assign(puck, { x: 1136, y: 472, vx: 0, vy: 0 });
          P.forEach((p) => { p.cool = 1.2; });
        } else { puck.vx *= -1; puck.x = Math.max(R.x0, Math.min(R.x1, puck.x)); }
      }
      // each player gets behind the puck and shoots it towards the other net
      P.forEach((p) => {
        p.cool -= dt;
        const tx = puck.x - Math.sign(p.aim - 1136) * 3, ty = puck.y + Math.sin(t / 700 + p.speed) * 1.5;
        // on skates nobody stops or turns at once: they build up speed, glide on, and swing round
        const dx = tx - p.x, dy = (ty - p.y) * 2.5, d = Math.hypot(dx, dy) || 1, top = p.speed * Math.min(1, 0.25 + d / 5);
        const grip = 1 - Math.exp(-dt / 0.3);
        p.vx += (dx / d * top - p.vx) * grip; p.vy += (dy / d * top / 2.5 - p.vy) * grip;
        p.x = Math.max(R.x0, Math.min(R.x1, p.x + p.vx * dt)); p.y = Math.max(R.y0, Math.min(R.y1, p.y + p.vy * dt));
        if (Math.abs(p.vx) > 2.5) p.dir = Math.sign(p.vx);
        p.face += (p.dir - p.face) * (1 - Math.exp(-dt / 0.09));
        if (p.cool <= 0 && Math.hypot(puck.x - p.x - 4 * p.dir, (puck.y - p.y) * 2) < 4) {
          const gx = p.aim, gy = 468 + Math.random() * 8, gd = Math.hypot(gx - puck.x, (gy - puck.y) * 2);
          puck.vx = (gx - puck.x) / gd * 90; puck.vy = (gy - puck.y) / gd * 45;
          p.cool = 0.8;
        }
      });
      P.forEach((p, i) => {
        const jump = p.hop && t - p.hop < 500 ? Math.sin((t - p.hop) / 500 * Math.PI) * 3 : 0;
        const s = perspective(p.y, 473);
        const face = Math.abs(p.face) < 0.12 ? 0.12 * (Math.sign(p.face) || 1) : p.face, lean = Math.max(-7, Math.min(7, p.vx * 0.3)); // leaning the way they skate
        hockeyPlayers[i].setAttribute('transform', `translate(${p.x.toFixed(2)} ${(p.y - jump).toFixed(2)}) rotate(${lean.toFixed(1)}) scale(${(face * s).toFixed(3)} ${s.toFixed(3)})`);
      });
      puckEl.setAttribute('transform', `translate(${puck.x.toFixed(2)} ${puck.y.toFixed(2)})`);
      // the nearer player (lower on the ice) is drawn in front of the other
      if (Math.abs(P[0].y - P[1].y) > 0.3) {
        const [far, near] = P[0].y < P[1].y ? hockeyPlayers : [hockeyPlayers[1], hockeyPlayers[0]];
        if (near.compareDocumentPosition(far) & Node.DOCUMENT_POSITION_FOLLOWING) far.after(near);
      }
      if (t - t0 < 38000 && !routeAbort) requestAnimationFrame(step); else done();
    };
    requestAnimationFrame(step);
  });
  await referee;
  } finally {
    hockey.classList.remove('on');
    $('#skater').classList.remove('away');
    hockeyOn = false;
  }
}

/* ---------------- the penguin under the footer ---------------- */
// When you reach the very bottom of the page, a penguin pops up behind the footer and waves.
const peek = $('#footerPeek');
let peekNext = 0;
new IntersectionObserver(([e]) => {
  if (!e.isIntersecting || reduceMotion || performance.now() < peekNext) return;
  peekNext = performance.now() + 30000;
  setTimeout(peekOut, 600);
}, { threshold: 0.98 }).observe($('.footer'));
function peekOut() { peek.classList.add('peek'); setTimeout(() => peek.classList.remove('peek'), 3400); }
peek.addEventListener('click', () => { earnBadge('peek'); peek.classList.remove('peek'); });

/* ---------------- the moose (älg) ---------------- */
// Now and then a moose steps out of the Swedish forest, stops in the middle of the road to look
// around, and walks on. A warning sign appears while it's there. Clicking it makes it hurry.
const mooseShadow = shadowFor($('#moose'));
const moose = $('#moose'), mooseLegs = moose.querySelector('.ms-legs'), mooseFlip = moose.querySelector('.ms-flip');
let mooseOut = false, mooseHurry = false;
function mooseCrossing(force = false) {
  if (mooseOut || roadBusy || riding || tri || cowOnTheRoad() || reduceMotion || !heroVisible()) return;
  if (!force && (lastSky.d > 0.85 || Math.random() > 0.35)) return;
  mooseOut = true; roadBusy = true; mooseHurry = false;
  const down = Math.random() < 0.5; // out of the forest towards the meadow, or the other way
  const A = [772, groundY(772) + 3], B = [818, 507], [from, to] = down ? [A, B] : [B, A]; // from the forest edge, across the field and the road
  const dir = to[0] > from[0] ? 1 : -1, len = Math.hypot(to[0] - from[0], to[1] - from[1]);
  let onRoadAt = 0.5, best = Infinity; // how far along its path the moose stands on the road
  for (let k = 0; k <= 1; k += 0.01) {
    const x = from[0] + (to[0] - from[0]) * k, y = from[1] + (to[1] - from[1]) * k, miss = Math.abs(y - roadAt(x));
    if (miss < best) { best = miss; onRoadAt = k; }
  }
  $('#algSign').classList.add('show');
  moose.classList.add('out');
  let pos = 0, last = 0, walked = 0, drawn = 0, paused = 0, vel = 0; // vel: it sets off, stops and hurries over a moment, never at once
  const hips = [[-6.5, -9.8], [-4.8, -9.8], [5, -10.4], [6.6, -10.4]];
  return new Promise((done) => {
    const step = (t) => {
      const dt = last ? Math.min(0.05, (t - last) / 1000) : 0; last = t;
      // stop for a moment in the middle of the road
      const onRoad = pos > len * (onRoadAt - 0.03) && pos < len * (onRoadAt + 0.02);
      const want = onRoad && paused < 1.8 && !mooseHurry ? 0 : mooseHurry ? 16 : 5.5;
      if (!want) paused += dt;
      vel += (want - vel) * (1 - Math.exp(-dt / (want < vel ? 0.22 : 0.6)));
      pos = Math.min(len, pos + vel * dt); walked += vel * dt;
      if (t - drawn > 15) {
        drawn = t;
        const k = pos / len, x = from[0] + (to[0] - from[0]) * k, y = from[1] + (to[1] - from[1]) * k;
        const scale = 0.85 + (y - 451) / 56 * 0.3; // a little bigger closer to us
        const phase = walked * 0.9, stride = Math.min(1.35, vel / 5.5); // the legs swing as far as it is moving: standing, they are straight
        moose.setAttribute('transform', `translate(${x.toFixed(2)} ${(y - Math.abs(Math.sin(phase)) * 0.3 * stride).toFixed(2)}) scale(${scale.toFixed(3)})`); // and a slight rise in each step
        mooseFlip.setAttribute('transform', dir < 0 ? 'scale(-1 1)' : '');
        castFigure(mooseShadow, x, 13, 7.5);
        // walking legs: diagonal pairs swing together
        mooseLegs.setAttribute('d', hips.map(([hx, hy], i) => {
          const a = Math.sin(phase + (i === 0 || i === 3 ? 0 : Math.PI)) * 0.3 * stride;
          return `M${hx} ${hy} L${(hx + Math.sin(a) * 9.8).toFixed(2)} ${(hy + Math.cos(a) * 9.8).toFixed(2)}`;
        }).join(' '));
      }
      if (pos < len) requestAnimationFrame(step);
      else {
        moose.classList.remove('out'); $('#algSign').classList.remove('show');
        mooseOut = false; roadBusy = false; done();
      }
    };
    requestAnimationFrame(step);
  });
}
moose.addEventListener('click', () => { mooseHurry = true; earnBadge('moose'); });

/* ---------------- a tent in the forest ---------------- */
// Summer evenings: someone camps in the clearing on the Swedish side (allemansrätten, the right
// to roam, allows it there). The campfire burns from an hour before sunset until 23:30; after
// dark a headlamp lights up the tent until midnight. The tent is packed up two hours after sunrise.
const camp = $('#camp');
camp.setAttribute('transform', `translate(690 ${(groundY(690) + 1).toFixed(1)}) scale(1.3)`);
function campState({ h, d, sunT }) {
  const forced = params.has('tent');
  const evening = h >= sunT.set - 1 || h < sunT.rise + 2;
  const show = forced || (currentSeason() === 'summer' && evening && !live.frozen);
  const wet = live.particle === 'rain' || live.particle === 'drizzle';
  camp.classList.toggle('show', show);
  camp.classList.toggle('fire', show && !wet && (forced || (h >= sunT.set - 1 && h < 23.5)));
  camp.classList.toggle('lit', show && d > 0.5 && h >= 12);
}
skyHooks.push(campState);
if (lastSky.sunT) campState(lastSky);
camp.querySelector('.fire .hit').addEventListener('click', () => {
  camp.classList.remove('poke'); void camp.getBoundingClientRect(); camp.classList.add('poke');
  setTimeout(() => camp.classList.remove('poke'), 2000);
  earnBadge('camp');
});

/* ---------------- the snowman ---------------- */
// On cold winter days (2 °C or colder) the penguin builds a snowman on the shore by the sauna: it rolls
// the base, the middle and the head (they grow as they roll), lifts them on, then adds the face, and the
// hat, scarf and arms. It stands for the rest of the day. Above 2 °C it starts to melt; above 8 °C it's gone.
const snowman = $('#snowman'), snowParts = [...snowman.querySelectorAll('[data-stage]')];
let snowPreview = null, snowBuilt = store.get('snowman') === today() ? 5 : 0; // how far today's snowman has got
function snowmanStage() {
  const temp = (simulated || weatherNow)?.temp ?? 0;
  let stage = snowBuilt, melting = temp > 2;
  if (snowPreview) ({ stage, melting } = snowPreview);
  const show = snowPreview || (temp <= 8 && stage > 0);
  snowman.classList.toggle('show', !!show);
  snowman.classList.toggle('melting', !!melting);
  snowParts.forEach((el) => { el.style.display = +el.dataset.stage <= stage ? '' : 'none'; });
}
skyHooks.push(snowmanStage);
snowmanStage();
const snowWeather = () => snowLying() && ((simulated || weatherNow)?.temp ?? 5) <= 2 && !live.particle || live.particle === 'snow';
const built = (n) => (k, pg) => { if (k >= 1) { snowBuilt = n; pg.classList.remove('rolling'); snowmanStage(); } };
const rollBall = (r0, r1) => (k, pg) => { // the snowball grows as it rolls, just in front of the penguin
  const r = r0 + (r1 - r0) * k, ball = pg.querySelector('.pg-snowball');
  pg.classList.add('rolling');
  ball.setAttribute('r', r.toFixed(2)); ball.setAttribute('cx', (3.4 + r).toFixed(2)); ball.setAttribute('cy', (-r).toFixed(2));
};
const penguinSnowman = () => penguinRoute([
  ...outDoor,
  { to: [1297, 449.6], ms: 4200, pose: 'walk' },
  { to: [1328, 449.4], ms: 1700, pose: 'walk' },
  { to: [1354.2, 448.6], ms: 5200, pose: 'walk', tick: rollBall(0.8, 4.4) },       // the base …
  { ms: 1, pose: 'wait', tick: built(1) },
  { to: [1333, 449.3], ms: 1500, pose: 'walk' },
  { to: [1352, 448.7], ms: 4000, pose: 'walk', tick: rollBall(0.7, 3.3) },           // … the middle …
  { to: [1356.6, 448.5], ms: 600, pose: 'hop', tick: (k, pg) => { rollBall(3.3, 3.3)(1, pg); built(2)(k, pg); } },
  { to: [1339, 449.1], ms: 1300, pose: 'walk' },
  { to: [1353.5, 448.6], ms: 2800, pose: 'walk', tick: rollBall(0.6, 2.4) },         // … and the head
  { to: [1357.4, 448.4], ms: 700, pose: 'hop', tick: (k, pg) => { rollBall(2.4, 2.4)(1, pg); built(3)(k, pg); } },
  { ms: 500, pose: 'wait' },
  { to: [1357.4, 448.4], ms: 700, pose: 'hop', tick: built(4) },                      // eyes, carrot, buttons
  { ms: 500, pose: 'wait' },
  { to: [1357.4, 448.4], ms: 700, pose: 'hop', tick: built(5) },                      // hat, scarf and arms
  { to: [1346, 449], ms: 1200, pose: 'walk' },
  { ms: 1800, pose: 'wait' },                                                         // admiring it
  { to: [1297, 449.6], ms: 2600, pose: 'walk' },
  { to: [1220, 450.2], ms: 4200, pose: 'walk' },
  ...homeAgain,
]).then(() => { if (snowBuilt === 5) store.set('snowman', today()); });
every(60, 150, () => { if (!snowBuilt && snowWeather() && lastSky.d < 0.4 && Math.random() < 0.6) penguinSolo(penguinSnowman); });
snowman.addEventListener('click', () => {
  snowman.classList.remove('hop'); void snowman.getBoundingClientRect(); snowman.classList.add('hop');
  earnBadge('snowman');
});

// this file ran to its end (the build checks this in a real browser)
document.documentElement.dataset.boot += ' valley';
