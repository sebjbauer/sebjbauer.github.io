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

// this file ran to its end (the build checks this in a real browser)
document.documentElement.dataset.boot += ' schedule';
