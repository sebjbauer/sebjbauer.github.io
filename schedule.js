/* =====================================================================
   SCHEDULE: when everything in the landscape happens by itself, and the
   previews (address ending in ?ride, ?moose, …). Loaded last of the eight.

   One of eight files that were one (gadgets.js), loaded in this order:
   badges.js, penguin.js, farm.js, outings.js,
   passersby.js, maps.js, valley.js, schedule.js.
   The order matters: each file builds on the ones before it, and all of them on
   script.js and extras.js.
   ===================================================================== */

/* ---------------- schedule ---------------- */
setTimeout(() => ride(), 6000);
every(35, 90, () => ride());
setTimeout(() => triathlon(), 20000);
every(180, 360, () => triathlon());
every(60, 140, () => xcSki());
setTimeout(() => flyPlane(), 12000);
every(70, 160, () => flyPlane());
every(200, 480, () => flyBalloon());
every(100, 240, () => { if (currentSeason() === 'autumn' && lastSky.d < 0.45 && !live.particle && Math.random() < 0.4) penguinSolo(penguinChanterelles); });
every(100, 240, () => { if (berryTime() && lastSky.d < 0.45 && !live.particle && Math.random() < 0.4) penguinSolo(penguinBlueberries); });
every(120, 300, () => { if (currentSeason() === 'autumn' && lastSky.d < 0.45 && !live.particle && Math.random() < 0.35) penguinSolo(penguinChop); });
every(45, 120, () => { if (penguinDay() && lastSky.d < 0.5 && !live.particle && Math.random() < 0.6) penguinSolo(penguinGreet); });
every(150, 320, () => { if (snowGround() && lastSky.d < 0.45 && live.particle !== 'rain' && Math.random() < 0.3) penguinSolo(penguinStroll); });
every(60, 150, () => { if (snowyPath() && lastSky.d < 0.45 && localHour() < 15) penguinSolo(penguinShovel); });
every(120, 300, () => { if (currentSeason() === 'autumn' && lastSky.d < 0.45 && !live.particle && Math.random() < 0.35) penguinSolo(penguinRake); });
every(90, 200, () => { if (thirsty() && lastSky.d < 0.45 && !live.particle && Math.random() < 0.5) penguinSolo(penguinWater); });
every(120, 260, () => { if (summerEvening() && Math.random() < 0.4) penguinSolo(penguinRead); });
every(150, 320, () => { if (currentSeason() === 'summer' && lastSky.d < 0.4 && !live.particle && !live.frozen && calm() && !tri && Math.random() < 0.25) penguinSolo(penguinKayak); });
setTimeout(ski, 4000);
every(20, 50, ski);
setTimeout(birds, 8000);
every(45, 110, birds);
every(90, 240, () => mooseCrossing());
every(240, 600, () => ufoVisit());
every(80, 200, () => cowOnRoad());
every(90, 220, () => { if (live.frozen && lastSky.d > 0.45 && Math.random() < 0.5) penguinSolo(penguinSauna); });
every(120, 300, () => { if (lastSky.d > 0.8 && live.overcast < 0.5 && !live.particle && Math.random() < 0.45) penguinSolo(penguinStargaze); });
every(60, 150, () => { if (rainy() && !live.frozen && lastSky.d < 0.6 && ((simulated || weatherNow)?.temp ?? 10) >= 10 && Math.random() < 0.5) penguinSolo(penguinRainDance); });
every(100, 260, () => { if (Math.random() < 0.5 && !live.frozen) selfieOuting(); });
every(120, 300, () => iceHockey());
setTimeout(checkIss, 3000);
every(45, 100, () => { if (live.frozen && !penguinOut && heroVisible() && !reduceMotion) penguinOuting(['slide', 'fish', 'angel'][Math.floor(Math.random() * 3)]); });
every(60, 130, () => { if (hotDay() && !penguinOut && !tri && heroVisible() && !reduceMotion) penguinOuting('swim'); }); // not while the triathlete uses the jetty

// preview helpers for FEATURES.md: ?ride, ?penguin, ?smlm
if (params.has('ride')) setTimeout(() => ride({ force: true }), 800);
if (params.has('triathlon')) setTimeout(() => triathlon(true), 800);
if (params.has('xc')) setTimeout(() => xcSki(true), 800);
if (params.has('plane')) setTimeout(() => flyPlane(true), 800);
if (params.has('bbq')) setTimeout(() => penguinSolo(penguinGrill, true), 800);
if (params.has('penguin')) setTimeout(() => penguinSolo(live.frozen ? penguinSlide : penguinWalk, true), 800);
if (params.has('fishing')) setTimeout(() => penguinSolo(penguinFish, true), 800);
if (params.has('swim')) setTimeout(() => penguinSolo(penguinSwim, true), 800);
if (params.has('smlm')) setTimeout(() => (lastSky.d >= 0.75 ? smlmShow() : toast('The microscope only works at night.')), 900);
if (params.has('timelapse')) setTimeout(() => timelapse(params.get('timelapse') === 'year' ? 'year' : ''), 900);
// a pretend ISS pass from west-south-west to east over 40 seconds (preview and backstage)
function issDemo() {
  clearTimeout(issTimer);
  issDot.classList.add('show', 'demo');
  let k = 0; placeIss(240, 12);
  const demo = setInterval(() => { k += 1; placeIss(240 - k * 12, 12 + Math.sin((k / 12) * Math.PI) * 45); if (k >= 12) { clearInterval(demo); setTimeout(() => { issDot.classList.remove('show', 'demo'); checkIss(); }, 4000); } }, 3300);
}
if (params.has('iss')) issDemo();
if (params.has('birds')) setTimeout(() => birds(true), 800);
if (params.has('moose')) setTimeout(() => mooseCrossing(true), 800);
if (params.has('ufo')) setTimeout(() => ufoVisit(true), 1500);
if (params.has('cowroad')) setTimeout(() => cowOnRoad(true), 1500);
if (params.has('stargaze')) setTimeout(() => penguinSolo(penguinStargaze, true), 1200);
if (params.has('raindance')) setTimeout(() => penguinSolo(penguinRainDance, true), 1200);
if (params.has('angel')) setTimeout(() => penguinSolo(penguinAngel, true), 1200);
if (params.has('sauna')) setTimeout(() => penguinSolo(penguinSauna, true), 1200);
if (params.has('kayak')) setTimeout(() => penguinSolo(penguinKayak, true), 1200);
if (params.has('blueberries')) { berryPreview = true; paintSky(); setTimeout(() => penguinSolo(penguinBlueberries, true), 1200); }
if (params.has('chop')) setTimeout(() => penguinSolo(penguinChop, true), 1200);
if (params.has('pie')) bakePie(800);
if (params.has('penguinday')) setTimeout(() => penguinSolo(penguinGreet, true), 1500);
if (params.has('tracks')) { trackPreview = true; drawTracks(); }
if (params.has('chanterelles')) setTimeout(() => penguinSolo(penguinChanterelles, true), 1200);
if (params.has('balloon')) setTimeout(() => flyBalloon(true), 1000);
if (params.has('shovel')) { pathSnowPreview = true; setData('pathsnow', 'yes'); setTimeout(() => penguinSolo(penguinShovel, true), 1500); }
if (params.has('rake')) setTimeout(() => penguinSolo(penguinRake, true), 1200);
if (params.has('water')) { thirstyPreview = true; boxFlowers.forEach((g) => g.classList.add('thirsty')); setTimeout(() => penguinSolo(penguinWater, true), 2500); }
if (params.has('read')) setTimeout(() => penguinSolo(penguinRead, true), 1200);
if (params.has('selfie')) setTimeout(() => selfieOuting(true), 1200);
if (params.has('hockey')) setTimeout(() => iceHockey(true), 1200);
// previews and backstage: the penguin builds one now, or a finished snowman melts
function snowmanDemo(melted = false) {
  if (!melted) { snowBuilt = 0; snowPreview = null; snowmanStage(); return penguinSolo(penguinSnowman, true); }
  snowPreview = { stage: 5, melting: false }; paintSky();
  setTimeout(() => { snowPreview = { stage: 5, melting: true }; paintSky(); }, 1500);
  setTimeout(() => { snowPreview = null; paintSky(); }, 12000);
}
if (params.has('snowman')) setTimeout(() => snowmanDemo(params.get('snowman') === 'melt'), 1200);

/* ---------------- the landscape with a keyboard ---------------- */
// Everything you can tap in the landscape can also be reached without a mouse. The drawing itself stays hidden
// from screen readers (it is decoration); instead, one group of real buttons lies over it, one for each thing.
// Tab reaches the group once (it starts at the cottage), the arrow keys move from thing to thing, Enter or
// Space does what a tap does. A button sits exactly over its thing while it has the focus, so the focus ring
// shows where you are. Only things that are there right now (season, weather, time of day) take part.
// Passers-by that are gone in seconds (cyclist, plane, moose) are left out.
const KEY_SPOTS = [
  ['#stugaHit', 'The red cottage'], ['.sauna-hit', 'The sauna'], ['#woodHit', 'The woodpile'], ['#blockHit', 'The chopping block'],
  ['#winboxHit', 'The window box'], ['#pie .hit', 'The pie on the window sill'], ['#cake .hit', 'The birthday cake'], ['#grillHit', 'The grill'],
  ['#pathSnowHit', 'The snow on the path'], ['#jettyHit', 'The jetty'], ['#kayakMoored .hit', 'The kayak'], ['#rowboat .hit', 'The rowboat'],
  ['#orca .hit', 'The orca'], ['#skater', 'The ice skater'], ['#beaverLodge .hit', 'The beaver lodge'], ['#picnic .hit', 'The picnic'],
  ['#fieldHit', 'The field'], ['#cows .cow:nth-child(1) .hit', 'A cow'], ['#cows .cow:nth-child(2) .hit', 'Another cow'], ['#cows .cow:nth-child(3) .hit', 'A third cow'],
  ['#ufo .hit', 'The UFO'], ['#deer', 'The deer'], ['#camp .fire .hit', 'The campfire'], ['#owl .hit', 'The owl'], ['#snowman', 'The snowman'],
  ['#blueberries .hit', 'The blueberry bushes'], ['#chanterelles .hit', 'The chanterelles'], ['#leavesHit', 'The fallen leaves'],
];
const landKeys = document.createElement('div');
landKeys.className = 'land-keys';
landKeys.setAttribute('role', 'toolbar');
landKeys.setAttribute('aria-label', 'The landscape: things to discover. Arrow keys move between them.');
const keySpots = KEY_SPOTS.map(([sel, label]) => {
  const el = $(sel);
  if (!el) return null;
  const btn = document.createElement('button');
  btn.type = 'button'; btn.tabIndex = -1; btn.setAttribute('aria-label', label);
  btn.addEventListener('click', () => el.dispatchEvent(new MouseEvent('click', { bubbles: true })));
  landKeys.append(btn);
  return { el, btn };
}).filter(Boolean);
// is the thing there right now? (drawn, not faded out, and it would take a tap)
const spotThere = ({ el }) => {
  const r = el.getBoundingClientRect();
  if (!(r.width > 0 || r.height > 0)) return false;
  for (let e = el; e && e.tagName !== 'svg'; e = e.parentElement) {
    const cs = getComputedStyle(e);
    // (pointer-events only on the thing itself: a group may switch taps off and its tap area back on)
    if (cs.visibility === 'hidden' || (e === el && cs.pointerEvents === 'none') || +cs.opacity < 0.05) return false;
  }
  return true;
};
const placeSpot = ({ el, btn }) => { // lay the button over its thing (at least 28 px, so the ring is easy to see)
  const r = el.getBoundingClientRect(), h = $('.hero').getBoundingClientRect(), w = Math.max(28, r.width + 8), ht = Math.max(28, r.height + 8);
  btn.style.left = `${(r.left + r.width / 2 - w / 2 - h.left).toFixed(1)}px`; btn.style.top = `${(r.top + r.height / 2 - ht / 2 - h.top).toFixed(1)}px`;
  btn.style.width = `${w.toFixed(1)}px`; btn.style.height = `${ht.toFixed(1)}px`;
};
const focusSpot = (spot) => {
  keySpots.forEach((s) => { s.btn.tabIndex = s === spot ? 0 : -1; });
  placeSpot(spot);
  spot.btn.focus({ preventScroll: false });
};
if (keySpots.length) {
  keySpots[0].btn.tabIndex = 0; // the cottage: always there
  $('.hero').append(landKeys);
  landKeys.addEventListener('focusin', (e) => {
    keySpots.forEach((s) => { s.btn.hidden = !spotThere(s) && s.btn !== e.target; });
    const spot = keySpots.find((s) => s.btn === e.target);
    if (!spot) return;
    if (!spotThere(spot) && spot !== keySpots[0]) focusSpot(keySpots[0]); else placeSpot(spot);
  });
  landKeys.addEventListener('keydown', (e) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!step && e.key !== 'Home' && e.key !== 'End') return;
    const there = keySpots.filter(spotThere), at = there.findIndex((s) => s.btn === document.activeElement);
    if (!there.length) return;
    e.preventDefault();
    focusSpot(e.key === 'Home' ? there[0] : e.key === 'End' ? there[there.length - 1] : there[(at + step + there.length) % there.length]);
  });
  addEventListener('resize', () => { const spot = keySpots.find((s) => s.btn === document.activeElement); if (spot) placeSpot(spot); });
}

// this file ran to its end (the build checks this in a real browser)
document.documentElement.dataset.boot += ' schedule';
