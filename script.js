/* =====================================================================
   CONTENT: edit everything about you here. The page and the GPS
   terminal both read from this object, so you only change it once.
   ===================================================================== */
const SITE = {
  name: 'Sebastian Bauer',
  // The lines under your name at the top. [Text](link) becomes a link.
  headline: [
    'PhD Student in Bioinformatics @[Stockholm University](https://www.su.se) and @[SciLifeLab](https://www.scilifelab.se)',
  ],
  // location under the name: follows workBase below (set a text here to override it)
  location: '',
  role: 'PhD student in Bioinformatics',
  // Research keywords, shown in About (and given to Google)
  keywords: ['Single-Molecule Localization Microscopy', 'Flow Matching', 'Graph Neural Networks'],
  // One line about what you're doing right now, and when you last updated it (YYYY-MM).
  // When you last updated the About text (YYYY-MM), shown as "Updated …"
  now: { updated: '2026-09' },
  // the email address in two halves, joined only when the page runs, so bots scanning this file don't find it
  email: ['sebastian.bauer', 'scilifelab.se'].join(String.fromCharCode(64)),
  linkedin: 'https://www.linkedin.com/in/sebjbauer/',
  github: 'https://github.com/sebjbauer',
  bluesky: 'https://bsky.app/profile/sebjbauer.bsky.social',
  x: 'https://x.com/sebjbauer',
  cvPdf: 'cv.pdf',
  // Where you live and work right now ('at' or 'se'): set at the top of index.html (window.BASE), because
  // the page needs it before this file has loaded, to start in the right colours. Switching that one
  // word moves everything: the clock and time zone, the real weather, sun, moon, stars, twilight, the
  // light/dark mode, the location under your name, and the texts that name the city.
  workBase: window.BASE.now,
  places: window.BASE.places,
  // Google Scholar profile, linked from Publications, Contact and the terminal
  scholar: 'https://scholar.google.com/citations?user=Dqq0FUYAAAAJ&hl=en',
  orcid: 'https://orcid.org/0009-0009-7265-1527',
  repo: 'sebjbauer/sebjbauer.github.io', // for "Last updated" in the footer

  // CAREER, EDUCATION, PUBLICATIONS, TALKS, ACTIVITIES AND SKILLS come from the LaTeX CV:
  // edit cv/cv.tex, and cv/tex2web.py turns it into cv-data.js (the GitHub Action does this
  // on every push). Your own name in author lists is shown in bold:
  me: 'S. Bauer',
  cv: [], education: [], publications: [], talks: [], teaching: [], supervision: [], extracurricular: [], skills: {},
  ...window.CV_DATA,
};

/* ===== end of the content (cv/prerender.js reads this file up to this line) ===== */

const $ = (s) => document.querySelector(s);
// (esc, yearSpan and everything that turns SITE into the HTML of the lists live in render.js)
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
// Everything in the hero except the text (and the screen-fixed rain and snow, fog, lightning flash
// and window frost) lives in one "world" layer: sky, sun, moon, stars, clouds, landscape. On phones
// it is wider than the screen and slides sideways when you swipe (setPan); on wide screens it is
// simply the size of the hero.
const heroWorld = (() => {
  const hero = document.querySelector('.hero'), w = document.createElement('div'), stop = document.getElementById('weather');
  w.className = 'world';
  for (const el of [...hero.children]) { if (el === stop) break; w.appendChild(el); }
  hero.insertBefore(w, stop);
  return w;
})();
const TZ = SITE.places[SITE.workBase].tz; // the time zone of the place you're at
const base = () => SITE.places[SITE.workBase];
const fmtCoord = (p) => `${p.lat.toFixed(2)}°N ${p.lon.toFixed(2)}°E`;

/* ---------------- live sky ---------------- */
const PHASES = {
  night: { skyTop: '#04060A', skyBot: '#121A22', far: '#1B232A', mid: '#12171B', snow: '#B8C2CA', lake: '#141C23', sun: '#E9EDEF', stars: 1, aurora: 1, window: 1 },
  dawn:  { skyTop: '#2E3A66', skyBot: '#F2A38A', far: '#6B6283', mid: '#34474A', snow: '#F7D3C4', lake: '#9C8190', sun: '#FFD7A8', stars: .25, aurora: .1, window: .6 },
  day:   { skyTop: '#4E9ACB', skyBot: '#CDE6EE', far: '#8BA7B0', mid: '#3B6457', snow: '#FFFFFF', lake: '#6FA8BF', sun: '#FFF1C4', stars: 0, aurora: 0, window: 0 },
  dusk:  { skyTop: '#26295A', skyBot: '#EE8657', far: '#584A6B', mid: '#2C3B40', snow: '#F4BFA0', lake: '#7D5263', sun: '#FFB36B', stars: .35, aurora: .2, window: .8 },
};
let forcedHour = null;
let skyPlace = null, skyDate = null; // backstage: another place and day for the sun (e.g. a Stockholm midsummer night)
// Live conditions, filled in by extras.js from real weather data
const live = { overcast: 0, particle: null, fog: 0, frozen: false, ice: 0, windX: 0,
  // more from the real weather (extras.js): thin high cloud, haze, desert dust, gusts (as a factor of the
  // wind), how hard it rains, pollen in the air, and the snow lying on the ground (metres; null = not known)
  cirrus: 0, haze: 0, dust: 0, gustK: 1, amount: 1, pollen: 0, snowDepth: null, snowSet: false };
const skyHooks = [];
// Only touch the page when a value really changes: on phones every change restyles the whole landscape.
const varCache = {};
function setVar(k, v) { v = String(v); if (varCache[k] !== v) { varCache[k] = v; document.documentElement.style.setProperty(k, v); } }
function setData(k, v) { if (document.documentElement.dataset[k] !== v) document.documentElement.dataset[k] = v; }   // extras.js hooks in here: fn({ h, d, isDay, sunT })

// Points along an SVG path, for things that move along one every frame. getPointAtLength is slow on
// phones (Safari measures the curve again on every call), so each path is sampled once, every 0.5
// units, and later points are read from that table.
const pathTables = new WeakMap();
function pointAt(path, at) {
  let t = pathTables.get(path);
  if (!t) {
    const len = path.getTotalLength(), n = Math.max(2, Math.ceil(len * 2)), xs = new Float32Array(n + 1), ys = new Float32Array(n + 1);
    for (let i = 0; i <= n; i++) { const p = path.getPointAtLength((len * i) / n); xs[i] = p.x; ys[i] = p.y; }
    t = { len, n, xs, ys }; pathTables.set(path, t);
  }
  const f = Math.min(t.n, Math.max(0, (at / t.len) * t.n)), i = Math.min(t.n - 1, Math.floor(f)), k = f - i;
  return { x: t.xs[i] + (t.xs[i + 1] - t.xs[i]) * k, y: t.ys[i] + (t.ys[i + 1] - t.ys[i]) * k };
}

const hex2rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const rgb2hex = (c) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
const mix = (a, b, t) => (typeof a === 'number' ? a + (b - a) * t : rgb2hex(hex2rgb(a).map((v, i) => v + (hex2rgb(b)[i] - v) * t)));
const lum = (h) => { const [r, g, b] = hex2rgb(h).map((v) => v / 255); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
// WCAG contrast ratio between two colours (1 to 21)
const relLum = (h) => { const [r, g, b] = hex2rgb(h).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contrast = (a, b) => { const [x, y] = [relLum(a), relLum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
// move `color` towards `ink` just enough to reach `min` contrast on `bg` (keeps the page readable at twilight)
const readable = (color, bg, ink, min = 4.5) => { let c = color; for (let t = 0.1; contrast(c, bg) < min && t <= 1; t += 0.1) c = mix(color, ink, t); return c; };
const fmtHour = (h) => { const m = Math.round((((h % 24) + 24) % 24) * 60); return `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };

// the moment the sky shows: today (or the previewed day) at the shown hour
function shownDate(h) {
  const base = skyDate ?? new Date();
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(base);
  const there = +parts.find((p) => p.type === 'hour').value + +parts.find((p) => p.type === 'minute').value / 60;
  return new Date(base.getTime() + (h - there) * 3600e3);
}

function localHour() {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(new Date());
  const get = (t) => +parts.find((p) => p.type === t).value;
  return get('hour') + get('minute') / 60;
}

// Sunrise, sunset and the height of the sun (local hours, degrees) for a place, using the NOAA
// approximation. alt(h) is the sun's elevation at local hour h: it sets how deep the twilight is,
// so summer nights in Stockholm stay light (the sun only dips to about -7°) while Vienna gets dark.
function sunTimes(place, date = new Date()) {
  const rad = Math.PI / 180;
  const day = Math.floor((Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()) - Date.UTC(date.getUTCFullYear(), 0, 0)) / 864e5);
  const g = 2 * Math.PI / 365 * (day - 1);
  const eqt = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const decl = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  const cosH = (Math.cos(90.833 * rad) - Math.sin(place.lat * rad) * Math.sin(decl)) / (Math.cos(place.lat * rad) * Math.cos(decl));
  const ha = Math.acos(Math.min(1, Math.max(-1, cosH))) / rad;
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(date);
  const there = +parts.find((p) => p.type === 'hour').value + +parts.find((p) => p.type === 'minute').value / 60;
  const offset = Math.round(((there - date.getUTCHours() - date.getUTCMinutes() / 60 + 36) % 24 - 12) * 4) / 4; // time-zone offset on that day
  const noon = (720 - 4 * place.lon - eqt) / 60 + offset;
  const alt = (h) => Math.asin(Math.sin(place.lat * rad) * Math.sin(decl) + Math.cos(place.lat * rad) * Math.cos(decl) * Math.cos((h - noon) * 15 * rad)) / rad;
  return { rise: noon - ha / 15, set: noon + ha / 15, noon, alt };
}

const smoothstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// The sky's colours from the height of the sun: full day above 12°, dawn or dusk colours around
// the horizon, and full night only once the sun is 12° below it (nautical twilight is over).
function skyAt(h, sunT) {
  const alt = sunT.alt(h), twilight = PHASES[((h - sunT.noon + 36) % 24) - 12 < 0 ? 'dawn' : 'dusk'];
  const v = {};
  for (const key in PHASES.day) {
    v[key] = alt >= 0 ? mix(twilight[key], PHASES.day[key], smoothstep(0, 12, alt)) : mix(PHASES.night[key], twilight[key], smoothstep(-12, 0, alt));
  }
  // stars appear once it's darker than civil twilight, all of them only in a truly dark sky
  v.stars = 1 - smoothstep(-15, -5, alt);
  v.aurora = 1 - smoothstep(-14, -6, alt);
  return v;
}

function skyPreset(name) {
  const { rise, set, noon } = sunTimes(skyPlace ?? base(), skyDate ?? new Date());
  return { dawn: rise + 0.3, day: noon, dusk: set, night: (noon + 12) % 24 }[name]; // night: the darkest moment
}

function paintSky() {
  const h = forcedHour ?? localHour();
  const sunT = sunTimes(skyPlace ?? base(), skyDate ?? new Date());
  const v = skyAt(h, sunT);
  const d = darkness(h, sunT);
  // the lake has frozen over (after several frosty days, see pastDays in extras.js)
  if (live.frozen) v.lake = mix(v.lake, d > 0.5 ? '#3B4652' : '#E3EDF2', 0.8);
  setVar('--ice-col', mix('#E3EDF2', '#3B4652', d)); // the shore ice before the lake freezes over
  setData('frozen', live.frozen ? 'yes' : 'no');
  setData('daylight', d < 0.55 ? 'yes' : 'no');
  // clouds grey out the sky; heavy overcast hides stars and northern lights
  if (live.overcast > 0) {
    const grey = mix('#A7B0B8', '#101316', d);
    v.skyTop = mix(v.skyTop, grey, live.overcast * 0.6);
    v.skyBot = mix(v.skyBot, grey, live.overcast * 0.5);
    v.stars *= 1 - live.overcast; v.aurora *= 1 - live.overcast;
  }
  setVar('--cloud', mix(mix('#F7F8FA', '#9AA3AB', live.overcast), '#23272B', d));
  // Saharan dust in the air turns the sky sandy, most of all near the horizon
  if (live.dust > 0) {
    const sand = mix('#DDB872', '#3A2E1C', d);
    v.skyTop = mix(v.skyTop, sand, live.dust * 0.35); v.skyBot = mix(v.skyBot, sand, live.dust * 0.65);
  }
  // haze (poor visibility, or bad air): the far mountains fade into the sky, the hills in front a little
  if (live.haze > 0) { v.far = mix(v.far, v.skyBot, live.haze * 0.7); v.mid = mix(v.mid, v.skyBot, live.haze * 0.3); }
  // A rainbow is a 42° circle around the point opposite the sun: only possible while the sun is lower
  // than 42°, and the lower the sun, the higher the arc (its top stands at 42° minus the sun's height).
  const sunAlt = sunT.alt(h);
  setData('lowsun', sunAlt > 0 && sunAlt < 42 ? 'yes' : 'no');
  setVar('--rainbow-drop', `${(Math.max(0, Math.min(42, sunAlt)) / 42 * 300).toFixed(0)}px`);
  // behind clouds the sun disc fades: fully visible up to half cover, gone when it's overcast, raining or foggy
  setVar('--sun-o', (live.particle === 'rain' || live.particle === 'snow' || live.fog ? 0 : Math.max(0, Math.min(1, (0.95 - live.overcast) / 0.45))).toFixed(2));
  setVar('--fog', mix('#E6E9EC', '#1C1F22', d));
  setVar('--fog-o', Math.max(live.fog, live.haze * 0.4).toFixed(2));
  setVar('--sky-top', v.skyTop); setVar('--sky-bot', v.skyBot);
  setVar('--far', v.far); setVar('--mid', v.mid);
  setVar('--snow', v.snow); setVar('--lake', v.lake);
  setVar('--sun', v.sun); setVar('--stars', v.stars);
  setVar('--aurora', v.aurora); setVar('--window', v.window);
  setData('night', v.stars > 0.04 || v.aurora > 0.02 ? 'yes' : 'no');
  // Text over the sky: pick white or near-black against three points of the sky behind it. At dawn
  // and dusk no ink works everywhere, so a soft shade appears behind the text, only as strong as
  // needed for 4.5:1 contrast (invisible most of the day).
  const behind = [0.2, 0.42, 0.65].map((k) => mix(v.skyTop, v.skyBot, k));
  const worstOn = (ink, bgs) => Math.min(...bgs.map((b) => contrast(ink, b)));
  const heroInk = worstOn('#FFFFFF', behind) >= worstOn('#111111', behind) ? '#FFFFFF' : '#111111';
  const shadeColor = heroInk === '#FFFFFF' ? '#000000' : '#FFFFFF';
  let shade = 0;
  while (shade < 0.7 && worstOn(heroInk, behind.map((b) => mix(b, shadeColor, shade))) < 4.5) shade += 0.05;
  const shaded = behind.map((b) => mix(b, shadeColor, shade));
  let soft = mix(heroInk, behind[2], 0.25);
  for (let k = 0.1; k <= 1 && worstOn(soft, shaded) < 4.5; k += 0.1) soft = mix(mix(heroInk, behind[2], 0.25), heroInk, k);
  const [sr, sg, sb] = hex2rgb(shadeColor);
  setVar('--hero-ink', heroInk);
  setVar('--hero-soft', soft);
  setVar('--hero-shade', `rgba(${sr}, ${sg}, ${sb}, ${shade.toFixed(2)})`);

  // page colours fade from white to black through twilight where you work
  const isDay = h >= sunT.rise && h < sunT.set;
  applyTheme(d);

  // sun by day, moon by night; both travel along an arc on the right half. The sun climbs as high as
  // it really does where I am: all the way up only at midsummer noon, low all day in winter.
  const sun = $('#sun');
  const nightLen = 24 - (sunT.set - sunT.rise);
  const p = isDay ? (h - sunT.rise) / (sunT.set - sunT.rise) : (((h - sunT.set) + 24) % 24) / nightLen;
  const sunVis = isDay ? '' : 'hidden'; // the moon has its own element (extras.js)
  if (sun.style.visibility !== sunVis) sun.style.visibility = sunVis;
  sun.classList.toggle('down', !isDay); // no spinning rays while it's below the horizon
  const narrow = innerWidth < 760, place = skyPlace ?? base();
  const highest = 90 - place.lat + 23.44; // the sun's height at noon on midsummer day
  const lift = isDay ? Math.min(1, Math.max(0, sunT.alt(h) / highest)) : Math.sin(p * Math.PI);
  const left = (48 + p * 46).toFixed(2) + '%', top = ((narrow ? 63 : 62) - lift * (narrow ? 6 : 44)).toFixed(2) + '%';
  if (sun.style.left !== left) sun.style.left = left;
  if (sun.style.top !== top) sun.style.top = top;
  // Near the horizon the air bends light from the lower edge more than from the upper edge,
  // so the sun (and the moon) look squashed into an oval as they rise and set.
  setVar('--squash', (1 - 0.17 * Math.exp(-Math.sin(p * Math.PI) / 0.09)).toFixed(3));
  skyHooks.forEach((fn) => fn({ h, d, isDay, sunT }));
}

/* ---------------- day/night page colours ---------------- */
// The accent colour follows the season (and Christmas): [on the white page, on the black page].
// Every pair is readable as text: at least 4.9:1 contrast.
const ACCENTS = {
  spring: ['#B23A6A', '#F29AC0'],     // blossom pink
  summer: ['#8A6100', '#F2C14E'],     // sun yellow
  autumn: ['#B8520F', '#F2A15A'],     // leaf orange
  winter: ['#2B6CA3', '#8CC4EE'],     // icy blue
  christmas: ['#B42318', '#F07A6E'],  // Christmas red
};
function accentPair() {
  const holiday = typeof holidayToday === 'function' ? holidayToday() : null; // holidays live in extras.js
  return ACCENTS[holiday === 'christmas' ? 'christmas' : currentSeason()];
}
const LIGHT = { bg: '#FFFFFF', text: '#111111', edu: '#2C7A68', tree: '#1F3A31' };
const DARK = { bg: '#0A0A0A', text: '#EDEDED', edu: '#7CC4AE', tree: '#0A0A0A' };

// 0 = full daylight, 1 = full night. Fades over roughly an hour of twilight.
// 0 by day, 1 at night: follows the sun from 2° above the horizon to 5° below it
function darkness(h, sunT) {
  return 1 - smoothstep(-5, 2, sunT.alt(h));
}

// Colour mode chosen with the switch in the menu: 'auto' follows daylight, or fixed 'light' / 'dark'
let themeMode = (() => { try { return localStorage.getItem('themeMode') || 'auto'; } catch { return 'auto'; } })();

function applyTheme(d) {
  const root = document.documentElement, st = root.style;
  const pageD = themeMode === 'light' ? 0 : themeMode === 'dark' ? 1 : d;
  const bg = mix(LIGHT.bg, DARK.bg, pageD);
  // The background fades smoothly; the text uses whichever ink reads better on it. On the grey of
  // twilight the ink is pushed towards pure black or white, so every text colour stays ≥ 4.5:1.
  const lightInk = contrast(DARK.text, bg) >= contrast(LIGHT.text, bg);
  const ink = lightInk ? DARK : LIGHT;
  const text = readable(ink.text, bg, lightInk ? '#FFFFFF' : '#000000');
  setVar('--bg', bg);
  setVar('--text', text);
  const [accentLight, accentDark] = accentPair();
  setVar('--accent', readable(lightInk ? accentDark : accentLight, bg, text));
  setVar('--accent-night', accentDark); // the terminal is always dark
  setVar('--edu', readable(ink.edu, bg, text));
  setVar('--muted', readable(mix(text, bg, 0.4), bg, text));
  setVar('--raised', mix(bg, ink.text, 0.04));
  setVar('--line', mix(bg, ink.text, 0.1));
  setVar('--line-strong', mix(bg, ink.text, 0.2));
  setVar('--tree', mix(LIGHT.tree, DARK.tree, d));
  setData('theme', lightInk ? 'dark' : 'light');
  const meta = document.querySelector('meta[name="theme-color"]'); if (meta.content !== bg) meta.content = bg;
  applySeason(d, bg);
}

/* ---------------- seasons ---------------- */
// ground: [day, night] colour of the foreground without snow (winter: frost-bitten grass). With snow
// lying, the ground is the colour of the page (white by day), in any season: see snowLying().
const SEASONS = {
  winter: { ground: ['#B9B38C', '#12120D'], leaves: [] },
  spring: { ground: ['#A9CB86', '#0F150F'], leaves: ['#B5D98F', '#8FC06F', '#D3EBB4'] },
  summer: { ground: ['#86B061', '#0E140C'], leaves: ['#4F8A3A', '#6FA24E', '#3E7432'] },
  autumn: { ground: ['#CDAA70', '#15110C'], leaves: ['#D9642B', '#E8A33D', '#B8412A'] },
};
let forcedSeason = null;

function currentSeason() {
  if (forcedSeason) return forcedSeason;
  const m = +new Intl.DateTimeFormat('en-GB', { timeZone: TZ, month: 'numeric' }).format(new Date());
  return m === 12 || m <= 2 ? 'winter' : m <= 5 ? 'spring' : m <= 8 ? 'summer' : 'autumn';
}

// Is there snow on the ground? From the real snow depth where I am (1 cm or more counts), in any month:
// snow in November shows, and a green January stays green. Without that number (offline), and when a
// season is previewed, winter simply means snow.
function snowLying() {
  if (live.snowSet) return live.snowDepth >= 0.01;                       // a previewed weather that says so
  if (forcedSeason) return forcedSeason === 'winter';
  return live.snowDepth != null ? live.snowDepth >= 0.01 : currentSeason() === 'winter';
}

function applySeason(d, bg) {
  const name = currentSeason(), season = SEASONS[name], root = document.documentElement, st = root.style;
  setData('season', name);
  const snowy = snowLying();
  setData('snow', snowy ? 'yes' : 'no');
  setVar('--ground', snowy ? bg : mix(season.ground[0], season.ground[1], d));
  season.leaves.forEach((c, i) => setVar(`--leaf-${i + 1}`, mix(c, '#0C0C0C', d * 0.85)));
  setVar('--flower-o', (1 - d * 0.75).toFixed(2));
  // real rain or snow wins over everything; then pollen, when a lot of it is in the air; then the seasonal decoration.
  // Snow is weather, not decoration: in winter it falls only when it really snows (live.particle). The flakes stay as
  // decoration in a previewed winter (?season=winter) and when the weather could not be loaded at all.
  const winterFlakes = forcedSeason === 'winter' || live.noWeather ? 'snow' : null;
  const decoration = { winter: winterFlakes, autumn: 'leaves', spring: 'petals', summer: d > 0.6 ? 'fireflies' : null }[name];
  weather.set(live.particle || (live.pollen > 0.5 && d < 0.6 ? 'pollen' : decoration), season.leaves, d, live.particle === 'rain' ? live.amount : 1);
}

/* ---------------- weather particles (rain, snow, leaves, petals, fireflies) ---------------- */
// Speeds are in pixels per second, so it looks the same on 60 Hz and 120 Hz screens.
const weather = (() => {
  const cv = $('#weather'), ctx = cv.getContext('2d');
  let kind = null, parts = [], splashes = [], palette = [], visible = true, raf = 0, last = 0, W = 0, H = 0, night = 1;
  const COUNTS = { snow: 110, leaves: 26, petals: 16, fireflies: 34, rain: 180, drizzle: 90, pollen: 70 };
  let amount = 1; // how hard it rains (0.7 … 1.8 times the usual number of drops)
  // The wind across the picture right now: the steady wind, with a gust swelling up every few seconds
  // (as strong as the real gusts are compared to the real wind, see live.gustK)
  const windNow = (t) => live.windX * (1 + (live.gustK - 1) * Math.max(0, Math.sin(t / 2100)) ** 3 * (0.7 + 0.3 * Math.sin(t / 530)));

  function resize(force) {
    const w = cv.clientWidth, h = cv.clientHeight;
    // phones resize the page when the address bar slides; ignore small height changes
    if (!force && Math.abs(w - W) < 2 && Math.abs(h - H) < 120) return;
    const r = Math.min(devicePixelRatio || 1, 1.5);
    W = w; H = h;
    cv.width = Math.round(w * r); cv.height = Math.round(h * r);
    ctx.setTransform(r, 0, 0, r, 0, 0);
  }

  function spawn(p, anywhere) {
    p.x = Math.random() * (W + 200) - 100; p.y = anywhere ? Math.random() * H : -30 - Math.random() * 60; // a margin either side: the wind blows them in
    p.phase = Math.random() * 6.28;
    if (kind === 'rain' || kind === 'drizzle') {
      const heavy = kind === 'rain';
      p.z = Math.random() < 0.5 ? 0 : Math.random() < 0.6 ? 1 : 2;          // far, middle, near
      p.vy = (heavy ? 620 : 260) * (0.7 + p.z * 0.35) * (0.9 + Math.random() * 0.2);
      p.len = (heavy ? 9 : 5) + p.z * (heavy ? 7 : 3);
      p.ground = H * (0.84 + Math.random() * 0.15);                         // where near drops splash
    } else if (kind === 'snow') {
      p.r = 0.8 + Math.random() * 2.2; p.vy = 16 + p.r * 16;
    } else if (kind === 'leaves' || kind === 'petals') {
      p.s = kind === 'leaves' ? 4 + Math.random() * 4 : 2.5 + Math.random() * 2;
      p.vy = 28 + Math.random() * 40; p.rot = Math.random() * 6; p.vr = (Math.random() - 0.5) * 3;
      p.c = kind === 'leaves' ? palette[Math.floor(Math.random() * palette.length)] : ['#F6C7D6', '#FFFFFF', '#F3B6CA'][Math.floor(Math.random() * 3)];
    } else if (kind === 'pollen') {
      p.r = 0.6 + Math.random() * 0.9; p.vy = 5 + Math.random() * 10;
    } else if (kind === 'fireflies') {
      p.y = H * (0.62 + Math.random() * 0.36); p.vx = (Math.random() - 0.5) * 18; p.vy = (Math.random() - 0.5) * 12;
      p.clock = Math.random(); p.rate = 1 / (1.7 + Math.random() * 0.4); // each has its own inner clock, one flash every ~2 s
    }
    return p;
  }

  // light rain on a dark sky, darker blue-grey rain on a bright daytime sky
  const rainColor = (a) => `rgba(${Math.round(mix(78, 205, night))}, ${Math.round(mix(96, 214, night))}, ${Math.round(mix(118, 228, night))}, ${a})`;

  // Rain slants with the real wind: the slope is the wind speed over the speed the drops fall at
  // (about 30 km/h for rain, 12 km/h for drizzle, which therefore slants much more).
  function drawRain(dt, t) {
    const wind = Math.max(-0.8, Math.min(0.8, windNow(t) / (kind === 'rain' ? 30 : 12)));
    for (let z = 0; z < 3; z++) {
      ctx.beginPath();
      for (const p of parts) {
        if (p.z !== z) continue;
        p.y += p.vy * dt; p.x += p.vy * wind * dt;
        const landed = z === 2 ? p.y > p.ground : p.y > H + 20;
        if (landed) {
          if (z === 2 && splashes.length < 40) splashes.push({ x: p.x, y: p.ground, age: 0 });
          spawn(p, false);
        }
        ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.len * wind, p.y - p.len);
      }
      ctx.strokeStyle = rainColor([0.22, 0.38, 0.55][z]);
      ctx.lineWidth = [0.8, 1, 1.4][z];
      ctx.stroke();
    }
    // tiny splashes where the near drops hit the ground
    ctx.beginPath();
    splashes = splashes.filter((s) => (s.age += dt) < 0.3);
    for (const s of splashes) {
      const k = s.age / 0.3, rx = 2 + k * 6;
      ctx.moveTo(s.x + rx, s.y); ctx.ellipse(s.x, s.y, rx, rx * 0.3, 0, Math.PI, 0);
    }
    ctx.strokeStyle = rainColor(0.35); ctx.lineWidth = 0.8; ctx.stroke();
  }

  function frame(t) {
    // at most 60 frames a second (phones with 120 Hz screens would otherwise do twice the work)
    if (last && t - last < 15) { raf = requestAnimationFrame(frame); return; }
    const dt = Math.min(0.05, (t - (last || t)) / 1000); last = t;
    ctx.clearRect(0, 0, W, H);
    if (kind === 'rain' || kind === 'drizzle') drawRain(dt, t);
    else if (kind === 'snow') {
      const wx = windNow(t);
      ctx.beginPath();
      for (const p of parts) {
        // snow falls slowly (about 4 km/h), so even a light wind carries it far sideways
        p.y += p.vy * dt; p.x += (Math.sin(t / 1400 + p.phase) * 20 + p.vy * Math.max(-2.5, Math.min(2.5, wx / 8))) * dt;
        if (p.y > H + 10) spawn(p, false);
        ctx.moveTo(p.x + p.r, p.y); ctx.arc(p.x, p.y, p.r, 0, 6.29);
      }
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)'; ctx.fill();
    } else if (kind === 'pollen') {
      // pollen: fine yellow dust that hardly falls and drifts wherever the air goes
      const wx = windNow(t);
      ctx.beginPath();
      for (const p of parts) {
        p.y += (p.vy + Math.sin(t / 1900 + p.phase) * 9) * dt; p.x += (Math.sin(t / 1300 + p.phase) * 14 + Math.max(-60, Math.min(60, wx * 4))) * dt;
        if (p.y > H + 10 || p.x < -110 || p.x > W + 110) spawn(p, false);
        ctx.moveTo(p.x + p.r, p.y); ctx.arc(p.x, p.y, p.r, 0, 6.29);
      }
      ctx.fillStyle = 'rgba(226, 204, 96, 0.7)'; ctx.fill();
    } else if (kind === 'fireflies') {
      // Synchronous fireflies (pulse-coupled oscillators, Mirollo & Strogatz 1990): each flash
      // nudges the inner clocks of nearby fireflies forward, so over a minute they fall into step.
      const flashed = [];
      for (const p of parts) {
        p.x += (p.vx + Math.sin(t / 900 + p.phase) * 12) * dt; p.y += (p.vy + Math.cos(t / 1100 + p.phase) * 9) * dt;
        if (p.x < 0 || p.x > W || p.y < H * 0.55 || p.y > H) spawn(p, true);
        if ((p.clock += p.rate * dt) >= 1) { p.clock = 0; flashed.push(p); }
      }
      for (const f of flashed) {
        for (const p of parts) {
          const dx = p.x - f.x, dy = p.y - f.y;
          if (p.clock > 0 && dx * dx + dy * dy < 200 * 200) p.clock = Math.min(1, p.clock * 1.12);
        }
      }
      ctx.fillStyle = '#F4E27A';
      for (const p of parts) {
        const glow = 1 - p.clock / 0.22; // a short flash right after the clock resets
        if (glow <= 0) continue;
        ctx.globalAlpha = glow * glow;
        ctx.beginPath(); ctx.arc(p.x, p.y, 1.8, 0, 6.29); ctx.fill();
      }
      ctx.globalAlpha = 1;
    } else {
      const wx = windNow(t);
      for (const p of parts) {
        p.y += p.vy * dt; p.x += (Math.sin(t / 1400 + p.phase) * 50 + p.vy * Math.max(-2, Math.min(2, wx / 10))) * dt; p.rot += p.vr * dt; // leaves drift with the wind
        if (p.y > H + 12) spawn(p, false);
        const a = p.rot + Math.sin(t / 700 + p.phase) * 0.6;
        ctx.setTransform(Math.cos(a) * cvScale, Math.sin(a) * cvScale, -Math.sin(a) * cvScale, Math.cos(a) * cvScale, p.x * cvScale, p.y * cvScale);
        ctx.fillStyle = p.c; ctx.beginPath(); ctx.ellipse(0, 0, p.s, p.s * 0.5, 0, 0, 6.29); ctx.fill();
      }
      ctx.setTransform(cvScale, 0, 0, cvScale, 0, 0);
    }
    raf = requestAnimationFrame(frame);
  }
  let cvScale = 1;
  function restart() {
    cancelAnimationFrame(raf); raf = 0; last = 0;
    cvScale = cv.width / Math.max(1, W);
    ctx.clearRect(0, 0, W, H);
    if (!kind || !visible || reduceMotion) return;
    raf = requestAnimationFrame(frame);
  }
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; restart(); }).observe(cv);
  addEventListener('resize', () => { const before = W; resize(false); if (W !== before) { parts.forEach((p) => spawn(p, true)); restart(); } });
  resize(true);
  return {
    set(next, colors = [], darkness = 1, howMuch = 1) {
      night = darkness;
      if (next === kind && colors.join() === palette.join() && howMuch === amount) return;
      kind = next; palette = colors; amount = howMuch;
      const n = kind ? Math.round(COUNTS[kind] * amount * (innerWidth < 760 ? 0.6 : 1)) : 0;
      parts = Array.from({ length: n }, () => spawn({}, true));
      splashes = [];
      restart();
    },
  };
})();

function renderStars() {
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const layers = ['', '', '', ''];
  for (let i = 0; i < 140; i++) {
    const x = rnd() * 1440, y = rnd() * 360, r = 0.4 + rnd() * 1.2, o = 0.4 + rnd() * 0.6;
    const layer = rnd() < 0.3 ? 1 + Math.floor(rnd() * 3) : 0; // 30% twinkle, split over three layers
    layers[layer] += `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${r.toFixed(2)}" opacity="${o.toFixed(2)}"/>`;
  }
  $('#starfield').innerHTML = layers.map((c, i) =>
    `<svg class="${i ? `tw tw${i}` : ''}" viewBox="0 0 1440 600" preserveAspectRatio="xMidYMin slice">${c}</svg>`).join('');
}

const treeSpots = []; // [x, y, height] of every pine, in landscape units
// Height of the meadow's top edge at x (landscape units), sampled from the top edge only
// (the full outline also runs down the sides and along the bottom of the picture).
let groundY = () => 446;
// Perspective: how much bigger a thing standing at landscape height y looks than at yRef (lower in the
// picture is nearer, so bigger). The ground and the lake recede towards a horizon at y ≈ 376; the
// penguin, the tractor, the figures on the road and everything on the lake grow at this one rate.
const perspective = (y, yRef = 447) => (y - 376) / (yRef - 376);
function renderTrees() {
  const ground = $('#groundPath');
  const top = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  top.setAttribute('d', ground.getAttribute('d').replace(/^M0 520 L/, 'M').replace(/ L1440 520 Z$/, ''));
  ground.parentNode.appendChild(top);
  const len = top.getTotalLength(), yAt = {};
  for (let s = 0; s <= 1600; s++) { const pt = top.getPointAtLength((s / 1600) * len); yAt[Math.round(pt.x)] = pt.y; }
  top.remove();
  groundY = (x) => { x = Math.round(x); for (let d = 0; d < 20; d++) { if (yAt[x + d] !== undefined) return yAt[x + d]; if (yAt[x - d] !== undefined) return yAt[x - d]; } return 446; };
  const pine = (x, y, h) => {
    const w = h * 0.55;
    return `<path style="--sd:-${((x * 37) % 43) / 10}s" d="M${x} ${y - h} L${x - w * .3} ${y - h * .6} L${x - w * .16} ${y - h * .6} L${x - w * .42} ${y - h * .28} L${x - w * .26} ${y - h * .28} L${x - w * .5} ${y} L${x + w * .5} ${y} L${x + w * .26} ${y - h * .28} L${x + w * .42} ${y - h * .28} L${x + w * .16} ${y - h * .6} L${x + w * .3} ${y - h * .6} Z"/>`;
  };
  let seed = 3, out = '';
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  treeSpots.length = 0;
  // sparse spruce on the Alpine side, dense Swedish forest on the right
  for (let x = 20; x < 1440; x += 0) {
    const swedish = x > 620;
    if (x > 1150 && x < 1240) { x += 12; continue; } // clearing for the stuga
    if (x > 676 && x < 718) { x += 12; continue; }   // clearing for the tent (valley.js)
    const h = swedish ? 26 + rnd() * 30 : 18 + rnd() * 20;
    const baseY = x > 930 ? 447 : groundY(Math.round(x));
    if (swedish || rnd() < 0.35) { out += pine(Math.round(x), baseY + 2, Math.round(h)); treeSpots.push([Math.round(x), baseY + 2, Math.round(h)]); }
    x += swedish ? 9 + rnd() * 14 : 16 + rnd() * 30;
  }
  $('#trees').innerHTML = out;

  // deciduous trees: green in spring and summer, orange in autumn, hidden in winter
  let leafy = '';
  [60, 150, 205, 330, 470, 540, 738, 760, 840, 1000, 1070, 1300, 1390].forEach((x, i) => {
    const y = (x > 930 ? 447 : groundY(x)) + 2, h = 24 + rnd() * 18, r = h * 0.34;
    leafy += `<rect class="trunk" x="${x - 1.5}" y="${y - h * 0.45}" width="3" height="${h * 0.45}"/>` +
      `<circle class="l${(i % 3) + 1}" cx="${x}" cy="${y - h * 0.62}" r="${r.toFixed(1)}"/>` +
      `<circle class="l${((i + 1) % 3) + 1}" cx="${x + r * 0.55}" cy="${y - h * 0.5}" r="${(r * 0.72).toFixed(1)}"/>`;
  });
  $('#leafy').innerHTML = leafy;

  // spring flowers in the foreground meadow (not on the road, in the field or in the farmyard)
  const road = $('#road'), roadLen = road.getTotalLength(), roadAt = {};
  for (let s = 0; s <= 800; s++) { const pt = road.getPointAtLength((s / 800) * roadLen); roadAt[Math.round(pt.x)] = pt.y; }
  const ry = (x) => { for (let d = 0; d < 20; d++) { if (roadAt[x + d] !== undefined) return roadAt[x + d]; if (roadAt[x - d] !== undefined) return roadAt[x - d]; } return 470; };
  let flowers = '';
  for (let i = 0; i < 90; i++) {
    const x = Math.round(10 + rnd() * 888), gy = groundY(x), y = gy + 8 + rnd() * (512 - gy - 8), c = 1 + Math.floor(rnd() * 4), r = 1.3 + rnd() * 1.1;
    if (Math.abs(y - ry(x)) < 5.5 || (x > 645 && y < ry(x))) continue;
    flowers += `<g class="f${c}" transform="translate(${x} ${y.toFixed(1)})"><g class="petals">` +
      [0, 72, 144, 216, 288].map((a) => `<circle cx="${(Math.cos(a * Math.PI / 180) * r * 1.3).toFixed(2)}" cy="${(Math.sin(a * Math.PI / 180) * r * 1.3).toFixed(2)}" r="${r.toFixed(2)}"/>`).join('') +
      `</g><circle class="c" r="${(r * 0.8).toFixed(2)}"/></g>`;
  }
  $('#flowers').innerHTML = flowers;
}

// On phones, squeeze the view slightly so both the Alps and the Swedish lake fit
function fitLandscape() {
  const narrow = innerWidth < 760;
  // wide screens: the scene as big as possible (up to 66% of the screen height), as long as the
  // summit cross (18 units above the peak, at y = 102 in the drawing) stays below the greeting text
  let height = '', bottom = '';
  if (!narrow && !document.querySelector('.card')) {
    const hero = $('.hero').getBoundingClientRect(), textBottom = ($('#daylight') || $('.hero-time')).getBoundingClientRect().bottom - hero.top;
    const room = ((hero.height - textBottom - 20) / (520 - 102)) * 520; // tallest landscape that keeps the cross clear
    const h = Math.max(hero.height * 0.5, Math.min(hero.height * 0.66, room));
    // the drawing always spans the full width; if even that is too big, let it sit a little lower
    // (cutting off at most the front 24 units of meadow)
    const scale = Math.max(innerWidth / 1440, h / 520), crossY = hero.height - (520 - 102) * scale;
    const lower = Math.min(24 * scale, Math.max(0, textBottom + 20 - crossY));
    height = `${Math.round(h)}px`; bottom = `${-Math.round(lower)}px`;
  }
  document.querySelectorAll('.landscape').forEach((svg) => {
    svg.style.height = height; svg.style.bottom = bottom;
    // wide screens: if the drawing has to be cropped, crop the far left of the Alps and keep the
    // lake and the cottage. Phones: see setPan below.
    if (!narrow) { svg.setAttribute('viewBox', '0 0 1440 520'); svg.setAttribute('preserveAspectRatio', 'xMaxYMax slice'); }
  });
  panWidth = 0;
  heroWorld.style.width = ''; heroWorld.style.transform = '';
  const smlmCv = $('#smlm'); smlmCv.style.left = ''; smlmCv.style.width = '';
  if (narrow) {
    // the whole scene at one scale (nothing squeezed), as wide as it needs to be; setPan slides it
    panBase = $('#landscape').getBoundingClientRect().height / PAN_H; // the scale when not zoomed in
    document.querySelectorAll('.landscape').forEach((svg) => { svg.setAttribute('viewBox', `0 ${PAN_Y0} 1440 ${PAN_H}`); svg.setAttribute('preserveAspectRatio', 'none'); });
    applyZoom();
    setPan(panX ?? 1440 - panWidth); // start at the cottage end
  }
  panHooks.forEach((fn) => fn()); // the scene was laid out again (e.g. once the web font has loaded)
}

// Landscape units → screen pixels: x = a·u + e, y = d·v + f. getScreenCTM ignores CSS transforms in
// some Safari versions, so while the phone view is slid sideways, work it out from where the
// drawing actually is on the screen.
function landMatrix(svg) {
  if (panWidth) { const r = svg.getBoundingClientRect(), a = r.width / 1440, d = r.height / PAN_H; return { a, d, e: r.left, f: r.top - PAN_Y0 * d }; }
  const m = svg.getScreenCTM();
  return m && { a: m.a, d: m.d, e: m.e, f: m.f };
}
const screenToLand = (svg, cx, cy) => { const m = landMatrix(svg); return { x: (cx - m.e) / m.a, y: (cy - m.f) / m.d }; };

/* ---------------- phones: swipe the landscape sideways ---------------- */
// On a phone the drawing is shown at its true proportions, a third of it at a time, and a sideways
// swipe pans along it (with a little momentum); up and down still scroll the page. Only the drawing
// moves: the text and the sky stay where they are. Other scripts can follow along via panHooks.
const PAN_Y0 = 92, PAN_H = 428; // from just above the summit cross (y = 102) down to the front meadow
// The phone view is 20% narrower than true proportions (PAN_SQUISH), hardly noticeable, but it
// shows much more of the scene at once, so there's less to swipe. panScale is the vertical scale
// (px per landscape unit), panSX the horizontal one.
const PAN_SQUISH = 0.8;
let panX = null, panWidth = 0, panScale = 1, panSX = 1, panBase = 1, panZoom = 1, lastUserPan = 0;
const panHooks = [];
// pinch to zoom: the whole scene grows from the bottom edge (the ground stays where it is)
function applyZoom() {
  panScale = panBase * panZoom; panSX = panScale * PAN_SQUISH;
  panWidth = Math.min(1440, innerWidth / panSX); // how much of the scene fits on the screen
  heroWorld.style.width = `${(1440 * panSX).toFixed(1)}px`;
  const h = panZoom === 1 ? '' : `${(PAN_H * panScale).toFixed(1)}px`;
  document.querySelectorAll('.landscape').forEach((svg) => { svg.style.height = h; });
}
function setZoom(z, atX) { // atX: the screen x that stays put (between the two fingers)
  if (!panWidth) return;
  const u = panX + atX / panSX;
  panZoom = Math.max(1, Math.min(2, z));
  applyZoom();
  setPan(u - atX / panSX);
}
// The camera: keeps the landscape x that get() returns comfortably in view, gliding gently. It
// stops when you swipe yourself, when get() returns null, or after ms.
let cam = null, camRaf = 0;
function camFollow(get, { ms = 15000, margin = 0.3 } = {}) {
  if (!panWidth || reduceMotion) return;
  cam = { get, until: performance.now() + ms, since: Date.now(), margin };
  if (!camRaf) camRaf = requestAnimationFrame(camStep);
}
function camStep(t) {
  camRaf = 0;
  if (!cam || !panWidth || lastUserPan > cam.since || t > cam.until) { cam = null; return; }
  const x = cam.get();
  if (x == null) { cam = null; return; }
  const m = panWidth * cam.margin, lo = panX + m, hi = panX + panWidth - m;
  const target = x < lo ? x - m : x > hi ? x - panWidth + m : panX;
  if (Math.abs(target - panX) > 0.3) setPan(panX + (target - panX) * 0.07);
  camRaf = requestAnimationFrame(camStep);
}
// the landscape x of an element on the screen (null if it isn't shown)
const landXOf = (el) => { const r = el?.getBoundingClientRect(); return r && (r.width || r.height) ? screenToLand($('#landscape'), r.left + r.width / 2, 0).x : null; };
function setPan(x) { // slides the drawing (a GPU transform, so it stays smooth on phones)
  if (!panWidth) return;
  panX = Math.max(0, Math.min(1440 - panWidth, x));
  const px = panX * panSX;
  heroWorld.style.transform = `translate3d(${(-px).toFixed(1)}px, 0, 0)`;
  // the star shows (microscope, Game of Life, flow) always happen in the part of the sky you see
  Object.assign($('#smlm').style, { left: `${px.toFixed(1)}px`, width: `${innerWidth}px` });
  panHooks.forEach((fn) => fn());
}
(() => {
  const hero = $('.hero');
  let start = null, lastX = 0, lastT = 0, v = 0, glide = 0, swiped = false, settle = 0;
  const unitsPerPx = () => 1 / panSX;
  const settled = () => { clearTimeout(settle); settle = setTimeout(() => paintSky(), 200); }; // glints etc. line up again
  const fingers = new Map();
  let pinch = null;
  hero.addEventListener('pointerdown', (e) => {
    if (!panWidth || e.pointerType === 'mouse' || e.target.closest('a, button, .gps')) return;
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (fingers.size === 2) { // two fingers: pinch to zoom
      const [a, b] = [...fingers.values()];
      pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, z: panZoom, k: 1, mid: (a.x + b.x) / 2, px: panX * panSX };
      heroWorld.style.transformOrigin = `${(pinch.px + pinch.mid).toFixed(1)}px 100%`; // the point between the fingers, at the ground
      start = null; swiped = true; lastUserPan = Date.now();
      return;
    }
    cancelAnimationFrame(glide);
    start = { x: e.clientX, y: e.clientY, pan: panX }; lastX = e.clientX; lastT = e.timeStamp; v = 0; swiped = false;
  });
  hero.addEventListener('pointermove', (e) => {
    if (fingers.has(e.pointerId)) fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch && fingers.size === 2) { // while pinching, only scale the picture (cheap); the real zoom comes when the fingers lift
      const [a, b] = [...fingers.values()];
      pinch.k = Math.max(1, Math.min(2, pinch.z * Math.hypot(a.x - b.x, a.y - b.y) / pinch.d)) / pinch.z;
      heroWorld.style.transform = `translate3d(${(-pinch.px).toFixed(1)}px, 0, 0) scale(${pinch.k.toFixed(3)})`;
      return;
    }
    if (!start) return;
    const dx = e.clientX - start.x;
    if (!swiped && Math.abs(dx) < 8) return;
    swiped = true; lastUserPan = Date.now();
    setPan(start.pan - dx * unitsPerPx());
    const dt = Math.max(1, e.timeStamp - lastT);
    v = 0.8 * v + 0.2 * ((lastX - e.clientX) * unitsPerPx() / dt); // units per ms
    lastX = e.clientX; lastT = e.timeStamp;
  });
  const end = () => {
    if (!start) return;
    start = null;
    if (!swiped) return;
    let t0 = 0;
    const coast = (t) => { // let it glide to a stop
      const dt = t0 ? Math.min(32, t - t0) : 16; t0 = t;
      v *= Math.pow(0.994, dt);
      setPan(panX + v * dt);
      if (Math.abs(v) > 0.01 && panX > 0 && panX < 1440 - panWidth) glide = requestAnimationFrame(coast); else settled();
    };
    glide = requestAnimationFrame(coast);
  };
  const lift = (e) => {
    fingers.delete(e.pointerId);
    if (fingers.size < 2 && pinch) {
      const { z, k, mid } = pinch;
      pinch = null;
      heroWorld.style.transformOrigin = '';
      setZoom(z * k, mid); // lay the scene out once at the new size
      settled();
    }
  };
  hero.addEventListener('pointerup', (e) => { lift(e); end(); });
  hero.addEventListener('pointercancel', (e) => { lift(e); start = null; }); // the page scrolled instead
  // a swipe is not a tap: don't let it trigger anything
  hero.addEventListener('click', (e) => { if (swiped) { e.stopPropagation(); e.preventDefault(); swiped = false; } }, true);
  // the first time, a small nudge shows that the view moves
  setTimeout(() => {
    try { if (!panWidth || reduceMotion || localStorage.getItem('panHint')) return; localStorage.setItem('panHint', '1'); } catch { return; /* private mode */ }
    const from = panX, t0 = performance.now();
    const nudge = (t) => { const k = Math.min(1, (t - t0) / 1600); setPan(from - Math.sin(Math.PI * k) * 70); if (k < 1) requestAnimationFrame(nudge); else settled(); };
    requestAnimationFrame(nudge);
  }, 2500);
})();

/* ---------------- hero text ---------------- */
let specialGreeting = () => null; // extras.js sets this on Christmas, Easter and Midsommar

// Greeting in English, German and Swedish
function greeting(h) {
  if (h < 5) return 'Still up? · Noch wach? · Fortfarande vaken?';
  if (h < 11) return 'Good morning · Guten Morgen · God morgon.';
  if (h < 17) return 'Hello · Servus · Hej.';
  if (h < 22) return 'Good evening · Guten Abend · God kväll.';
  return 'Good night · Gute Nacht · God natt.';
}

let clockPaused = false; // the time-lapse shows its own time
function tickClock() {
  if (clockPaused) return;
  const now = new Date();
  $('#clock').textContent = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(now);
  $('#clock').dateTime = now.toISOString();
  $('#greet').textContent = specialGreeting() || greeting(localHour());
  $('#cities').textContent = base().city;
}

/* ---------------- CV elevation profile ---------------- */
function smoothPath(p) {
  let d = `M${p[0].x},${p[0].y}`;
  for (let i = 0; i < p.length - 1; i++) {
    const p0 = p[i - 1] || p[i], p1 = p[i], p2 = p[i + 1], p3 = p[i + 2] || p2;
    const c1 = [p1.x + (p2.x - p0.x) / 6, p1.y + (p2.y - p0.y) / 6];
    const c2 = [p2.x - (p3.x - p1.x) / 6, p2.y - (p3.y - p1.y) / 6];
    d += ` C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2.x.toFixed(1)},${p2.y.toFixed(1)}`;
  }
  return d;
}

// Career trail: the horizontal axis is time. Each role starts at a waypoint and its
// duration is shaded under the line; the selected role is highlighted.
function yearValue(y) {
  if (y !== 'now') return +y;
  const d = new Date();
  return d.getFullYear() + (d - new Date(d.getFullYear(), 0, 1)) / 3.156e10;
}

// the job to start from: the newest one that is still going (or simply the newest)
const currentJob = () => SITE.cv.reduce((best, w, i) => (w.to === 'now' && (best < 0 || SITE.cv[best].to !== 'now' || yearValue(w.from) >= yearValue(SITE.cv[best].from)) ? i : best), SITE.cv.length - 1);

function renderProfile() {
  const svg = $('#profile');
  const W = 1000, H = 300, low = 232, high = 78, pad = 24;
  // every career and education entry, keyed 'job-0', 'edu-2', …
  const entries = [
    ...SITE.education.map((w, i) => ({ w, k: `edu-${i}`, type: 'edu', a: yearValue(w.from), b: yearValue(w.to) })),
    ...SITE.cv.map((w, i) => ({ w, k: `job-${i}`, type: 'job', a: yearValue(w.from), b: yearValue(w.to) })),
  ];
  if (!entries.length) { console.warn('No CV data: run python3 cv/tex2web.py'); return; }
  const y0 = Math.min(...entries.map((r) => r.a)) - 0.7, y1 = yearValue('now') + 0.6;
  const X = (y) => pad + ((y - y0) / (y1 - y0)) * (W - 2 * pad);
  const nowX = X(yearValue('now'));

  // a gently rising trail with a few natural bumps
  const pts = [];
  for (let x = 0; x <= W; x += 50) {
    const t = x / W;
    pts.push({ x, y: low - t * (low - high) + 10 * Math.sin(t * 11) + 5 * Math.sin(t * 29 + 1) });
  }
  const line = smoothPath(pts);
  const area = `${line} L${W},${H} L0,${H} Z`;

  // height of the trail at a given x, read from the drawn path
  svg.innerHTML = `<path class="trail" d="${line}"/>`;
  const trail = svg.querySelector('.trail'), total = trail.getTotalLength();
  const yAt = (x) => { let lo = 0, hi = total; for (let k = 0; k < 28; k++) { const m = (lo + hi) / 2; if (trail.getPointAtLength(m).x < x) lo = m; else hi = m; } return trail.getPointAtLength(lo).y; };

  const grad = (id, color) => `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" y1="${high - 20}" x2="0" y2="${H}">
      <stop offset="0" style="stop-color: var(${color}); stop-opacity: .55"/><stop offset="1" style="stop-color: var(${color}); stop-opacity: 0"/></linearGradient>`;
  let g = `<defs>
    <clipPath id="underTrail"><path d="${area}"/></clipPath>
    <clipPath id="pastTrail"><rect x="0" y="0" width="${nowX.toFixed(1)}" height="${H}"/></clipPath>
    <clipPath id="futureTrail"><rect x="${nowX.toFixed(1)}" y="0" width="${W}" height="${H}"/></clipPath>
    ${grad('fillJob', '--accent')}${grad('fillEdu', '--edu')}
  </defs>
  <path class="area" d="${area}"/>`;

  // the time axis along the bottom
  const step = y1 - y0 > 12 ? 2 : 1, thisYear = Math.floor(yearValue('now'));
  for (let y = Math.ceil(y0 / step) * step; y <= thisYear; y += step) {
    g += `<line class="tick" x1="${X(y)}" x2="${X(y)}" y1="${H - 22}" y2="${H - 16}"/><text class="axis" x="${X(y)}" y="${H - 4}">${y}</text>`;
  }

  // durations, shaded under the line in the colour of their type
  entries.forEach((r) => {
    g += `<rect class="span ${r.type}" data-k="${r.k}" x="${X(r.a).toFixed(1)}" y="0" width="${(X(r.b) - X(r.a)).toFixed(1)}" height="${H - 24}" clip-path="url(#underTrail)" fill="url(#${r.type === 'job' ? 'fillJob' : 'fillEdu'})"/>`;
  });

  // solid up to today, dashed for the path ahead (the hiker walks the invisible full trail)
  g += `<path class="trail-ahead" d="${line}" clip-path="url(#futureTrail)"/><path class="trail-past" d="${line}" clip-path="url(#pastTrail)"/><path class="trail" d="${line}"/>`;

  // A quiet row of dots along the bottom, just above the years: every paper (a filled dot) and every
  // talk, poster or award (a ring), in the year it happened. Only the year is known, so the dots of a
  // year are spread evenly over it, papers first (and over the part of this year that has passed).
  // Kept off the trail on purpose, so the trail stays clean. Click one: it is shown in its list below.
  const nowYear = yearValue('now'), dotY = H - 31;
  const dots = [
    ...SITE.publications.map((p, i) => ({ year: +p.year, kind: 'paper', i, label: `${p.year}, ${p.type}: ${p.title}` })),
    ...SITE.talks.map((t, i) => ({ year: +t.year, kind: 'event', i, label: `${t.year}, ${rolesOf(t).map((r) => r.type).join(' and ')}: ${t.where}` })),
  ].filter((f) => f.year >= y0 && f.year <= nowYear);
  [...new Set(dots.map((f) => f.year))].forEach((year) => {
    const inYear = dots.filter((f) => f.year === year), length = Math.min(1, nowYear - year);
    inYear.forEach((f, k) => {
      const x = X(year + (0.1 + 0.8 * (k + 0.5) / inYear.length) * length);
      g += `<g class="dot ${f.kind}" data-${f.kind === 'paper' ? 'p' : 't'}="${f.i}" tabindex="0" role="link" aria-label="${esc(f.label)}"><title>${esc(f.label)}</title>
        <circle cx="${x.toFixed(1)}" cy="${dotY}" r="2.4"/><rect class="hit" x="${(x - 4).toFixed(1)}" y="${dotY - 7}" width="8" height="14"/></g>`;
    });
  });

  // legend
  g += `<g class="legend"><circle class="lg-job" cx="8" cy="14" r="5"/><text x="20" y="18">Career</text>
    <path class="lg-edu" d="M92 9 l5 5 -5 5 -5 -5 Z"/><text x="104" y="18">Education</text>
    ${dots.some((f) => f.kind === 'paper') ? '<g class="dot paper"><circle cx="186" cy="14" r="2.4"/></g><text x="195" y="18">Paper</text>' : ''}
    ${dots.some((f) => f.kind === 'event') ? '<g class="dot event"><circle cx="248" cy="14" r="2.4"/></g><text x="257" y="18">Talk, poster or award</text>' : ''}</g>`;

  // start markers: career above the line (circle), education below (diamond)
  const summit = `job-${currentJob()}`; // the peak marks where I am now
  const jobStarts = new Set(SITE.cv.map((w) => w.from));
  entries.forEach((r) => {
    const x = X(r.a), y = yAt(x), job = r.type === 'job';
    const label = `${r.w.from === r.w.to ? r.w.from : `${r.w.from} to ${r.w.to}`}: ${r.w.title}`;
    g += `<g class="wp ${r.type}" data-k="${r.k}" data-x="${x.toFixed(1)}" tabindex="0" role="button" aria-label="${esc(label)}">
      ${r.k === summit ? `<path class="summit" d="M${x} ${y - 40} l7 12 h-14 Z"/>` : ''}
      ${job ? `<circle class="ring" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="7"/><circle class="core" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.5"/>`
            : (() => { const d = jobStarts.has(r.w.from) ? 11 : 6; // bigger when a job starts the same year, so it frames the circle
                return `<path class="diamond" d="M${x.toFixed(1)} ${(y - d).toFixed(1)} l${d} ${d} ${-d} ${d} ${-d} ${-d} Z"/>`; })()}
      <text x="${x.toFixed(1)}" y="${(job ? y - 17 : y + 24).toFixed(1)}">${esc(r.w.from)}</text></g>`;
  });
  svg.innerHTML = g;

  // a dot shows its paper or event in the list below, and lights it up for a moment
  svg.querySelectorAll('.dot[tabindex]').forEach((el) => {
    const show = () => {
      const li = document.querySelector(el.dataset.p != null ? `#pubList li[data-p="${el.dataset.p}"]` : `#talkList li[data-t="${el.dataset.t}"]`);
      if (!li) return;
      if (el.dataset.t != null && typeof selectPlace === 'function') selectPlace(el.dataset.t); // also its pin on the map (maps.js)
      li.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' });
      li.classList.add('co-active');
      setTimeout(() => li.classList.remove('co-active'), 2600);
    };
    el.addEventListener('click', show);
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); show(); } });
  });

  svg.querySelectorAll('.wp').forEach((el) => {
    const k = el.dataset.k, span = svg.querySelector(`.span[data-k="${k}"]`);
    el.addEventListener('click', () => selectEntry(k));
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); selectEntry(k); } });
    el.addEventListener('mouseenter', () => span.classList.add('hover'));
    el.addEventListener('mouseleave', () => span.classList.remove('hover'));
  });
}

// Education and career: a vertical dotted route, newest at the top. Entries that overlap an
// earlier one (a guest position during the PhD, say) branch off to the side and, if they end
// while the other goes on, join the route again: from there on, one line goes on alone. Months
// (span in cv-data.js) only place the branches; the text shows years.
function renderRoute(list, entries, prefix) {
  const rows = routeRows(entries, prefix); // newest at the top, each with its lane (render.js)
  list.innerHTML = routeHTML(rows) + '<svg class="route" aria-hidden="true"></svg>';
  list.querySelectorAll('li').forEach((li) => li.addEventListener('click', (ev) => { if (!ev.target.closest('a')) selectEntry(li.dataset.k); }));

  const svg = list.querySelector('svg.route');
  const draw = () => {
    const lis = [...list.querySelectorAll('li')];
    if (!lis.length || !lis[0].offsetHeight) return;
    // "Now" is the top of the route. If the newest entry is a branch that has already ended, it needs
    // some room above it: the branch curves back into the route there, and the route goes on to "now".
    const head = rows[0].lane && rows[0].to !== Infinity ? 56 : 0, pad = head ? `${head}px` : '';
    if (list.style.paddingTop !== pad) list.style.paddingTop = pad;
    rows.forEach((r, n) => { // centre of each waypoint, measured from the CSS
      const li = lis[n], dot = getComputedStyle(li, '::after');
      r.x = li.offsetLeft + parseFloat(dot.left) + parseFloat(dot.width) / 2 + parseFloat(dot.borderLeftWidth);
      r.y = li.offsetTop + parseFloat(dot.top) + parseFloat(dot.height) / 2 + parseFloat(dot.borderTopWidth);
    });
    const step = rows.find((r) => r.lane) ? rows.find((r) => r.lane).x - rows.find((r) => !r.lane).x : 22;
    const x0 = rows.find((r) => !r.lane)?.x ?? rows[0].x;
    const xOf = (lane) => x0 + lane * step;
    const top = rows[0].y - head;
    // time → height, through the waypoints (each sits at its start date) and "now" at the top
    const anchors = [[Infinity, top], ...rows.map((r) => [r.from, r.y])];
    const yAt = (t) => {
      if (t === Infinity) return top;
      for (let n = 1; n < anchors.length; n++) {
        const [ta, ya] = anchors[n - 1], [tb, yb] = anchors[n];
        if (t >= tb) return ta === Infinity ? Math.min(yb, top + (yb - top) * 0.5) : ya + (yb - ya) * (ta - t) / (ta - tb || 1);
      }
      return anchors.at(-1)[1];
    };
    const curve = (xa, ya, xb, yb) => { const m = (ya + yb) / 2; return `C${xa} ${m} ${xb} ${m} ${xb} ${yb}`; };
    let d = '';
    rows.forEach((r, n) => {
      let path;
      if (!r.lane) { // main route: up to the next newer waypoint on the route, or to "now"
        const newer = rows.slice(0, n).reverse().find((o) => !o.lane);
        const upTo = newer ? newer.y : r.to === Infinity ? top : null;
        path = upTo === null || upTo >= r.y ? '' : `M${r.x} ${r.y}V${upTo}`;
      } else { // a branch: out of the lane beside it, up while it lasts, and back in when it ends
        const below = rows[n + 1]?.y ?? r.y + 60;
        const out = Math.min(110, (below - r.y) * 0.5), from = xOf(r.lane - 1);
        path = `M${from} ${r.y + out}${curve(from, r.y + out, r.x, r.y)}`;
        if (r.to !== Infinity) {
          const back = Math.min(r.y - 40, Math.max(top + 8, Math.min(yAt(r.to), r.y - 70))); // never above "now"
          path += `M${r.x} ${r.y}V${back + 40}${curve(r.x, back + 40, from, back)}`;
        } else if (top < r.y) path += `M${r.x} ${r.y}V${top}`;
      }
      if (path) d += `<path data-k="${r.k}" d="${path}"/>`;
    });
    svg.innerHTML = d;
    svg.querySelectorAll('path').forEach((p) => p.classList.toggle('active', !!list.querySelector(`li.active[data-k="${p.dataset.k}"]`)));
  };
  draw();
  new ResizeObserver(draw).observe(list);
  document.fonts?.ready.then(draw);
}

function renderEducation() { renderRoute($('#eduList'), SITE.education, 'edu'); }

// "S. Edwards, B. Meineke" → ["Edwards, S.", "Meineke, B."]
const surnameFirst = (authors) => authors.split(', ').map((a) => { const parts = a.split(' '); const last = parts.pop(); return `${last}, ${parts.join(' ')}`; });

function citationText(p) {
  const names = surnameFirst(p.authors);
  const who = names.length > 1 ? `${names.slice(0, -1).join(', ')}, & ${names.at(-1)}` : names[0];
  // APA style: "Journal, 26(4), 1321–1326." or "[Master's thesis, School]."
  const source = p.school ? `[Master's thesis, ${p.school}]`
    : [p.journal, p.volume ? `${p.volume}${p.issue ? `(${p.issue})` : ''}` : '', p.pages].filter(Boolean).join(', ');
  return `${who} (${p.year}). ${p.title}. ${source}.${p.doi ? ` https://doi.org/${p.doi}` : ` ${p.url}`}`;
}

function bibtex(p) {
  const first = p.authors.split(', ')[0].split(' ').pop().normalize('NFD').replace(/[^A-Za-z]/g, '').toLowerCase();
  const word = p.title.split(/\W+/).find((w) => w.length > 3)?.toLowerCase() || 'paper';
  const kind = p.school ? 'mastersthesis' : p.type === 'Preprint' ? 'misc' : 'article';
  const f = [['title', `{${p.title}}`], ['author', surnameFirst(p.authors).join(' and ')], ['year', p.year]];
  if (p.school) f.push(['school', p.school], ['url', p.url]);
  else if (p.type === 'Preprint') f.push(['howpublished', p.journal], ['doi', p.doi]);
  else { f.push(['journal', p.journal]); if (p.volume) f.push(['volume', p.volume]); if (p.issue) f.push(['number', p.issue]); if (p.pages) f.push(['pages', String(p.pages).replace('–', '--')]); f.push(['doi', p.doi]); }
  return `@${kind}{${first}${p.year}${word},\n${f.map(([k, v]) => `  ${k} = {${v}}`).join(',\n')}\n}`;
}

// copy text, then show "Copied" on the button for two seconds
async function copyTo(btn, text) {
  try { await navigator.clipboard.writeText(text); } catch { return; }
  const label = btn.textContent;
  btn.textContent = 'Copied';
  btn.classList.add('copied');
  setTimeout(() => { btn.textContent = label; btn.classList.remove('copied'); }, 1800);
}

// Publications grouped by year, your name in bold (the HTML comes from render.js)
function renderPublications() {
  $('#pubList').innerHTML = publicationsHTML();
  $('#scholarLink').href = SITE.scholar;
  $('#orcidLink').href = SITE.orcid;
  $('#pubList').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-cite]');
    if (!btn) return;
    const p = SITE.publications[+btn.dataset.i];
    copyTo(btn, btn.dataset.cite === 'bib' ? bibtex(p) : citationText(p));
  });
}

// Talks, posters and awards grouped by year (the HTML comes from render.js)
function renderTalks() {
  if (!SITE.talks.length) { $('#talks').hidden = true; return; }
  $('#talkList').innerHTML = talksHTML();
}

// Career: the same route as Education; the profile above is its map.
function renderCvTable() {
  renderRoute($('#cvList'), SITE.cv, 'job');
  selectWaypoint(currentJob());
}

const waypointHooks = []; // extras.js: the hiker walks to the selected waypoint
// Select a career ('job-1') or education ('edu-3') entry: highlights its marker, its shaded period
// and its row in the Career table or Education list.
function selectEntry(k) {
  waypointHooks.forEach((fn) => fn(k));
  document.querySelectorAll('#profile .wp, #profile .span, #cvList li, #eduList li, svg.route path')
    .forEach((el) => el.classList.toggle('active', el.dataset.k === k));
}
const selectWaypoint = (i) => selectEntry(`job-${i}`); // career stage by number (terminal: waypoint 1…)

/* ---------------- skills, contact ---------------- */
const external = (url) => url.startsWith('http') ? ' target="_blank" rel="noopener"' : '';
const iconOut = '<svg class="i" aria-hidden="true"><use href="#i-out"/></svg>';
const iconDown = '<svg class="i" aria-hidden="true"><use href="#i-down"/></svg>';

function renderContent() {
  // the lines under the name, the place, keywords, languages, skills, teaching and activities (render.js)
  for (const [id, html] of Object.entries(contentHTML())) $(`#${id}`).innerHTML = html;
  $('#courseList').previousElementSibling.hidden = $('#courseList').hidden = !SITE.teaching.length;
  $('#studentList').previousElementSibling.hidden = $('#studentList').hidden = !SITE.supervision.length;
  $('#teaching').hidden = !SITE.teaching.length && !SITE.supervision.length;

  $('#activities').hidden = !SITE.extracurricular.length;

  $('#contactLinks').innerHTML = [
    [`mailto:${SITE.email}`, 'Email'],
    [SITE.linkedin, 'LinkedIn'],
    [SITE.scholar, 'Google Scholar'],
    [SITE.orcid, 'ORCID'],
    [SITE.github, 'GitHub'],
    [SITE.bluesky, 'Bluesky'],
    [SITE.x, 'X (Twitter)'],
    ['cv.pdf', 'CV (PDF)'],
    ['contact.vcf', 'Add to contacts'], // the email is added to the card only when it's downloaded (see below)
  ].map(([href, label]) => `<li><a href="${esc(href)}"${external(href)}${href.startsWith('mailto:') ? ` title="${esc(SITE.email)}"` : ''}>${label}${/\.(vcf|pdf)$/.test(href) ? iconDown : iconOut}</a></li>`).join('');

  // "Add to contacts": the public contact.vcf has no email address in it (bots read files like that);
  // it's added here, in the browser, at the moment someone downloads the card
  $('#contactLinks a[href="contact.vcf"]').addEventListener('click', async (e) => {
    e.preventDefault();
    let card;
    try { card = await (await fetch('contact.vcf')).text(); } catch { location.href = 'contact.vcf'; return; }
    card = card.replace(/\r?\nTITLE:/, `\r\nEMAIL;TYPE=INTERNET,WORK:${SITE.email}\r\nTITLE:`);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([card], { type: 'text/vcard' }));
    a.download = 'Sebastian_Bauer.vcf';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  });
  const mail = $('#contactLinks a[href^="mailto:"]');
  $('#contactLinks a[href="cv.pdf"]').setAttribute('download', 'Sebastian_Bauer_CV.pdf');
  mail.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(SITE.email); } catch { return; }
    const note = document.createElement('span');
    note.className = 'copied-note';
    note.textContent = 'Address copied';
    mail.after(note);
    setTimeout(() => note.remove(), 2200);
  });

  $('#cvDownload').href = SITE.cvPdf;
  $('#year').textContent = new Date().getFullYear();
  showLastUpdated();
}

// Notes: listed from notes/notes.json (see notes.js); the section and menu item appear with the first note
async function renderNotes() {
  let notes = [];
  try { notes = await loadNotes(); } catch { return; }
  if (!notes.length) return;
  $('#noteList').innerHTML = notes.map((n) => `
    <li><a href="note.html?n=${encodeURIComponent(n.slug)}">
      <span class="name">${esc(n.title)}</span>
      <span class="desc">${esc(n.summary)}</span>
      <span class="where">${esc(noteDate(n.date))}</span></a></li>`).join('');
  $('#notes').hidden = false;
  $('.nav nav a[href="#talks"]').insertAdjacentHTML('afterend', '<a href="#notes">Notes</a>');
}

// "Last updated 24 September 2026": the date of the latest push. The GitHub Action writes it into
// the page (data-built); only without it (the local preview) is GitHub's API asked, which allows
// just 60 requests an hour from one network.
async function showLastUpdated() {
  try {
    const built = $('#lastUpdated').dataset.built;
    const date = new Date(built || (await (await fetch(`https://api.github.com/repos/${SITE.repo}/commits?per_page=1`)).json())[0].commit.committer.date);
    if (isNaN(date)) return;
    $('#lastUpdated').textContent = `Last updated ${date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: TZ })}`;
    $('#lastUpdated').dateTime = date.toISOString();
  } catch { /* offline or rate-limited: just leave it out */ }
}

/* ---------------- GPS terminal ---------------- */
const gps = $('#gps'), out = $('#gpsOut'), input = $('#gpsCmd');
// command history, kept between visits (the backstage password never goes in here)
const history = (() => { try { return JSON.parse(localStorage.getItem('gpsHistory') || '[]').slice(-50); } catch { return []; } })();
let histIdx = history.length, booted = false;
const saveHistory = () => { try { localStorage.setItem('gpsHistory', JSON.stringify(history.slice(-50))); } catch { /* private mode */ } };

function print(html, cls = '') {
  const div = document.createElement('div');
  div.className = cls;
  div.innerHTML = html;
  out.appendChild(div);
  out.scrollTop = out.scrollHeight;
  return div;
}

function goTo(id) { closeGps(); document.getElementById(id).scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' }); }

const WEATHER = { 0: 'clear', 1: 'mostly clear', 2: 'partly cloudy', 3: 'cloudy', 45: 'fog', 48: 'fog', 51: 'drizzle', 53: 'drizzle', 55: 'drizzle', 61: 'rain', 63: 'rain', 65: 'heavy rain', 71: 'snow', 73: 'snow', 75: 'heavy snow', 77: 'snow grains', 80: 'showers', 81: 'showers', 82: 'heavy showers', 85: 'snow showers', 86: 'snow showers', 95: 'thunderstorm' };

// The help screen, in groups. [command, what it does, options]: every command and option can be
// tapped or clicked to run it (commands with options fill in the input line instead).
const HELP = [
  ['About me', [
    ['whoami', 'who is this?'], ['route cv', 'the career trail'], ['education', 'schools and degrees'],
    ['papers', 'publications'], ['talks', 'talks, posters and awards'], ['teaching', 'courses and thesis students'], ['activities', 'swimming, triathlon, tutoring'],
    ['skills', 'equipment check'], ['waypoint', 'details of one career stage', () => SITE.cv.map((_, i) => String(i + 1))],
    ['contact', 'send a signal'], ['download cv', 'the official PDF'],
  ]],
  ['Get around', [
    ['goto', 'jump to a section', ['about', 'timeline', 'cv', 'education', 'publications', 'talks', 'activities', 'skills', 'contact']],
    ['whereami', 'current position'], ['clear', 'clear the screen'], ['exit', 'close the terminal'],
  ]],
  [`Live sky over ${SITE.places[SITE.workBase].city}`, [
    ['live', 'back to the real time, season and weather'], ['weather', 'the real weather right now'], ['sun', 'sunrise and sunset'], ['moon', "tonight's moon"], ['iss', 'where the space station is'],
    ['sky', 'change the time of day', ['dawn', 'day', 'dusk', 'night', 'live']],
    ['season', 'change the season', ['winter', 'spring', 'summer', 'autumn', 'live']],
    ['holiday', 'celebrate early', ['christmas', 'easter', 'midsommar', 'live']],
    ['timelapse', 'a whole day in 20 seconds', ['year']],
  ]],
  ['Science', [
    ['smlm', 'point the microscope at the stars (clear nights)'], ['life', "Conway's Game of Life in the stars (clear nights)"],
    ['descend', 'the hiker tries gradient descent'], ['fractal', 'grow the forest as fractals (again to undo)'],
    ['flow', 'from a Gaussian to my initials, by optimal transport'],
    ['equation of the day', 'a new equation every day, in LaTeX'],
    ['psf', 'the point spread function of a microscope', ['640 1.4', '561 1.4', '488 1.2', '405 0.5']],
  ]],
  ['Just for fun', [
    ['triathlon', 'start a race: swim, bike, run'], ['riddle', 'for the curious'], ['fika', 'mandatory break'], ['badges', "what you've discovered so far"],
  ]],
];
const touch = matchMedia('(pointer: coarse)').matches;
function helpText() {
  const button = (run, label, cls) => `<button type="button" class="${cls}" data-run="${esc(run)}">${esc(label)}</button>`;
  return HELP.map(([title, rows]) => `<div class="h-group"><div class="h-title">${esc(title)}</div>${rows.map(([cmd, desc, opts]) => {
    const list = typeof opts === 'function' ? opts() : opts;
    return `<div class="h-row">${list ? `<button type="button" class="h-cmd" data-fill="${esc(cmd)} ">${esc(cmd)}</button>` : button(cmd, cmd, 'h-cmd')}`
      + `<span class="h-desc">${esc(desc)}${list ? `<span class="h-opts">${list.map((o) => button(`${cmd} ${o}`, o, 'h-opt')).join('')}</span>` : ''}</span></div>`;
  }).join('')}</div>`).join('')
    + `<div class="h-tip">${touch ? 'Tap' : 'Click'} a command to run it${touch ? '' : ', or type it: Tab completes, ↑ repeats'}. Some commands are hidden.</div>`;
}

const COMMANDS = {
  help: () => helpText(),

  whoami: () => `${esc(SITE.name)}
Role: ${esc(SITE.role)}
Based in: ${esc(base().city)}, ${esc(base().country)}.`,

  whereami: () => `Position fix acquired:
  ${esc(base().city)}, ${esc(base().country)}   ${fmtCoord(base())}
Local time: ${$('#clock').textContent}`,


  'route cv': () => {
    const rows = SITE.cv.map((w, i) => `  ${i === currentJob() ? '<span class="warn">▲</span>' : '●'} ${yearSpan(w).padEnd(10)} ${esc(w.title)}`).reverse();
    return `Career trail (newest on top, ▲ is now):\n${rows.join('\n  │\n')}\n\nType <b class="warn">waypoint 1</b>…<b class="warn">waypoint ${SITE.cv.length}</b> for details.`;
  },

  waypoint: (arg) => {
    const i = parseInt(arg, 10) - 1, w = SITE.cv[i];
    if (!w) return `<span class="warn">Unknown waypoint.</span> Pick 1 to ${SITE.cv.length}.`;
    selectWaypoint(i);
    return `WPT ${String(i + 1).padStart(2, '0')} · ${esc(w.from)}–${esc(w.to)}
${esc(w.title)} @ ${esc(w.org)} (${esc(w.place)})
${esc(w.text)}`;
  },

  education: () => 'Education route:\n' + [...SITE.education].reverse().map((e) =>
    `  ${yearSpan(e).padEnd(10)} ${esc(e.title)}\n  ${''.padEnd(10)} <span class="cmd">${esc(e.org)}</span>`).join('\n'),

  talks: () => 'Talks, posters and awards:\n' + SITE.talks.map((t) =>
    `  ${t.year}  ${esc(t.where)}\n` + rolesOf(t).map((r) => `        <span class="cmd">${esc(r.type)}:</span> ${esc(r.title)}`).join('\n')).join('\n'),

  papers: () => `Publications (${SITE.publications.length}):\n` + SITE.publications.map((p) =>
    `  ${p.year}  <a href="${esc(linkOf(p))}" target="_blank" rel="noopener">${esc(p.title)}</a>\n        <span class="cmd">${esc(p.type)}, ${esc(venueOf(p))}</span>`).join('\n') +
    `\nAll on <a href="${esc(SITE.scholar)}" target="_blank" rel="noopener">Google Scholar</a> and <a href="${esc(SITE.orcid)}" target="_blank" rel="noopener">ORCID</a>.`,

  teaching: () => 'Teaching:\n' + SITE.teaching.map((c) => `  ${yearSpan(c).padEnd(10)} ${esc(c.title)}`).join('\n')
    + '\n\nThesis students:\n' + SITE.supervision.map((t) => `  ${String(t.year).padEnd(10)} ${esc(t.name)} <span class="cmd">${esc(t.level)}: ${esc(t.title)}</span>`).join('\n'),
  activities: () => 'Off the clock:\n' + SITE.extracurricular.map((a) => `  ${a.years.padEnd(10)} ${esc(a.title)}${a.org ? ` <span class="cmd">${esc(a.org)}</span>` : ''}`).join('\n'),
  skills: () => 'Equipment check:\n' + Object.entries(SITE.skills).map(([g, items]) => `  [<span class="ok">✓</span>] ${esc(g)}: ${items.map(esc).join(', ')}`).join('\n'),


  contact: () => `Sending signal…
  mail      <a href="mailto:${esc(SITE.email)}">${esc(SITE.email)}</a>
  linkedin  <a href="${esc(SITE.linkedin)}" target="_blank" rel="noopener">${esc(SITE.linkedin.replace(/^https?:\/\/(www\.)?/, ''))}</a>
  github    <a href="${esc(SITE.github)}" target="_blank" rel="noopener">${esc(SITE.github.replace(/^https?:\/\//, ''))}</a>
  scholar   <a href="${esc(SITE.scholar)}" target="_blank" rel="noopener">Google Scholar</a>
  orcid     <a href="${esc(SITE.orcid)}" target="_blank" rel="noopener">${esc(SITE.orcid.replace('https://orcid.org/', ''))}</a>
  bluesky   <a href="${esc(SITE.bluesky)}" target="_blank" rel="noopener">@sebjbauer.bsky.social</a>
  x         <a href="${esc(SITE.x)}" target="_blank" rel="noopener">@sebjbauer</a>`,

  sky: (arg) => {
    if (arg === 'live' || !arg) { forcedHour = null; paintSky(); return `Sky synced to the real time in ${esc(base().city)}.`; }
    if (!['dawn', 'day', 'dusk', 'night'].includes(arg)) return 'Usage: sky dawn | day | dusk | night | live';
    forcedHour = skyPreset(arg); paintSky();
    return `Sky set to ${arg}. ${arg === 'night' ? 'Look north for the northern lights. ' : ''}Scroll up to see it.`;
  },

  season: (arg) => {
    if (arg === 'live' || !arg) { forcedSeason = null; paintSky(); return `Season synced to the calendar: ${currentSeason()}.`; }
    if (!(arg in SEASONS)) return 'Usage: season winter | spring | summer | autumn | live';
    forcedSeason = arg; paintSky();
    return { winter: 'Snow is falling. Scroll up.', spring: 'The first flowers are out. Scroll up.', summer: 'Long summer days. At night, look for fireflies.', autumn: 'Leaves are falling. Scroll up.' }[arg];
  },

  sun: () => {
    const place = base(), { rise, set } = sunTimes(place);
    const up = localHour() >= rise && localHour() < set;
    return `${esc(place.city)} today: sunrise ${fmtHour(rise)}, sunset ${fmtHour(set)}.
The sun is ${up ? 'up, so this site is in light mode' : 'down, so this site is in dark mode'}.`;
  },

  'download cv': () => { const a = document.createElement('a'); a.href = SITE.cvPdf; a.download = ''; a.click(); return `Downloading <a href="${esc(SITE.cvPdf)}">${esc(SITE.cvPdf)}</a>…`; },
  goto: (arg) => { if (!['about', 'timeline', 'cv', 'education', 'publications', 'talks', 'teaching', 'activities', 'skills', 'contact'].includes(arg)) return 'Usage: goto about | timeline | cv | education | publications | talks | teaching | activities | skills | contact'; setTimeout(() => goTo(arg), 300); return `Navigating to ${arg}…`; },

  fika: () => `Starting mandatory fika…
      ( (
       ) )
    ........      @@@
    |      |]    (___)  kanelbulle
    \\      /
     \`----'
Break complete. Productivity +20%.`,

  ls: () => 'about.txt  cv.pdf  trail.gpx  .secret',
  'cat .secret': () => 'The sky obeys you. Try: <b class="warn">sky night</b>, then look north.',
  'cat about.txt': () => document.querySelector('#about .lead').textContent,
  'cat trail.gpx': () => COMMANDS['route cv'](),
  'sudo hire-me': () => { setTimeout(() => goTo('contact'), 1200); return '[sudo] password for recruiter: ********\n<span class="ok">Access granted.</span> Plotting route to contact…'; },
  hej: () => 'Hej hej!',
  servus: () => 'Servus! Griaß di.',
  'rm -rf /': () => '<span class="warn">Avalanche warning.</span> Permission denied.',
  sudo: (arg) => (arg ? `[sudo] password for visitor: ********
<span class="warn">visitor is not in the sudoers file.</span> Nice try. This incident will be reported to the penguin.` : 'usage: sudo &lt;command&gt;'),
  history: () => (history.length ? history.map((c, i) => `${String(i + 1).padStart(4)}  ${esc(c)}`).join('\n') : 'No commands yet.'),
  clear: () => { out.innerHTML = ''; return null; },
  exit: () => { closeGps(); return null; },
};
const HIDDEN = ['ls', 'cat .secret', 'cat about.txt', 'cat trail.gpx', 'sudo hire-me', 'sudo', 'hej', 'servus', 'rm -rf /', 'history'];

// "backstage": a password-protected panel for the site owner (see science.js). Only a SHA-256
// fingerprint of the password is stored here, never the password itself.
const BACKSTAGE_HASH = '0a4346f806b28b3ce94905c3ac56fcd5ee2337d8613161696aba52eb0c3551cc';
let askingPassword = false;
const sha256 = async (text) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))].map((b) => b.toString(16).padStart(2, '0')).join('');
const backstageOpen = () => { try { return sessionStorage.getItem('backstage') === '1'; } catch { return false; } };

async function run(raw) {
  if (askingPassword) { // the line typed after "backstage" is the password: never echoed, never kept in the history
    askingPassword = false; input.type = 'text';
    print('<b>$</b> ••••••••', 'cmd');
    let ok = false;
    try { ok = (await sha256(raw.trim())) === BACKSTAGE_HASH; } catch { /* no crypto (http): stays locked */ }
    if (!ok) return print('<span class="warn">Access denied.</span>');
    try { sessionStorage.setItem('backstage', '1'); } catch { /* private mode: ask again next time */ }
    const el = print(backstagePanel());
    out.scrollTop += el.getBoundingClientRect().top - out.getBoundingClientRect().top - 36;
    return;
  }
  const cmd = raw.trim().replace(/\s+/g, ' ');
  if (!cmd) return;
  if (history.at(-1) !== cmd) history.push(cmd);
  histIdx = history.length; saveHistory();
  print(`<b>$</b> ${esc(cmd)}`, 'cmd');
  const lower = cmd.toLowerCase();
  let fn = COMMANDS[lower], arg = '';
  if (!fn) { const [head, ...rest] = lower.split(' '); if (COMMANDS[head]) { fn = COMMANDS[head]; arg = rest.join(' '); } }
  if (!fn) return print(`Command not found: ${esc(cmd)}. Type <b class="warn">help</b>.`);
  const res = await fn(arg);
  if (typeof updateLiveButton === 'function') updateLiveButton(); // the header's "live" button, if something is now simulated
  if (res == null) return;
  const el = print(res);
  // a long answer (like help) starts at its top, not its end
  if (el.offsetHeight > out.clientHeight * 0.8) out.scrollTop += el.getBoundingClientRect().top - out.getBoundingClientRect().top - 36;
}

function openGps() {
  gps.hidden = false;
  if (!touch) input.focus(); // on phones, don't pop up the keyboard straight away
  if (!booted) {
    booted = true;
    print(`GPS-TRAIL v1.0 · satellites: 7 <span class="warn">▂▄▆█</span>
Position fix: ${esc(base().city)} ${fmtCoord(base())}
<span class="ok">Ready.</span> ${touch ? 'Tap' : 'Type'} <button type="button" class="h-cmd" data-run="help">help</button> to see what you can do.`);
  }
}
// tap or click a command in the output to run it (or to put it on the input line, if it needs an option)
out.addEventListener('click', (e) => {
  const b = e.target.closest('[data-run], [data-fill]');
  if (!b) return;
  if (b.dataset.run) run(b.dataset.run);
  else { input.value = b.dataset.fill; if (!touch) input.focus(); }
});
// phones: keep the terminal above the on-screen keyboard
if (window.visualViewport) {
  const fit = () => {
    const vv = visualViewport, covered = Math.max(0, innerHeight - vv.height - vv.offsetTop);
    gps.style.bottom = covered ? `${covered}px` : '';
    gps.style.maxHeight = covered ? `${vv.height - 12}px` : '';
  };
  visualViewport.addEventListener('resize', fit);
  visualViewport.addEventListener('scroll', fit);
}
function closeGps() { gps.hidden = true; }

$('#gpsForm').addEventListener('submit', (e) => { e.preventDefault(); const v = input.value; input.value = ''; run(v); });
input.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowUp' && histIdx > 0) { input.value = history[--histIdx]; e.preventDefault(); }
  else if (e.key === 'ArrowDown') { histIdx = Math.min(history.length, histIdx + 1); input.value = history[histIdx] || ''; e.preventDefault(); }
  else if (e.key === 'Tab') { e.preventDefault(); complete(); }
  else if (e.key === 'c' && e.ctrlKey) { e.preventDefault(); print(`<b>$</b> ${esc(input.value)}^C`, 'cmd'); input.value = ''; histIdx = history.length; }
  else if (e.key === 'l' && e.ctrlKey) { e.preventDefault(); out.innerHTML = ''; }
  else if (e.key === 'Escape') closeGps();
  if (e.key !== 'Tab') lastTab = 0;
});
// Tab completion like a shell: commands, then their options (sky d → dawn day dusk). With several
// matches it fills in what they share; a second Tab lists them.
let lastTab = 0;
function optionsFor(cmd) {
  const fromHelp = HELP.flatMap(([, rows]) => rows).find(([name]) => name === cmd)?.[2];
  const extra = {
    goto: ['about', 'timeline', 'cv', 'education', 'publications', 'talks', 'teaching', 'activities', 'skills', 'contact'],
    waypoint: SITE.cv.map((_, i) => String(i + 1)),
    weather: typeof WEATHER_PRESETS === 'object' ? [...Object.keys(WEATHER_PRESETS), 'live'] : [],
    show: typeof BACKSTAGE_ACTIONS === 'object' && backstageOpen() ? [...BACKSTAGE_ACTIONS.keys()] : [],
  };
  return fromHelp || extra[cmd] || [];
}
function complete() {
  const v = input.value.toLowerCase().replace(/^\s+/, ''), sp = v.indexOf(' ');
  const [prefix, word, pool] = sp < 0
    ? ['', v, Object.keys(COMMANDS).filter((c) => !HIDDEN.includes(c) && !c.includes(' '))]
    : [v.slice(0, sp + 1), v.slice(sp + 1), optionsFor(v.slice(0, sp))];
  const hits = pool.filter((c) => c.startsWith(word));
  if (!hits.length) return;
  if (hits.length === 1) { input.value = prefix + hits[0] + (sp < 0 && optionsFor(hits[0]).length ? ' ' : ''); return; }
  let common = hits[0];
  hits.forEach((h) => { while (!h.startsWith(common)) common = common.slice(0, -1); });
  if (common.length > word.length) { input.value = prefix + common; return; }
  const now = Date.now();
  if (now - lastTab < 1500) print(hits.join('  '), 'cmd'); // second Tab: show the options
  lastTab = now;
}
$('#termOpen').addEventListener('click', openGps);
$('#termClose').addEventListener('click', closeGps);
document.addEventListener('keydown', (e) => {
  if (['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) return;
  if (['~', '`', '§', '^'].includes(e.key) || e.code === 'Backquote') { e.preventDefault(); gps.hidden ? openGps() : closeGps(); }
});

function tickCoords() { $('#gpsCoords').textContent = fmtCoord(base()); }

/* ---------------- colour-mode switch ---------------- */
const MODE_INFO = {
  auto: ['i-auto', `automatic (follows daylight in ${SITE.places[SITE.workBase].city})`],
  light: ['i-sun', 'always light'],
  dark: ['i-moon', 'always dark'],
};
function showThemeMode() {
  const [icon, text] = MODE_INFO[themeMode];
  const btn = $('#themeBtn');
  btn.querySelector('use').setAttribute('href', `#${icon}`);
  btn.setAttribute('aria-label', `Colour mode: ${text}`);
  btn.title = `Colour mode: ${text}`;
}
$('#themeBtn').addEventListener('click', () => {
  themeMode = { auto: 'light', light: 'dark', dark: 'auto' }[themeMode];
  try { localStorage.setItem('themeMode', themeMode); } catch { /* private mode */ }
  showThemeMode();
  paintSky();
});
showThemeMode();

/* ---------------- menu on narrow screens ---------------- */
// Below 1040 px the row of section links doesn't fit: they open as a small panel from the menu button.
// It closes when you pick a link, tap anywhere else, or press Escape.
(() => {
  const btn = $('#menuBtn'), links = $('#navLinks');
  const setOpen = (open) => { links.classList.toggle('open', open); btn.setAttribute('aria-expanded', open ? 'true' : 'false'); btn.setAttribute('aria-label', open ? 'Close the menu' : 'Menu'); };
  btn.addEventListener('click', () => setOpen(!links.classList.contains('open')));
  links.addEventListener('click', (e) => { if (e.target.closest('a')) setOpen(false); });
  document.addEventListener('click', (e) => { if (!e.target.closest('#menuBtn, #navLinks')) setOpen(false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && links.classList.contains('open')) { setOpen(false); btn.focus(); } });
  addEventListener('resize', () => setOpen(false));
})();

/* ---------------- boot ---------------- */
// ?card renders the clean 1200 × 630 scene used for the link-preview image (og-image.png)
if (new URLSearchParams(location.search).has('card')) document.documentElement.classList.add('card');
const skyParam = new URLSearchParams(location.search).get('sky');
if (['dawn', 'day', 'dusk', 'night'].includes(skyParam)) forcedHour = skyPreset(skyParam);
const seasonParam = new URLSearchParams(location.search).get('season');
if (seasonParam in SEASONS) forcedSeason = seasonParam;

renderStars();
renderTrees();
fitLandscape();
paintSky();
tickClock();
renderProfile();
// The chart is shrunk to the width it gets; its text is scaled back up (--tk, see style.css) to stay near 11 px.
new ResizeObserver(([e]) => {
  const w = e.contentRect.width;
  if (w) e.target.style.setProperty('--tk', Math.max(1, Math.min(1.6, 11000 / (12 * w))).toFixed(2));
}).observe($('#profile'));
renderEducation();
renderCvTable();
renderPublications();
renderTalks();
renderNotes();
renderContent();
tickCoords();
// the first colours are in place: allow smooth fades from now on
setTimeout(() => document.documentElement.classList.remove('preload'), 150);
setInterval(paintSky, 30000);
// tick the clock exactly on each new second
setTimeout(() => { tickClock(); setInterval(tickClock, 1000); }, 1000 - (Date.now() % 1000));
// only react to real width changes (not the phone's address bar sliding in and out)
let lastWidth = innerWidth, lastHeight = innerHeight, resizeTimer = 0;
addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    const wide = innerWidth >= 760; // on phones the height changes whenever the address bar slides
    if (innerWidth !== lastWidth || (wide && innerHeight !== lastHeight)) { lastWidth = innerWidth; lastHeight = innerHeight; fitLandscape(); paintSky(); }
  }, 150);
});
document.fonts?.ready.then(fitLandscape); // the text's height is only final once the web font has loaded
// pause every hero animation while the hero is scrolled out of view
new IntersectionObserver(([e]) => $('.hero').classList.toggle('off', !e.isIntersecting)).observe($('.hero'));
const updateNav = () => $('.nav').classList.toggle('scrolled', scrollY > innerHeight * 0.6);
addEventListener('scroll', updateNav, { passive: true });
updateNav(); // also right away, for pages opened in the middle (links like #talks, or a reload)
addEventListener('load', updateNav);
// this file ran to its end (the build checks this in a real browser, see .github/workflows/pages.yml)
document.documentElement.dataset.boot = 'script';
