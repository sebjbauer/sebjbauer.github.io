/* =====================================================================
   BADGES: trail badges and the microscope sky (SMLM), and three small
   tools every file after this one uses: heroVisible, every, travel.

   One of eight files that were one (gadgets.js), loaded in this order:
   badges.js, penguin.js, farm.js, outings.js,
   passersby.js, maps.js, valley.js, schedule.js.
   The order matters: each file builds on the ones before it, and all of them on
   script.js and extras.js.
   ===================================================================== */

const heroVisible = () => !$('.hero').classList.contains('off') && !document.hidden;
const every = (minS, maxS, fn) => { const tick = () => setTimeout(() => { fn(); tick(); }, (minS + Math.random() * (maxS - minS)) * 1000); tick(); };

/* ---------------- shared: shadows under moving figures ---------------- */
// Whatever walks, rides or grazes casts a shadow like the cottage does: away from the sun as it is drawn, long
// when the sun is low. science.js works out the sun once a minute (sunShade); each figure asks for its shadow
// when it is drawn. The shadow is the first child of the figure's own group, so it moves along for free.
const SVGNS = 'http://www.w3.org/2000/svg';
let sunShade = null; // { sunX, k }: where the sun is drawn (landscape x), ground length per unit of height. null: no sun
function shadowFor(el) {
  const e = document.createElementNS(SVGNS, 'ellipse');
  e.setAttribute('class', 'fig-shadow'); e.setAttribute('rx', 1); e.setAttribute('ry', 1); e.setAttribute('visibility', 'hidden');
  el.prepend(e);
  return e;
}
// x: where the figure stands (landscape x; null: no shadow now); h, w: its height and half its width in its
// own units; face: -1 while its group is drawn mirrored (the shadow must not flip with it)
function castFigure(sh, x, h, w, face = 1) {
  if (!sunShade || x === null) { if (sh.__key !== 0) { sh.__key = 0; sh.setAttribute('visibility', 'hidden'); } return; }
  const s = Math.max(-1, Math.min(1, (x - sunShade.sunX) / 500)), k = Math.min(1.8, sunShade.k);
  const key = Math.round(s * 30) * 1000 + Math.round(k * 20) * 4 + (face < 0 ? 1 : 2);
  if (sh.__key === key) return;
  if (!sh.__key) sh.setAttribute('visibility', 'visible');
  sh.__key = key;
  const vx = s * k * h * (face < 0 ? -1 : 1), vy = (1 - Math.abs(s)) * k * 0.3 * h, len = Math.hypot(vx, vy);
  sh.setAttribute('transform', `translate(${(vx / 2).toFixed(2)} ${(vy / 2).toFixed(2)}) rotate(${(Math.atan2(vy, vx) * 180 / Math.PI).toFixed(1)}) scale(${(len / 2 + w * 0.6).toFixed(2)} ${Math.max(0.6, w * 0.38).toFixed(2)})`);
}

/* ---------------- shared: rings on the water ---------------- */
// Small rings that spread and fade: where rain hits the lake, and as a wake behind whatever swims or paddles.
// (The big interfering waves you get from tapping the lake are science.js; these are plain and cheap.)
// Each ring is one ellipse from a small pool; giving it the other of two identical animations starts it again.
const lakeRings = (() => {
  const lake = $('.l-lake'), g = document.createElementNS(SVGNS, 'g');
  g.setAttribute('class', 'lake-rings');
  $('#landscapeFx').prepend(g); // under everything else that moves
  const pool = Array.from({ length: 26 }, () => { const e = document.createElementNS(SVGNS, 'ellipse'); e.setAttribute('rx', 1); e.setAttribute('ry', 0.3); g.appendChild(e); return e; });
  const pt = $('#landscape').createSVGPoint();
  let next = 0;
  const onWater = (x, y) => { try { pt.x = x; pt.y = y; return lake.isPointInFill(pt); } catch { return true; } };
  function ring(x, y, size = 4, ms = 1500, strength = 0.5) {
    if (reduceMotion || live.frozen || document.hidden || !heroVisible() || !onWater(x, y)) return;
    const e = pool[next++ % pool.length];
    e.setAttribute('cx', x.toFixed(1)); e.setAttribute('cy', y.toFixed(1));
    e.setAttribute('style', `--rs:${size.toFixed(1)};--ro:${strength};animation-duration:${ms}ms`);
    e.setAttribute('class', e.getAttribute('class') === 'ra' ? 'rb' : 'ra');
  }
  // rain on the lake: a few rings every moment, anywhere on the open water
  setInterval(() => {
    if (live.particle !== 'rain') return;
    for (let i = 0; i < 2; i++) ring(974 + Math.random() * 292, 459 + Math.random() * 24, 1.4 + Math.random() * 1.6, 850, 0.6);
  }, 150);
  return { ring };
})();
// a wake: a new ring each time the swimmer (named by key) has moved on a little
const wakeAt = {};
function wakeRing(key, x, y, size = 3.5) {
  const w = wakeAt[key];
  if (w && Math.hypot(x - w[0], (y - w[1]) * 3) < 5) return;
  wakeAt[key] = [x, y];
  lakeRings.ring(x, y, size, 1900, 0.42);
}

/* ---------------- trail badges ---------------- */
const BADGES = [
  ['terminal', 'Explorer', 'opened the GPS terminal', 'there is more to this page than meets the eye'],
  ['star', 'Wish maker', 'caught a shooting star', 'look up on a clear night'],
  ['riddle', 'Norrsken', 'solved the riddle', 'type riddle'],
  ['smlm', 'Super-resolved', 'imaged the stars with a microscope', 'a command for clear nights'],
  ['cottage', 'Stoker', 'lit the stove in the cottage', 'the red cottage by the lake'],
  ['penguin', 'Penguin friend', 'met the penguin who lives in the cottage', 'knock on the cottage door, again and again'],
  ['deer', 'Quiet steps', 'startled the deer', 'dusk and dawn, at the forest edge'],
  ['cyclist', 'Aero tuck', 'made the cyclist tuck', 'someone rides through the valley'],
  ['skater', 'Thin ice', 'watched the skater spin', 'when the lake freezes'],
  ['iss', 'Space station', `spotted the ISS over ${SITE.places[SITE.workBase].city}`, 'a steady light that moves fast on clear nights'],
  ['plane', 'Wanderlust', 'caught the plane to a new country', 'something flies over now and then'],
  ['triathlon', 'Swim, bike, run', 'cheered on the triathlete', 'summer days by the lake'],
  ['xc', 'Diagonal stride', 'waved at the cross-country skier', 'long skis in winter, tiny wheels the rest of the year'],
  ['bbq', 'Grill master', 'caught the penguin at the barbecue', 'the penguin has a hobby too'],
  ['ripple', 'Interference', 'made two ripples meet on the lake', 'tap the water, then tap it again'],
  ['life', 'Conway', 'brought the stars to life', 'a game with no players, on a clear night'],
  ['descend', 'Momentum', 'helped the hiker find the lowest point', 'the hiker knows some optimisation'],
  ['fractal', 'Self-similar', 'saw the forest grow as fractals', 'trees made of smaller trees'],
  ['moose', 'Älgvarning', 'met the moose on the road', 'a rare visitor on the Swedish side'],
  ['snowman', 'Snow day', "knocked the snowman's hat off", 'cold winter days by the lake'],
  ['camp', 'Allemansrätten', 'poked the campfire', 'summer evenings in the Swedish forest'],
  ['ufo', 'Close encounter', 'clicked the UFO', 'keep an eye on the cows after dark'],
  ['peek', 'Peekaboo', 'caught the penguin under the footer', 'go all the way down'],
  ['owl', 'Night owl', 'startled the owl', 'two eyes in the forest, after dark'],
  ['glow', 'Sea sparkle', 'made the lake glow', 'touch the water on a dark night'],
  ['moo', 'Cowbell', 'got the cows\' attention', 'say hello to the herd'],
  ['hockey', 'Face-off', 'joined the hockey game', 'someone plays on the frozen lake'],
  ['sauna', 'Löyly', 'threw water on the sauna stones', 'the sauna by the jetty, when it\'s warm inside'],
  ['catch', 'Night catch', 'helped the angler land a fish', 'a lantern on the lake at night'],
  ['flow', 'Optimal transport', 'flowed noise into a name', 'from a Gaussian to two letters, the cheapest way'],
  ['balloon', 'Up and away', 'fired the burner of the hot-air balloon', 'calm mornings and evenings, high above the valley'],
  ['cake', 'Birthday wishes', 'blew out the candles', 'one day in November, on the veranda'],
  ['equation', 'Chalk talk', 'asked for the equation of the day', 'a new one every day, in LaTeX'],
  ['psf', 'Airy disk', 'drew a point spread function', 'a command for microscopists'],
  ['errands', 'Errand runner', 'sent the penguin on five different jobs', 'tap things around the cottage'],
  ['beaver', 'Busy beaver', 'sent the beaver for a swim', 'its home is on the far shore'],
  ['orca', 'Orca!', 'made the orca leap', 'watch the lake for a fin'],
  ['farmer', 'Farmer', 'helped on the farm', 'there is a field in the meadow'],
  ['time', 'Time traveller', 'watched a whole day go by', 'a command that speeds things up'],
];
let earned = (() => { try { return JSON.parse(store.get('badges') || '[]'); } catch { return []; } })();
function earnBadge(id) {
  if (earned.includes(id)) return;
  earned.push(id);
  store.set('badges', JSON.stringify(earned));
}
COMMANDS.badges = () => `Trail badges: ${earned.length} of ${BADGES.length}\n` + BADGES.map(([id, name, done, hint]) =>
  earned.includes(id) ? `  <span class="ok">✓</span> ${name.padEnd(15)} ${done}` : `  ·  ${'???'.padEnd(15)} <span class="cmd">hint: ${hint}</span>`).join('\n');

// badges for things that live in the other scripts
new MutationObserver(() => { if (!gps.hidden) earnBadge('terminal'); }).observe(gps, { attributes: true, attributeFilter: ['hidden'] });
$('.hero').addEventListener('click', (e) => { if (e.target.closest('.shooting-star')) earnBadge('star'); });
$('#deer').addEventListener('click', () => earnBadge('deer'));
const originalNorthernLights = northernLights;
northernLights = function () { earnBadge('riddle'); setTimeout(() => selfieOuting(true), 2500); return originalNorthernLights(); };

/* ---------------- the microscope sky (SMLM) ---------------- */
// In single-molecule localization microscopy, molecules blink one at a time; each blink is
// localized, and the image builds up dot by dot. Here the stars do the same, and form initials.
let smlmRunning = false;
function smlmShow() {
  smlmRunning = true;
  const hero = $('.hero'), cv = $('#smlm'), ctx = cv.getContext('2d');
  const r = Math.min(devicePixelRatio || 1, 1.5), W = cv.clientWidth, H = cv.clientHeight;
  cv.width = Math.round(W * r); cv.height = Math.round(H * r); ctx.setTransform(r, 0, 0, r, 0, 0);
  // open sky to the right of the text (desktop), or between the text and the mountains (phone)
  const narrow = innerWidth < 760, size = narrow ? 110 : Math.min(170, W * 0.14);
  const cx = narrow ? W * 0.5 : W * 0.78, cy = narrow ? H * 0.55 : H * 0.42;

  // sample the shape of the initials
  const off = document.createElement('canvas'); off.width = size * 2; off.height = size;
  const o = off.getContext('2d');
  o.font = `600 ${Math.round(size * 0.9)}px ${getComputedStyle(document.body).fontFamily}`;
  o.textAlign = 'center'; o.textBaseline = 'middle'; o.fillText('SB', size, size * 0.55);
  const px = o.getImageData(0, 0, off.width, off.height).data;
  // the sample: molecules sit in small nanoclusters along the letters, as many membrane proteins do
  const k = size / 170, gap = 10 * k, mols = [];
  for (let y = gap / 2; y < off.height; y += gap) {
    for (let x = gap / 2; x < off.width; x += gap) {
      const jx = x + (Math.random() - 0.5) * 3 * k, jy = y + (Math.random() - 0.5) * 3 * k;
      if (px[(Math.round(jy) * off.width + Math.round(jx)) * 4 + 3] <= 128) continue;
      for (let m = 3 + Math.floor(Math.random() * 4); m > 0; m--) {
        const r = 1.8 * k * Math.sqrt(Math.random()), a = Math.random() * 6.283;
        mols.push([cx - size + jx + r * Math.cos(a), cy - size / 2 + jy + r * Math.sin(a)]);
      }
    }
  }
  const locs = []; // every localization, for the cluster analysis at the end
  const sigma = 0.75 * k;

  // localizations accumulate on a second canvas
  const acc = document.createElement('canvas'); acc.width = cv.width; acc.height = cv.height;
  const a = acc.getContext('2d'); a.setTransform(r, 0, 0, r, 0, 0); a.fillStyle = 'rgba(159, 242, 200, 0.5)';
  const gauss = () => Math.sqrt(-2 * Math.log(Math.random() || 1e-9)) * Math.cos(2 * Math.PI * Math.random());
  const ACQUIRE = 9000, HOLD = 5500, FADE = 2500, blinks = [];
  let t0 = 0, last = 0, clustered = null;
  hero.classList.add('smlm-on');

  function frame(t) {
    if (!t0) t0 = last = t;
    const el = t - t0, dt = Math.min(0.05, (t - last) / 1000); last = t;
    if (el < ACQUIRE) for (let n = Math.round(dt * 380); n > 0; n--) blinks.push({ p: mols[Math.floor(Math.random() * mols.length)], life: 0.05 + Math.random() * 0.1 });
    // once the acquisition is done, a cluster analysis (DBSCAN) colours each nanocluster
    if (el >= ACQUIRE && !clustered) clustered = clusterImage(locs, 2.3 * k, 7, cv.width, cv.height, r);
    ctx.clearRect(0, 0, W, H);
    const fade = el > ACQUIRE + HOLD ? Math.max(0, 1 - (el - ACQUIRE - HOLD) / FADE) : 1;
    const mixIn = clustered ? Math.min(1, (el - ACQUIRE) / 900) : 0;
    ctx.globalAlpha = fade * (1 - mixIn);
    ctx.drawImage(acc, 0, 0, W, H);
    if (clustered) { ctx.globalAlpha = fade * mixIn; ctx.drawImage(clustered, 0, 0, W, H); }
    ctx.globalAlpha = 1;
    // blinking molecules: a soft glow and a bright core; every frame adds a localization
    const glow = new Path2D(), core = new Path2D();
    for (let i = blinks.length - 1; i >= 0; i--) {
      const b = blinks[i], [x, y] = b.p;
      glow.moveTo(x + 3.4, y); glow.arc(x, y, 3.4, 0, 6.29);
      core.moveTo(x + 1.2, y); core.arc(x, y, 1.2, 0, 6.29);
      if (el < ACQUIRE) {
        const lx = x + gauss() * sigma, ly = y + gauss() * sigma;
        a.fillRect(lx, ly, 1.1, 1.1); locs.push(lx, ly);
      }
      if ((b.life -= dt) <= 0) blinks.splice(i, 1);
    }
    ctx.fillStyle = 'rgba(200, 255, 225, 0.22)'; ctx.fill(glow);
    ctx.fillStyle = 'rgba(245, 255, 250, 0.95)'; ctx.fill(core);
    if (el < ACQUIRE + HOLD + FADE) requestAnimationFrame(frame);
    else { ctx.clearRect(0, 0, W, H); hero.classList.remove('smlm-on'); smlmRunning = false; }
  }
  requestAnimationFrame(frame);
}

// DBSCAN (Ester et al. 1996), the standard cluster analysis for SMLM data: a point with at least
// minPts neighbours within eps starts a cluster, which grows through its neighbours' neighbours.
// Points that belong to no cluster are noise. xy = [x0, y0, x1, y1, …]. Returns a label per point (-1 = noise).
function dbscan(xy, eps, minPts) {
  const n = xy.length / 2, label = new Int32Array(n).fill(-2), grid = new Map(), e2 = eps * eps;
  const key = (gx, gy) => gx * 100003 + gy;
  for (let i = 0; i < n; i++) {
    const kk = key(Math.floor(xy[2 * i] / eps), Math.floor(xy[2 * i + 1] / eps));
    if (!grid.has(kk)) grid.set(kk, []);
    grid.get(kk).push(i);
  }
  const near = (i) => {
    const x = xy[2 * i], y = xy[2 * i + 1], gx = Math.floor(x / eps), gy = Math.floor(y / eps), out = [];
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
      for (const j of grid.get(key(gx + dx, gy + dy)) || []) {
        const ddx = xy[2 * j] - x, ddy = xy[2 * j + 1] - y;
        if (ddx * ddx + ddy * ddy <= e2) out.push(j);
      }
    }
    return out;
  };
  let c = 0;
  for (let i = 0; i < n; i++) {
    if (label[i] !== -2) continue;
    const nb = near(i);
    if (nb.length < minPts) { label[i] = -1; continue; }
    label[i] = c;
    const queue = nb;
    for (let q = 0; q < queue.length; q++) {
      const j = queue[q];
      if (label[j] === -1) label[j] = c;   // noise at the edge of a cluster joins it
      if (label[j] !== -2) continue;
      label[j] = c;
      const nb2 = near(j);
      if (nb2.length >= minPts) for (const m of nb2) if (label[m] < 0) queue.push(m);
    }
    c++;
  }
  return label;
}

// the localizations again, each cluster in its own colour (hues spaced by the golden angle), noise in grey
function clusterImage(xy, eps, minPts, w, h, r) {
  const label = dbscan(xy, eps, minPts), img = document.createElement('canvas');
  img.width = w; img.height = h;
  const g = img.getContext('2d');
  g.setTransform(r, 0, 0, r, 0, 0);
  const byColour = new Map();
  for (let i = 0; i < label.length; i++) {
    const colour = label[i] < 0 ? 'rgba(150, 160, 170, .35)' : `hsla(${(label[i] * 137.5) % 360}, 85%, 68%, .85)`;
    if (!byColour.has(colour)) byColour.set(colour, new Path2D());
    byColour.get(colour).rect(xy[2 * i], xy[2 * i + 1], 1.2, 1.2);
  }
  for (const [colour, path] of byColour) { g.fillStyle = colour; g.fill(path); }
  return img;
}

COMMANDS.smlm = () => {
  if (smlmRunning) return 'The microscope is already running. Look up.';
  if (lastSky.d < 0.75) return 'The stars are only out at night. Come back after sunset.';
  if (live.overcast > 0.6) return 'Too cloudy tonight: no stars to image.';
  if (reduceMotion) return 'This one needs animations, which are turned off on your device.';
  closeGps();
  scrollTo({ top: 0, behavior: 'smooth' });
  setTimeout(smlmShow, 600);
  earnBadge('smlm');
  return 'Pointing the microscope at the sky…';
};

/* ---------------- moving figures ---------------- */
// Move an SVG group along a path in the fx layer. Returns a promise when it arrives.
function travel(el, path, ms, { from = 0, to = 1, onStep } = {}) {
  return new Promise((done) => {
    const len = path.getTotalLength();
    let t0 = 0;
    const step = (t) => {
      if (!t0) t0 = t;
      const k = Math.min(1, (t - t0) / ms), at = len * (from + (to - from) * k);
      const p = pointAt(path, at), q = pointAt(path, Math.min(len, at + 1));
      onStep ? onStep(p, q, t) : el.setAttribute('transform', `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})`);
      if (k < 1) requestAnimationFrame(step); else done();
    };
    requestAnimationFrame(step);
  });
}

// this file ran to its end (the build checks this in a real browser)
document.documentElement.dataset.boot += ' badges';
