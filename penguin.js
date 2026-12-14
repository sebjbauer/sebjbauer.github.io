/* =====================================================================
   PENGUIN: the penguin who lives in the cottage. Its own small layer, how
   it walks a route, and what it does around the cottage and the lake: grill, ice,
   fishing, swimming, selfie, snow angel, stargazing, rain dance, sauna, chanterelles,
   pie, firewood, blueberries, kayak, shovelling snow. Also footprints in the snow
   and what happens when you tap the landscape.

   One of eight files that were one (gadgets.js), loaded in this order:
   badges.js, penguin.js, farm.js, outings.js,
   passersby.js, maps.js, valley.js, schedule.js.
   The order matters: each file builds on the ones before it, and all of them on
   script.js and extras.js.
   ===================================================================== */

// the penguin: every 5th click on the cottage it walks out, does a loop and goes back in
let cottageClicks = 0, penguinOut = false;
/* ---------------- the penguin on a layer of its own ---------------- */
// On phones, anything that moves inside the big landscape drawing makes the browser redraw all of it on
// every frame. So the penguin lives in a small SVG of its own that is slid across the scene with a CSS
// transform (the graphics chip does that for free); only its waddle is redrawn, in that small SVG.
// placePenguin(x, y) takes the same landscape coordinates as before.
const penguinEl = $('#penguin'), fxSvg = $('#landscapeFx'), SPRITE = 1.45; // drawn at the largest size it gets, then scaled down
const pgSprite = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
pgSprite.setAttribute('class', 'sprite'); pgSprite.setAttribute('aria-hidden', 'true');
pgSprite.setAttribute('viewBox', '-20 -24 40 32'); pgSprite.setAttribute('preserveAspectRatio', 'none');
pgSprite.append($('#pgClip').parentNode, penguinEl); // its clip paths come along
fxSvg.after(pgSprite);
let spriteM = null;
function spriteMatrix() { // landscape units → pixels in the hero (the phone view stretches x and y differently)
  if (spriteM) return spriteM;
  const m = landMatrix(fxSvg), hero = fxSvg.parentNode.getBoundingClientRect();
  if (!m || !(m.a > 0.05) || !(m.d > 0.05) || !(hero.width > 10)) return { a: 1, d: 1, e: -9999, f: -9999 }; // not laid out (or mid-pinch): measure again next time
  if (heroWorld.style.transform.includes('scale')) return { ...m, e: m.e - hero.left, f: m.f - hero.top }; // during a pinch: use it, but don't keep it
  spriteM = { a: m.a, d: m.d, e: m.e - hero.left, f: m.f - hero.top };
  const k = SPRITE;
  Object.assign(pgSprite.style, { width: `${40 * m.a * k}px`, height: `${32 * m.d * k}px`, left: `${-20 * m.a * k}px`, top: `${-24 * m.d * k}px`, transformOrigin: `${20 * m.a * k}px ${24 * m.d * k}px` });
  return spriteM;
}
addEventListener('resize', () => { spriteM = null; });
panHooks.push(() => { spriteM = null; }); // the scene was swiped, zoomed or laid out again: measure afresh on the next step
// the front door opens while the penguin stands in the doorway, going out or coming home
const stugaDoor = $('#stugaDoor');
let doorTimer = 0;
let pgX = 1195, pgY = 400; // where the penguin is (landscape units): for the phone camera, and what's in front of it
// the veranda railing and the path lamps are drawn once more in front of the penguin (in the front
// layer); each copy shows only while the penguin is behind that railing or lamp
const frontRail = $('#frontRail'), frontLamps = [...$('#frontLamps').children].map((g) => [g, +g.dataset.y, +/\d+/.exec(g.getAttribute('transform'))[0]]);
const showIf = (el, on) => { if ((el.getAttribute('visibility') !== 'hidden') !== on) el.setAttribute('visibility', on ? 'visible' : 'hidden'); };
function placePenguin(x, y, scale = 1, dy = 0) {
  if (y > 420) pgX = x;
  pgY = y;
  showIf(frontRail, y > 420 && y < 449.4 && x > 1166 && x < 1216); // (y 400: indoors)
  frontLamps.forEach(([g, ly, lx]) => showIf(g, y > 420 && y < ly - 0.1 && Math.abs(x - lx) < 13));
  const m = spriteMatrix();
  pgSprite.style.transform = `translate3d(${(m.a * x + m.e).toFixed(1)}px, ${(m.d * (y + dy) + m.f).toFixed(1)}px, 0) scale(${(scale / SPRITE).toFixed(3)})`;
  if (Math.hypot(x - 1195, y - 447) < 2.2) { clearTimeout(doorTimer); doorTimer = 0; stugaDoor.classList.add('open'); }
  else if (stugaDoor.classList.contains('open') && !doorTimer) doorTimer = setTimeout(() => { stugaDoor.classList.remove('open'); doorTimer = 0; }, 450);
}
// back inside: close the door behind it
new MutationObserver(() => { if (!penguinEl.classList.contains('out')) placePenguin(1195, 400); }).observe(penguinEl, { attributes: true, attributeFilter: ['class'] });

$('#stugaHit').addEventListener('click', () => {
  if (document.documentElement.dataset.cottage === 'on') earnBadge('cottage');
  cottageClicks += 1;
  if (cottageClicks % 5 === 0) penguinOuting('walk', 'ask');
});
// every third time the penguin comes out, it goes to the barbecue instead
let penguinTrips = 0;
function penguinOuting(kind, source = 'auto') {
  return goOut(`outing-${kind}`, () => outingRun(kind), { source });
}
async function outingRun(kind) {
  penguinTrips += 1;
  if (kind === 'walk' && lastSky.d > 0.75) await penguinNight(); // at night: nightcap and lantern
  else if (penguinTrips % 3 === 0) await penguinGrill();
  else await ({ slide: penguinSlide, fish: penguinFish, swim: penguinSwim, angel: penguinAngel }[kind] || penguinWalk)();
}
const hotDay = () => !live.frozen && !live.particle && lastSky.d < 0.4 && (weatherNow?.temp ?? 0) >= 25;

async function penguinGrill() {
  const root = document.documentElement, pg = $('#penguin'), flip = pg.querySelector('.pg-flip'), waddle = pg.querySelector('.pg-waddle');
  const spatula = pg.querySelector('.pg-spatula');
  waddle.removeAttribute('clip-path'); pg.querySelector('.pg-ripple').style.opacity = 0;
  spriteM = null; pg.classList.add('out', 'grill');
  const walk = ([x0, y0], [x1, y1], ms) => new Promise((done) => {
    let t0 = 0;
    const step = (t) => {
      if (!t0) t0 = t;
      const k = Math.min(1, (t - t0) / ms), y = y0 + (y1 - y0) * k;
      placePenguin(x0 + (x1 - x0) * k, y, perspective(y));
      flip.setAttribute('transform', x1 < x0 ? 'scale(-1 1)' : '');
      waddle.setAttribute('transform', `rotate(${(Math.sin(t / 90) * 9).toFixed(1)})`);
      if (k < 1 && !routeAbort) requestAnimationFrame(step); else done();
    };
    requestAnimationFrame(step);
  });
  // along the back of the veranda, off its end, and round in front of the chopping block
  await walk([1195, 447], [1214.6, 447.2], 1800);
  await walk([1214.6, 447.2], [1222, 448.9], 900);
  // grilling: lid open, smoke, and the spatula flips something now and then
  root.classList.add('grilling');
  flip.setAttribute('transform', ''); waddle.setAttribute('transform', '');
  await new Promise((done) => {
    let t0 = 0;
    const step = (t) => {
      if (!t0) t0 = t;
      const e = t - t0, flipNow = (e % 1600) < 450;
      spatula.setAttribute('transform', flipNow ? 'rotate(-28 2.6 -6.6)' : '');
      if (e < 7000 && !routeAbort) requestAnimationFrame(step); else done();
    };
    requestAnimationFrame(step);
  });
  spatula.setAttribute('transform', '');
  root.classList.remove('grilling');
  await walk([1222, 448.9], [1214.6, 447.2], 900);
  await walk([1214.6, 447.2], [1195, 447], 1800);
  pg.classList.remove('out', 'grill');
  earnBadge('penguin'); earnBadge('bbq');
}

// a short walk: out along the path and back (penguinStroll, further down)
function penguinWalk() { return penguinStroll(); }

// write an attribute only when it changes (every write makes the browser restyle; null removes it)
const pgFlipper = $('#penguin .pg-flipper'), pgHead = $('#penguin .pg-head'), pgShadow = shadowFor($('#penguin'));
const setAttr = (el, name, v) => { if (el.getAttribute(name) !== v) { if (v === null) el.removeAttribute(name); else el.setAttribute(name, v); } };
let pgDrawn = 0;
// The penguin follows a route of steps. Poses: walk (waddle), slide (belly), jump, hop, bend, swim, paddle (kayak), wait.
async function penguinRoute(steps) {
  const pg = $('#penguin'), flip = pg.querySelector('.pg-flip'), waddle = pg.querySelector('.pg-waddle'), ripple = pg.querySelector('.pg-ripple');
  waddle.removeAttribute('clip-path'); ripple.style.opacity = 0;
  spriteM = null; pg.classList.add('out');
  let pos = [1195, 447], dir = 1, turnedAt = -1e9;
  // Walking: it gets going and comes to a stop over a moment (not at once), the waddle and a small bob follow
  // how fast it is going, and it turns around in a sixth of a second (not in one frame).
  // where each step starts, and how fast it walks there (0: not a walk, or walking on the spot)
  let q = pos;
  const starts = steps.map((st) => { const a = q; q = st.to || q; return a; });
  // the same goes for the tractor, the kayak and swimming, which take longer to get going (GLIDE: milliseconds)
  const GLIDE = { walk: 240, drive: 650, paddle: 600, swim: 450 };
  const speedOf = (j) => (steps[j] && GLIDE[steps[j].pose] && steps[j].to ? Math.hypot(steps[j].to[0] - starts[j][0], steps[j].to[1] - starts[j][1]) / steps[j].ms : 0);
  const headingOf = (j) => (steps[j] && steps[j].to ? Math.sign(steps[j].to[0] - starts[j][0]) : 0);
  for (const [i, s] of steps.entries()) {
    if (routeAbort) break; // the outing was ended (an error, or it ran far too long)
    const from = pos, to = s.to || pos;
    const newDir = to[0] !== from[0] ? Math.sign(to[0] - from[0]) : dir, turned = newDir !== dir;
    dir = newDir;
    // Each leg of a route has its own speed. At both ends of a leg the pace blends towards its neighbour's: from a
    // standstill (0) next to anything that isn't a walk, the average of the two speeds between two walks, and nearly
    // a stop where it turns back on itself. p0, p1: the pace at the start and the end, as a share of this leg's own.
    const mine = speedOf(i), walking = mine > 0, ramp = walking ? Math.min(0.3, GLIDE[s.pose] / s.ms) : 0;
    const joint = (j) => (!speedOf(j) || steps[j].pose !== s.pose ? 0 : headingOf(j) * headingOf(i) < 0 ? 0.25 : Math.max(0.4, Math.min(1.8, (speedOf(j) + mine) / (2 * mine))));
    const p0 = walking ? joint(i - 1) : 1, p1 = walking ? joint(i + 1) : 1;
    const area = ramp * (1 + p0) / 2 + (1 - 2 * ramp) + ramp * (1 + p1) / 2;
    const pace = (k) => (k < ramp ? p0 + (1 - p0) * k / ramp : k > 1 - ramp ? p1 + (1 - p1) * (1 - k) / ramp : 1); // how fast
    const gone = (k) => (k < ramp ? p0 * k + (1 - p0) * k * k / (2 * ramp)                                          // how far, 0…1
      : k > 1 - ramp ? area - (p1 * (1 - k) + (1 - p1) * (1 - k) ** 2 / (2 * ramp))
      : ramp * (1 + p0) / 2 + (k - ramp)) / area;
    await new Promise((done) => {
      let t0 = 0;
      const step = (t) => { try { frameOf(t); } catch (err) { console.warn('penguin:', err); routeAbort = true; done(); } };
      const frameOf = (t) => {
        if (routeAbort) { done(); return; }
        if (!t0) { t0 = t; if (turned) turnedAt = t; }
        const k = Math.min(1, (t - t0) / s.ms);
        if (k < 1 && t - pgDrawn < 15) { requestAnimationFrame(step); return; } // at most 60 frames a second (phones run at 120)
        pgDrawn = t;
        const e = s.pose === 'slide' ? 1 - (1 - k) ** 2 : walking ? gone(k) : k; // slides slow down
        let x = from[0] + (to[0] - from[0]) * e, y = from[1] + (to[1] - from[1]) * e, lift = 0, pose = '', wing = 0, nod = 0; // wing, nod: the flipper and the head (degrees) // y: where it is on the ground (its depth); lift: how high in the air
        if (s.pose === 'walk') {
          const swing = Math.sin(t / (s.fast ? 55 : 90)), go = walking ? Math.min(1, pace(k)) : 1;
          pose = `rotate(${(swing * 9 * (0.3 + 0.7 * go)).toFixed(1)})`;
          lift = (1 - Math.abs(swing)) * 0.45 * go; // up a touch as it passes over each foot
          wing = -swing * 24 * (0.3 + 0.7 * go); nod = -swing * 5 * (0.3 + 0.7 * go); // the flipper swings with the steps; the head stays steadier than the body
        }
        if (s.pose === 'slide') { pose = 'translate(0 -1.5) rotate(78)'; wing = -55; }
        if (s.pose === 'jump') { lift = Math.sin(Math.PI * k) * 9; pose = `rotate(${(20 + 70 * k).toFixed(0)})`; wing = -75; }
        if (s.pose === 'cannonball') { // into the water: tucked up into a ball, a high arc, and a big splash
          lift = Math.sin(Math.PI * k) * 11;
          pose = `translate(0 -5) rotate(${(-30 * k).toFixed(0)}) scale(.86 .72) translate(0 5)`;
          if (k >= 1) bigSplash(x, y);
        }
        if (s.pose === 'hop') { lift = Math.sin(Math.PI * k) * 4; wing = -Math.sin(Math.PI * k) * 60; } // flippers out for balance
        if (s.pose === 'swim') wing = -40 + Math.sin(t / 170) * 28; // paddling
        if (s.pose === 'wait') { const look = Math.sin(t / 2300 + 1); if (look > 0.8) nod = -(look - 0.8) / 0.2 * 11; } // standing, it looks up now and then
        if (s.pose === 'read') pose = 'translate(0 1.3) rotate(-5)'; // sitting on the veranda chair
        if (s.pose === 'sit') pose = 'translate(0 1.6) rotate(-4)';  // sitting on the picnic blanket
        if (s.pose === 'drive') { pose = `translate(0 2.9) rotate(${(Math.sin(t / 140) * 1.2).toFixed(1)})`; } // on the tractor seat (the tractor itself: below, once we know which way it faces)
        if (s.pose === 'chop') pose = `rotate(${(k < 0.6 ? -6 * k / 0.6 : k < 0.72 ? -6 + 16 * (k - 0.6) / 0.12 : 10 - 10 * Math.min(1, (k - 0.72) / 0.28)).toFixed(1)})`; // lean back, then into the swing
        if (s.pose === 'bend') pose = `rotate(${(Math.sin(Math.PI * k) * 42).toFixed(0)})`; // down to pick something up, and back
        const swimming = s.pose === 'swim', paddling = s.pose === 'paddle' || s.pose === 'drive'; // both sit, cut off at the waist
        if (paddling) { pose = `translate(0 2.9) rotate(${(Math.sin(t / 420) * 3).toFixed(1)})`; /* sitting in the cockpit */ pg.querySelector('.pg-paddle').setAttribute('transform', `rotate(${(Math.sin(t / 280) * 26).toFixed(0)} 0 -6)`); }
        pg.classList.toggle('kayak', s.pose === 'paddle');
        placePenguin(x, y, perspective(y), (swimming ? 2.5 : 0) - lift); // nearer is bigger
        castFigure(pgShadow, y > 420 && ['walk', 'wait', 'chop', 'bend'].includes(s.pose) ? x : null, 12.5, 3.3); // its shadow, while it stands on the ground outdoors
        if (swimming || s.pose === 'paddle') wakeRing('penguin', x - dir * (swimming ? 2 : 9), y + (swimming ? 2.5 : 0.6), swimming ? 3 : 4.6); // rings behind it on the water
        if (s.pose === 'walk') stepPrint(x, y, pg); else if (s.pose !== 'wait') lastPrint = null;
        const turning = Math.min(1, (t - turnedAt) / (s.pose === 'drive' ? 520 : 170)), facing = dir * (turning < 1 ? -Math.cos(Math.PI * turning) : 1);
        setAttr(flip, 'transform', facing === 1 ? '' : `scale(${(Math.abs(facing) < 0.1 ? 0.1 * (Math.sign(facing) || 1) : facing).toFixed(2)} 1)`);
        if (s.pose === 'drive') moveTractor(x, y, dir, facing);
        setAttr(waddle, 'transform', pose);
        setAttr(pgFlipper, 'transform', wing ? `rotate(${wing.toFixed(0)} .3 -8)` : '');
        setAttr(pgHead, 'transform', nod ? `rotate(${nod.toFixed(1)} .4 -8.4)` : '');
        setAttr(waddle, 'clip-path', swimming || paddling ? `url(#${paddling ? 'pgClipKayak' : 'pgClip'})` : null);
        const rip = swimming ? '0.6' : '0';
        if (ripple.style.opacity !== rip) ripple.style.opacity = rip;
        if (s.tick) s.tick(k, pg);
        if (k < 1) requestAnimationFrame(step); else done();
      };
      requestAnimationFrame(step);
    });
    pos = to;
  }
  pg.classList.remove('out', 'fishing', 'caught', 'selfie', 'snap', 'stargaze', 'inside', 'steamy', 'kayak', 'basket', 'p1', 'p2', 'p3', 'pail', 'b1', 'b2', 'b3', 'axe', 'carrylogs', 'nightcap', 'carrytrophy', 'carrycake', 'shovel', 'rake', 'watering', 'pouring', 'reading', 'pageturn');
  earnBadge('penguin');
}

// the skater steps off the ice while the penguin is out on it (they'd cross each other)
const offIce = (route) => { const sk = $('#skater'); sk.classList.add('away'); return route.finally(() => { if (!hockeyOn) sk.classList.remove('away'); }); };
// to the frozen lake and back: across the veranda (behind its railing), down the step and onto the ice
const toIce = [
  { to: [1199, 448.2], ms: 500, pose: 'walk' },
  { to: [1215, 448.6], ms: 900, pose: 'walk' },
  { to: [1220, 450.2], ms: 300, pose: 'hop' },
  { to: [1203, 458], ms: 1000, pose: 'walk' },
];
const fromIce = (ms) => [
  { to: [1203, 458], ms, pose: 'walk' },
  { to: [1220, 450.2], ms: 1000, pose: 'walk' },
  { to: [1215, 448.6], ms: 300, pose: 'hop' },
  { to: [1199, 448.2], ms: 900, pose: 'walk' },
  { to: [1195, 447], ms: 500, pose: 'walk' },
];
// frozen lake: a belly slide across the ice
const penguinSlide = () => offIce(penguinRoute([
  ...toIce,                                      // out of the door, onto the ice
  { to: [1110, 463], ms: 2400, pose: 'slide' },  // belly slide (away from the jetty)
  ...fromIce(6500),                              // waddle back
]));

// frozen lake: ice fishing (pimpelfiske) at a hole in the ice, until a fish bites
const penguinFish = () => offIce(penguinRoute([
  ...toIce,
  { to: [1165, 463], ms: 3000, pose: 'walk' },   // the hole is well clear of the jetty
  { ms: 9000, pose: 'wait', tick: (k, pg) => { pg.classList.add('fishing'); pg.classList.toggle('caught', k > 0.72); } },
  { ms: 1, pose: 'wait', tick: (k, pg) => pg.classList.remove('fishing', 'caught') },
  ...fromIce(5000),
]));

// hot summer days: across the veranda, along the lit path, down the jetty, a jump into the lake,
// a swim to the rocky beach left of the cottage, and back in through the door
const penguinSwim = () => penguinRoute([
  { to: [1199, 448.2], ms: 700, pose: 'walk', fast: true },   // out onto the veranda
  { to: [1215, 448.6], ms: 1100, pose: 'walk', fast: true }, // across it
  { to: [1220, 450.2], ms: 350, pose: 'hop' },               // down the step
  { to: [1297, 449.6], ms: 3600, pose: 'walk', fast: true }, // along the path to the jetty
  { to: [1302, 471], ms: 1300, pose: 'walk', fast: true },   // down the jetty
  { to: [1307, 481], ms: 750, pose: 'cannonball' },          // and in!
  { to: [1190, 466], ms: 7500, pose: 'swim' },               // swim to the rocks
  { to: [1168, 455], ms: 2200, pose: 'swim' },
  { to: [1164, 450.5], ms: 700, pose: 'hop' },               // climb out onto the rocks
  { to: [1180, 450.6], ms: 800, pose: 'walk' },              // along the front of the veranda
  { to: [1219.5, 450.4], ms: 2600, pose: 'walk' },           // to its step
  { to: [1215, 448.6], ms: 350, pose: 'hop' },
  { to: [1199, 448.2], ms: 1000, pose: 'walk' },
  { to: [1195, 447], ms: 500, pose: 'walk' },                // and inside
]);

// under the northern lights: out to the end of the jetty for a selfie (two flashes), and back
const selfieFlash = (pg) => { pg.classList.remove('snap'); void pg.getBoundingClientRect(); pg.classList.add('snap'); };
const penguinSelfie = () => { let flashes = 0; return penguinRoute([
  { to: [1199, 448.2], ms: 800, pose: 'walk' },
  { to: [1215, 448.6], ms: 1200, pose: 'walk' },
  { to: [1220, 450.2], ms: 350, pose: 'hop' },
  { to: [1297, 449.6], ms: 4200, pose: 'walk' },
  { to: [1302, 471], ms: 1800, pose: 'walk' },
  { ms: 5200, pose: 'wait', tick: (k, pg) => { // phone up, snap, snap
    pg.classList.add('selfie');
    if ((k > 0.35 && flashes === 0) || (k > 0.72 && flashes === 1)) { flashes += 1; selfieFlash(pg); }
  } },
  { ms: 1, pose: 'wait', tick: (k, pg) => pg.classList.remove('selfie', 'snap') },
  { to: [1297, 449.6], ms: 1800, pose: 'walk' },
  { to: [1220, 450.2], ms: 4200, pose: 'walk' },
  { to: [1215, 448.6], ms: 350, pose: 'hop' },
  { to: [1199, 448.2], ms: 1200, pose: 'walk' },
  { to: [1195, 447], ms: 700, pose: 'walk' },
]); };
// frozen lake: a snow angel on the ice, then a moment to admire it
const snowAngel = $('#snowAngel');
const penguinAngel = () => offIce(penguinRoute([
  ...toIce,
  { to: [1216, 462], ms: 1500, pose: 'walk' },
  { to: [1216, 462], ms: 2600, pose: 'slide', tick: (k) => { if (k > 0.3) snowAngel.classList.add('show'); } },
  { to: [1225, 462.5], ms: 900, pose: 'walk' },
  { ms: 1500, pose: 'wait' },
  ...fromIce(2000),
])).then(() => setTimeout(() => snowAngel.classList.remove('show'), 60000));

// clear nights: a telescope on the veranda, pointed at the space station when it's passing
let scopeAimed = 0;
function aimScope(pg) {
  const now = performance.now();
  if (now - scopeAimed < 400) return;
  scopeAimed = now;
  let angle = 55;
  if (issDot.classList.contains('show')) {
    const a = pg.getBoundingClientRect(), b = issDot.getBoundingClientRect();
    angle = Math.max(15, Math.min(165, Math.atan2(a.top - (b.top + b.height / 2), (b.left + b.width / 2) - (a.left + a.width / 2)) * 180 / Math.PI));
  }
  pg.querySelector('.pg-tube').setAttribute('transform', `rotate(${(-angle).toFixed(0)} 7.6 -5)`);
}
const penguinStargaze = () => penguinRoute([
  { to: [1199, 448.2], ms: 800, pose: 'walk' },
  { to: [1205, 448.3], ms: 700, pose: 'walk' },
  { ms: 22000, pose: 'wait', tick: (k, pg) => { pg.classList.add('stargaze'); aimScope(pg); } },
  { ms: 1, pose: 'wait', tick: (k, pg) => pg.classList.remove('stargaze') },
  { to: [1199, 448.2], ms: 700, pose: 'walk' },
  { to: [1195, 447], ms: 700, pose: 'walk' },
]);

// a cannonball's splash: the spray, three times bigger, and a ring of waves on open water
function bigSplash(x, y) {
  splash.setAttribute('transform', `translate(${x.toFixed(1)} ${(y - 0.6).toFixed(1)}) scale(2.4)`);
  splash.classList.remove('go'); void splash.getBoundingClientRect(); splash.classList.add('go');
  if (!live.frozen && typeof ripples !== 'undefined') ripples.add(x, y, 1.1, 1.4);
}
// warm rain: out to the puddle on the path for some jumping
const splashAt = (x) => (k) => {
  if (k < 1) return;
  splash.setAttribute('transform', `translate(${x} 451)`);
  splash.classList.remove('go'); void splash.getBoundingClientRect(); splash.classList.add('go');
};
const penguinRainDance = () => penguinRoute([
  { to: [1199, 448.2], ms: 700, pose: 'walk', fast: true },
  { to: [1215, 448.6], ms: 900, pose: 'walk', fast: true },
  { to: [1220, 450.2], ms: 300, pose: 'hop' },
  { to: [1246, 450.6], ms: 1300, pose: 'walk', fast: true },  // a puddle on the path, between two lamps
  ...Array.from({ length: 8 }, (_, i) => ({ to: [i % 2 ? 1246 : 1250, 450.6], ms: 430, pose: 'hop', tick: splashAt(i % 2 ? 1246 : 1250) })),
  { to: [1220, 450.2], ms: 1300, pose: 'walk', fast: true },
  { to: [1215, 448.6], ms: 300, pose: 'hop' },
  { to: [1199, 448.2], ms: 900, pose: 'walk', fast: true },
  { to: [1195, 447], ms: 500, pose: 'walk' },
]);
const rainy = () => live.particle === 'rain' || live.particle === 'drizzle';

// cold winter evenings: along the path to the sauna by the jetty, a good sweat, a plunge into the
// hole in the ice (vak), back into the heat, and home again, steaming
const sauna = $('#sauna'), saunaSmoke = $('.sauna-smoke');
let saunaSession = false;
const saunaState = () => {
  const cold = currentSeason() === 'winter' || live.frozen || ((simulated || weatherNow)?.temp ?? 10) < 3;
  const on = saunaSession || (cold && lastSky.d > 0.4);
  sauna.classList.toggle('on', on); saunaSmoke.classList.toggle('on', on);
};
skyHooks.push(saunaState);
saunaState();
const hide = (on) => (k, pg) => pg.classList.toggle('inside', on);
$('.sauna-hit').addEventListener('click', (e) => {
  e.stopPropagation(); tapRing($('.sauna-hit'));
  if (!saunaSession) { errand('sauna', penguinSauna); return; } // tap: the penguin goes for a sauna (after its current outing)
  if (!sauna.classList.contains('on')) return;
  saunaSmoke.classList.add('burst');
  setTimeout(() => saunaSmoke.classList.remove('burst'), 2400);
  earnBadge('sauna');
});
// the cold plunge between two rounds in the sauna: through the hole in the ice when the lake is
// frozen; otherwise off the end of the jetty, a swim round the moored kayak and out onto the shore
// by the sauna (or straight from the shore while a triathlon has the jetty)
const saunaPlunge = () => {
  if (live.ice >= 0.5) return [
    { to: [1345, 461.2], ms: 1100, pose: 'walk', fast: true }, // out and straight to the hole in the ice
    { to: [1345, 463.4], ms: 600, pose: 'cannonball' },
    { ms: 1300, pose: 'wait', tick: hide(true) },             // under the ice for a moment
    { ms: 1, pose: 'wait', tick: hide(false) },
    { to: [1341, 460], ms: 500, pose: 'hop' },                // brrr, out
    { to: [1335, 449.1], ms: 1100, pose: 'walk', fast: true }, // back into the heat
  ];
  if (tri) return [ // straight from the bank, right of the moored kayak
    { to: [1350, 449.8], ms: 700, pose: 'walk', fast: true },
    { to: [1352, 458], ms: 600, pose: 'cannonball' },
    { ms: 1600, pose: 'swim' },
    { to: [1350, 449.8], ms: 600, pose: 'hop' },
    { to: [1335, 449.1], ms: 800, pose: 'walk', fast: true },
  ];
  return [
    { to: [1297, 449.6], ms: 1500, pose: 'walk', fast: true },  // along the shore to the jetty
    { to: [1302, 471], ms: 1300, pose: 'walk', fast: true },    // down the jetty
    { to: [1307, 481], ms: 750, pose: 'cannonball' }, // and in!
    { to: [1322, 486], ms: 1800, pose: 'swim' },                 // round the moored kayak …
    { to: [1347, 478], ms: 2400, pose: 'swim' },
    { to: [1348, 462], ms: 2600, pose: 'swim' },
    { to: [1348, 455.5], ms: 1200, pose: 'swim' },
    { to: [1347, 449.8], ms: 600, pose: 'hop' },                 // … and out onto the bank by the sauna
    { to: [1335, 449.1], ms: 800, pose: 'walk', fast: true },  // back into the heat
  ];
};
const penguinSauna = () => {
  saunaSession = true; saunaState();
  return penguinRoute([
    { to: [1199, 448.2], ms: 700, pose: 'walk' },
    { to: [1215, 448.6], ms: 900, pose: 'walk' },
    { to: [1220, 450.2], ms: 350, pose: 'hop' },
    { to: [1297, 449.6], ms: 3800, pose: 'walk' },
    { to: [1335, 449.1], ms: 1800, pose: 'walk' },           // to the sauna door
    { ms: 400, pose: 'wait', tick: hide(true) },              // in
    { ms: 7000, pose: 'wait' },
    { ms: 400, pose: 'wait', tick: (k, pg) => { pg.classList.remove('inside'); pg.classList.add('steamy'); } },
    ...saunaPlunge(),
    { ms: 400, pose: 'wait', tick: hide(true) },
    { ms: 5000, pose: 'wait' },
    { ms: 400, pose: 'wait', tick: hide(false) },
    { to: [1297, 449.6], ms: 1800, pose: 'walk' },            // and home, steaming
    { to: [1220, 450.2], ms: 3800, pose: 'walk' },
    { to: [1215, 448.6], ms: 350, pose: 'hop' },
    { to: [1199, 448.2], ms: 900, pose: 'walk' },
    { to: [1195, 447], ms: 600, pose: 'walk' },
  ]).then(() => { saunaSession = false; saunaState(); });
};
// autumn days: chanterelles at the forest edge behind the path, into a basket, and home
const chanterelles = [...document.querySelectorAll('#chanterelles .cht')];
const pick = (n) => (k, pg) => { if (k >= 1) { chanterelles[n - 1].classList.add('picked'); pg.classList.remove('p1', 'p2'); pg.classList.add(`p${n}`); } };
const penguinChanterelles = () => penguinRoute([
  { ms: 1, pose: 'wait', tick: (k, pg) => pg.classList.add('basket') },
  { to: [1199, 448.2], ms: 800, pose: 'walk' },
  { to: [1215, 448.6], ms: 1200, pose: 'walk' },
  { to: [1220, 450.2], ms: 350, pose: 'hop' },
  { to: [1262, 449.8], ms: 2800, pose: 'walk' },
  { to: [1264.6, 448.3], ms: 900, pose: 'walk' },                  // off the path, just in front of the mushrooms
  { to: [1264.6, 448.3], ms: 1600, pose: 'bend', tick: pick(1) },  // bend down …
  { to: [1269.1, 448.4], ms: 900, pose: 'walk' },
  { to: [1269.1, 448.4], ms: 1600, pose: 'bend', tick: pick(2) },
  { to: [1273.6, 448.3], ms: 900, pose: 'walk' },
  { to: [1273.6, 448.3], ms: 1600, pose: 'bend', tick: pick(3) },
  { ms: 900, pose: 'wait' },
  { to: [1262, 449.8], ms: 1300, pose: 'walk' },
  { to: [1220, 450.2], ms: 2900, pose: 'walk' },
  { to: [1215, 448.6], ms: 350, pose: 'hop' },
  { to: [1199, 448.2], ms: 1200, pose: 'walk' },
  { to: [1195, 447], ms: 700, pose: 'walk' },
]).then(() => setTimeout(() => chanterelles.forEach((c) => c.classList.remove('picked')), 10 * 60000)); // they grow back

// after the berry picking: a blueberry pie cools on the window sill. It steams for 10 minutes,
// after half an hour a slice is gone, and after an hour the rest.
const pie = $('#pie');
let pieTimers = [];
function bakePie(delay = 20000) {
  pieTimers.forEach(clearTimeout);
  pie.classList.remove('show', 'hot', 'bitten');
  pieTimers = [
    setTimeout(() => pie.classList.add('show', 'hot'), delay),
    setTimeout(() => pie.classList.remove('hot'), delay + 10 * 60000),
    setTimeout(() => pie.classList.add('bitten'), delay + 30 * 60000),
    setTimeout(() => pie.classList.remove('show', 'bitten'), delay + 60 * 60000),
  ];
}

// Firewood against the cottage wall. It goes down through the heating season (October to April),
// stays low in summer, and is restocked in September. In autumn the penguin chops some more.
const woodLogs = [...document.querySelectorAll('#woodpile .log')];
let choppedLogs = 0, woodPreview = null;
function woodLevel() {
  if (woodPreview !== null) return woodPreview;
  if (forcedSeason) return { winter: 0.55, spring: 0.3, summer: 0.2, autumn: 0.85 }[forcedSeason];
  const [y, m, d] = shownDate(12).toLocaleDateString('en-CA', { timeZone: TZ }).split('-').map(Number);
  if (m === 9) return 0.2 + 0.8 * (d - 1) / 29;                         // restocking
  if (m >= 5 && m <= 8) return 0.2;                                      // summer: only a little left
  const since = (Date.UTC(y, m - 1, d) - Date.UTC(m >= 10 ? y : y - 1, 9, 1)) / 864e5;
  return 1 - 0.8 * since / 212;                                          // 1 October to 30 April
}
function updateWoodpile() {
  const shown = Math.min(woodLogs.length, Math.round(woodLevel() * woodLogs.length) + choppedLogs);
  woodLogs.forEach((l, i) => l.classList.toggle('gone', i >= shown));
}
skyHooks.push(updateWoodpile); updateWoodpile();
const blockAxe = $('#blockAxe'), splitLog = $('#splitLog'), halves = splitLog.querySelectorAll('.half');
const chopSwing = (k, pg) => { // raise the axe, bring it down, and the log splits in two
  const a = k < 0.6 ? -125 * Math.sin(k / 0.6 * Math.PI / 2) : k < 0.72 ? -125 + 143 * (k - 0.6) / 0.12 : 18;
  pg.querySelector('.pg-axe').setAttribute('transform', `rotate(${a.toFixed(0)} 1.2 -6.8)`);
  const f = k < 0.72 ? 0 : Math.min(1, (k - 0.72) / 0.12);
  halves[0].setAttribute('transform', f ? `rotate(${(-80 * f).toFixed(0)} -.6 0)` : '');
  halves[1].setAttribute('transform', f ? `rotate(${(80 * f).toFixed(0)} .6 0)` : '');
};
const chopOne = () => [
  { ms: 500, pose: 'wait', tick: (k, pg) => { if (k >= 1) { halves.forEach((h) => h.removeAttribute('transform')); splitLog.classList.add('show'); } } },
  { ms: 1500, pose: 'chop', tick: chopSwing },
  { ms: 700, pose: 'wait', tick: (k) => { if (k >= 1) splitLog.classList.remove('show'); } },
];
const penguinChop = () => penguinRoute([
  { to: [1199, 448.2], ms: 800, pose: 'walk' },
  { to: [1215, 448.6], ms: 1200, pose: 'walk' },
  { to: [1220, 450.2], ms: 350, pose: 'hop' },
  { to: [1223.4, 449.7], ms: 700, pose: 'walk' },
  { to: [1223.4, 449.7], ms: 900, pose: 'bend', tick: (k, pg) => { if (k > 0.5) { blockAxe.classList.add('taken'); pg.classList.add('axe'); } } }, // pull the axe out of the block
  { to: [1218.3, 449.9], ms: 1000, pose: 'walk' },
  { to: [1218.4, 449.9], ms: 150, pose: 'walk' },                          // turn to face the block
  ...chopOne(), ...chopOne(), ...chopOne(),
  { to: [1223.4, 449.7], ms: 900, pose: 'walk', tick: (k, pg) => { if (k >= 1) { pg.querySelector('.pg-axe').removeAttribute('transform'); pg.classList.remove('axe'); blockAxe.classList.remove('taken'); } } },
  { to: [1223.4, 449.7], ms: 1200, pose: 'bend', tick: (k, pg) => { if (k > 0.5) pg.classList.add('carrylogs'); } }, // gather the split wood
  { to: [1219.6, 449.5], ms: 900, pose: 'walk' },
  { to: [1219.6, 449.5], ms: 1400, pose: 'bend', tick: (k, pg) => { if (k > 0.5 && pg.classList.contains('carrylogs')) { pg.classList.remove('carrylogs'); choppedLogs += 3; updateWoodpile(); } } }, // onto the pile
  { to: [1220, 450.2], ms: 300, pose: 'walk' },
  { to: [1215, 448.6], ms: 350, pose: 'hop' },
  { to: [1199, 448.2], ms: 1200, pose: 'walk' },
  { to: [1195, 447], ms: 700, pose: 'walk' },
]);

// July and August: blueberries at the forest edge, picked into a pail (the berries grow back)
const blueberryBushes = [...document.querySelectorAll('#blueberries .bb-bush')];
let berryPreview = false;
const berryTime = () => berryPreview || (currentSeason() === 'summer' && (forcedSeason === 'summer' || [7, 8].includes(+new Intl.DateTimeFormat('en-GB', { timeZone: TZ, month: 'numeric' }).format(shownDate(12)))));
const berryState = () => { document.documentElement.dataset.berries = berryTime() ? 'yes' : 'no'; };
skyHooks.push(berryState); berryState();
const pickBerries = (n) => (k, pg) => { if (k >= 1) { blueberryBushes[n - 1].classList.add('picked'); pg.classList.remove('b1', 'b2'); pg.classList.add(`b${n}`); } };
const penguinBlueberries = () => penguinRoute([
  { ms: 1, pose: 'wait', tick: (k, pg) => pg.classList.add('pail') },
  { to: [1199, 448.2], ms: 800, pose: 'walk' },
  { to: [1215, 448.6], ms: 1200, pose: 'walk' },
  { to: [1220, 450.2], ms: 350, pose: 'hop' },
  { to: [1243, 450], ms: 1700, pose: 'walk' },
  { to: [1245.6, 447.9], ms: 800, pose: 'walk' },                  // off the path, to the bushes
  { to: [1245.6, 447.9], ms: 2000, pose: 'bend', tick: pickBerries(1) },
  { to: [1249.8, 448.2], ms: 800, pose: 'walk' },
  { to: [1249.8, 448.2], ms: 2000, pose: 'bend', tick: pickBerries(2) },
  { to: [1253.9, 447.8], ms: 800, pose: 'walk' },
  { to: [1253.9, 447.8], ms: 2000, pose: 'bend', tick: pickBerries(3) },
  { ms: 900, pose: 'wait' },
  { to: [1252, 450], ms: 900, pose: 'walk' },
  { to: [1220, 450.2], ms: 2300, pose: 'walk' },
  { to: [1215, 448.6], ms: 350, pose: 'hop' },
  { to: [1199, 448.2], ms: 1200, pose: 'walk' },
  { to: [1195, 447], ms: 700, pose: 'walk' },
]).then(() => { bakePie(); setTimeout(() => blueberryBushes.forEach((b) => b.classList.remove('picked')), 10 * 60000); });

// calm summer days, once in a while: down the jetty, into the kayak, a paddle round the bay, and back
const kayakMoored = $('#kayakMoored');
const moored = (on) => (k) => { if (k >= 1) kayakMoored.classList.toggle('away', !on); };
const penguinKayak = () => penguinRoute([
  { to: [1199, 448.2], ms: 800, pose: 'walk' },
  { to: [1215, 448.6], ms: 1200, pose: 'walk' },
  { to: [1220, 450.2], ms: 350, pose: 'hop' },
  { to: [1297, 449.6], ms: 4200, pose: 'walk' },
  { to: [1325, 449.8], ms: 1800, pose: 'walk' },                    // along the bank to the kayak, beside the sauna
  { to: [1325, 456.5], ms: 500, pose: 'hop', tick: moored(false) }, // in
  { to: [1352, 468], ms: 3400, pose: 'paddle' },
  { to: [1410, 475], ms: 5500, pose: 'paddle' },
  { to: [1425, 469], ms: 2500, pose: 'paddle' },
  { to: [1370, 466], ms: 5500, pose: 'paddle' },
  { to: [1336, 462], ms: 3600, pose: 'paddle' },
  { to: [1325, 456.5], ms: 1600, pose: 'paddle' },
  { to: [1325, 449.8], ms: 500, pose: 'hop', tick: (k) => { if (k > 0) kayakMoored.classList.remove('away'); } }, // out onto the bank
  { to: [1297, 449.6], ms: 1800, pose: 'walk' },
  { to: [1220, 450.2], ms: 4200, pose: 'walk' },
  { to: [1215, 448.6], ms: 350, pose: 'hop' },
  { to: [1199, 448.2], ms: 1200, pose: 'walk' },
  { to: [1195, 447], ms: 700, pose: 'walk' },
]);
const calm = () => ((simulated || weatherNow)?.wind ?? 0) < 15;


const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date()); // 2026-11-16
const outDoor = [ // out of the door, along the veranda and down the step
  { to: [1199, 448.2], ms: 800, pose: 'walk' },
  { to: [1215, 448.6], ms: 1200, pose: 'walk' },
  { to: [1220, 450.2], ms: 350, pose: 'hop' },
];
const homeAgain = [
  { to: [1215, 448.6], ms: 350, pose: 'hop' },
  { to: [1199, 448.2], ms: 1200, pose: 'walk' },
  { to: [1195, 447], ms: 700, pose: 'walk' },
];

// After real snowfall (at least 1 cm in the last 24 hours), the path is snowed over until the penguin
// shovels it clear, from the step down to the jetty.
const pathSnow = $('#pathSnow');
let pathSnowPreview = false;
const pathLen = pathSnow.getTotalLength();
const snowyPath = () => pathSnowPreview || (((simulated || weatherNow)?.snow24 ?? 0) >= 1 && store.get('shoveled') !== today()
  && (snowLying() || live.particle === 'snow' || ((simulated || weatherNow)?.temp ?? 5) <= 2));
const cleared = (x) => { pathSnow.style.strokeDasharray = `0 ${(Math.min(1, Math.max(0, (x - 1216) / 81)) * pathLen).toFixed(1)} ${pathLen.toFixed(1)}`; };
const shovelTo = (x0, x1) => (k) => cleared(x0 + (x1 - x0) * k);
skyHooks.push(() => { setData('pathsnow', snowyPath() ? 'yes' : 'no'); });
const penguinShovel = () => penguinRoute([
  { ms: 1, pose: 'wait', tick: (k, pg) => { pg.classList.add('shovel'); cleared(1216); } },
  ...outDoor,
  { to: [1240, 450.3], ms: 3200, pose: 'walk', tick: shovelTo(1216, 1240) },
  { to: [1266, 450.3], ms: 3400, pose: 'walk', tick: shovelTo(1240, 1266) },
  { to: [1297, 449.6], ms: 3800, pose: 'walk', tick: shovelTo(1266, 1297) },
  { ms: 1200, pose: 'wait' },
  { to: [1220, 450.2], ms: 4200, pose: 'walk' },
  ...homeAgain,
]).then(() => { store.set('shoveled', today()); pathSnowPreview = false; setData('pathsnow', 'no'); pathSnow.style.strokeDasharray = ''; [...document.querySelectorAll('.prints ellipse')].forEach((e) => { if (onPath(+e.getAttribute('cx'), +e.getAttribute('cy'))) e.remove(); }); });

/* ---------------- footprints in the snow ---------------- */
// In winter the ground is snow, and the penguin leaves a trail of footprints wherever it walks on
// it (not on the veranda, the ice, or a path that has been shovelled). They slowly fade: within a
// few minutes while it's snowing, in about 40 minutes otherwise. After a fresh snowfall, the
// tracks of a hare or a fox cross the path from the forest to the lake (a different one each day).
// (SVGNS: badges.js)
const printsG = document.createElementNS(SVGNS, 'g'), tracksG = document.createElementNS(SVGNS, 'g');
printsG.setAttribute('class', 'prints'); tracksG.setAttribute('class', 'prints animal-tracks');
pathSnow.after(tracksG, printsG);
const snowGround = () => snowLying(); // snow on the ground (the real snow depth, see script.js)
const onPath = (x, y) => x >= 1216 && x <= 1297 && y >= 448.9;
const snowAt = (x, y) => snowGround() && y <= 451.6 && !(x > 1171 && x < 1217.5 && y < 449.8) && (!onPath(x, y) || snowyPath());
let lastPrint = null, printFoot = 0, trackPreview = false;
const dot = (g, x, y, rx, ry) => { const e = document.createElementNS(SVGNS, 'ellipse'); e.setAttribute('cx', x.toFixed(2)); e.setAttribute('cy', y.toFixed(2)); e.setAttribute('rx', rx); e.setAttribute('ry', ry); g.appendChild(e); return e; };
function stepPrint(x, y, pg) {
  if (pg.classList.contains('shovel') || pg.classList.contains('inside') || !snowAt(x, y)) { lastPrint = null; return; }
  if (!lastPrint) { lastPrint = [x, y]; return; }
  if (Math.hypot(x - lastPrint[0], y - lastPrint[1]) < 1.1) return;
  lastPrint = [x, y];
  printFoot ^= 1; // left, right, left …
  const e = dot(printsG, x + (printFoot ? 0.3 : -0.3), y + (printFoot ? -0.2 : 0.2), 0.42, 0.16);
  e.dataset.t = Date.now();
  if (printsG.childElementCount > 240) printsG.firstChild.remove();
}
// fade the footprints (a slow timer, and only while there are any)
setInterval(() => {
  if (!printsG.firstChild) return;
  const life = (live.particle === 'snow' ? 4 : 40) * 60000, now = Date.now();
  [...printsG.children].forEach((e) => {
    const left = 1 - (now - e.dataset.t) / life;
    if (left <= 0 || !snowAt(+e.getAttribute('cx'), +e.getAttribute('cy'))) e.remove(); else e.style.opacity = (0.45 * left).toFixed(2);
  });
}, 15000);
function drawTracks() {
  tracksG.replaceChildren();
  if (!snowGround()) printsG.replaceChildren(); // the snow is gone, and the footprints with it
  if (!snowGround() || !(trackPreview || ((simulated || weatherNow)?.snow24 ?? 0) >= 1)) return;
  const day = Math.floor(Date.now() / 864e5), hare = day % 2 === 0;
  const x0 = 1244 + (day * 37) % 36, [dx, dy] = [8, 5.4], len = Math.hypot(dx, dy), ux = dx / len, uy = dy / len;
  const at = (s) => [x0 + ux * s, 446 + uy * s];
  const put = (x, y, rx, ry) => { if (snowAt(x, y)) dot(tracksG, x, y, rx, ry); };
  if (hare) { // hind feet land side by side in front of the front feet, which land one after the other
    for (let s = 0.5; s < len; s += 2.2) {
      const [hx, hy] = at(s + 0.9), [f1x, f1y] = at(s), [f2x, f2y] = at(s - 0.5);
      put(hx - 0.25, hy - 0.22, 0.46, 0.14); put(hx + 0.25, hy + 0.22, 0.46, 0.14);
      put(f1x, f1y, 0.22, 0.12); put(f2x, f2y, 0.22, 0.12);
    }
  } else { // a fox walks in a neat straight line, hind paws stepping into the front paws' prints
    for (let s = 0.3; s < len; s += 0.95) { const [x, y] = at(s); put(x, y, 0.28, 0.13); }
  }
}
skyHooks.push(drawTracks); drawTracks();
// a short walk: off the path to the forest edge and down to the shore (in winter, through the snow)
const penguinStroll = () => penguinRoute([
  ...outDoor,
  { to: [1246, 450.3], ms: 2600, pose: 'walk' },
  { to: [1262, 449], ms: 1700, pose: 'walk' },
  { to: [1282, 447.4], ms: 2800, pose: 'walk' },   // to the edge of the forest (past the berries and mushrooms)
  { ms: 1500, pose: 'wait' },
  { to: [1279, 450.9], ms: 1800, pose: 'walk' },
  { ms: 1200, pose: 'wait' },
  { to: [1220, 450.2], ms: 5200, pose: 'walk' },
  ...homeAgain,
]);

/* ---------------- tap the landscape ---------------- */
// Tapping a thing sends the penguin to do the job that goes with it (if it isn't busy already):
// the sauna, the woodpile or chopping block, the blueberries, the chanterelles, the autumn leaves,
// the window boxes, the moored kayak, the grill, a snowy path. The beaver lodge sends the beaver
// out, the pie loses a slice, and a visiting penguin hops. Five different jobs: badge "Errand runner".
// If the penguin is out already (or the jetty is taken by a triathlon), the job waits and starts as
// soon as it can, for up to 90 seconds. On phones the drawing is squeezed sideways, so the things
// are only a few pixels wide: a tap that misses one by a little (up to 24 px) still counts.
function errand(name, route, can = () => true) { // a tap: the job waits its turn (see goOut)
  return goOut(route.name || name, () => {
    const done = new Set(JSON.parse(store.get('errands') || '[]')); done.add(name);
    store.set('errands', JSON.stringify([...done]));
    if (done.size >= 5) earnBadge('errands');
    return route();
  }, { source: 'ask', can });
}
const TAPS = [];
// a tap always shows that it arrived: a small ring spreads from the thing you tapped
function tapRing(el) {
  const x = landXOf(el), r = el.getBoundingClientRect();
  if (x == null) return;
  const y = screenToLand($('#landscape'), 0, r.top + r.height / 2).y;
  const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
  c.setAttribute('class', 'tap-ring'); c.setAttribute('cx', x.toFixed(1)); c.setAttribute('cy', y.toFixed(1)); c.setAttribute('r', '2');
  fxSvg.appendChild(c);
  setTimeout(() => c.remove(), 700);
}
const onTap = (el, fn) => { if (!el) return; const go = () => { tapRing(el); fn(); }; TAPS.push({ el, fn: go }); el.addEventListener('click', (e) => { e.stopPropagation(); go(); }); };
const shown = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 || r.height > 0; };
onTap($('#woodHit'), () => errand('wood', penguinChop));
onTap($('#blockHit'), () => errand('wood', penguinChop));
onTap($('#blueberries .hit'), () => errand('berries', penguinBlueberries, () => shown($('#blueberries .hit'))));
onTap($('#chanterelles .hit'), () => errand('mushrooms', penguinChanterelles, () => shown($('#chanterelles .hit'))));
onTap($('#leavesHit'), () => errand('leaves', penguinRake, () => shown($('#leavesHit'))));
onTap($('#winboxHit'), () => errand('flowers', penguinWater));
onTap($('#kayakMoored .hit'), () => errand('kayak', penguinKayak, () => !tri && !live.frozen && shown($('#kayakMoored .hit'))));
onTap($('#jettyHit'), () => { // summer: a swim off the jetty; frozen lake: a belly slide
  if (live.frozen) errand('slide', penguinSlide);
  else if (currentSeason() === 'summer' || ((simulated || weatherNow)?.temp ?? 0) >= 20) errand('swim', penguinSwim, () => !tri && !live.frozen);
});
onTap($('#grillHit'), () => errand('grill', penguinGrill));
onTap($('#pathSnowHit'), () => errand('shovel', penguinShovel, snowyPath));
onTap($('#pie .hit'), () => pie.classList.add('bitten'));
onTap($('#beaverLodge .hit'), () => { if (!live.ice) { beaverSwim(true); earnBadge('beaver'); } });
TAPS.push({ el: $('.sauna-hit'), fn: () => $('.sauna-hit').dispatchEvent(new MouseEvent('click')) });
// the frozen lake: out onto the ice, taking turns between a belly slide, ice fishing and a snow angel
let iceTurn = 0;
$('#landscape').addEventListener('click', (e) => {
  if (!live.frozen || !e.target.closest('.l-lake')) return;
  e.stopPropagation();
  const [name, route] = [['slide', penguinSlide], ['icefish', penguinFish], ['angel', penguinAngel]][iceTurn++ % 3];
  errand(name, route, () => live.frozen);
});
// a tap next to a small thing: the nearest one within 24 px
$('.hero').addEventListener('click', (e) => {
  if (e.target.closest('a, button, .hero-text, .gps') || getComputedStyle(e.target).cursor === 'pointer') return;
  let best = null, bestD = 24;
  TAPS.forEach((t) => {
    const r = t.el.getBoundingClientRect();
    if (!r.width && !r.height) return; // not there right now (out of season)
    const d = Math.hypot(Math.max(r.left - e.clientX, 0, e.clientX - r.right), Math.max(r.top - e.clientY, 0, e.clientY - r.bottom));
    if (d < bestD) { bestD = d; best = t; }
  });
  if (best) best.fn();
});

// this file ran to its end (the build checks this in a real browser)
document.documentElement.dataset.boot += ' penguin';
