/* =====================================================================
   PASSERS-BY: whoever comes through the valley or over it. The cyclist, the
   triathlete, the cross-country skier, the plane, the balloon, the downhill skier,
   the geese, and the International Space Station.

   One of eight files that were one (gadgets.js), loaded in this order:
   badges.js, penguin.js, farm.js, outings.js,
   passersby.js, maps.js, valley.js, schedule.js.
   The order matters: each file builds on the ones before it, and all of them on
   script.js and extras.js.
   ===================================================================== */

// rain poncho, woolly hat and scarf, or sunglasses, from the real weather in Vienna
function cyclistGear() {
  const w = simulated || weatherNow, temp = w?.feels ?? w?.temp; // what it feels like on a bike (wind chill)
  if (live.particle === 'rain' || live.particle === 'drizzle') return 'rain';
  if (live.particle === 'snow' || (temp != null && temp < 5)) return 'cold';
  if (temp != null && temp >= 24 && live.overcast < 0.4 && lastSky.d < 0.5) return 'sun';
  return 'none';
}

// the cyclist rides through the valley now and then; click to make them tuck
const cyclist = $('#cyclist'), road = $('#road');
let riding = false;
let roadBusy = false;
// Move a figure along the valley road. The road ends at the lake, so by default a figure comes in
// from the left edge, turns around at the end of the road and leaves the way it came (out of the
// frame). reverse: start at the lake end and head left, without coming back.
const snowyRoad = () => snowLying() || live.particle === 'snow';
let tracksFade = 0, roadMeanS = null; // roadMeanS: how big figures are drawn on the road on average (see alongRoad)
function alongRoad(el, { reverse = false, back = !reverse, speed = 70, onStep, tracks = false } = {}) {
  const len = road.getTotalLength();
  let pos = 0, last = 0, leg = 0, reached = 0, drawnAt = 0;
  // How it moves: it never changes speed in an instant (v follows the speed that is asked for, braking faster than
  // it picks up); it is slower where the road is further away (as it is drawn smaller there); and at the end of
  // the road it slows down, turns around on the spot (turn: 0…1, -1 = not turning) and sets off again.
  let v = null, turn = -1, moved = 0; // moved: the distance covered so far (legs and wheels follow it)
  const TURN = 0.5; // seconds for the turn
  roadMeanS ??= Array.from({ length: 21 }, (_, i) => perspective(pointAt(road, len * i / 20).y, 474)).reduce((a, b) => a + b, 0) / 21;
  const tr = tracks && !reverse && snowyRoad() ? $('#tracks') : null; // tyre or ski tracks, drawn as the figure goes
  if (tr) { clearTimeout(tracksFade); tr.style.strokeDasharray = `${len} ${len}`; tr.style.strokeDashoffset = len; tr.classList.add('on'); }
  return new Promise((done) => {
    const step = (t) => {
      const dt = last ? Math.min(0.05, (t - last) / 1000) : 0; last = t;
      const lakeward = () => (reverse ? leg === 1 : leg === 0);
      const here = () => { const d = Math.min(len, pos); return lakeward() ? d : len - d; };
      if (turn >= 0) { // turning around at the end of the road
        turn += dt / TURN;
        if (turn >= 1) { turn = -1; leg = 1; pos = 0; v = 0; }
      } else {
        let want = (typeof speed === 'function' ? speed() : speed) * perspective(pointAt(road, here()).y, 474) / roadMeanS;
        if (back && leg === 0) want = Math.min(want, 10 + (len - pos) * 2.4); // easing off before the turn
        v = v === null ? want : v + (want - v) * (1 - Math.exp(-dt / (want < v ? 0.16 : 0.45)));
        pos += dt * v; moved += dt * v;
        if (pos >= len && back && leg === 0) { pos = len; turn = 0; }
      }
      const towardsLake = lakeward(), at = here(), over = pos >= len && turn < 0;
      if (tr && at > reached) { reached = at; tr.style.strokeDashoffset = len - reached; }
      const p = pointAt(road, at);
      if (t - drawnAt >= 15 || over) { // at most 60 frames a second (phones run at 120)
        drawnAt = t;
        const a = pointAt(road, Math.max(0, at - 3)), b = pointAt(road, Math.min(len, at + 3)); // the road's direction here, a little either side: steadier
        const angle = Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI;
        const s = perspective(p.y, 474); // bigger where the road comes nearer
        const facing = (towardsLake ? 1 : -1) * (turn >= 0 ? Math.cos(Math.PI * turn) : 1); // 1 → -1 while turning
        el.setAttribute('transform', `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) rotate(${angle.toFixed(1)}) scale(${(s * (Math.abs(facing) < 0.08 ? 0.08 * (Math.sign(facing) || 1) : facing)).toFixed(3)} ${s.toFixed(3)})`);
        castFigure(el.__shadow ??= shadowFor(el), p.x, 12, 3.4, facing);
        if (typeof herdNotices === 'function') herdNotices(p.x); // the cows look up as it passes
        if (onStep) onStep(t, p, moved, turn >= 0 ? 0 : v || 0);
      }
      if (!over) requestAnimationFrame(step);
      else { if (tr) { tr.classList.remove('on'); tracksFade = setTimeout(() => { tr.style.strokeDasharray = ''; }, 21000); } done(); }
    };
    requestAnimationFrame(step);
  });
}

// The cyclist's legs and wheels. The wheels turn with the distance ridden; the cranks turn (about two and a half
// wheel turns to one of the pedals) while it pedals, and stay where they are while it coasts: tucked, braking or
// standing. Each leg runs from the hip to its pedal, with the knee where a leg of that length has to bend.
const cyParts = { spokes: cyclist.querySelector('.cy-spokes'), far: cyclist.querySelector('.cy-leg-far'), near: cyclist.querySelector('.cy-leg:not(.cy-leg-far)'), crank: cyclist.querySelector('.cy-crank') };
function cyclePose(wheel, crank) {
  const f = (n) => n.toFixed(2), HIP = [-2, -9], BB = [0, -3.2], R = 1.5, THIGH = 4, SHIN = 3.9;
  const leg = (c) => {
    const px = BB[0] + R * Math.cos(c), py = BB[1] + R * Math.sin(c), dx = px - HIP[0], dy = py - HIP[1];
    const d = Math.min(THIGH + SHIN - 0.01, Math.hypot(dx, dy)), bend = Math.acos((THIGH * THIGH + d * d - SHIN * SHIN) / (2 * THIGH * d));
    const a = Math.atan2(dy, dx) - bend; // the knee points forward
    return `M${HIP[0]} ${HIP[1]} L${f(HIP[0] + THIGH * Math.cos(a))} ${f(HIP[1] + THIGH * Math.sin(a))} L${f(px)} ${f(py)}`;
  };
  cyParts.near.setAttribute('d', leg(crank)); cyParts.far.setAttribute('d', leg(crank + Math.PI));
  cyParts.crank.setAttribute('d', `M${f(BB[0] - R * Math.cos(crank))} ${f(BB[1] - R * Math.sin(crank))} L${f(BB[0] + R * Math.cos(crank))} ${f(BB[1] + R * Math.sin(crank))}`);
  cyParts.spokes.setAttribute('d', [[-5, -3.2], [5.5, -3.2]].map(([cx, cy]) => [0, Math.PI / 2].map((q) => {
    const x = 3.2 * Math.cos(wheel + q), y = 3.2 * Math.sin(wheel + q);
    return `M${f(cx - x)} ${f(cy - y)} L${f(cx + x)} ${f(cy + y)}`;
  }).join(' ')).join(' '));
}
async function ride({ reverse = false, force = false } = {}) {
  if (!force && (riding || roadBusy || !heroVisible() || reduceMotion)) return;
  riding = true;
  cyclist.dataset.gear = cyclistGear(); // dress for the real weather where I am
  cyclist.classList.remove('tuck');
  cyclist.classList.add('out');
  let at = null, prevX = null, waitingSince = 0, crank = 0.4, was = 0;
  const blocked = () => { // a cow standing on the road just ahead?
    const cow = typeof herd !== 'undefined' && herd.find((c) => c.road === 'on' || (c.road && c.y > roadAt(c.x) - 4)); // on it, or stepping on or off
    if (!cow || !at || prevX === null) return false;
    const ahead = (at.x - prevX >= 0 ? 1 : -1) * (cow.x - at.x);
    return ahead > 5 && ahead < 24;
  };
  await alongRoad(cyclist, {
    reverse,
    speed: () => {
      if (blocked()) { // stop, ring the bell, and after a moment the cow ambles off
        if (!waitingSince) { waitingSince = performance.now(); cyclist.classList.add('ring'); }
        if (performance.now() - waitingSince > 1600) herd.forEach((c) => { if (c.road === 'on') c.leave = true; });
        return 0;
      }
      if (waitingSince) { waitingSince = 0; cyclist.classList.remove('ring'); }
      return 70 * (cyclist.classList.contains('tuck') ? 1.5 : 1);
    },
    onStep: (t, p, moved, v) => {
      prevX = at ? at.x : p.x; at = p;
      if (v > 12 && !waitingSince && !cyclist.classList.contains('tuck')) crank += (moved - was) / 3.2 / 2.4; // pedalling
      was = moved;
      cyclePose(moved / 3.2, crank);
    },
    tracks: true,
  });
  cyclist.classList.remove('out', 'tuck', 'ring');
  riding = false;
}
cyclist.addEventListener('click', () => {
  if (cyclist.classList.contains('tuck')) return;
  cyclist.classList.add('tuck');
  toast('Aero tuck: about 15% less drag.');
  earnBadge('cyclist');
});

// Smooth gaits for the runner and the skier (drawn facing right, y points down).
// Each leg swings from the hip and bends at the knee; the arms swing opposite to the legs.
const deg = Math.PI / 180;
const joint = ([x, y], len, angle) => [x + len * Math.sin(angle * deg), y + len * Math.cos(angle * deg)]; // angle from straight down, + = forward
const pts = (...ps) => 'M' + ps.map(([x, y]) => `${x.toFixed(2)} ${y.toFixed(2)}`).join(' L');

function runPose(fig, t) {
  const phase = (t / 1000) * 2 * Math.PI * 1.45; // about 175 steps a minute
  const hip = [0, -7.4], shoulder = [1, -11.6];
  const leg = (p) => {
    const thigh = 34 * Math.sin(p);
    const bend = 12 + 62 * Math.max(0, Math.cos(p)); // folded while swinging through, straight when pushing off
    const knee = joint(hip, 3.8, thigh);
    return pts(hip, knee, joint(knee, 3.8, thigh - bend));
  };
  const arm = (p) => {
    const upper = 32 * Math.sin(p + Math.PI);
    const elbow = joint(shoulder, 2.6, upper);
    return pts(shoulder, elbow, joint(elbow, 2.3, upper + 95)); // elbows bent, hands forward
  };
  fig.querySelector('.leg-a').setAttribute('d', leg(phase));
  fig.querySelector('.leg-b').setAttribute('d', leg(phase + Math.PI));
  fig.querySelector('.arm-a').setAttribute('d', arm(phase));
  fig.querySelector('.arm-b').setAttribute('d', arm(phase + Math.PI));
  // a light bounce: highest in the middle of each stride
  fig.querySelector('.figure').setAttribute('transform', `translate(0 ${(-0.8 * Math.abs(Math.sin(phase))).toFixed(2)})`);
}

function skiPose(fig, t) {
  const phase = (t / 1000) * 2 * Math.PI * 0.95; // a calmer, gliding rhythm
  const hip = [-0.2, -6.2], shoulder = [2, -10.2];
  const leg = (p) => {
    const thigh = 20 * Math.sin(p);
    const knee = joint(hip, 3.2, thigh);
    return pts(hip, knee, joint(knee, 3.2, thigh - (8 + 22 * Math.max(0, Math.cos(p)))));
  };
  const armAndPole = (p) => {
    const swing = 48 * Math.sin(p + Math.PI);
    const hand = joint(shoulder, 3.4, swing);
    return [pts(shoulder, hand), pts(hand, [hand[0] - 2.2 - 1.8 * Math.cos(p), 0.3])]; // pole planted behind the hand
  };
  fig.querySelector('.leg-a').setAttribute('d', leg(phase));
  fig.querySelector('.leg-b').setAttribute('d', leg(phase + Math.PI));
  const [armA, poleA] = armAndPole(phase), [armB, poleB] = armAndPole(phase + Math.PI);
  fig.querySelector('.arm-a').setAttribute('d', armA); fig.querySelector('.pole-a').setAttribute('d', poleA);
  fig.querySelector('.arm-b').setAttribute('d', armB); fig.querySelector('.pole-b').setAttribute('d', poleB);
}

/* ---------------- triathlon: swim across the lake, bike through the valley, run back ---------------- */
let tri = false;
const swimmer = $('#swimmer'), runner = $('#runner');
const triWeather = () => !live.frozen && !live.particle && lastSky.d < 0.5 &&
  (currentSeason() === 'summer' || (weatherNow?.temp ?? 0) >= 18);
const diver = $('#diver'), splash = $('#splash');
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
async function dive() {
  const [sx, sy] = [1301, 474], [ex, ey] = [1283, 479]; // end of the jetty → into the water beside it
  diver.setAttribute('transform', `translate(${sx} ${sy})`);
  diver.classList.remove('up'); diver.classList.add('out');
  await wait(900);
  diver.classList.add('up');          // arms up, ready
  await wait(700);
  await new Promise((done) => {
    let t0 = 0;
    const step = (t) => {
      if (!t0) t0 = t;
      const k = Math.min(1, (t - t0) / 750);
      // a parabola off the jetty, turning head first on the way down
      const x = sx + (ex - sx) * k, y = sy + (ey - sy) * k - 9 * 4 * k * (1 - k);
      diver.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(-165 * k * k).toFixed(0)} 0 -7)`);
      if (k < 1) requestAnimationFrame(step); else done();
    };
    requestAnimationFrame(step);
  });
  diver.classList.remove('out', 'up');
  splash.setAttribute('transform', `translate(${ex} ${ey})`);
  splash.classList.remove('go'); void splash.getBoundingClientRect(); splash.classList.add('go');
  if (typeof ripples !== 'undefined') ripples.add(ex, ey, 1, 1.2);
  setTimeout(() => splash.classList.remove('go'), 700);
  await wait(350);
}
async function triathlon(force = false) {
  if (tri || riding || roadBusy || penguinOut || cowOnTheRoad() || (!force && (!triWeather() || !heroVisible())) || reduceMotion) return; // penguinOut: it may be on the jetty
  tri = true; roadBusy = true;
  // the start: arms up at the end of the jetty, then a dive into the lake
  await dive();
  swimmer.classList.add('out');
  await travel(swimmer, $('#swimLane'), 11000, { onStep: (p, q, t) => {
    swimmer.setAttribute('transform', `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) scale(${perspective(p.y, 474).toFixed(3)})`); // drawn facing left, the way it swims
    swimmer.classList.toggle('alt', Math.sin(t / 260) > 0);
    wakeRing('swimmer', p.x + 4, p.y + 0.4, 3.2);
  } });
  swimmer.classList.remove('out');
  // up the ladder of the small jetty and along it to the road (transition)
  runner.classList.add('out');
  const runAt = (x, y, dir = 1) => { const s = perspective(y, 474); runner.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${(dir * s).toFixed(3)} ${s.toFixed(3)})`); };
  await animate(1500, (k) => runAt(958.3, 468.8 - 8.4 * k));
  await animate(2000, (k, t) => { runAt(958 - 27 * k, 460.4 + 0.5 * k, -1); runPose(runner, t); });
  await animate(900, (k, t) => { runAt(931 - 5 * k, 460.9 + 10 * k, -1); runPose(runner, t); });
  runner.classList.remove('out');
  // bike (back through the valley), then run
  await ride({ reverse: true, force: true });
  runner.classList.add('out');
  // the stride follows the ground covered (55 units a second is the usual pace); turning around, it jogs on the spot
  let runClock = 0, runWas = 0, runT = 0;
  await alongRoad(runner, { speed: 55, onStep: (t, p, moved) => {
    runClock += Math.max((moved - runWas) / 55 * 1000, runT ? 0.4 * Math.min(50, t - runT) : 0); runWas = moved; runT = t;
    runPose(runner, runClock);
  } });
  runner.classList.remove('out');
  roadBusy = false; tri = false;
}
[swimmer, runner, diver].forEach((el) => el.addEventListener('click', () => {
  toast('Triathlon: 1.5 km swim, 40 km bike, 10 km run.');
  earnBadge('triathlon');
}));
COMMANDS.triathlon = () => {
  if (tri) return 'The race is already on. Look at the lake.';
  if (live.frozen) return 'The lake is frozen. Triathlon season starts again in summer.';
  closeGps(); scrollTo({ top: 0, behavior: 'smooth' });
  setTimeout(() => triathlon(true), 600);
  return 'On your marks… The swim starts on the right side of the lake.';
};

/* ---------------- cross-country skier (winter) / roller skier (other seasons) ---------------- */
const xc = $('#xc');
async function xcSki(force = false) {
  if (roadBusy || riding || tri || cowOnTheRoad() || (!force && (lastSky.d > 0.5 || !heroVisible())) || reduceMotion) return;
  roadBusy = true;
  const snow = snowyRoad();
  xc.classList.toggle('snow', snow);
  xc.classList.add('out');
  await alongRoad(xc, { speed: snow ? 48 : 60, onStep: (t, p, moved) => skiPose(xc, moved / (snow ? 48 : 60) * 1000), tracks: true }); // the stride follows the ground covered: it glides to a stop
  xc.classList.remove('out');
  roadBusy = false;
}
xc.addEventListener('click', () => {
  toast(xc.classList.contains('snow') ? 'Cross-country skiing: the best way to see a winter landscape.' : 'Roller skiing: cross-country training until the snow comes back.');
  earnBadge('xc');
});

/* ---------------- a plane now and then ---------------- */
const plane = $('#plane');
function flyPlane(force = false) {
  if (plane.classList.contains('fly') || (!force && (live.overcast > 0.8 || !heroVisible())) || reduceMotion) return;
  plane.classList.toggle('night', lastSky.d > 0.6);
  plane.classList.toggle('west', Math.random() < 0.5);
  plane.style.top = (5 + Math.random() * 14).toFixed(1) + '%';
  void plane.getBoundingClientRect();
  plane.classList.add('fly');
}
plane.addEventListener('animationend', (e) => { if (e.target === plane) plane.classList.remove('fly'); });
plane.querySelector('.jet').addEventListener('click', () => {
  toast('Off to explore a new country.');
  earnBadge('plane');
});

// A hot-air balloon on calm, dry mornings and evenings from spring to autumn (balloons need little
// wind). It drifts slowly the way the wind blows; a click fires the burner and it climbs.
const balloon = $('#balloon');
function flyBalloon(force = false) {
  const w = simulated || weatherNow, { h, sunT } = lastSky;
  const goodHour = sunT && ((h > sunT.rise && h < sunT.rise + 3) || (h > sunT.set - 3 && h < sunT.set - 0.3));
  const goodWeather = (w?.wind ?? 0) < 12 && (w?.gust ?? 0) < 25 && live.overcast < 0.7 && !live.particle && live.fog < 0.3;
  if (balloon.classList.contains('fly') || reduceMotion || (!force && (currentSeason() === 'winter' || !goodHour || !goodWeather || !heroVisible()))) return;
  // it can only go where the wind takes it: to the right in a westerly, to the left in an easterly,
  // and the faster the wind, the quicker it crosses (in near calm, either way, slowly)
  const wx = live.windX, kmh = Math.abs(wx);
  balloon.classList.toggle('west', kmh > 1 ? wx < 0 : Math.random() < 0.5);
  balloon.style.animationDuration = `${Math.round(Math.max(90, 230 - kmh * 12))}s`;
  balloon.style.top = ((innerWidth < 760 ? 46 : 22) + Math.random() * 8).toFixed(1) + '%'; // below the text on phones
  void balloon.getBoundingClientRect();
  balloon.classList.add('fly');
}
balloon.addEventListener('animationend', (e) => { if (e.target === balloon) balloon.classList.remove('fly', 'burn'); });
balloon.querySelector('.hit').addEventListener('click', () => {
  balloon.classList.add('burn');
  setTimeout(() => balloon.classList.remove('burn'), 2500);
  earnBadge('balloon');
});

// the skier comes down the Alps in winter, in daylight
const skier = $('#skier');
async function ski() {
  if (currentSeason() !== 'winter' || lastSky.d > 0.55 || !heroVisible() || reduceMotion) return;
  skier.classList.add('out');
  // up the chairlift first
  await animate(9000, (k) => { const [x, y] = liftAt(LIFT.up, k); skier.setAttribute('transform', `translate(${x.toFixed(1)} ${(y + 3.4).toFixed(1)})`); });
  // Down the run: it picks up speed and brakes at the bottom, and it carves round the corners of the zigzag (the
  // line is rounded off, and the skier swings over from one side to the other through each turn, not in one frame).
  const run = $('#skiRun'), runLen = run.getTotalLength();
  await animate(7000, (k) => {
    const e = k < 0.85 ? 0.92 * (k / 0.85) ** 1.35 : 0.92 + 0.08 * (1 - (1 - (k - 0.85) / 0.15) ** 2);
    const at = runLen * e, a = pointAt(run, Math.max(0, at - 5)), m = pointAt(run, at), b = pointAt(run, Math.min(runLen, at + 5));
    const x = (a.x + 2 * m.x + b.x) / 4, y = (a.y + 2 * m.y + b.y) / 4;
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1;
    const side = Math.max(-1, Math.min(1, dx / d * 2.2)), slope = Math.min(55, Math.atan2(dy, Math.abs(dx)) * 180 / Math.PI); // skis follow the slope
    skier.setAttribute('transform', `translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${(Math.abs(side) < 0.15 ? 0.15 * (Math.sign(side) || 1) : side).toFixed(2)} 1) rotate(${(slope * 0.6).toFixed(1)})`);
  });
  skier.classList.remove('out');
}

// Migrating geese in spring and autumn, in daylight: south (towards the Alps, left) in autumn,
// north (towards Sweden, right) in spring. Leading the V is the hardest work, so now and then
// the lead goose drops back and one from the front of the other arm takes over.
const geese = [...document.querySelectorAll('#birds .goose')];
geese.forEach((g) => { g.querySelector('.b').style.animationDelay = `${(-Math.random() * 0.9).toFixed(2)}s`; }); // every bird beats its wings in its own time
let vLead = 0, vArms = [[1, 2, 3], [4, 5, 6]], vSide = 0, vTimers = [];
function formation() {
  const at = (g, x, y) => { geese[g].style.transform = `translate(${x}px, ${y}px)`; };
  at(vLead, 6, 35);
  vArms[0].forEach((g, i) => at(g, 6 + 13 * (i + 1), 35 - 8 * (i + 1)));
  vArms[1].forEach((g, i) => at(g, 6 + 13 * (i + 1), 35 + 8 * (i + 1)));
}
function changeLead() {
  const other = 1 - vSide;
  vArms[vSide].push(vLead);        // the leader drops back to the end of one arm …
  vLead = vArms[other].shift();    // … and the first goose of the other arm moves to the front
  vSide = other;
  formation();
}
function birds(force = false) {
  const season = currentSeason();
  if (!force && (!['spring', 'autumn'].includes(season) || lastSky.d > 0.6 || !heroVisible() || reduceMotion)) return;
  const b = $('#birds');
  if (b.classList.contains('fly') && !force) return;
  vTimers.forEach(clearTimeout);
  b.classList.remove('fly', 'north');
  void b.getBoundingClientRect();
  b.style.top = 8 + Math.random() * 20 + '%';
  b.classList.add('fly');
  if (season === 'spring') b.classList.add('north');
  b.classList.toggle('cranes', season === 'spring'); // cranes fly north in spring, geese south in autumn
  vTimers = [setTimeout(changeLead, 8000), setTimeout(changeLead, 17000)];
}
formation();
$('#birds').addEventListener('animationend', (e) => { if (e.target.id === 'birds') { e.target.classList.remove('fly', 'north'); vTimers.forEach(clearTimeout); } });

// the ice skater spins when clicked
$('#skater').addEventListener('click', () => {
  const s = $('#skater');
  s.classList.remove('spin'); void s.getBoundingClientRect(); s.classList.add('spin');
  earnBadge('skater');
});

/* ---------------- the International Space Station ---------------- */
// When the ISS really passes over Vienna at night (above the horizon, lit by the sun while
// Vienna is dark), a small steady light crosses the sky. Data: wheretheiss.at, free, no key.
const ISS_URL = 'https://api.wheretheiss.at/v1/satellites/25544';
const issDot = $('#iss');
let issTimer = 0;

// direction and height above the horizon of the ISS, seen from a place on the ground
function lookAngles(obs, sat) {
  const rad = Math.PI / 180, R = 6371;
  const ecef = (lat, lon, h) => [(R + h) * Math.cos(lat * rad) * Math.cos(lon * rad), (R + h) * Math.cos(lat * rad) * Math.sin(lon * rad), (R + h) * Math.sin(lat * rad)];
  const o = ecef(obs.lat, obs.lon, 0), s = ecef(sat.latitude, sat.longitude, sat.altitude);
  const d = s.map((v, i) => v - o[i]), dist = Math.hypot(...d);
  const [la, lo] = [obs.lat * rad, obs.lon * rad];
  const east = [-Math.sin(lo), Math.cos(lo), 0];
  const north = [-Math.sin(la) * Math.cos(lo), -Math.sin(la) * Math.sin(lo), Math.cos(la)];
  const up = [Math.cos(la) * Math.cos(lo), Math.cos(la) * Math.sin(lo), Math.sin(la)];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  return { elevation: Math.asin(dot(d, up) / dist) / rad, azimuth: (Math.atan2(dot(d, east), dot(d, north)) / rad + 360) % 360, dist };
}

// place the dot: looking south, east is on the left and west on the right
function placeIss(az, el) {
  issDot.style.left = (50 + ((az - 180) / 180) * 50).toFixed(2) + '%';
  issDot.style.top = (62 - (el / 90) * 56).toFixed(2) + '%';
}

async function checkIss() {
  clearTimeout(issTimer);
  let next = 60;
  try {
    if (lastSky.d > 0.75 && live.overcast < 0.7 && heroVisible()) {
      const sat = await (await fetch(ISS_URL)).json();
      const { elevation, azimuth } = lookAngles(base(), sat);
      const visible = elevation > 10 && sat.visibility === 'daylight';
      const wasVisible = issDot.classList.contains('show');
      issDot.classList.toggle('show', visible);
      if (visible && !wasVisible) setTimeout(() => penguinSolo(penguinStargaze), 1500); // quick, the telescope!
      if (visible) { placeIss(azimuth, elevation); next = 5; }
    } else issDot.classList.remove('show');
  } catch { /* offline: try again later */ }
  issTimer = setTimeout(checkIss, next * 1000);
}

issDot.addEventListener('click', () => {
  toast('That is the International Space Station: about 420 km up, moving at 27,600 km/h.');
  earnBadge('iss');
});

COMMANDS.iss = async () => {
  try {
    const sat = await (await fetch(ISS_URL)).json();
    const where = await (await fetch(`https://api.wheretheiss.at/v1/coordinates/${sat.latitude.toFixed(2)},${sat.longitude.toFixed(2)}`)).json();
    const { elevation, dist } = lookAngles(base(), sat);
    const region = where.country_code && where.country_code !== '??' ? `over ${new Intl.DisplayNames(['en'], { type: 'region' }).of(where.country_code)}` : 'over the ocean';
    const sunlit = sat.visibility === 'daylight';
    const status = elevation > 10 ? (sunlit && lastSky.d > 0.75 ? `<span class="ok">Visible from ${base().city} right now. Look up.</span>` : `Above ${base().city}, but not visible (it needs to be dark here and sunlit up there).`)
      : `Below the horizon for ${base().city}.`;
    return `International Space Station
  now ${region}, ${sat.latitude.toFixed(1)}°, ${sat.longitude.toFixed(1)}°
  ${Math.round(sat.altitude)} km up, ${Math.round(sat.velocity).toLocaleString('en')} km/h
  ${Math.round(dist).toLocaleString('en')} km from ${base().city}
${status}`;
  } catch {
    return '<span class="warn">No contact with the space station.</span> Try again later.';
  }
};

// this file ran to its end (the build checks this in a real browser)
document.documentElement.dataset.boot += ' passersby';
