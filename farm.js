/* =====================================================================
   FARM: the orca in the lake, the farm in the meadow (field, tractor, the jobs
   of the year), the trees in front of the road, the far shore mirrored in the lake,
   and the picnic.

   One of eight files that were one (gadgets.js), loaded in this order:
   badges.js, penguin.js, farm.js, outings.js,
   passersby.js, maps.js, valley.js, schedule.js.
   The order matters: each file builds on the ones before it, and all of them on
   script.js and extras.js.
   ===================================================================== */

/* ---------------- the orca ---------------- */
// Not realistic at all, and that's fine: now and then (every 4 to 9 minutes, open water only) a tall
// black fin glides across the lake, sinking every few seconds and coming back up with a puff of
// breath. Tap it: the orca dives, leaps out of the water in an arc, splashes back in and swims on.
const orca = $('#orca'), orcaDir = orca.querySelector('.orca-dir'), orcaBody = orca.querySelector('.orca-body');
// The orca is one drawing in true scale. Cruising, it swims just below the surface (only the top of
// its back and the dorsal fin show above the water, the rest is cut off at the waterline); to
// breathe it sinks and comes back up; when it leaps, the whole animal comes out in an arc.
const ORCA_CRUISE = 6.3; // how far down it swims: the back just breaks the surface
let orcaOn = false, orcaLeapAt = 0;
// It stays in the open middle of the lake, between the little jetty on the left (x 930–958) and the
// big one on the right (from x 1293): it surfaces out there, swims a gentle curve and dives away.
function orcaSwim(force = false) {
  if (orcaOn || reduceMotion || live.ice > 0.2) return;
  if (!force && (!heroVisible() || ['penguinKayak', 'penguinSwim', 'penguinSauna'].includes(penguinJob) || document.documentElement.dataset.forestwalk === 'yes')) return;
  orcaOn = true; orcaLeapAt = 0;
  const dir = Math.random() < 0.5 ? 1 : -1, r = (a, b) => a + Math.random() * (b - a);
  const west = [r(985, 1010), r(462, 468)], east = [r(1228, 1250), r(462, 468)], mid = [r(1060, 1180), r(458, 463)];
  const [p0, p2] = dir > 0 ? [west, east] : [east, west];
  const at = (u) => [0, 1].map((i) => (1 - u) ** 2 * p0[i] + 2 * (1 - u) * u * mid[i] + u * u * p2[i]);
  const len = Math.hypot(p2[0] - p0[0], p2[1] - p0[1]) * 1.05, speed = 11.5; // units per second (about 2.5 m/s)
  let u = 0, x = p0[0], y = p0[1], last = 0, drawn = 0, t0 = 0, lastC = 0, splashed = false, surfaced = false;
  orcaDir.setAttribute('transform', dir < 0 ? 'scale(-1 1)' : '');
  orca.classList.add('on');
  const step = (t) => {
    if (!t0) t0 = last = t;
    const leaping = orcaLeapAt && t - orcaLeapAt < 3600;
    if (!leaping && t - drawn < 33) { requestAnimationFrame(step); return; } // 30 frames a second while it just cruises
    drawn = t;
    const dt = Math.min(0.1, (t - last) / 1000); last = t; // (measured only on frames it draws, so no time is lost)
    u = Math.min(1, u + speed * dt * (leaping ? 1.5 : 1) / len);
    [x, y] = at(u);
    let body = `translate(0 ${ORCA_CRUISE})`;
    if (leaping) { // dive (0.5 s), under (0.4 s), leap (1.5 s), under (0.6 s), back up (0.6 s)
      const e = (t - orcaLeapAt) / 1000;
      orca.classList.toggle('under', e < 3);
      if (e < 0.5) body = `translate(0 ${(ORCA_CRUISE + e / 0.5 * 10).toFixed(2)})`;
      else if (e < 0.9 || (e >= 2.4 && e < 3)) body = `translate(0 ${ORCA_CRUISE + 10})`;
      else if (e < 2.4) {
        const k = (e - 0.9) / 1.5, lift = Math.sin(Math.PI * k);
        body = `translate(${(-14 + 28 * k).toFixed(2)} ${(18 - lift * 30).toFixed(2)}) rotate(${(-40 + 80 * k).toFixed(1)} 0 -3.2)`;
        if (!surfaced && k > 0.08) { surfaced = true; if (typeof ripples !== 'undefined') ripples.add(x - 8 * dir, y, 0.9, 1); }
        if (!splashed && k > 0.9) { splashed = true; bigSplash(x + 12 * dir, y); if (typeof ripples !== 'undefined') ripples.add(x + 12 * dir, y, 1.3, 1.6); }
      } else body = `translate(0 ${(ORCA_CRUISE + 10 * (1 - (e - 3) / 0.6)).toFixed(2)})`;
    } else {
      surfaced = splashed = false;
      orca.classList.remove('under');
      // it breathes: about 5 s at the surface, 1.5 s under, a puff of breath as it comes up
      const c = ((t - t0) / 1000) % 6.5;
      // (going under and coming up start and end gently, and it tips its nose down to dive and up to surface)
      const sm = (q) => q * q * (3 - 2 * q);
      let down = c < 5 ? 0 : c < 5.5 ? sm((c - 5) / 0.5) * 10 : c < 6 ? 10 : 10 * (1 - sm((c - 6) / 0.5));
      const pitch = c >= 5 && c < 5.5 ? Math.sin(Math.PI * (c - 5) / 0.5) * 14 : c >= 6 ? -Math.sin(Math.PI * (c - 6) / 0.5) * 12 : 0;
      // it comes up out in the lake at the start, and dives away at the end
      const rise = sm(Math.min(1, (t - t0) / 900)), sink = sm(Math.min(1, (1 - u) * len / 9));
      down = 10 - (10 - down) * Math.min(rise, sink);
      if (lastC < 6 && c >= 6) { orca.classList.remove('blow'); void orca.getBoundingClientRect(); orca.classList.add('blow'); }
      lastC = c;
      body = `translate(0 ${(ORCA_CRUISE + down + Math.sin(t / 900) * 0.35).toFixed(2)})${pitch ? ` rotate(${pitch.toFixed(1)} 0 -3.2)` : ''}`; // and a slow roll with the water
    }
    orcaBody.setAttribute('transform', body);
    orcaAt = orca.classList.contains('under') ? null : [x, y];
    if (orcaAt && !leaping) wakeRing('orca', x - dir * 10, y + 0.5, 6);
    orca.setAttribute('transform', `translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${perspective(y, 463).toFixed(3)})`);
    if ((u < 1 || leaping) && orcaOn && !(live.ice > 0.2)) requestAnimationFrame(step); // a leap is never cut short (but ice ends it)
    else { orca.classList.remove('on', 'under', 'blow'); orcaOn = false; orcaAt = null; }
  };
  requestAnimationFrame(step);
}
onTap(orca.querySelector('.hit'), () => {
  if (!orcaOn || (orcaLeapAt && performance.now() - orcaLeapAt < 3600)) return;
  orcaLeapAt = performance.now();
  earnBadge('orca');
});
every(240, 540, () => orcaSwim());
if (params.has('orca')) setTimeout(() => orcaSwim(true), 1200);

/* ---------------- the farm ---------------- */
// A field in the Austrian meadow between the forest edge and the road, worked by the penguin
// through the year. It follows the calendar: ploughed furrows in winter (snow on them when it
// snows), sown in spring, green and growing from May, golden in late July, stubble and round bales
// after the harvest, ploughed again in autumn. When a job is due, the penguin does it (each job
// once a year per visitor, remembered in the browser), and the field changes right behind the
// tractor or the penguin:
//   sowing (25 Mar – 20 Apr): by hand, with a seed bag
//   watering (May – mid July): along the rows with the can
//   harvest (20 Jul – 10 Aug): with the tractor and a reel; round bales afterwards
//   ploughing (15 Sep – 15 Oct): with the tractor and a plough, gulls following
// It goes there through the forest (see outLeft). Tap the field: the job that's due (or a walk round it).
const FIELD = { x0: 652, x1: 856 };
// The field follows the land: its back edge runs along the meadow's contour (a bit below the forest
// edge, clear of the tent and the trees), its front edge along the curve of the road. Rows curve with
// it, closer together towards the back (perspective).
const roadEl = $('#road');
const roadYs = (() => {
  const len = roadEl.getTotalLength(), pts = [];
  for (let i = 0; i <= 160; i++) { const p = roadEl.getPointAtLength(len * i / 160); if (p.x > 560 && p.x < 960) pts.push([p.x, p.y]); }
  return pts.sort((u, v) => u[0] - v[0]);
})();
const roadY = (x) => {
  const i = roadYs.findIndex((p) => p[0] >= x);
  if (i <= 0) return (roadYs[0] || [0, 470])[1];
  const [x0, y0] = roadYs[i - 1], [x1, y1] = roadYs[i];
  return y0 + (y1 - y0) * (x - x0) / (x1 - x0 || 1);
};
const fTop = (x) => groundY(x) + 15, fBot = (x) => roadY(x) - 5.5;
const fP = (x, f) => fTop(x) + f * (fBot(x) - fTop(x)); // a point in the field: f = 0 at the back edge, 1 at the road
const xL = (f) => FIELD.x0 + 5 * f, xR = (f) => FIELD.x1 - 5 * (1 - f); // the ends lean a little, as seen from the side
const FURROWS = 11;
const rowF = (i) => ((i + 0.5) / FURROWS) ** 1.25; // rows closer together further away
const along = (f, a, b, step = 6) => { // a row as a smooth polyline from x = a to b
  const pts = [], n = Math.max(2, Math.ceil(Math.abs(b - a) / step));
  for (let k = 0; k <= n; k++) { const x = a + (b - a) * k / n; pts.push(`${x.toFixed(1)} ${fP(x, f).toFixed(2)}`); }
  return `M${pts.join(' L')}`;
};
function fieldOutline() { // the field with softly rounded corners
  const top = [], bot = [];
  for (let x = xL(0) + 3; x <= xR(0) - 3; x += 6) top.push([x, fTop(x)]);
  for (let x = xR(1) - 3; x >= xL(1) + 3; x -= 6) bot.push([x, fBot(x)]);
  const c = (x, y) => `${x.toFixed(1)} ${y.toFixed(2)}`;
  return `M${c(...top[0])} ` + top.slice(1).map((p) => `L${c(...p)}`).join(' ')
    + ` Q${c(xR(0), fTop(xR(0)))} ${c(xR(0.12), fP(xR(0.12), 0.12))} L${c(xR(0.88), fP(xR(0.88), 0.88))} Q${c(xR(1), fBot(xR(1)))} ${c(...bot[0])} `
    + bot.slice(1).map((p) => `L${c(...p)}`).join(' ')
    + ` Q${c(xL(1), fBot(xL(1)))} ${c(xL(0.88), fP(xL(0.88), 0.88))} L${c(xL(0.12), fP(xL(0.12), 0.12))} Q${c(xL(0), fTop(xL(0)))} ${c(...top[0])} Z`;
}
// a few shrubs where the field meets the meadow, so it doesn't end in a hard line
const FIELD_SHRUBS = [[656, -1.2, 2.6], [663, -0.8, 1.9], [846, -0.9, 2.3], [852, -1.3, 2.9], [741, -1.4, 1.7]];
function fieldSVG(state, grow = 1, bales = true) {
  const rows = [...Array(FURROWS)].map((_, i) => rowF(i));
  const width = (f, w) => (w * (0.65 + 0.55 * f)).toFixed(2); // thicker towards the front
  let out = `<path class="field-soil${state === 'stubble' ? ' straw' : ''}" d="${fieldOutline()}"/>`;
  if (state === 'furrows' || state === 'sown') out += rows.map((f) => `<path class="field-furrow" stroke-width="${width(f, 0.5)}" d="${along(f, xL(f) + 1, xR(f) - 1)}"/>`).join('');
  if (state === 'sown') out += rows.map((f) => `<path class="field-sprout" stroke-width="${width(f, 0.55)}" d="${along(f, xL(f) + 2, xR(f) - 2)}"/>`).join('');
  if (state === 'growing' || state === 'ripe') {
    const g = state === 'ripe' ? 1 : Math.max(0.12, grow);
    const crop = state === 'ripe' ? '#D6AE4A' : `hsl(${(102 - 34 * Math.max(0, g - 0.6) / 0.4).toFixed(0)} 42% ${(38 + 6 * g).toFixed(0)}%)`;
    out += `<g class="field-crop" style="--crop: ${crop}">` + rows.map((f) => `<path stroke-width="${width(f, 0.55 + 1.5 * g)}" d="${along(f, xL(f) + 1, xR(f) - 1)}"/>`).join('') + '</g>';
  }
  if (state === 'stubble') {
    let d = '';
    rows.forEach((f) => { const h = (0.5 + 0.5 * f).toFixed(2); for (let x = xL(f) + 2; x < xR(f) - 1; x += 2.6 + 1.4 * (1 - f)) d += `M${x.toFixed(1)} ${fP(x, f).toFixed(2)} v-${h} `; });
    out += `<path class="field-stubble" d="${d}"/>`;
    // round bales, about 1.5 m across (7 units) at the front, smaller further back
    if (bales) out += [[690, 0.3], [748, 0.72], [810, 0.42]].map(([x, f]) => { const y = fP(x, f) + 0.8, r = 2.6 + 0.9 * f; return `<circle class="field-bale" cx="${x}" cy="${(y - r).toFixed(2)}" r="${r.toFixed(2)}"/><path class="field-bale-spiral" d="M${x} ${(y - r).toFixed(2)} m-${(r * 0.66).toFixed(2)} 0 a${(r * 0.66).toFixed(2)} ${(r * 0.66).toFixed(2)} 0 1 1 ${(r * 0.66).toFixed(2)} ${(r * 0.66).toFixed(2)} a${(r * 0.42).toFixed(2)} ${(r * 0.42).toFixed(2)} 0 1 1 -${(r * 0.36).toFixed(2)} -${(r * 0.45).toFixed(2)}"/>`; }).join('');
  }
  out += FIELD_SHRUBS.map(([x, dy, r]) => { const y = fTop(x) + dy; return `<g class="field-shrub"><circle cx="${x}" cy="${(y - r * 0.7).toFixed(2)}" r="${r}"/><circle cx="${(x + r * 0.8).toFixed(1)}" cy="${(y - r * 0.4).toFixed(2)}" r="${(r * 0.7).toFixed(2)}"/></g>`; }).join('');
  return out;
}
const MD = () => { const [, m, d] = shownDate(12).toLocaleDateString('en-CA', { timeZone: TZ }).split('-').map(Number); return m * 100 + d; };
const farmYear = () => shownDate(12).toLocaleDateString('en-CA', { timeZone: TZ }).slice(0, 4);
const jobDone = (job) => store.get(`farm-${job}-${farmYear()}`) === '1';
let farmPreview = null; // backstage: { state, grow, job }
function farmPlan() { // { state, grow, job }: how the field looks now, and the job that's due (or null)
  if (farmPreview) return farmPreview;
  if (forcedSeason) return { winter: { state: 'furrows', job: null }, spring: { state: 'furrows', job: 'sow' }, summer: { state: 'growing', grow: 0.7, job: 'tend' }, autumn: { state: 'stubble', job: 'plough' } }[forcedSeason];
  const md = MD();
  if (md < 325) return { state: 'furrows', job: null };
  if (md <= 420) return jobDone('sow') ? { state: 'sown', job: null } : { state: 'furrows', job: 'sow' };
  if (md < 501) return { state: 'sown', job: null };
  if (md < 720) { const [m, d] = [Math.floor(md / 100), md % 100]; const sunny = 0.85 + 0.3 * ((simulated || weatherNow)?.sunFrac ?? 0.5); /* a sunny week: up to 15% ahead; a grey one: behind */ return { state: 'growing', grow: Math.min(1, ((m - 5) * 30.5 + d) / 80 * sunny), job: 'tend' }; }
  if (md <= 810) return jobDone('harvest') ? { state: 'stubble', job: null } : { state: 'ripe', job: 'harvest' };
  if (md < 915) return { state: 'stubble', job: null };
  if (md <= 1015) return jobDone('plough') ? { state: 'furrows', job: null } : { state: 'stubble', job: 'plough' };
  return { state: 'furrows', job: null };
}
const fieldBase = $('#fieldBase'), fieldAfter = $('#fieldAfter'), revealPath = $('#farmRevealPath');
let fieldKey = '', farmBusy = false; // farmBusy: a job is changing the field right now
function renderField(force) {
  if (farmBusy && !force) return; // not in the middle of a job
  const p = farmPlan(), key = `${p.state}|${(p.grow || 0).toFixed(2)}`;
  if (key === fieldKey && !force) return;
  fieldKey = key; fieldBase.innerHTML = fieldSVG(p.state, p.grow);
}
skyHooks.push(() => renderField()); renderField();
// the part of the field done so far: bands (f0..f1) from x = a to x = b
function farmReveal(bands) { // the part done so far: bands between rows f0 and f1, from x = a to x = b
  revealPath.setAttribute('d', bands.map(([f0, f1, a, b]) => {
    const [l, r] = [Math.min(a, b), Math.max(a, b)], n = Math.max(1, Math.ceil((r - l) / 6)), xs = [...Array(n + 1)].map((_, k) => l + (r - l) * k / n);
    return `M${xs.map((x) => `${x.toFixed(1)} ${(fP(x, f0) - 0.6).toFixed(2)}`).join(' L')} L${xs.reverse().map((x) => `${x.toFixed(1)} ${(fP(x, f1) + 0.6).toFixed(2)}`).join(' L')} Z`;
  }).join(' '));
}
function farmRevealClear() { fieldAfter.innerHTML = ''; revealPath.setAttribute('d', ''); farmBusy = false; }

// the tractor: the penguin sits on its seat; moveTractor keeps it under the penguin
const tractor = $('#tractor'), gulls = $('#gulls'), gullEls = [...gulls.children];
const PARK = [873, 452];
let tractorX = PARK[0], tractorRoll = 0, lastTx = PARK[0], tractorFace = -1;
const tractorShadow = shadowFor(tractor);
let orcaAt = null; // where the orca is while it swims at the surface (the ducks keep away from it: science.js)
function moveTractor(x, y, dir, face = dir) { // x, y: where the penguin sits; face: dir, or on its way there while the tractor turns around (1 … -1)
  const s = perspective(y); // the same size as the penguin driving it
  const gx = x + 3.8 * face * s, gy = y + 4.5 * s; // the tractor's ground point (the seat is 3.8 behind it, 6 up)
  tractorX = gx; tractorFace = face;
  castFigure(tractorShadow, gx, 8.5, 7, face);
  tractorRoll += (gx - lastTx) * dir / s; lastTx = gx;
  tractor.setAttribute('transform', `translate(${gx.toFixed(2)} ${gy.toFixed(2)}) scale(${((Math.abs(face) < 0.08 ? 0.08 * (Math.sign(face) || 1) : face) * s).toFixed(3)} ${s.toFixed(3)})`);
  tractor.querySelector('.tr-rear').setAttribute('transform', `translate(-3.6 -3) rotate(${(tractorRoll / 3 * 57.3).toFixed(0)})`);
  tractor.querySelector('.tr-front').setAttribute('transform', `translate(5 -1.7) rotate(${(tractorRoll / 1.7 * 57.3).toFixed(0)})`);
  tractor.querySelector('.tr-reel-spokes').setAttribute('transform', `rotate(${(-tractorRoll * 40).toFixed(0)} 8.6 -3.4)`);
  if (gulls.classList.contains('on')) { // gulls follow the plough, looking for worms
    const t = performance.now();
    gullEls.forEach((g, i) => g.setAttribute('transform', `translate(${(gx - dir * (9 + i * 4.5)).toFixed(2)} ${(gy - 9 - i * 1.5 - Math.sin(t / 260 + i * 2) * 1.4).toFixed(2)})`));
  }
}
function parkTractor() {
  const s = perspective(PARK[1] - 4.5).toFixed(3); // the size it has with the penguin on it there
  tractor.setAttribute('transform', `translate(${PARK[0]} ${PARK[1]}) scale(-${s} ${s})`);
  tractor.classList.remove('running', 'ploughing', 'reaping');
  gulls.classList.remove('on');
  tractorX = lastTx = PARK[0];
}
// To the farm and back, through the forest: out of the door, past the grill to the forest edge,
// into the trees (out of sight, but still walking, so the phone camera follows), and out of the
// forest again beside the hay barn. Never across the water.
const FARM_GATE = [905, 452.5]; // in front of the barn
// Behind the cottage (no trees there, the clearing) it is out of sight; along the far shore it walks
// just behind the first row of trees (y 446, the trees stand at 449), which are drawn once more in
// front of it (#landscapeFront), so it shows only now and then between the trunks.
// the copy of the trees in front only exists while the penguin walks behind them, so nothing else
// (a leaping orca, say) can ever disappear behind it
const forestWalk = (on) => (k) => { if (k >= 1 || on) setData('forestwalk', on ? 'yes' : 'no'); };
const outLeft = [
  { ms: 1, pose: 'wait', tick: forestWalk(true) },
  ...outDoor,
  { to: [1259.8, 448.6], ms: 2400, pose: 'walk' },  // between the blueberry bushes and the mushrooms
  { to: [1259.8, 446.2], ms: 500, pose: 'walk', tick: (k, pg) => { if (k >= 1) pg.classList.add('inside'); } }, // into the trees behind the cottage
  { to: [1158, 446], ms: 4500, pose: 'walk', fast: true, tick: (k, pg) => { if (k >= 1) pg.classList.remove('inside'); } },
  { to: [1040, 446], ms: 5400, pose: 'walk', fast: true },                                                       // behind the trees
  { to: [940, 445.6], ms: 4600, pose: 'walk', fast: true },
  { to: [918, 447.8], ms: 1000, pose: 'walk', tick: (k) => { if (k > 0.41) forestWalk(false)(1); } },           // out of the forest (in front of the trees from y 446.5)
  { to: FARM_GATE, ms: 1100, pose: 'walk' },
];
const homeLeft = [
  { to: [918, 447.8], ms: 1100, pose: 'walk' },
  { to: [940, 445.6], ms: 1000, pose: 'walk', tick: (k) => { if (k > 0.59) forestWalk(true)(1); } },             // into the forest (behind the trees from y 446.5)
  { to: [1040, 446], ms: 4600, pose: 'walk', fast: true },
  { to: [1158, 446], ms: 5400, pose: 'walk', fast: true, tick: (k, pg) => { if (k >= 1) pg.classList.add('inside'); } },
  { to: [1259.8, 446.2], ms: 4500, pose: 'walk', fast: true, tick: (k, pg) => { if (k >= 1) pg.classList.remove('inside'); } },
  { to: [1259.8, 448.6], ms: 500, pose: 'walk', tick: forestWalk(false) },
  { to: [1220, 450.2], ms: 2400, pose: 'walk' },
  ...homeAgain,
];
// keep the copy of the shoreline trees in front in step with the real ones (seasons, the fractal forest)
const frontTrees = $('#frontTrees'), frontLeafy = $('#frontLeafy');
function buildFrontTrees() {
  const near = (x) => x > 925 && x < 1170; // the trees the forest path passes behind (the one at 921 stands higher up, behind the path)
  frontTrees.replaceChildren(...[...$('#trees').children].filter((el) => { const b = el.getBBox(); return near(b.x + b.width / 2); }).map((el) => el.cloneNode(true)));
  frontTrees.setAttribute('class', $('#trees').getAttribute('class') || '');
  frontLeafy.replaceChildren(...[...$('#leafy').children].filter((el) => near(+(el.getAttribute('cx') ?? (+el.getAttribute('x') + 1.5)))).map((el) => el.cloneNode(true)));
}
new MutationObserver(buildFrontTrees).observe($('#trees'), { childList: true, attributes: true, attributeFilter: ['class'] });
new MutationObserver(buildFrontTrees).observe($('#leafy'), { childList: true });
buildFrontTrees();
/* ---------------- the far shore mirrored in the lake ---------------- */
// The trees that stand by the water are copied into the reflection (kept in step with the seasons and
// the fractal forest, like the copy in front); the cottage and the sauna are mirrored in index.html.
// How clear it is follows the real wind: a mirror up to 4 km/h, fainter and more broken up by streaks
// of water as the wind rises, hardly there from 26 km/h. None on ice, in rain or snow, or in fog.
const reflTrees = $('#reflTrees'), reflLeafy = $('#reflLeafy');
function buildReflection() {
  const byLake = (x) => x > 915;
  reflTrees.replaceChildren(...[...$('#trees').children].filter((el) => { const b = el.getBBox(); return byLake(b.x + b.width / 2); }).map((el) => el.cloneNode(true)));
  reflTrees.setAttribute('class', $('#trees').getAttribute('class') || '');
  reflLeafy.replaceChildren(...[...$('#leafy').children].filter((el) => byLake(+(el.getAttribute('cx') ?? (+el.getAttribute('x') + 1.5)))).map((el) => el.cloneNode(true)));
}
new MutationObserver(buildReflection).observe($('#trees'), { childList: true, attributes: true, attributeFilter: ['class'] });
new MutationObserver(buildReflection).observe($('#leafy'), { childList: true });
buildReflection();
function reflectionState() {
  const wind = (simulated || weatherNow)?.wind ?? 5, still = Math.max(0, Math.min(1, 1 - (wind - 4) / 22));
  const open = !live.frozen && !live.fog && !live.particle;
  setVar('--refl-o', open ? (0.05 + 0.21 * still).toFixed(2) : '0'); // faint even on a still day: a hint of the shore, not a second picture
  setVar('--ripple-o', (1 - still).toFixed(2));
}
skyHooks.push(reflectionState); reflectionState();

const seat = (gx, gy, dir) => { // where the penguin sits for a tractor ground point (both drawn at the size for their depth)
  let y = gy - 4.5;
  for (let i = 0; i < 3; i++) y = gy - 4.5 * perspective(y);
  return [gx - 3.8 * dir * perspective(y), y];
};
const ROW = (f) => [FIELD.x1 + 4, fP(FIELD.x1, f) + 1];
// a tractor job: on, two passes along the field (left along the far half, right along the near half), back
function tractorJob({ mode, next, bales = true, onDone }) {
  const pass = [[0, 0.5, 0.27, -1], [0.5, 1, 0.75, 1]]; // band f0, f1, the row it drives on, direction
  const steps = [
    { to: [880, 452.2], ms: 1800, pose: 'walk' },
    { to: seat(PARK[0], PARK[1], -1), ms: 600, pose: 'hop', tick: (k) => { if (k >= 1) { farmBusy = true; tractor.classList.add('running', mode); fieldAfter.innerHTML = fieldSVG(next, 1, false); farmReveal([]); if (mode === 'ploughing') { renderField(true); fieldBase.innerHTML = fieldSVG('stubble', 1, false); if (currentSeason() === 'autumn') gulls.classList.add('on'); } } } },
    { to: seat(ROW(0.27)[0], ROW(0.27)[1], -1), ms: 1800, pose: 'drive' },
  ];
  let done = [];
  pass.forEach(([f0, f1, row, dir], i) => {
    const from = dir < 0 ? FIELD.x1 + 2 : FIELD.x0 - 2, to = dir < 0 ? FIELD.x0 - 2 : FIELD.x1 + 2;
    if (i > 0) steps.push({ to: seat(from + 8, fP(from, row) + 1, dir), ms: 1400, pose: 'drive' }); // turn into the next row
    for (let k = 1; k <= 8; k++) { // along the curved row, in short legs
      const x = from + (to - from) * k / 8;
      steps.push({ to: seat(x, fP(x, row) + 1, dir), ms: 13000 / 8, pose: 'drive', tick: () => { farmReveal([...done, [f0, f1, from, tractorX]]); } });
    }
    steps.push({ ms: 1, pose: 'drive', tick: () => { done = [...done, [f0, f1, FIELD.x0 - 3, FIELD.x1 + 3]]; farmReveal(done); } });
  });
  steps.push({ to: seat(PARK[0] + 8, PARK[1], 1), ms: 2000, pose: 'drive' });               // back to the barn …
  steps.push({ to: seat(PARK[0], PARK[1], -1), ms: 900, pose: 'drive', tick: (k) => { if (k >= 1) { tractor.classList.remove('running', 'ploughing', 'reaping'); gulls.classList.remove('on'); onDone(); } } }); // … and turn to park, facing the field
  steps.push({ to: [880, 452.2], ms: 600, pose: 'hop' });
  steps.push({ to: FARM_GATE, ms: 2400, pose: 'walk' });
  return steps;
}
const finishJob = (job) => { store.set(`farm-${job}-${farmYear()}`, '1'); farmPreview = farmPreview && { ...farmPreview, state: { plough: 'furrows', harvest: 'stubble', sow: 'sown' }[job] || farmPreview.state, job: null }; farmRevealClear(); renderField(true); earnBadge('farmer'); };
const farmPlough = () => penguinRoute([...outLeft, ...tractorJob({ mode: 'ploughing', next: 'furrows', onDone: () => finishJob('plough') }), ...homeLeft]);
const farmHarvest = () => penguinRoute([...outLeft, ...tractorJob({ mode: 'reaping', next: 'stubble', onDone: () => finishJob('harvest') }), ...homeLeft]);
// sowing by hand: along the middle of the field with a seed bag, the sown strip growing behind
const farmSow = () => penguinRoute([
  ...outLeft,
  { to: [FIELD.x1 + 3, fP(FIELD.x1, 0.5)], ms: 3200, pose: 'walk', tick: (k, pg) => { if (k >= 1) { farmBusy = true; pg.classList.add('sowing'); fieldAfter.innerHTML = fieldSVG('sown'); farmReveal([]); } } },
  ...[...Array(8)].map((_, k) => { const x = FIELD.x1 + 3 - (FIELD.x1 - FIELD.x0 + 1) * (k + 1) / 8; return { to: [x, fP(x, 0.5)], ms: 2000, pose: 'walk', tick: () => farmReveal([[0, 1, FIELD.x1 + 3, pgX]]) }; }),
  { ms: 1, pose: 'wait', tick: (k, pg) => { pg.classList.remove('sowing'); finishJob('sow'); } },
  ...[...Array(5)].map((_, k) => { const x = FIELD.x0 + 2 + (FIELD.x1 + 1 - FIELD.x0) * (k + 1) / 5; return { to: [x, fP(x, 0.97) + 1], ms: 2200, pose: 'walk', fast: true }; }),
  { to: FARM_GATE, ms: 4000, pose: 'walk' },
  ...homeLeft,
]);
// summer: watering along the rows, two stops
const farmTend = () => penguinRoute([
  ...outLeft,
  { to: [FIELD.x1 + 3, fP(FIELD.x1, 0.5)], ms: 3200, pose: 'walk', tick: (k, pg) => { if (k >= 1) pg.classList.add('watering'); } },
  { to: [822, fP(822, 0.5)], ms: 2400, pose: 'walk' },
  { to: [790, fP(790, 0.5)], ms: 2400, pose: 'walk' },
  { ms: 3000, pose: 'wait', tick: (k, pg) => pg.classList.toggle('pouring', k < 1) },
  { to: [750, fP(750, 0.5)], ms: 2600, pose: 'walk' },
  { to: [710, fP(710, 0.5)], ms: 2600, pose: 'walk' },
  { ms: 3000, pose: 'wait', tick: (k, pg) => { pg.classList.toggle('pouring', k < 1); if (k >= 1) earnBadge('farmer'); } },
  { to: [740, fP(740, 0.97) + 1], ms: 1600, pose: 'walk', tick: (k, pg) => pg.classList.remove('watering') },
  { to: [800, fP(800, 0.97) + 1], ms: 2600, pose: 'walk', fast: true },
  { to: [FIELD.x1 + 3, fP(FIELD.x1, 0.9) + 1], ms: 2600, pose: 'walk', fast: true },
  { to: FARM_GATE, ms: 4000, pose: 'walk' },
  ...homeLeft,
]);
// out of season: just a walk round the field, to see how it's doing
const farmLook = () => penguinRoute([
  ...outLeft,
  { to: [FIELD.x1 + 3, fP(FIELD.x1, 0.5)], ms: 3200, pose: 'walk' },
  { ms: 2000, pose: 'wait' },
  { to: [FIELD.x1 + 3.1, fP(FIELD.x1, 0.5)], ms: 200, pose: 'walk' },
  { to: FARM_GATE, ms: 3200, pose: 'walk' },
  ...homeLeft,
]);
const FARM_JOBS = { plough: farmPlough, harvest: farmHarvest, sow: farmSow, tend: farmTend };
// the job is chosen when the outing starts (a tap may wait its turn), so a job is never done twice
const farmRun = () => { const job = farmPlan().job; return (job ? FARM_JOBS[job] : farmLook)(); };
$('#fieldHit').setAttribute('d', fieldOutline()); // tap anywhere on the field
onTap($('#fieldHit'), () => errand('farm', farmRun));
every(150, 360, () => { const { job } = farmPlan(); if (job && lastSky.d < 0.45 && !live.particle && Math.random() < (job === 'tend' ? 0.25 : 0.5)) goOut('farmRun', farmRun); });
parkTractor();

/* ---------------- a picnic ---------------- */
// Warm (18 °C or more), dry weekend days, late morning to afternoon, spring and summer: a blanket
// and a basket by the lake, and the penguin goes for a picnic with a sandwich. Tap the blanket.
const picnicSpot = $('#picnic');
let picnicPreview = false;
function picnicDay() {
  if (picnicPreview) return true;
  const w = simulated || weatherNow, h = lastSky.h ?? 12;
  const day = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, weekday: 'short' }).format(new Date());
  return ['Sat', 'Sun'].includes(day) && h >= 11 && h <= 17 && (w?.temp ?? 0) >= 18 && !live.particle && ['spring', 'summer'].includes(currentSeason());
}
const picnicState = () => setData('picnic', picnicDay() ? 'yes' : 'no');
skyHooks.push(picnicState); picnicState();
const penguinPicnic = () => penguinRoute([
  ...outLeft,
  { to: [916, 471], ms: 2400, pose: 'walk' },                // across the end of the road
  { to: [880, 489], ms: 2800, pose: 'walk' },                // round the basket (on the right of the blanket) …
  { to: [884.5, 493.4], ms: 800, pose: 'walk', tick: (k, pg) => { if (k >= 1) pg.classList.add('picnic'); } }, // … onto the blanket
  { ms: 22000, pose: 'sit', tick: (k, pg) => pg.classList.toggle('bite', Math.sin(k * 22000 / 900) > 0.6) }, // a bite now and then
  { ms: 1, pose: 'wait', tick: (k, pg) => pg.classList.remove('picnic', 'bite') },
  { to: [880, 489], ms: 800, pose: 'walk' },
  { to: [916, 471], ms: 2800, pose: 'walk' },
  { to: FARM_GATE, ms: 2400, pose: 'walk' },
  ...homeLeft,
]);
onTap(picnicSpot.querySelector('.hit'), () => errand('picnic', penguinPicnic, picnicDay));
every(180, 420, () => { if (picnicDay() && Math.random() < 0.5) goOut('penguinPicnic', penguinPicnic); });

// this file ran to its end (the build checks this in a real browser)
document.documentElement.dataset.boot += ' farm';
