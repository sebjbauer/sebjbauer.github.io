/* =====================================================================
   MAPS: the conference map (Talks) and the co-author map (Publications), and two
   things for the whole page: the time-lapse and the screensaver.

   One of eight files that were one (gadgets.js), loaded in this order:
   badges.js, penguin.js, farm.js, outings.js,
   passersby.js, maps.js, valley.js, schedule.js.
   The order matters: each file builds on the ones before it, and all of them on
   script.js and extras.js.
   ===================================================================== */

/* ---------------- conference map ---------------- */
// Pins for every talk / poster / award that has a `city`. Coordinates come from Open-Meteo's
// free place search (remembered in the browser); land outlines from Natural Earth (world-atlas).
const WORLD_URL = 'https://cdn.jsdelivr.net/npm/world-atlas@2/land-110m.json';

async function geocode(city) {
  const saved = store.get(`geo:${city}`);
  if (saved) return JSON.parse(saved);
  const [name, country] = city.split(',').map((x) => x.trim());
  const r = await (await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(name)}&count=5&language=en`)).json();
  const hits = r.results || [];
  const hit = (country && hits.find((h) => [h.country, h.country_code].some((c) => c && c.toLowerCase() === country.toLowerCase()))) || hits[0];
  if (!hit) return null;
  const pos = { lat: hit.latitude, lon: hit.longitude };
  store.set(`geo:${city}`, JSON.stringify(pos));
  return pos;
}

// TopoJSON → list of rings of [lon, lat]
function landRings(topo) {
  const [sx, sy] = topo.transform.scale, [tx, ty] = topo.transform.translate;
  const arcs = topo.arcs.map((arc) => { let x = 0, y = 0; return arc.map(([dx, dy]) => { x += dx; y += dy; return [x * sx + tx, y * sy + ty]; }); });
  const arcPoints = (i) => (i >= 0 ? arcs[i] : arcs[~i].slice().reverse());
  const ring = (ids) => ids.flatMap((id, k) => (k ? arcPoints(id).slice(1) : arcPoints(id)));
  const geoms = topo.objects.land.type === 'GeometryCollection' ? topo.objects.land.geometries : [topo.objects.land];
  return geoms.flatMap((geo) => (geo.type === 'Polygon' ? geo.arcs.map(ring) : geo.arcs.flatMap((poly) => poly.map(ring))));
}

// the world outline, fetched once for both maps
let worldTopo = null;
const loadWorld = () => (worldTopo ||= fetch(WORLD_URL).then((r) => r.json()));
// an equirectangular view that fits all points (at least roughly the size of Europe), 2.4:1
function mapView(points) {
  const lat0 = points.reduce((s, p) => s + p.lat, 0) / points.length, k = Math.cos(lat0 * Math.PI / 180);
  const project = ([lon, lat]) => [lon * k, -lat];
  const xs = points.map((p) => project([p.lon, p.lat])[0]), ys = points.map((p) => project([p.lon, p.lat])[1]);
  let [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  let w = Math.max((x1 - x0) * 1.5, 40 * k), h = Math.max((y1 - y0) * 1.5, 18);
  if (w / h < 2.4) w = h * 2.4; else h = w / 2.4;
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  return { project, x0: cx - w / 2, y0: cy - h / 2, w, h };
}
const landPath = (topo, project) => landRings(topo).map((r) => {
  let d = '', prev = null;
  r.forEach((pt) => { const [x, y] = project(pt); d += (prev == null || Math.abs(pt[0] - prev) > 180 ? 'M' : 'L') + x.toFixed(2) + ' ' + y.toFixed(2); prev = pt[0]; });
  return d + 'Z';
}).join('');
// Labels: each tries four spots (right, left, above, below) and takes the first one that fits
// inside the map and hits neither another label nor any pin.
function labelPlacer({ x0, y0, w, h }, pins, fs) {
  const blocked = pins.map(({ x, y, size }) => ({ x0: x - size * 2.2, x1: x + size * 2.2, y0: y - size * 2.2, y1: y + size * 2.2 }));
  const hits = (b) => blocked.some((q) => b.x0 < q.x1 && b.x1 > q.x0 && b.y0 < q.y1 && b.y1 > q.y0);
  const inside = (b) => b.x0 >= x0 && b.x1 <= x0 + w && b.y0 >= y0 && b.y1 <= y0 + h;
  return (label, x, y, size) => {
    const lw = label.length * fs * 0.56, hh = fs * 0.62;
    // right, left, above, below; if all are taken (two pins very close), the same a bit further out
    const spots = [1, 1.8, 2.8].flatMap((far) => {
      const gap = size * 2.4 * far;
      return [
        { x: x + gap, y: y + fs * 0.35, anchor: 'start', box: { x0: x + gap, x1: x + gap + lw, y0: y - hh, y1: y + hh } },
        { x: x - gap, y: y + fs * 0.35, anchor: 'end', box: { x0: x - gap - lw, x1: x - gap, y0: y - hh, y1: y + hh } },
        { x, y: y - gap - fs * 0.25, anchor: 'middle', box: { x0: x - lw / 2, x1: x + lw / 2, y0: y - gap - hh * 2, y1: y - gap } },
        { x, y: y + gap + fs * 0.95, anchor: 'middle', box: { x0: x - lw / 2, x1: x + lw / 2, y0: y + gap, y1: y + gap + hh * 2 } },
      ];
    });
    const spot = spots.find((sp) => inside(sp.box) && !hits(sp.box)) || spots.find((sp) => inside(sp.box)) || spots[0];
    blocked.push(spot.box);
    return `<text x="${spot.x.toFixed(2)}" y="${spot.y.toFixed(2)}" font-size="${fs.toFixed(2)}" text-anchor="${spot.anchor}">${esc(label)}</text>`;
  };
}

async function renderTalkMap() {
  const places = SITE.talks.filter((t) => t.city || (t.lat != null && t.lon != null));
  if (!places.length) return;
  try {
    const located = (await Promise.all(places.map(async (t) => ({ t, pos: t.lat != null ? { lat: t.lat, lon: t.lon } : await geocode(t.city) })))).filter((p) => p.pos);
    if (!located.length) return;
    // one pin per city, listing everything that happened there
    const pins = {};
    located.forEach(({ t, pos }) => { const k = t.city || `${pos.lat},${pos.lon}`; (pins[k] = pins[k] || { name: (t.city || '').split(',')[0], pos, events: [] }).events.push(t); });
    const idsOf = (p) => p.events.map((e) => SITE.talks.indexOf(e)).join(' ');
    const list = Object.values(pins);

    const { project, x0, y0, w, h } = mapView(list.map((p) => p.pos));
    const land = landPath(await loadWorld(), project);
    const r = w * 0.009, fs = w * 0.022;
    const pinsXY = list.map((p) => ({ p, xy: project([p.pos.lon, p.pos.lat]), size: r * (1 + 0.35 * (p.events.length - 1)) }));
    const place = labelPlacer({ x0, y0, w, h }, pinsXY.map(({ xy: [x, y], size }) => ({ x, y, size })), fs);
    const pinsSvg = pinsXY.sort((a, b) => b.p.events.length - a.p.events.length || a.xy[0] - b.xy[0]).map(({ p, xy: [x, y], size }) => {
      const title = p.events.flatMap((e) => rolesOf(e).map((r) => `${e.year} · ${r.type}: ${r.title}`)).join('\n');
      const label = p.name ? `${p.name}${p.events.length > 1 ? ` ×${p.events.length}` : ''}` : '';
      return `<g class="map-pin" data-t="${idsOf(p)}" tabindex="0" role="button" aria-label="${esc(`${p.name}: ${p.events.length} ${p.events.length > 1 ? 'entries' : 'entry'}, highlight in the list`)}"><title>${esc(p.name ? `${p.name}\n` : '')}${esc(title)}</title>
        <circle cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="${(size * 2.2).toFixed(2)}" class="halo"/><circle cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="${size.toFixed(2)}"/>
        ${label ? place(label, x, y, size) : ''}</g>`;
    }).join('');
    const svg = $('#talkMapSvg');
    svg.setAttribute('viewBox', `${x0.toFixed(2)} ${y0.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)}`);
    svg.innerHTML = `<path class="land" d="${land}"/>${pinsSvg}`;
    $('#talkMap').hidden = false;
    svg.querySelectorAll('.map-pin').forEach((pin) => {
      pin.addEventListener('click', () => selectPlace(pin.dataset.t));
      pin.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); selectPlace(pin.dataset.t); } });
    });
  } catch { /* offline: no map, the list below still works */ }
}

// Click a pin: highlight everything that happened there in the list (and the other way round)
function selectPlace(ids) {
  const set = new Set(String(ids).split(' '));
  document.querySelectorAll('#talkList li').forEach((li) => li.classList.toggle('active', set.has(li.dataset.t)));
  document.querySelectorAll('.map-pin').forEach((pin) => pin.classList.toggle('active', pin.dataset.t.split(' ').some((id) => set.has(id))));
  const first = document.querySelector('#talkList li.active');
  if (first && (first.getBoundingClientRect().top > innerHeight - 80 || first.getBoundingClientRect().top < 0)) first.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' });
}
$('#talkList').addEventListener('click', (e) => {
  const li = e.target.closest('li[data-t]');
  if (li && !e.target.closest('a')) selectPlace(li.dataset.t);
});
// only load the map data when the Talks section comes near the screen
new IntersectionObserver(([e], obs) => { if (e.isIntersecting) { obs.disconnect(); renderTalkMap(); } }, { rootMargin: '400px' }).observe($('#talks'));

/* ---------------- co-author map (Publications) ---------------- */
// My pin in Stockholm, and a pin for every place where at least one co-author was when we wrote a
// paper together, joined to mine by a faint arc. The data (coauthors.json) is made from the papers
// in cv.tex and OpenAlex by cv/coauthors.py, on every push and once a week. Tap a pin: the caption
// names the institutions and people there, and the papers we share light up in the list.
async function renderCoauthorMap() {
  try {
    const data = await (await fetch('coauthors.json', { cache: 'no-cache' })).json();
    const places = data.places.filter((p) => p.home || p.people.length);
    const home = places.find((p) => p.home);
    if (!home || places.length < 2) return;
    const { project, x0, y0, w, h } = mapView(places);
    const land = landPath(await loadWorld(), project);
    const r = w * 0.009, fs = w * 0.022;
    const pins = places.map((p) => {
      const [x, y] = project([p.lon, p.lat]);
      return { p, x, y, size: p.home ? r * 0.95 : r * (0.5 + 0.17 * Math.sqrt(p.people.length)) };
    });
    const [hx, hy] = [pins.find((q) => q.p.home).x, pins.find((q) => q.p.home).y];
    // arcs from my pin to every other one, all bending the same way
    const arcs = pins.filter((q) => !q.p.home).map(({ p, x, y }) => {
      const mx = (hx + x) / 2, my = (hy + y) / 2, dx = x - hx, dy = y - hy;
      return `<path class="co-line" data-i="${data.places.indexOf(p)}" pathLength="1" d="M${hx.toFixed(2)} ${hy.toFixed(2)} Q${(mx - dy * 0.2).toFixed(2)} ${(my + dx * 0.2).toFixed(2)} ${x.toFixed(2)} ${y.toFixed(2)}"/>`;
    }).join('');
    const place = labelPlacer({ x0, y0, w, h }, pins, fs);
    const people = (p) => p.people.map((q) => q.name);
    // labels are placed biggest first; the pins are then drawn biggest first too, so a small pin
    // right next to a big one (Uppsala by Stockholm) sits on top and stays visible
    const pinsSvg = pins.sort((a, b) => (b.p.home ? 1 : 0) - (a.p.home ? 1 : 0) || b.p.people.length - a.p.people.length).map(({ p, x, y, size }, i) => {
      const n = p.people.length;
      const title = `${p.name}${p.home ? ' (my base)' : ''}\n${p.institutions.join(', ')}\n${n} co-author${n > 1 ? 's' : ''}: ${people(p).join(', ')}`;
      return `<g class="co-pin${p.home ? ' home' : ''}" data-i="${data.places.indexOf(p)}" tabindex="0" role="button" aria-label="${esc(`${p.name}: ${n} co-author${n > 1 ? 's' : ''}`)}"><title>${esc(title)}</title>
        <circle cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="${(size * 1.9).toFixed(2)}" class="halo"/><circle cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="${size.toFixed(2)}" class="dot"/>
        ${place(p.name, x, y, size)}</g>`;
    }).join('');
    const svg = $('#coMapSvg'), cap = $('#coCap');
    svg.setAttribute('viewBox', `${x0.toFixed(2)} ${y0.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)}`);
    svg.innerHTML = `<path class="land" d="${land}"/>${arcs}${pinsSvg}`;
    const everyone = new Set(places.flatMap(people)), institutions = new Set(places.flatMap((p) => p.institutions));
    const countries = new Set(places.map((p) => p.country).filter(Boolean));
    const summary = `${everyone.size} co-authors · ${institutions.size} institutions · ${countries.size} ${countries.size > 1 ? 'countries' : 'country'}`;
    cap.textContent = summary;
    $('#coMap').hidden = false;
    let chosen = null;
    const choose = (i) => {
      stopPlay();
      chosen = chosen === i ? null : i;
      const p = data.places[chosen];
      svg.querySelectorAll('.co-pin').forEach((pin) => pin.classList.toggle('active', +pin.dataset.i === chosen));
      const shared = new Set(p ? p.people.flatMap((q) => q.papers) : []);
      document.querySelectorAll('#pubList li[data-p]').forEach((li) => li.classList.toggle('co-active', shared.has(+li.dataset.p)));
      if (!p) { cap.textContent = summary; return; }
      const names = p.people.map((q) => `${esc(q.name)}${q.papers.length > 1 ? ` <span class="co-n">×${q.papers.length}</span>` : ''}`).join(', ');
      cap.innerHTML = `<b>${esc(p.name)}</b>${p.home ? ' · my base' : ''} · ${esc(p.institutions.join(', '))}<br>${names} · ${shared.size} paper${shared.size > 1 ? 's' : ''} together, highlighted below`;
    };
    // ▶ the network over time: my pin first, then year by year each place's arc is drawn and its
    // pin appears, in the year of the first paper with someone there. Only when asked for; it
    // changes nothing outside the map, and a tap anywhere on the map stops it.
    const yearOf = (papers) => Math.min(...papers.map((i) => +SITE.publications[i]?.year || Infinity));
    const firstYear = new Map(data.places.map((p, i) => [i, Math.min(...p.people.map((q) => yearOf(q.papers)))]));
    const personYear = new Map();
    places.forEach((p) => p.people.forEach((q) => personYear.set(q.name, Math.min(personYear.get(q.name) ?? Infinity, yearOf(q.papers)))));
    const years = [...new Set([...personYear.values()].filter(Number.isFinite))].sort();
    const play = $('#coPlay'), playLabel = play.textContent;
    let timers = [];
    function stopPlay() {
      if (!timers.length) return;
      timers.forEach(clearTimeout); timers = [];
      svg.querySelectorAll('.hid').forEach((el) => el.classList.remove('hid'));
      play.textContent = playLabel; play.classList.remove('on'); cap.textContent = summary;
    }
    function startPlay() {
      if (chosen !== null) choose(chosen); // clear a selection first
      svg.classList.add('instant');
      svg.querySelectorAll('.co-line, .co-pin:not(.home)').forEach((el) => el.classList.add('hid'));
      svg.getBoundingClientRect(); // apply the hidden state before the transitions start
      svg.classList.remove('instant');
      play.classList.add('on');
      const papersBy = (y) => new Set(SITE.publications.map((p, i) => (+p.year <= y && places.some((pl) => pl.people.some((q) => q.papers.includes(i))) ? i : -1)).filter((i) => i >= 0)).size;
      years.forEach((y, k) => timers.push(setTimeout(() => {
        svg.querySelectorAll('.hid').forEach((el) => { if (firstYear.get(+el.dataset.i) <= y) el.classList.remove('hid'); });
        const people = [...personYear.values()].filter((v) => v <= y).length;
        play.textContent = `■ ${y}`;
        cap.textContent = `${y} · ${people} co-author${people > 1 ? 's' : ''} · ${papersBy(y)} paper${papersBy(y) > 1 ? 's' : ''}`;
      }, 400 + k * 1400)));
      timers.push(setTimeout(() => { timers = [1]; stopPlay(); }, 400 + years.length * 1400 + 1800));
    }
    play.hidden = years.length < 2;
    play.addEventListener('click', (e) => { e.stopPropagation(); if (timers.length) stopPlay(); else startPlay(); });
    svg.addEventListener('click', () => stopPlay(), true);
    svg.querySelectorAll('.co-pin').forEach((pin) => {
      pin.addEventListener('click', () => choose(+pin.dataset.i));
      pin.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choose(+pin.dataset.i); } });
    });
  } catch { /* offline or no data yet: no map, the list works as before */ }
}
new IntersectionObserver(([e], obs) => { if (e.isIntersecting) { obs.disconnect(); renderCoauthorMap(); } }, { rootMargin: '400px' }).observe($('#publications'));

/* ---------------- time-lapse ---------------- */
// `timelapse`: a whole day in 20 seconds. `timelapse year`: the four seasons in 20 seconds.
let lapsing = false;
function timelapse(mode) {
  lapsing = true;
  const saved = { hour: forcedHour, season: forcedSeason, particle: live.particle };
  const root = document.documentElement, seasons = ['winter', 'spring', 'summer', 'autumn'];
  const DURATION = 20000;
  if (mode === 'year') live.particle = null; // show each season's own snow, petals or leaves
  clockPaused = true;
  root.classList.add('timelapse');
  // A plain timer (not animation frames), so it always ends after 20 s, even in a background tab.
  // About 15 pictures a second is plenty, and kind to phones.
  const t0 = performance.now();
  const step = () => {
    const k = Math.min(1, (performance.now() - t0) / DURATION);
    if (mode === 'year') {
      forcedSeason = seasons[Math.min(3, Math.floor(k * 4))];
      forcedHour = skyPreset('day');
      $('#clock').textContent = forcedSeason;
    } else {
      forcedHour = (k * 24) % 24;
      $('#clock').textContent = fmtHour(forcedHour);
      $('#greet').textContent = greeting(forcedHour);
    }
    paintSky();
    if (k < 1) return setTimeout(step, 66);
    forcedHour = saved.hour; forcedSeason = saved.season; live.particle = saved.particle;
    clockPaused = false;
    root.classList.remove('timelapse');
    paintSky(); tickClock();
    lapsing = false;
  };
  step();
}

COMMANDS.timelapse = (arg) => {
  if (lapsing) return 'A time-lapse is already running. Look up.';
  if (reduceMotion) return 'This one needs animations, which are turned off on your device.';
  if (arg && arg !== 'year') return 'Usage: timelapse | timelapse year';
  earnBadge('time');
  closeGps();
  scrollTo({ top: 0, behavior: 'smooth' });
  setTimeout(() => timelapse(arg), 600);
  return arg === 'year' ? 'Winter, spring, summer, autumn: here we go.' : 'Midnight to midnight in 20 seconds…';
};

/* ---------------- screensaver ---------------- */
// After a minute without any input, while the top of the page is on screen, the text and menu
// fade away and only the live landscape remains. Any movement brings them back.
const IDLE_MS = params.has('screensaver') ? 3000 : 60000; // preview: ?screensaver starts after 3 seconds
let idleTimer = 0;
function wake() {
  document.documentElement.classList.remove('screensaver');
  clearTimeout(idleTimer);
  idleTimer = setTimeout(() => {
    const atTop = scrollY < innerHeight * 0.3;
    if (atTop && gps.hidden && !document.hidden) document.documentElement.classList.add('screensaver');
    else wake(); // try again later
  }, IDLE_MS);
}
['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart', 'scroll'].forEach((ev) => addEventListener(ev, wake, { passive: true }));
wake();

// this file ran to its end (the build checks this in a real browser)
document.documentElement.dataset.boot += ' maps';
