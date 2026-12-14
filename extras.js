/* =====================================================================
   EXTRAS: small live details and hidden surprises.
   Moon phase, real weather, holidays, shooting stars, the cottage,
   the hiker, the deer and the northern-lights riddle.
   Everything here builds on script.js, which loads first.
   ===================================================================== */

const params = new URLSearchParams(location.search);
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* private mode */ } },
};
let lastSky = { h: 12, d: 0, isDay: true };

/* ---------------- toast messages ---------------- */
let toastTimer = 0;
function toast(text) {
  const el = $('#toast');
  el.textContent = text;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 4200);
}

/* ---------------- moon phase ---------------- */
function moonPhase(date = new Date()) {
  const synodic = 29.530588853, newMoon = Date.UTC(2000, 0, 6, 18, 14);
  const age = (((date - newMoon) / 864e5) % synodic + synodic) % synodic;
  const p = age / synodic;
  const names = [[0.034, 'New moon'], [0.216, 'Waxing crescent'], [0.284, 'First quarter'], [0.466, 'Waxing gibbous'],
    [0.534, 'Full moon'], [0.716, 'Waning gibbous'], [0.784, 'Last quarter'], [0.966, 'Waning crescent'], [1, 'New moon']];
  return { age, p, illum: (1 - Math.cos(2 * Math.PI * p)) / 2, name: names.find(([lim]) => p < lim)[1], daysToFull: ((0.5 - p + 1) % 1) * synodic };
}

// Draws the lit part of the moon as seen from the northern hemisphere.
function moonSvg({ p }) {
  const r = 18, rx = (r * Math.abs(Math.cos(2 * Math.PI * p))).toFixed(2);
  const waxing = p < 0.5, crescent = p < 0.25 || p > 0.75;
  const outer = waxing ? 1 : 0, term = waxing ? (crescent ? 0 : 1) : (crescent ? 1 : 0);
  return `<svg viewBox="-20 -20 40 40" width="100%" height="100%"><circle r="${r}" class="moon-dark"/>` +
    `<path class="moon-lit" d="M0 ${-r} A${r} ${r} 0 0 ${outer} 0 ${r} A${rx} ${r} 0 0 ${term} 0 ${-r} Z"/></svg>`;
}

/* ---------------- the moon, where it really is ---------------- */
// Position of the moon (low-precision lunar theory, the formulas the SunCalc library uses): it rises
// and sets at its real times and climbs as high as it really does where I am, and when it's up in
// daylight it shows as a pale day moon. Drawn on the same arc as the sun: across from its rising to its setting.
const moonEl = $('#moon');
function moonAlt(date, place) { // degrees above the horizon
  const rad = Math.PI / 180, d = date / 864e5 - 10957.5, e = rad * 23.4397;
  const L = rad * (218.316 + 13.176396 * d), M = rad * (134.963 + 13.064993 * d), F = rad * (93.272 + 13.22935 * d);
  const l = L + rad * 6.289 * Math.sin(M), b = rad * 5.128 * Math.sin(F);
  const ra = Math.atan2(Math.sin(l) * Math.cos(e) - Math.tan(b) * Math.sin(e), Math.cos(l));
  const dec = Math.asin(Math.sin(b) * Math.cos(e) + Math.cos(b) * Math.sin(e) * Math.sin(l));
  const H = rad * (280.16 + 360.9856235 * d) + rad * place.lon - ra, phi = rad * place.lat;
  return Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(H)) / rad;
}
// the moon's current trip across the sky: when it rose and when it will set (null if it's down)
function moonPass(date, place) {
  if (moonAlt(date, place) <= 0) return null;
  const step = 10 * 60e3, find = (dir) => {
    let t = date.getTime();
    for (let i = 0; i < 200 && moonAlt(new Date(t + dir * step), place) > 0; i++) t += dir * step;
    let a = t, b = t + dir * step; // refine the crossing
    for (let i = 0; i < 12; i++) { const m = (a + b) / 2; if (moonAlt(new Date(m), place) > 0) a = m; else b = m; }
    return new Date(a);
  };
  return { rise: find(-1), set: find(1) };
}
skyHooks.push(({ h, isDay, d }) => {
  const place = skyPlace ?? base(), when = shownDate(h);
  const alt = moonAlt(when, place), pass = alt > 0 ? moonPass(when, place) : null;
  moonEl.hidden = !pass;
  if (!pass) return;
  const phase = moonPhase(when), html = moonSvg(phase);
  if (moonEl.innerHTML !== html) moonEl.innerHTML = html;
  moonEl.classList.toggle('by-day', d < 0.5);
  const p = (when - pass.rise) / (pass.set - pass.rise), highest = 90 - place.lat + 28.6, lift = Math.min(1, Math.max(0, alt / highest));
  const narrow = innerWidth < 760;
  moonEl.style.left = (48 + p * 46).toFixed(2) + '%';
  moonEl.style.top = ((narrow ? 63 : 62) - lift * (narrow ? 6 : 44)).toFixed(2) + '%';
  // pale by day (and only when there's enough of it to see), bright at night; clouds hide it
  const visible = d < 0.5 ? 0.75 * Math.min(1, phase.illum * 3) : 1;
  const behindClouds = live.particle === 'rain' || live.particle === 'snow' || live.fog ? 0 : Math.max(0, Math.min(1, (0.95 - live.overcast) / 0.45));
  setVar('--moon-o', (visible * behindClouds).toFixed(2));
  setVar('--moon-squash', (1 - 0.17 * Math.exp(-alt / 4)).toFixed(3)); // flattened near the horizon, like the sun
});
const moonTimes = (date, place) => { // today's moonrise and moonset, for the terminal
  const fmt = (t) => new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit' }).format(t);
  let rise = null, set = null, prev = moonAlt(date, place);
  const start = new Date(date); start.setHours(0, 0, 0, 0);
  for (let m = 10; m <= 1440; m += 10) {
    const t = new Date(start.getTime() + m * 60e3), a = moonAlt(t, place);
    if (m > 10 && prev <= 0 && a > 0 && !rise) rise = fmt(t);
    if (m > 10 && prev > 0 && a <= 0 && !set) set = fmt(t);
    prev = a;
  }
  return { rise, set };
};

/* ---------------- tab icon: the landscape in miniature, by day or by night ---------------- */
// Same drawing as favicon.svg (the static icon for Google and home screens): by day a blue sky and the
// sun, at night a dark sky with tonight's moon phase and a lit cottage window.
let faviconKey = '';
// Safari doesn't show icons that change after the page has loaded, so it keeps the drawn day icon
// from the page head (favicon-32.png and friends).
const safari = /^((?!chrome|chromium|crios|fxios|edg|android).)*safari/i.test(navigator.userAgent);
function drawFavicon(isDay) {
  if (safari) return;
  const m = moonPhase(), key = isDay ? 'day' : `night-${Math.round(m.p * 60)}`;
  if (key === faviconKey) return;
  faviconKey = key;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  const pal = isDay
    ? { top: '#4E9ACB', bot: '#CDE6EE', far: '#8BA7B0', snow: '#FFFFFF', mid: '#3B6457', lake: '#6FA8BF', window: '#F4F4F2' }
    : { top: '#070B12', bot: '#1B2733', far: '#39434F', snow: '#C3CCD3', mid: '#18231F', lake: '#1A252E', window: '#FFD27A' };
  g.beginPath(); g.roundRect(0, 0, 64, 64, 14); g.clip();
  const sky = g.createLinearGradient(0, 0, 0, 64); sky.addColorStop(0, pal.top); sky.addColorStop(1, pal.bot);
  g.fillStyle = sky; g.fillRect(0, 0, 64, 64);
  if (isDay) { g.fillStyle = '#FFD27A'; g.beginPath(); g.arc(46, 17, 6.5, 0, 7); g.fill(); }
  else {
    g.fillStyle = '#E9EDEF';
    [[10, 9], [22, 14], [15, 22], [56, 30], [34, 7]].forEach(([x, y]) => g.fillRect(x, y, 1.2, 1.2));
    g.save(); g.translate(46, 17); g.scale(0.4, 0.4); // the moon path is drawn for a radius of about 18
    g.fillStyle = '#2B3440'; g.beginPath(); g.arc(0, 0, 18, 0, 7); g.fill();
    g.fillStyle = '#E9EDEF'; g.fill(new Path2D(moonSvg(m).match(/ d="([^"]+)"/)[1]));
    g.restore();
  }
  const poly = (fill, pts) => { g.fillStyle = fill; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.fill(); };
  poly(pal.far, [[0, 44], [13, 29], [21, 36], [31, 19], [42, 33], [50, 29], [64, 38], [64, 64], [0, 64]]);
  poly(pal.snow, [[31, 19], [26.4, 26.4], [29, 25.4], [31, 28], [33.2, 25.6], [35.6, 26.6]]);
  g.fillStyle = pal.mid; g.beginPath(); g.moveTo(0, 49); g.bezierCurveTo(12, 43, 24, 47, 36, 44.5); g.bezierCurveTo(47, 42.5, 56, 45.5, 64, 43.5); g.lineTo(64, 64); g.lineTo(0, 64); g.fill();
  g.fillStyle = pal.lake; g.fillRect(0, 54, 64, 10);
  g.fillStyle = '#B23A2E'; g.fillRect(41, 47.5, 8, 6.5);
  poly('#2B1B17', [[39.8, 47.8], [45, 43.6], [50.2, 47.8]]);
  g.fillStyle = pal.window; g.fillRect(43.9, 50.2, 2.2, 3.8);
  // replace the static icons in the page head with this one (they stay in the HTML for Google and home screens)
  let link = document.querySelector('link#liveIcon');
  if (!link) {
    document.querySelectorAll('link[rel="icon"]').forEach((l) => l.remove());
    link = document.createElement('link'); link.rel = 'icon'; link.id = 'liveIcon'; link.type = 'image/png';
    document.head.appendChild(link);
  }
  link.href = c.toDataURL('image/png');
}
skyHooks.push(({ isDay }) => drawFavicon(isDay));

/* ---------------- real weather where I am (workBase) ---------------- */
const WEATHER_NAMES = { 0: 'clear sky', 1: 'mostly clear', 2: 'partly cloudy', 3: 'overcast', 45: 'fog', 48: 'freezing fog',
  51: 'light drizzle', 53: 'drizzle', 55: 'heavy drizzle', 56: 'freezing drizzle', 57: 'freezing drizzle',
  61: 'light rain', 63: 'rain', 65: 'heavy rain', 66: 'freezing rain', 67: 'freezing rain',
  71: 'light snow', 73: 'snow', 75: 'heavy snow', 77: 'snow grains', 80: 'rain showers', 81: 'rain showers', 82: 'heavy showers',
  85: 'snow showers', 86: 'heavy snow showers', 95: 'thunderstorm', 96: 'thunderstorm with hail', 99: 'thunderstorm with hail' };
// Fake conditions for previewing: ?weather=rain or the terminal's "weather rain"
const WEATHER_PRESETS = {
  clear: { code: 0, cloud: 0, temp: 14 }, cloudy: { code: 3, cloud: 90, temp: 11 }, rain: { code: 63, cloud: 100, temp: 9, rain: 0.6 },
  drizzle: { code: 53, cloud: 95, temp: 10 }, snow: { code: 73, cloud: 100, temp: -3, snowDepth: 0.12 }, storm: { code: 95, cloud: 100, temp: 18, rain: 2.4 },
  fog: { code: 45, cloud: 60, temp: 4 }, frost: { code: 0, cloud: 10, temp: -6 },
  rainbow: { code: 1, cloud: 35, temp: 16, recentRain: true },
  forecast: { code: 3, cloud: 80, temp: 12, rainSoon: true }, // dry now, rain expected soon
  icing: { code: 0, cloud: 20, temp: -4, ice: 0.45 },          // a few cold days: ice creeping out from the shore
  windy: { code: 2, cloud: 40, temp: 6, wind: 28, windDir: 250 }, // strong westerly: smoke streams to the right
  sunny: { code: 0, cloud: 5, temp: 27, uv: 7.5 },              // high UV: the penguin wears sunglasses
  calm: { code: 0, cloud: 5, temp: 17, wind: 1 },                              // a still lake: the far shore mirrored in it
  snowcover: { code: 1, cloud: 15, temp: -2, snowDepth: 0.15, freezing: 300 }, // snow lying on a clear day
  thaw: { code: 2, cloud: 40, temp: 6, snowDepth: 0, freezing: 1900 },         // no snow down here, the mountains white above 1600 m
  cirrus: { code: 1, cloud: 85, low: 0, mid: 5, high: 90, temp: 15 },          // thin high cloud: the sun shines through
  haze: { code: 1, cloud: 20, temp: 22, visibility: 5000 },                    // the far mountains fade
  dust: { code: 2, cloud: 30, temp: 24, dust: 190, visibility: 9000 },         // Saharan dust: a sandy sky
  mist: { code: 1, cloud: 10, temp: 7, dew: 6.5, wind: 3, mist: true },        // mist on the lake (at any hour, for the preview)
  sultry: { code: 2, cloud: 35, temp: 29, cape: 2100 },                        // a thundercloud builds up
  gusty: { code: 3, cloud: 80, temp: 9, wind: 22, gust: 62, windDir: 270 },    // the leaves fly in bursts
  downpour: { code: 65, cloud: 100, temp: 16, rain: 4 },                       // much heavier rain
  pollen: { code: 0, cloud: 10, temp: 18, wind: 8, pollen: { name: 'birch', grains: 260 } },
  drought: { code: 0, cloud: 5, temp: 30, soil: 0.06 },                        // the field dries out
  soaked: { code: 3, cloud: 90, temp: 12, soil: 0.44, recentRain: true },      // dark soil, and the puddle stays
};
let weatherNow = null, simulated = null, stormTimer = 0;

const clamp01 = (x) => Math.max(0, Math.min(1, x));
function applyWeather(w) {
  const c = w.code;
  // How much of the sky the clouds really hide. Thin high cloud (cirrus) counts half: the sun, the moon and
  // the stars shine through it, and it is drawn as streaks rather than as heaps of cloud.
  const thick = w.low != null ? Math.max(w.low, w.mid ?? 0, 0.5 * (w.high ?? 0)) : w.cloud;
  live.overcast = Math.min(1, thick / 100);
  live.cirrus = w.high != null ? clamp01(w.high / 100) * (1 - 0.8 * clamp01(Math.max(w.low ?? 0, w.mid ?? 0) / 100)) : 0;
  document.documentElement.style.setProperty('--cirrus-o', live.cirrus.toFixed(2));
  // haze: less than 20 km of visibility (thick at 4 km), or bad air (European air quality index over 60)
  live.haze = c === 45 || c === 48 ? 0 : Math.max(clamp01((20000 - (w.visibility ?? 1e5)) / 16000), 0.6 * clamp01(((w.aqi ?? 0) - 60) / 60));
  live.dust = clamp01(((w.dust ?? 0) - 30) / 150);   // Saharan dust, µg/m³
  live.gustK = w.gust && w.wind > 2 ? Math.max(1, Math.min(3.5, w.gust / w.wind)) : 1;
  live.amount = Math.round(Math.max(0.7, Math.min(1.8, 0.7 + (w.rain ?? 0.6) * 0.5)) * 10) / 10; // mm in the last quarter of an hour
  live.pollen = w.pollen ? clamp01(w.pollen.grains / 120) : 0;
  live.noWeather = false;
  live.snowDepth = w.snowDepth ?? null; live.snowSet = w === simulated && w.snowDepth != null;
  // a thundercloud towers up while the air is charged (CAPE over 1000 J/kg) and the storm hasn't broken yet
  document.documentElement.dataset.cb = (w.cape ?? 0) >= 1000 && c < 95 ? 'yes' : 'no';
  // the top centimetre of the soil: dusty below 10% water, soaked above 38%
  document.documentElement.dataset.soil = w.soil == null ? 'ok' : w.soil < 0.1 ? 'dry' : w.soil > 0.38 ? 'wet' : 'ok';
  setData('uv', (w.uv ?? 0) >= 6 ? 'high' : 'low'); // UV index 6+ ("high" on the WHO scale): sunglasses on
  live.fog = c === 45 || c === 48 ? 1 : 0;
  // The lake freezes over gradually, from the last week of temperatures (ice 0…1, see pastDays).
  // Presets without that history freeze at once below 0 °C, like before.
  live.ice = w.ice ?? (typeof w.temp === 'number' && w.temp < 0 ? 1 : 0);
  live.frozen = live.ice >= 1;
  document.documentElement.style.setProperty('--ice-band', live.ice > 0 && live.ice < 1 ? (live.ice * 26).toFixed(1) : '0');
  // chimney and sauna smoke drift downwind (we look north: wind from the west blows the smoke right)
  const kmh = w.wind ?? 5, dir = w.windDir ?? 250, push = Math.min(1, kmh / 30);
  const dx = kmh < 2 ? 0 : Math.sin((dir + 180) * Math.PI / 180) * (4 + 30 * push);
  // the wind across the picture in km/h (+ blows to the right): rain, snow, leaves and the balloon follow it
  live.windX = kmh < 2 ? 0 : kmh * Math.sin((dir + 180) * Math.PI / 180);
  document.documentElement.style.setProperty('--smoke-dx', dx.toFixed(1) + 'px');
  // the wind in the trees and the flag: the pines lean downwind and sway, more and faster the harder it blows.
  // (Only from a light breeze up, and on phones only in a strong wind: swaying trees redraw the whole forest.)
  const root = document.documentElement;
  root.dataset.wind = !reduceMotion && kmh >= (innerWidth < 720 ? 18 : 7) ? 'on' : 'off';
  root.style.setProperty('--sway', Math.min(2.6, 0.25 + kmh * 0.07).toFixed(2) + 'deg');
  root.style.setProperty('--lean', (-Math.max(-2.2, Math.min(2.2, live.windX * 0.06))).toFixed(2) + 'deg');
  root.style.setProperty('--sway-t', Math.max(1.7, 4.2 - kmh * 0.07).toFixed(2) + 's');
  root.style.setProperty('--flag-t', Math.max(0.9, 3.4 - kmh * 0.07).toFixed(2) + 's');
  document.documentElement.style.setProperty('--smoke-dy', (-26 * (1 - 0.6 * push)).toFixed(1) + 'px');
  // a rainbow when it rained in the last hours and the sun is out again (shown by day only, see CSS)
  const raining = (c >= 51 && c <= 67) || (c >= 80 && c <= 82) || c >= 95;
  document.documentElement.dataset.rainbow = w.recentRain && !raining && w.cloud < 75 ? 'yes' : 'no';
  live.particle = (c >= 71 && c <= 77) || c === 85 || c === 86 ? 'snow'
    : (c >= 61 && c <= 67) || (c >= 80 && c <= 82) || c >= 95 ? 'rain'
    : c >= 51 && c <= 57 ? 'drizzle' : null;
  document.documentElement.style.setProperty('--clouds-o', Math.max(0, (live.overcast - 0.15) / 0.85).toFixed(2));
  document.documentElement.dataset.heavy = live.overcast > 0.7 ? 'yes' : 'no';
  document.documentElement.dataset.cloudy = live.overcast > 0.15 ? 'yes' : 'no';
  clearTimeout(stormTimer);
  if (c >= 95) lightning();
  paintSky();
}

function lightning() {
  if (reduceMotion) return;
  stormTimer = setTimeout(() => {
    const f = $('#flash');
    f.classList.remove('on'); void f.offsetWidth; f.classList.add('on');
    lightning();
  }, 6000 + Math.random() * 12000);
}

// From the last week of daily temperatures and rain: how far the lake has frozen (ice 0…1: ice grows on
// frosty days, about a quarter of the lake per day at a mean of -3 °C, and melts on mild ones), and how
// many dry, hot days in a row there have been (for the window boxes).
function pastDays(daily, tempNow) {
  const max = daily?.temperature_2m_max, min = daily?.temperature_2m_min, rain = daily?.precipitation_sum;
  if (!max || !min) return { ice: tempNow < 0 ? 1 : 0, dryHot: 0 };
  let ice = 0;
  for (let i = 0; i < max.length; i++) {
    const mean = ((max[i] ?? 0) + (min[i] ?? 0)) / 2;
    ice = Math.min(1, Math.max(0, ice + (mean < 0 ? -mean / 12 : -mean / 6)));
  }
  let dryHot = 0;
  for (let i = max.length - 2; i >= 0 && (rain?.[i] ?? 1) < 0.5 && max[i] >= 25; i--) dryHot++; // counting back from yesterday
  return { ice: ice > 0.97 ? 1 : ice, dryHot };
}

// What Open-Meteo is asked for (all free, no key). The second address is its air-quality service.
const METEO_NOW = 'temperature_2m,apparent_temperature,relative_humidity_2m,dew_point_2m,weather_code,cloud_cover,cloud_cover_low,cloud_cover_mid,cloud_cover_high,'
  + 'wind_speed_10m,wind_direction_10m,wind_gusts_10m,uv_index,visibility,snow_depth,precipitation,pressure_msl,cape,soil_moisture_0_to_1cm';
const POLLEN = ['alder', 'birch', 'grass', 'mugwort', 'olive', 'ragweed'];
async function fetchAir(p) { // dust, air quality and pollen (pollen only in Europe, and only in season)
  try {
    const { current: a } = await (await fetch(`https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${p.lat}&longitude=${p.lon}&current=european_aqi,pm10,pm2_5,dust,${POLLEN.map((n) => `${n}_pollen`).join(',')}&timezone=auto`)).json();
    const most = POLLEN.map((name) => ({ name, grains: a[`${name}_pollen`] ?? 0 })).sort((x, y) => y.grains - x.grains)[0];
    return { aqi: a.european_aqi, pm25: a.pm2_5, dust: a.dust, pollen: most.grains > 0 ? most : null };
  } catch { return {}; } // no air data: everything else still works
}

async function fetchWeather() {
  if (simulated) return;
  const p = base();
  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${p.lat}&longitude=${p.lon}&current=${METEO_NOW}&hourly=precipitation,precipitation_probability,snowfall,freezing_level_height,pressure_msl&past_hours=24&forecast_hours=6&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,sunshine_duration,daylight_duration&past_days=7&forecast_days=1&timezone=auto`;
    const [{ current, hourly, daily }, air] = await Promise.all([fetch(url).then((r) => r.json()), fetchAir(p)]);
    // the hourly lists hold the 24 past hours, then the next 6
    const hours = (key) => (hourly?.[key] || []).map((v) => v || 0);
    const pastRain = hours('precipitation').slice(21, 24).reduce((a, b) => a + b, 0);
    const chance = Math.max(0, ...hours('precipitation_probability').slice(24));
    const snow24 = hours('snowfall').slice(0, 24).reduce((a, b) => a + b, 0); // cm of fresh snow in the last day
    // the freezing level over the last day (its average: one warm afternoon doesn't melt the mountains)
    const levels = (hourly?.freezing_level_height || []).slice(0, 24).filter((v) => v != null);
    const freezing = levels.length ? levels.reduce((a, b) => a + b, 0) / levels.length : null;
    const before = hourly?.pressure_msl?.[20]; // three hours ago
    // how sunny the last week was: hours of sunshine out of the hours of daylight (yesterday and before)
    const sun = (daily?.sunshine_duration || []).slice(0, -1), light = (daily?.daylight_duration || []).slice(0, -1);
    const sunFrac = sun.length && light.length ? sun.reduce((a, b) => a + (b || 0), 0) / Math.max(1, light.reduce((a, b) => a + (b || 0), 0)) : null;
    weatherNow = { code: current.weather_code, cloud: current.cloud_cover, low: current.cloud_cover_low, mid: current.cloud_cover_mid, high: current.cloud_cover_high,
      temp: current.temperature_2m, feels: current.apparent_temperature, humidity: current.relative_humidity_2m, dew: current.dew_point_2m,
      wind: current.wind_speed_10m, gust: current.wind_gusts_10m, windDir: current.wind_direction_10m, uv: current.uv_index,
      visibility: current.visibility, snowDepth: current.snow_depth, rain: current.precipitation, cape: current.cape, soil: current.soil_moisture_0_to_1cm,
      pressure: current.pressure_msl, pressureTrend: before != null && current.pressure_msl != null ? current.pressure_msl - before : null,
      freezing, sunFrac, ...air,
      recentRain: pastRain >= 0.2, rainSoon: chance >= 60, snow24, ...pastDays(daily, current.temperature_2m) };
    store.set('weatherNow', JSON.stringify({ at: Date.now(), place: SITE.workBase, w: weatherNow })); // for the next visit, see the boot
    applyWeather(weatherNow);
  } catch { if (!weatherNow) { live.noWeather = true; paintSky(); } } // offline: the clear default, and in winter the snowflakes as decoration
}

COMMANDS.weather = async (arg) => {
  if (arg && arg !== 'live') {
    if (!(arg in WEATHER_PRESETS)) return `Usage: weather | weather ${Object.keys(WEATHER_PRESETS).join(' | ')} | weather live`;
    simulated = WEATHER_PRESETS[arg]; applyWeather(simulated);
    return `Simulating ${arg}. Scroll up to see it. Type <b class="warn">weather live</b> to go back.`;
  }
  simulated = null; live.snowSet = false;
  await fetchWeather();
  if (!weatherNow) return '<span class="warn">No satellite connection.</span> Try again later.';
  const w = weatherNow, km = (m) => (m >= 10000 ? `${Math.round(m / 1000)} km` : `${(m / 1000).toFixed(1)} km`);
  const lines = [
    `${Math.round(w.temp)}°C${w.feels != null && Math.abs(w.feels - w.temp) >= 2 ? ` (feels like ${Math.round(w.feels)}°C)` : ''}, ${WEATHER_NAMES[w.code] || 'unknown'}${w.humidity != null ? `, ${Math.round(w.humidity)}% humidity` : ''}`,
    `clouds ${w.cloud}%${w.low != null ? ` (low ${w.low}%, middle ${w.mid}%, high ${w.high}%)` : ''}`,
    `wind ${Math.round(w.wind)} km/h${w.gust != null && w.gust > w.wind * 1.3 ? `, gusts ${Math.round(w.gust)} km/h` : ''}${w.visibility != null ? `, visibility ${km(w.visibility)}` : ''}`,
    w.pressure != null ? `pressure ${Math.round(w.pressure)} hPa${w.pressureTrend == null ? '' : w.pressureTrend <= -1.5 ? ', falling: the weather is turning' : w.pressureTrend >= 1.5 ? ', rising: it is settling' : ', steady'}` : '',
    w.snowDepth != null && w.snowDepth >= 0.01 ? `${Math.round(w.snowDepth * 100)} cm of snow on the ground${w.snow24 >= 1 ? `, ${Math.round(w.snow24)} cm of it fresh` : ''}` : '',
    w.freezing != null ? `freezing level ${Math.round(w.freezing / 50) * 50} m: ${w.freezing < 500 ? 'snow down to the valley' : `the mountains are white above about ${Math.round(Math.max(0, w.freezing - 300) / 100) * 100} m`}` : '',
    w.uv != null && w.uv >= 3 ? `UV index ${w.uv.toFixed(1)}${w.uv >= 6 ? ' (high: the penguin wears sunglasses)' : ''}` : '',
    w.aqi != null ? `air quality index ${Math.round(w.aqi)} (${w.aqi <= 20 ? 'good' : w.aqi <= 40 ? 'fair' : w.aqi <= 60 ? 'moderate' : w.aqi <= 80 ? 'poor' : 'very poor'})${w.dust > 30 ? `, Saharan dust ${Math.round(w.dust)} µg/m³` : ''}${w.pollen ? `, ${w.pollen.name} pollen ${Math.round(w.pollen.grains)} grains/m³` : ''}` : '',
    w.sunFrac != null ? `the last week: the sun was out for ${Math.round(w.sunFrac * 100)}% of the daylight` : '',
    (w.cape ?? 0) >= 1000 ? 'the air is charged: thunderstorms can build' : '',
    w.rainSoon ? 'rain likely in the next hours' : '',
  ].filter(Boolean);
  return `Live weather in ${esc(base().city)}:\n  ${lines.join('\n  ')}\nThe sky and the landscape on this page show the same.`;
};

/* ---------------- the snow line on the mountains ---------------- */
// Snow lies on the mountains down to a few hundred metres below the freezing level (its average over the
// last day). In the drawing the summit stands for 3000 m and the foot of the far range for 900 m. With
// snow in the valley, everything is white; without weather data, the usual height for the month.
const SNOWLINE_MONTH = [600, 700, 1100, 1700, 2300, 2900, 3300, 3300, 2800, 2100, 1400, 800];
let snowlineKey = '';
function alpineSnow() {
  const w = simulated || weatherNow, month = +new Intl.DateTimeFormat('en-GB', { timeZone: TZ, month: 'numeric' }).format(shownDate(12));
  const height = forcedSeason && !(simulated?.freezing != null) ? { winter: 600, spring: 1700, summer: 3300, autumn: 2100 }[forcedSeason]
    : w?.freezing != null ? w.freezing - 300 : SNOWLINE_MONTH[month - 1];
  const y = snowLying() ? 520 : Math.max(128, Math.min(340, 330 - (height - 900) / 10)); // never below the peaks' own caps
  const key = y.toFixed(0);
  if (key === snowlineKey) return;
  snowlineKey = key;
  // everything above a jagged edge (the same every time: snow reaches lower in some gullies than in others)
  let d = 'M0 0 H1440', seed = 11;
  for (let x = 1440; x >= 0; x -= 20) { seed = (seed * 16807) % 2147483647; d += ` L${x} ${(y + (seed / 2147483647 - 0.5) * 16).toFixed(1)}`; }
  $('#snowlinePath').setAttribute('d', `${d} Z`);
  setData('hutsnow', y > 138 ? 'yes' : 'no'); // the hut below the summit
}
skyHooks.push(alpineSnow);

/* ---------------- mist on the lake ---------------- */
// On calm, damp mornings (the air within 2.5° of its dew point, hardly any wind, from two hours before
// sunrise to two and a half after) mist lies on the open lake. Gone in rain, snow or real fog.
skyHooks.push(({ h, sunT }) => {
  const w = simulated || weatherNow;
  const damp = w && w.dew != null && w.temp - w.dew <= 2.5 && (w.wind ?? 0) < 10;
  const morning = h > sunT.rise - 2 && h < sunT.rise + 2.5;
  setData('mist', !live.frozen && !live.particle && !live.fog && (w?.mist || (damp && morning)) ? 'yes' : 'no');
});

/* ---------------- holidays: Christmas, Easter Sunday, Midsommar ---------------- */
function easterSunday(y) { // anonymous Gregorian algorithm
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  return [Math.floor((h + l - 7 * m + 114) / 31), ((h + l - 7 * m + 114) % 31) + 1];
}
let forcedHoliday = params.get('holiday');

function holidayToday() {
  if (forcedHoliday) return forcedHoliday === 'none' ? null : forcedHoliday;
  const [y, m, d] = new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date()).split('-').map(Number);
  if (m === 12 && d >= 24 && d <= 26) return 'christmas';
  const [em, ed] = easterSunday(y);
  if (m === em && d === ed) return 'easter';
  // Midsommarafton is the Friday between 19 and 25 June; Midsommardagen is the Saturday after
  const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  if (m === 6 && ((weekday === 5 && d >= 19 && d <= 25) || (weekday === 6 && d >= 20 && d <= 26))) return 'midsommar';
  return null;
}

const HOLIDAY_GREETING = { christmas: 'Merry Christmas · Frohe Weihnachten · God jul.', easter: 'Happy Easter · Frohe Ostern · Glad påsk.', midsommar: 'Happy Midsummer · Glad midsommar!' };
specialGreeting = () => HOLIDAY_GREETING[holidayToday()] || null;

// Flag by the cottage: only on Swedish National Day (6 June) and Austrian National Day (26 October),
// between sunrise and sunset (Swedish custom). The rest of the time the pole is empty.
let flagPreview = null; // backstage: 'se' or 'at'
function flagToday(isDay) {
  if (flagPreview) return flagPreview;
  if (params.get('flag')) return params.get('flag'); // preview: ?flag=se or ?flag=at
  const [, m, d] = new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date()).split('-').map(Number);
  const national = m === 6 && d === 6 ? 'se' : m === 10 && d === 26 ? 'at' : null;
  return national && isDay ? national : 'none';
}
skyHooks.push(({ isDay }) => { const f = $('#flagpole'); const flag = flagToday(isDay); if (f.dataset.flag !== flag) f.dataset.flag = flag; });

function applyHoliday() {
  document.documentElement.dataset.holiday = holidayToday() || 'none';
  tickClock();
  paintSky(); // Christmas turns the accent red
}

COMMANDS.holiday = (arg) => {
  if (!arg || arg === 'live') { forcedHoliday = null; applyHoliday(); return holidayToday() ? `Today is ${holidayToday()}.` : 'No holiday today. Back to normal.'; }
  if (!(arg in HOLIDAY_GREETING)) return 'Usage: holiday christmas | easter | midsommar | live';
  forcedHoliday = arg; applyHoliday();
  return `${HOLIDAY_GREETING[arg]} Scroll up and look ${arg === 'easter' ? 'in the meadow' : 'next to the cottage'}.`;
};

// Christmas lights along the cottage roof, and Easter eggs plus a bunny in the meadow
function buildDecorations() {
  let lights = '';
  const colors = ['#E5484D', '#F2C94C', '#46A758', '#3E8EDE'];
  for (let i = 0; i <= 10; i++) {
    const t = i / 10, x = 1175 + t * 40, y = t <= 0.5 ? 431 - t * 28 : 417 + (t - 0.5) * 28;
    lights += `<circle cx="${x.toFixed(1)}" cy="${(y + 1.5).toFixed(1)}" r="1.3" fill="${colors[i % 4]}" style="animation-delay:${(i % 4) * 0.35}s"/>`;
  }
  $('#xmasLights').innerHTML = lights;

  const eggColors = ['#F4B6C2', '#A7D3F2', '#F6E27F', '#B9E3A8', '#D5B8F0'];
  let eggs = ''; // in the grass, none on the road
  [[120, 474], [205, 488], [300, 462], [390, 497], [470, 475], [560, 490], [628, 488], [740, 500], [790, 500]].forEach(([x, y], i) => {
    eggs += `<ellipse cx="${x}" cy="${y}" rx="3.2" ry="4.2" fill="${eggColors[i % eggColors.length]}"/>` +
      `<path d="M${x - 3} ${y} q3 -1.5 6 0" stroke="#FFFFFF" stroke-width=".9" fill="none" opacity=".8"/>`;
  });
  eggs += `<g class="bunny" transform="translate(520 500)"><ellipse cx="0" cy="-5" rx="7" ry="5"/><circle cx="-6" cy="-10" r="3.6"/>` +
    `<ellipse cx="-7" cy="-17" rx="1.3" ry="4.5" transform="rotate(-12 -7 -17)"/><ellipse cx="-4.5" cy="-17" rx="1.3" ry="4.5" transform="rotate(8 -4.5 -17)"/>` +
    `<circle cx="7" cy="-6" r="2" class="tail"/></g>`;
  $('#easter').innerHTML = eggs;
}

/* ---------------- shooting stars ---------------- */
let starsCaught = +(store.get('starsCaught') || 0);

function shootingStar() {
  const hero = heroWorld;
  const btn = document.createElement('button');
  btn.className = 'shooting-star';
  btn.type = 'button';
  btn.setAttribute('aria-label', 'Catch the shooting star');
  // across the part of the sky you see (on phones that is a slice of the wider scene)
  btn.style.left = panWidth ? `${(panX * panSX + (0.1 + Math.random() * 0.8) * innerWidth).toFixed(0)}px` : 30 + Math.random() * 60 + '%';
  btn.style.top = 4 + Math.random() * 22 + '%';
  btn.addEventListener('click', () => {
    starsCaught += 1;
    store.set('starsCaught', starsCaught);
    btn.classList.add('caught');
    toast(starsCaught === 1 ? 'You caught a shooting star. Make a wish.' : `Shooting star caught. That's ${starsCaught} so far. Make a wish.`);
  });
  btn.addEventListener('animationend', (e) => { if (e.animationName === 'shoot' || e.animationName === 'caught') btn.remove(); });
  hero.appendChild(btn);
}

function scheduleShootingStars() {
  setTimeout(() => {
    const starsVisible = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--stars')) > 0.5;
    if (starsVisible && !reduceMotion && scrollY < innerHeight * 0.8 && !document.hidden) shootingStar();
    scheduleShootingStars();
  }, 15000 + Math.random() * 35000);
}

/* ---------------- the cottage ---------------- */
function setupCottage() {
  const root = document.documentElement;
  // a click switches the light and the chimney smoke on or off
  $('#stugaHit').addEventListener('click', () => {
    // is the window glowing right now? (either set by a click, or by the time of day)
    const lit = root.dataset.cottage ? root.dataset.cottage === 'on' : parseFloat(root.style.getPropertyValue('--window')) > 0.5;
    root.dataset.cottage = lit ? 'off' : 'on';
  });
}
// smoke rises from the chimney when the stove is lit (evenings, and colder seasons)
skyHooks.push(({ d }) => {
  const cold = ['winter', 'autumn'].includes(currentSeason()) || live.particle === 'snow';
  setData('smoke', d > 0.5 || (cold && d > 0.2) ? 'on' : 'off');
});

/* ---------------- the hiker on the career trail ---------------- */
// Fika: from 15:00 to 15:15 Vienna time the hiker sits down with a coffee (preview: ?fika)
let fikaUntil = 0; // backstage: a fika break right now
const fikaTime = () => params.has('fika') || Date.now() < fikaUntil || (localHour() >= 15 && localHour() < 15.25);
const hiker = { busy: false }; // filled in by setupHiker()
function setupHiker() {
  const svg = $('#profile'), trail = svg.querySelector('.trail');
  const total = trail.getTotalLength();
  // length along the trail at each marker, by key ('job-1', 'edu-3', …)
  const lengthAtX = (x) => { let lo = 0, hi = total; for (let i = 0; i < 30; i++) { const mid = (lo + hi) / 2; if (trail.getPointAtLength(mid).x < x) lo = mid; else hi = mid; } return lo; };
  const stops = {};
  svg.querySelectorAll('.wp').forEach((el) => { stops[el.dataset.k] = lengthAtX(+el.dataset.x); });
  const start = svg.querySelector('.wp.active') || svg.querySelector('.wp');
  if (!start) return; // no career data (cv-data.js missing): no hiker

  svg.insertAdjacentHTML('beforeend', `<g class="hiker" aria-hidden="true"><g class="hk">
    <g class="hk-upper">
      <rect class="pack" x="-5.5" y="-17" width="4" height="7" rx="1.2"/>
      <circle cx="0" cy="-20" r="3"/>
      <path class="beam" d="M3 -20.6 L16 -25 L16 -15 Z"/><circle class="lamp" cx="2.7" cy="-20.6" r=".9"/>
      <line x1="0" y1="-17" x2="0" y2="-9"/>
      <g class="cup"><rect x="2.4" y="-14" width="2.6" height="3" rx=".6"/><path class="steam" d="M3.2 -15.5 q-1 -1.5 0 -3 M4.4 -15.5 q1 -1.5 0 -3"/><line x1="0" y1="-14" x2="2.6" y2="-12.6"/></g>
      <g class="umbrella-packed"><line x1="-6.5" y1="-8" x2="-1.5" y2="-21"/><path d="M-1.5 -21 q1 -1.2 2 -.4"/></g>
      <g class="umbrella-open"><line x1="0" y1="-15" x2="1.5" y2="-29"/><path class="canopy" d="M-7 -26.5 Q1.5 -35.5 10 -28.5 Q7.5 -27.8 5.5 -28 Q3.5 -28.6 1.5 -27.8 Q-0.5 -27.2 -2.5 -27.3 Q-4.8 -27.2 -7 -26.5 Z"/></g>
    </g>
    <g class="walk-legs"><line class="leg a" x1="0" y1="-9" x2="-2" y2="0"/><line class="leg b" x1="0" y1="-9" x2="2" y2="0"/><line class="pole" x1="1" y1="-14" x2="5" y2="0"/></g>
    <path class="sit-legs" d="M0 -5 L4 -7.5 L6 0"/>
  </g></g>`);
  const g = svg.querySelector('.hiker'), hk = g.querySelector('.hk'), legA = g.querySelector('.leg.a'), legB = g.querySelector('.leg.b');
  // an umbrella: open while it rains, packed on the rucksack when the forecast says rain is coming
  skyHooks.push(() => {
    const raining = live.particle === 'rain' || live.particle === 'drizzle';
    g.classList.toggle('rain', raining);
    g.classList.toggle('rain-soon', !raining && !!(simulated || weatherNow)?.rainSoon);
  });

  let pos = 0, target = stops[start.dataset.k], visible = false, raf = 0, last = 0, walkSpeed = 0.09;
  const place = (t) => {
    const pt = pointAt(trail, pos);
    g.setAttribute('transform', `translate(${pt.x.toFixed(1)} ${pt.y.toFixed(1)})`);
    const walking = Math.abs(target - pos) > 0.5;
    g.classList.toggle('sitting', !walking && fikaTime());
    const swing = walking ? Math.sin(t / 110) * 3 : 0;
    legA.setAttribute('x2', (-swing).toFixed(2)); legB.setAttribute('x2', swing.toFixed(2));
    hk.setAttribute('transform', target < pos ? 'scale(-1 1)' : '');
  };
  const step = (t) => {
    const dt = Math.min(50, t - (last || t)); last = t;
    const dir = Math.sign(target - pos);
    pos = dir > 0 ? Math.min(target, pos + dt * walkSpeed) : Math.max(target, pos - dt * walkSpeed);
    place(t);
    raf = pos !== target && visible ? requestAnimationFrame(step) : 0;
    if (!raf) { last = 0; place(0); }
  };
  const go = () => { if (!raf && visible && !reduceMotion) raf = requestAnimationFrame(step); if (reduceMotion) { pos = target; place(0); } };

  // hiker.busy: science.js is steering (gradient descent), so ignore the waypoints meanwhile
  const home = () => { const a = svg.querySelector('.wp.active'); if (a) { target = stops[a.dataset.k]; go(); } };
  waypointHooks.push((k) => { if (!hiker.busy) { target = stops[k]; go(); } });
  svg.querySelectorAll('.wp').forEach((el) => el.addEventListener('mouseenter', () => { if (!hiker.busy) { target = stops[el.dataset.k]; go(); } }));
  svg.addEventListener('mouseleave', () => { if (!hiker.busy) home(); });
  Object.assign(hiker, {
    trail, total,
    where: () => pos, // current distance along the trail
    walkTo(len, speed = 0.09) { // resolves when the hiker arrives
      return new Promise((done) => {
        target = Math.max(0, Math.min(total, len)); walkSpeed = speed;
        if (!visible || reduceMotion) { pos = target; place(0); done(); return; }
        const wait = () => (pos === target || !visible ? done() : setTimeout(wait, 40));
        go(); wait();
      });
    },
    home() { walkSpeed = 0.09; home(); },
  });
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; go(); }, { threshold: 0.4 }).observe(svg);
  place(0);
  setInterval(() => { if (!raf) place(0); }, 30000); // sit down for fika at 15:00, get up at 15:15
}

/* ---------------- the deer (dusk and dawn only) ---------------- */
function setupDeer() {
  const deer = $('#deer');
  skyHooks.push(({ d }) => {
    const twilight = d > 0.15 && d < 0.92;
    deer.classList.toggle('show', twilight && !deer.classList.contains('fled'));
  });
  const flee = () => {
    if (deer.classList.contains('flee')) return;
    deer.classList.add('flee');
    toast('The deer slipped back into the forest.');
    setTimeout(() => { deer.classList.remove('show', 'alert'); deer.classList.add('fled'); }, 1200);
    setTimeout(() => { deer.classList.remove('flee', 'fled'); paintSky(); }, 90000);
  };
  deer.addEventListener('click', flee);
  // It is shy. When the mouse comes near it stops grazing and lifts its head; come closer quickly and it
  // bolts. Move slowly and it lets you come right up to it.
  let lastX = 0, lastY = 0, lastT = 0, speed = 0;
  $('.hero').addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const dt = Math.max(1, e.timeStamp - lastT);
    speed = 0.7 * speed + 0.3 * Math.min(3, Math.hypot(e.clientX - lastX, e.clientY - lastY) / dt); // pixels per millisecond
    lastX = e.clientX; lastY = e.clientY; lastT = e.timeStamp;
    if (!deer.classList.contains('show') || deer.classList.contains('flee')) return;
    const r = deer.getBoundingClientRect(), d = Math.hypot(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2));
    deer.classList.toggle('alert', d < 170);
    if (d < 95 && speed > 0.32) { flee(); if (typeof earnBadge === 'function') earnBadge('deer'); }
  });
}

/* ---------------- the riddle: northern lights on demand ---------------- */
const RIDDLE = `A curtain with no window, green without a leaf.
I dance above the Swedish forest, but only in the dark.
Type my Swedish name anywhere on this page,
and I'll dance for you, even at noon.`;
let auroraTimer = 0, typed = '';

function northernLights() {
  const root = document.documentElement;
  const before = forcedHour;
  clearTimeout(auroraTimer);
  root.classList.add('aurora-storm');
  if (lastSky.d < 0.9) { forcedHour = skyPreset('night'); paintSky(); }
  toast(store.get('riddleSolved') ? 'Norrsken, once more.' : 'Norrsken! You solved the riddle.');
  store.set('riddleSolved', '1');
  auroraTimer = setTimeout(() => {
    root.classList.remove('aurora-storm');
    forcedHour = before; paintSky();
  }, 30000);
}

COMMANDS.riddle = () => `${RIDDLE}\n\n<span class="cmd">Stuck? Type</span> <b class="warn">hint</b>`;
COMMANDS.hint = () => "In Swedish, 'norr' means north and 'sken' means glow.";
COMMANDS['cat riddle.txt'] = COMMANDS.riddle;
COMMANDS.norrsken = () => { setTimeout(northernLights, 400); return '<span class="ok">Correct.</span> Look up.'; };
COMMANDS.moon = () => {
  const m = moonPhase();
  const { rise, set } = moonTimes(new Date(), base()), alt = moonAlt(new Date(), base());
  return `${m.name}, ${Math.round(m.illum * 100)}% lit.
${m.name === 'Full moon' ? 'Full moon tonight.' : `Next full moon in ${Math.round(m.daysToFull)} days.`}
Today in ${esc(base().city)}: ${rise ? `rises ${rise}` : 'no moonrise'}, ${set ? `sets ${set}` : 'no moonset'}. ${alt > 0 ? `Up now, ${Math.round(alt)}° above the horizon.` : 'Below the horizon now.'}`;
};
COMMANDS.ls = () => 'about.txt  cv.pdf  trail.gpx  riddle.txt  .secret';
HIDDEN.push('hint', 'cat riddle.txt', 'norrsken');

document.addEventListener('keydown', (e) => {
  if (['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName) || e.key.length !== 1) return;
  typed = (typed + e.key.toLowerCase()).slice(-8);
  if (typed === 'norrsken') { typed = ''; northernLights(); }
});

/* ---------------- boot ---------------- */
skyHooks.push((s) => { lastSky = s; });
buildDecorations();
setupCottage();
setupHiker();
setupDeer();
applyHoliday();
if (params.get('weather') in WEATHER_PRESETS) { simulated = WEATHER_PRESETS[params.get('weather')]; applyWeather(simulated); }
else {
  // start with the weather from the last visit, if it is less than half an hour old, so the scene doesn't
  // begin clear and change a moment later; the fresh weather replaces it as soon as it arrives
  try { const last = JSON.parse(store.get('weatherNow') || 'null'); if (last && last.place === SITE.workBase && Date.now() - last.at < 30 * 60000) { weatherNow = last.w; applyWeather(weatherNow); } } catch { /* nothing usable */ }
  fetchWeather();
}
paintSky();
scheduleShootingStars();
setInterval(fetchWeather, 15 * 60 * 1000);
setInterval(applyHoliday, 60 * 1000);
if (params.has('star')) setTimeout(shootingStar, 800); // preview: ?star
// this file ran to its end (the build checks this in a real browser)
/* ---------------- today's daylight, on a strip under the clock ---------------- */
// From sunrise to sunset today on a 24-hour strip, with the longest and the shortest day of the year to compare:
// in Stockholm that is 18½ hours against 6. Worked out for where I am, with the same sun as the sky above.
(function daylightStrip() {
  const box = $('#daylight');
  if (!box) return;
  const part = (c) => box.querySelector(c), pct = (h) => `${(Math.max(0, Math.min(24, h)) / 24 * 100).toFixed(2)}%`;
  const span = (el, a, b) => { el.style.left = pct(a); el.style.width = `${((Math.min(24, b) - Math.max(0, a)) / 24 * 100).toFixed(2)}%`; };
  const hm = (hrs) => { const m = Math.round(hrs * 60); return `${Math.floor(m / 60)} h ${m % 60} min`; };
  const clock = (h) => { const m = Math.round(((h % 24) + 24) % 24 * 60); return `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
  let drawn = '';
  skyHooks.push(({ h, sunT }) => {
    part('.dl-now').style.left = pct(h);
    const place = skyPlace ?? base(), year = (skyDate ?? new Date()).getFullYear();
    const key = `${place.lat} ${year} ${sunT.rise.toFixed(2)} ${sunT.set.toFixed(2)}`;
    if (key === drawn) return;
    drawn = key;
    const long = sunTimes(place, new Date(Date.UTC(year, 5, 21, 11))), short = sunTimes(place, new Date(Date.UTC(year, 11, 21, 11)));
    const [most, least] = place.lat >= 0 ? [long, short] : [short, long]; // (south of the equator it is the other way round)
    span(part('.dl-long'), most.rise, most.set);
    span(part('.dl-today'), sunT.rise, sunT.set);
    part('.dl-t0').style.left = pct(least.rise); part('.dl-t1').style.left = pct(least.set);
    const today = sunT.set - sunT.rise;
    $('#daylightText').innerHTML = `${hm(today)} of daylight today<span class="dl-range"> · shortest day ${hm(least.set - least.rise)}, longest ${hm(most.set - most.rise)}</span>`;
    box.title = `Sunrise ${clock(sunT.rise)}, sunset ${clock(sunT.set)}. The paler band is the longest day of the year, the two ticks mark the shortest, the line is now.`;
  });
  if (lastSky.sunT) paintSky();
})();

document.documentElement.dataset.boot += ' extras';
