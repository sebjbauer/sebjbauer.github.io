/* =====================================================================
   OUTINGS: more of the penguin's days (night stroll, trophy, World Penguin
   Day, raking leaves, watering, reading, the birthday cake), and the one scheduler
   that sends it out, one outing at a time (goOut).

   One of eight files that were one (gadgets.js), loaded in this order:
   badges.js, penguin.js, farm.js, outings.js,
   passersby.js, maps.js, valley.js, schedule.js.
   The order matters: each file builds on the ones before it, and all of them on
   script.js and extras.js.
   ===================================================================== */

/* ---------------- phones: the camera follows the penguin ---------------- */
// When the penguin heads out, the phone view glides along so that it stays in sight (kayak round,
// sauna, swim, …). Swipe yourself and it lets you look wherever you like until the next outing.
let wasOut = false;
new MutationObserver(() => {
  const out = penguinEl.classList.contains('out');
  if (out && !wasOut) camFollow(() => (penguinEl.classList.contains('out') ? pgX : null), { ms: 600000, margin: 0.28 });
  wasOut = out;
}).observe(penguinEl, { attributes: true, attributeFilter: ['class'] });

/* ---------------- night stroll ---------------- */
// Tap the cottage at night (the same taps that bring the penguin out by day): out it comes in a
// nightcap with a lantern, a slow stroll to the shore, a look at the sky, and back to bed.
const penguinNight = () => penguinRoute([
  { ms: 1, pose: 'wait', tick: (k, pg) => pg.classList.add('nightcap') },
  ...outDoor,
  { to: [1250, 450.4], ms: 4200, pose: 'walk' },
  { to: [1262, 451.2], ms: 1600, pose: 'walk' },
  { ms: 3500, pose: 'wait' },
  { to: [1262.2, 451.2], ms: 200, pose: 'walk' },
  { to: [1220, 450.2], ms: 5000, pose: 'walk' },
  ...homeAgain,
]);

/* ---------------- every badge found: a trophy ---------------- */
// The moment a visitor has found every badge, the penguin carries a small trophy out onto the
// veranda. It stays there for that visitor.
const trophy = $('#trophy');
const penguinTrophy = () => penguinRoute([
  { ms: 1, pose: 'wait', tick: (k, pg) => pg.classList.add('carrytrophy') },
  { to: [1190, 447.8], ms: 800, pose: 'walk' },
  { to: [1180.2, 448.4], ms: 1400, pose: 'walk' },
  { to: [1180.2, 448.4], ms: 1500, pose: 'bend', tick: (k, pg) => { if (k > 0.5) { pg.classList.remove('carrytrophy'); trophy.classList.add('show'); } } },
  { ms: 900, pose: 'hop' },
  { to: [1195, 447], ms: 1300, pose: 'walk' },
]);
let trophyPreview = false;
const trophyState = () => trophy.classList.toggle('show', trophyPreview || store.get('trophy') === '1');
trophyState();
const earnBadgeBefore = earnBadge;
earnBadge = function (id) {
  earnBadgeBefore(id);
  if (earned.length >= BADGES.length && store.get('trophy') !== '1') { store.set('trophy', '1'); errand('trophy', penguinTrophy); }
};

/* ---------------- World Penguin Day (25 April) ---------------- */
// The colony from the 404 page comes to visit for the day: eight penguins stand about on the grass,
// the path and the jetty, one hops now and then, and the cottage penguin comes out to greet them.
let penguinDayPreview = false;
const penguinDay = () => penguinDayPreview || params.has('penguinday') || new Intl.DateTimeFormat('en-GB', { timeZone: TZ, month: 'numeric', day: 'numeric' }).format(new Date()) === '25/04';
const visitorsG = $('#visitors');
[[1244.5, 449.4, 1], [1249, 448.3, -1], [1253.2, 450.1, 1], [1261.5, 448.4, -1], [1266, 450.2, 1], [1279.5, 448.7, 1], [1284.6, 450.3, -1], [1302.6, 454, -1]].sort((u, v) => u[1] - v[1]).forEach(([x, y, dir]) => { // farthest first
  const s = 0.86 * (1 + (y - 447) * 0.014);
  visitorsG.insertAdjacentHTML('beforeend', `<g transform="translate(${x} ${y}) scale(${(dir * s).toFixed(3)} ${s.toFixed(3)})"><g class="pgv"><use href="#pgMini"/></g></g>`);
});
const visitorBodies = [...visitorsG.querySelectorAll('.pgv')];
visitorBodies.forEach((b) => b.addEventListener('click', () => b.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(-3px)' }, { transform: 'translateY(0)' }], { duration: 420, easing: 'ease-out' })));
const penguinDayState = () => setData('penguinday', penguinDay() ? 'yes' : 'no');
skyHooks.push(penguinDayState); penguinDayState(); tickClock();
every(2, 5, () => { // a little hop, one at a time
  if (!penguinDay() || !heroVisible() || reduceMotion) return;
  visitorBodies[Math.floor(Math.random() * visitorBodies.length)].animate([{ transform: 'translateY(0)' }, { transform: 'translateY(-2.2px)' }, { transform: 'translateY(0)' }], { duration: 380, easing: 'ease-out' });
});
const penguinGreet = () => penguinRoute([
  ...outDoor,
  { to: [1249, 449.6], ms: 1900, pose: 'walk' },   // along the path, stopping by each group of visitors
  { ms: 500, pose: 'hop' },
  { to: [1264, 449.6], ms: 2000, pose: 'walk' },
  { ms: 900, pose: 'wait' },
  { ms: 450, pose: 'hop' },
  { to: [1281.5, 449.5], ms: 2000, pose: 'walk' },
  { ms: 1400, pose: 'wait' },
  { ms: 450, pose: 'hop' },
  { to: [1220, 450.2], ms: 5200, pose: 'walk' },
  ...homeAgain,
]);
const greetBefore = specialGreeting;
specialGreeting = () => (penguinDay() ? 'Happy World Penguin Day!' : greetBefore());

// Autumn: the leaves on the grass are raked into a pile, and then, of course, jumped into.
const leafEls = [...document.querySelectorAll('#leaves .lf')], leafPile = $('#leafPile');
leafEls.forEach((el) => { // keep each leaf's tilt in the style, so it can move and stay tilted
  const r = /rotate\((-?[\d.]+)/.exec(el.getAttribute('transform'))[1];
  el.removeAttribute('transform'); el.dataset.r = r;
  el.style.transformBox = 'fill-box'; el.style.transformOrigin = 'center';
  el.style.transform = `rotate(${r}deg)`;
});
const leafTo = (el, x, y) => { el.style.transform = `translate(${(x - el.dataset.x).toFixed(1)}px, ${(y - el.dataset.y).toFixed(1)}px) rotate(${el.dataset.r}deg)`; };
let raked = 0;
const rakeUpTo = (x0, x1, fromLeft) => (k) => {
  const x = x0 + (x1 - x0) * k;
  leafEls.forEach((el) => {
    if (el.dataset.piled || (fromLeft ? +el.dataset.x > x : +el.dataset.x < x)) return;
    el.dataset.piled = '1'; raked++;
    leafTo(el, 1264 + (Math.random() - 0.5) * 5, 447.6 + (Math.random() - 0.5) * 1.2);
    leafPile.setAttribute('transform', `translate(1264 448.6) scale(${(raked / leafEls.length).toFixed(2)})`);
  });
};
const leafBurst = () => {
  const leaves = $('#leaves');
  leaves.classList.add('burst');
  leafPile.setAttribute('transform', 'translate(1264 448.6) scale(0)');
  leafEls.forEach((el) => { delete el.dataset.piled; leafTo(el, 1236 + Math.random() * 50, 446.6 + Math.random() * 2.6); });
  raked = 0;
  setTimeout(() => leaves.classList.remove('burst'), 800);
};
const penguinRake = () => penguinRoute([
  ...outDoor,
  { to: [1224, 448.4], ms: 700, pose: 'walk', tick: (k, pg) => pg.classList.add('rake') },
  { to: [1253, 448.2], ms: 5200, pose: 'walk', tick: rakeUpTo(1224, 1253, true) },   // sweeping from the left …
  { to: [1291, 448.2], ms: 2600, pose: 'walk' },
  { to: [1268, 448.2], ms: 4200, pose: 'walk', tick: rakeUpTo(1291, 1268, false) },  // … and from the right
  { to: [1250, 448.5], ms: 1800, pose: 'walk', tick: (k, pg) => { if (k >= 1) pg.classList.remove('rake'); } },
  { ms: 900, pose: 'wait' },
  { to: [1264, 448], ms: 650, pose: 'jump', tick: (k) => { if (k >= 1) leafBurst(); } },   // wheee
  { ms: 1300, pose: 'wait' },
  { to: [1220, 450.2], ms: 3000, pose: 'walk' },
  ...homeAgain,
]);

// Spring and summer: after three or more dry, hot days (from the real weather), the flowers in the
// window boxes droop; the penguin comes out with a watering can and they perk up again.
const boxFlowers = [...document.querySelectorAll('#winboxes .wb-flowers')];
let thirstyPreview = false;
const thirsty = () => thirstyPreview || (['spring', 'summer'].includes(currentSeason()) && ((simulated || weatherNow)?.dryHot ?? 0) >= 3 && store.get('watered') !== today());
skyHooks.push(() => { if (!penguinOut) boxFlowers.forEach((g) => g.classList.toggle('thirsty', thirsty())); });
const pour = (box) => (k, pg) => { pg.classList.toggle('pouring', k < 1); if (k > 0.5) boxFlowers[box].classList.remove('thirsty'); };
const penguinWater = () => penguinRoute([
  { ms: 1, pose: 'wait', tick: (k, pg) => pg.classList.add('watering') },
  { to: [1191.5, 447], ms: 900, pose: 'walk' },          // under the left window, facing the box
  { ms: 3500, pose: 'wait', tick: pour(0) },
  { to: [1198, 447], ms: 1300, pose: 'walk' },           // and the right one
  { ms: 3500, pose: 'wait', tick: pour(1) },
  { ms: 800, pose: 'wait' },
  { to: [1195, 447], ms: 700, pose: 'walk' },
]).then(() => { store.set('watered', today()); thirstyPreview = false; });

// Warm summer evenings: a chair on the veranda, a book, and the lamp by the door.
const porchLamp = $('.porch-lamp');
let pageTimer = 0;
const penguinRead = () => penguinRoute([
  { to: [1206, 447.4], ms: 1600, pose: 'walk' },
  { ms: 45000, pose: 'read', tick: (k, pg) => {
    pg.classList.add('reading'); porchLamp.classList.add('on');
    if (!pageTimer) pageTimer = setTimeout(() => { pg.classList.remove('pageturn'); void pg.getBoundingClientRect(); pg.classList.add('pageturn'); pageTimer = 0; }, 7000 + Math.random() * 5000);
  } },
  { ms: 1, pose: 'wait', tick: (k, pg) => { pg.classList.remove('reading'); porchLamp.classList.remove('on'); clearTimeout(pageTimer); pageTimer = 0; } },
  { to: [1195, 447], ms: 1500, pose: 'walk' },
]);
const summerEvening = () => {
  const { h, sunT } = lastSky, w = simulated || weatherNow;
  return currentSeason() === 'summer' && sunT && h > sunT.set - 2.5 && h < sunT.set + 1 && (w?.temp ?? 0) >= 18 && !live.particle;
};

// 16 November (my birthday): the penguin carries a cake out onto the veranda and leaves it there for
// the day. Click it to blow out the candles.
const cake = $('#cake');
const birthdayToday = () => params.has('birthday') || new Intl.DateTimeFormat('en-GB', { timeZone: TZ, month: 'numeric', day: 'numeric' }).format(new Date()) === '16/11';
const penguinCake = () => penguinRoute([
  { ms: 1, pose: 'wait', tick: (k, pg) => pg.classList.add('carrycake') },
  { to: [1199, 448.2], ms: 900, pose: 'walk' },
  { to: [1206.5, 448.3], ms: 1300, pose: 'walk' },
  { to: [1206.5, 448.3], ms: 1500, pose: 'bend', tick: (k, pg) => { if (k > 0.5) { pg.classList.remove('carrycake'); cake.classList.add('show'); } } },
  { ms: 1200, pose: 'wait' },
  { to: [1199, 448.2], ms: 1100, pose: 'walk' },
  { to: [1195, 447], ms: 700, pose: 'walk' },
]);
cake.querySelector('.hit').addEventListener('click', () => { cake.classList.add('out'); earnBadge('cake'); });
function birthdayCheck() {
  if (!birthdayToday()) { cake.classList.remove('show', 'out'); return; }
  if (cake.classList.contains('show')) return;
  goOut('penguinCake', penguinCake, { source: 'ask' }); // waits its turn if the penguin is out
}
setTimeout(birthdayCheck, 4000);
setInterval(birthdayCheck, 10 * 60000); // also when the page stays open past midnight

/* ---------------- the penguin's outings: one at a time, by clear rules ---------------- */
// Everything that sends the penguin out goes through goOut(name, run, { source, can }):
//  1. Only one outing at a time.
//  2. Outings the page starts by itself (source 'auto') are skipped while the penguin is out or
//     while something you asked for is waiting.
//  3. Outings you ask for (a tap, backstage: source 'ask') wait their turn. If the penguin is out,
//     your newest request waits (a newer one replaces it) and starts a moment after the penguin is
//     home, for up to 2 minutes. Asking for the outing that's running or already waiting does nothing.
//     If it can't happen yet (can() is false, e.g. the triathlon has the jetty), it waits as well.
//  4. Every outing ends cleanly, even after an error: props away, penguin inside, door shut, kayak
//     and axe back in place. An outing that runs longer than 3 minutes is ended.
let penguinJob = null, waitingJob = null, routeAbort = false, waitTimer = 0;
function goOut(name, run, { source = 'auto', can = () => true } = {}) {
  if (reduceMotion) return Promise.resolve();
  if (source === 'auto') {
    if (penguinOut || waitingJob || !heroVisible() || !can()) return Promise.resolve();
    return runOuting(name, run);
  }
  if (penguinJob === name || waitingJob?.name === name) return Promise.resolve();
  if (penguinOut || !can()) {
    waitingJob = { name, run, can, until: Date.now() + 300000 }; // waits up to 5 minutes (a farm job takes about 1.5)
    if (!penguinOut) scheduleNext(1000);
    return Promise.resolve();
  }
  return runOuting(name, run);
}
async function runOuting(name, run) {
  penguinOut = true; penguinJob = name; routeAbort = false;
  // a clean start: nothing left over from before, and the penguin's place on the screen measured afresh
  penguinEl.classList.remove(...PG_TEMP);
  spriteM = null;
  const watchdog = setTimeout(() => { routeAbort = true; }, 180000);
  try { await run(); } catch (err) { console.warn('penguin outing', name, err); }
  finally {
    clearTimeout(watchdog);
    penguinCleanUp();
    routeAbort = false; penguinOut = false; penguinJob = null;
    scheduleNext(900); // a short pause at home before the next job
  }
}
function scheduleNext(ms) { clearTimeout(waitTimer); waitTimer = setTimeout(nextJob, ms); }
function nextJob() {
  const job = waitingJob;
  if (penguinOut || !job) return;
  if (Date.now() > job.until) { waitingJob = null; return; }
  if (!job.can()) { scheduleNext(1000); return; }
  waitingJob = null;
  runOuting(job.name, job.run);
}
// back to normal after any outing: nothing left in its flippers, nothing left half-done
const PG_TEMP = ['out', 'axe', 'basket', 'carrycake', 'carrylogs', 'carrytrophy', 'caught', 'fishing', 'grill', 'inside', 'kayak', 'nightcap',
  'pageturn', 'pail', 'pouring', 'rake', 'reading', 'rolling', 'selfie', 'shovel', 'snap', 'stargaze', 'steamy', 'watering', 'p1', 'p2', 'p3', 'b1', 'b2', 'b3',
  'sowing', 'picnic', 'bite'];
function penguinCleanUp() {
  const pg = penguinEl;
  pg.classList.remove(...PG_TEMP);
  pg.querySelector('.pg-waddle').removeAttribute('transform'); pg.querySelector('.pg-waddle').removeAttribute('clip-path');
  pg.querySelector('.pg-flip').removeAttribute('transform'); pg.querySelector('.pg-ripple').style.opacity = 0;
  pg.querySelectorAll('.pg-axe, .pg-paddle, .pg-spatula').forEach((el) => el.removeAttribute('transform'));
  document.documentElement.classList.remove('grilling');
  setData('forestwalk', 'no');
  kayakMoored.classList.remove('away'); blockAxe.classList.remove('taken'); splitLog.classList.remove('show'); porchLamp.classList.remove('on');
  if (saunaSession) { saunaSession = false; saunaState(); }
  if (typeof parkTractor === 'function') { parkTractor(); farmRevealClear(); renderField(); }
  placePenguin(1195, 400); // inside
}
// `penguin` in the terminal: what it's doing, what's waiting, and whether it can be seen (for bug reports)
COMMANDS.penguin = () => {
  const out = penguinEl.classList.contains('out'), cs = getComputedStyle(penguinEl), hero = $('.hero').getBoundingClientRect();
  const r = penguinEl.getBoundingClientRect(), x = r.left - hero.left, y = r.top - hero.top;
  const inView = out && x > -r.width && x < hero.width && y > -r.height && y < hero.height;
  const name = (n) => n.replace(/^penguin|^farm/, '').toLowerCase() || 'outing';
  return `Penguin: ${penguinJob ? `out (${name(penguinJob)})` : 'at home'}${waitingJob ? `, next: ${name(waitingJob.name)} (waits ${Math.max(0, Math.round((waitingJob.until - Date.now()) / 1000))} s more)` : ''}
  ${out ? `drawn: ${+cs.opacity > 0.05 ? 'yes' : 'no (hidden)'} · in the picture: ${inView ? 'yes' : 'no'} · at ${Math.round(x)},${Math.round(y)} px · ${Math.round(r.width)}×${Math.round(r.height)} px` : 'inside the cottage'}
  landscape x ${pgX.toFixed(0)} · view ${panWidth ? `${panX.toFixed(0)}–${(panX + panWidth).toFixed(0)}` : 'all'} · classes: ${penguinEl.getAttribute('class')}`;
};
HIDDEN.push('penguin');
// the older names, kept for the rest of the code: force = you asked for it
const penguinSolo = (route, force = false) => goOut(route.name || 'outing', route, { source: force ? 'ask' : 'auto' });

const auroraVisible = () => document.documentElement.classList.contains('aurora-storm') || (lastSky.d > 0.8 && live.overcast < 0.5 && !live.particle);
const selfieOuting = (force = false) => goOut('penguinSelfie', penguinSelfie, { source: force ? 'ask' : 'auto', can: () => !tri && (force || auroraVisible()) });

// this file ran to its end (the build checks this in a real browser)
document.documentElement.dataset.boot += ' outings';
