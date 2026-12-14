/* lens.js: a magnifying glass for the landscape.

   Most of what happens in the scene is 10 to 20 pixels tall. The lens shows the spot under the mouse
   (or, on a phone, under a finger that presses and holds) three times as large, live.

   How: the lens holds a second copy of the whole scene (the "world" layer from script.js), three times
   as big and shifted so that the spot under the pointer sits in the middle of the glass. The copy lives
   in a shadow root, so none of the other scripts ever find it; it gets the same style sheet. Whatever
   the scripts change in the real scene (a transform, a class, new children) is repeated in the copy, and
   the drawings on the lake's canvas are copied over on every frame. The copy only exists while the lens
   is in use, and for half a minute after.

   Needs script.js (heroWorld, $). Nothing depends on this file. */

(() => {
  const hero = $('.hero'), sheet = document.querySelector('link[rel="stylesheet"][href*="style.css"]');
  if (!hero.attachShadow || !sheet || document.querySelector('.card')) return;
  const ZOOM = 3;

  const lens = document.createElement('div');
  lens.className = 'lens'; lens.setAttribute('aria-hidden', 'true');
  hero.appendChild(lens);
  const root = lens.attachShadow({ mode: 'open' });
  // (CSS zoom lays the copy out three times as big, so it is drawn sharp everywhere; scale() is the fallback)
  const bigger = typeof CSS !== 'undefined' && CSS.supports && CSS.supports('zoom', '3') ? `zoom: ${ZOOM};` : `transform: scale(${ZOOM}); transform-origin: 0 0;`;
  root.innerHTML = `<link rel="stylesheet" href="${sheet.href}"><style>
    .lz-move, .lz-html, .lz-html > .hero { position: absolute; left: 0; top: 0; }
    .lz-html { ${bigger} }
    .lz-html > .hero { min-height: 0; }
    .world { will-change: auto !important; }
    * { pointer-events: none !important; }
    .lz-glass { position: absolute; inset: 0; border-radius: 50%; box-shadow: inset 0 0 0 1px rgba(0, 0, 0, .28), inset 0 0 22px rgba(0, 0, 0, .22); background: radial-gradient(circle at 32% 24%, rgba(255, 255, 255, .22), transparent 42%); }
  </style><div class="lz-move"><div class="lz-html"><div class="hero"></div></div></div><div class="lz-glass"></div>`;
  const move = root.querySelector('.lz-move'), html = root.querySelector('.lz-html'), holder = root.querySelector('.hero');
  let ready = false;
  root.querySelector('link').addEventListener('load', () => { ready = true; });

  /* ---- the copy of the scene, kept in step with the real one ---- */
  let mirror = null, map = new WeakMap(), canvases = [], watch = null, watchHtml = null;
  const pair = (a, b) => { // a: in the real scene, b: its copy
    map.set(a, b);
    if (a.localName === 'canvas') canvases.push([a, b]);
    for (let x = a.firstElementChild, y = b.firstElementChild; x && y; x = x.nextElementSibling, y = y.nextElementSibling) pair(x, y);
  };
  // the style rules look at <html> for the season, the weather, day or night: the copy's outermost box carries the same
  const copyHtml = () => {
    const de = document.documentElement;
    [...html.attributes].forEach((a) => { if (a.name.startsWith('data-')) html.removeAttribute(a.name); });
    [...de.attributes].forEach((a) => { if (a.name.startsWith('data-') && a.name !== 'data-boot') html.setAttribute(a.name, a.value); });
    html.className = `lz-html ${de.className}`;
  };
  function repeat(list) {
    let again = null;
    for (const m of list) {
      const copy = map.get(m.target);
      if (!copy) continue;
      if (m.type === 'attributes') {
        const v = m.target.getAttributeNS(m.attributeNamespace, m.attributeName);
        if (v === null) copy.removeAttributeNS(m.attributeNamespace, m.attributeName); else copy.setAttributeNS(m.attributeNamespace, m.attributeName, v);
      } else (again ??= new Set()).add(m.target); // children added, removed or put in another order: copy that part afresh
    }
    if (!again) return;
    for (const t of again) {
      const old = map.get(t);
      if (!old || !t.isConnected || [...again].some((o) => o !== t && o.contains(t))) continue;
      const fresh = t.cloneNode(true);
      canvases = canvases.filter(([a]) => !t.contains(a));
      old.replaceWith(fresh);
      pair(t, fresh);
      if (t === heroWorld) mirror = fresh;
    }
  }
  function build() {
    map = new WeakMap(); canvases = [];
    mirror = heroWorld.cloneNode(true);
    holder.replaceChildren(mirror);
    pair(heroWorld, mirror);
    copyHtml();
    watch = new MutationObserver(repeat);
    watch.observe(heroWorld, { attributes: true, childList: true, subtree: true });
    watchHtml = new MutationObserver((list) => { if (list.some((m) => m.attributeName !== 'style')) copyHtml(); });
    watchHtml.observe(document.documentElement, { attributes: true });
  }
  function takeDown() {
    if (!mirror || shown) return;
    watch.disconnect(); watchHtml.disconnect();
    holder.replaceChildren();
    mirror = null; canvases = [];
  }
  // the copy's CSS animations start when it is made: set each to where the real one is (the skater, the boat, the clouds)
  function inStep() {
    try {
      const mine = new Map();
      for (const a of mirror.getAnimations({ subtree: true })) {
        const t = a.effect && a.effect.target;
        if (t && a.animationName) mine.set(t, (mine.get(t) || []).concat(a));
      }
      for (const a of heroWorld.getAnimations({ subtree: true })) {
        const t = a.effect && a.effect.target, copy = t && map.get(t);
        if (!copy || !a.animationName || a.currentTime === null) continue;
        const b = (mine.get(copy) || []).find((x) => x.animationName === a.animationName && x.effect.pseudoElement === a.effect.pseudoElement);
        if (b) b.currentTime = a.currentTime;
      }
    } catch { /* an older browser: the copy just runs in its own time */ }
  }
  // what is drawn on a canvas isn't part of the page: copy the waves on the lake and the flock of birds on every frame
  let raf = 0;
  function frame() {
    raf = 0;
    if (!shown) return;
    for (const [a, b] of canvases) {
      if (!(a.id === 'ripples' || a.id === 'flock') || a.hidden || !a.width || !a.height) continue;
      if (b.width !== a.width || b.height !== a.height) { b.width = a.width; b.height = a.height; }
      const ctx = b.getContext('2d');
      ctx.clearRect(0, 0, b.width, b.height);
      ctx.drawImage(a, 0, 0);
    }
    raf = requestAnimationFrame(frame);
  }

  /* ---- showing it ---- */
  let shown = false, pending = 0, idle = 0, at = null;
  function place() { // at: [x, y, above] in the window; above: the glass sits above the finger, not on it
    const r = hero.getBoundingClientRect(), d = lens.offsetWidth, px = at[0] - r.left, py = at[1] - r.top;
    const lx = Math.max(4 - d / 2, Math.min(r.width - d / 2 - 4, px - d / 2));
    const ly = at[2] ? Math.max(4, py - d - 36) : py - d / 2;
    lens.style.transform = `translate3d(${lx.toFixed(1)}px, ${ly.toFixed(1)}px, 0)`;
    move.style.transform = `translate(${(d / 2 - ZOOM * px).toFixed(1)}px, ${(d / 2 - ZOOM * py).toFixed(1)}px)`;
    if (holder.__w !== r.width || holder.__h !== r.height) { holder.__w = r.width; holder.__h = r.height; holder.style.width = `${r.width}px`; holder.style.height = `${r.height}px`; }
  }
  function show(x, y, above) {
    at = [x, y, above];
    clearTimeout(idle);
    if (!mirror) build();
    place();
    if (shown || pending) return;
    const open = () => {
      pending = 0;
      if (!ready) { pending = setTimeout(open, 80); return; } // the copy's style sheet is still on its way
      shown = true;
      lens.classList.add('on');
      inStep();
      if (!raf) raf = requestAnimationFrame(frame);
    };
    pending = setTimeout(open, above ? 0 : 130); // (with the mouse: not for a pointer that is only passing through)
  }
  function hide() {
    clearTimeout(pending); pending = 0;
    shown = false;
    lens.classList.remove('on');
    clearTimeout(idle);
    idle = setTimeout(takeDown, 30000);
  }
  addEventListener('resize', () => { if (shown) hide(); });

  /* ---- the mouse: the lens follows it over the scene (not over the text) ---- */
  let on = true;
  try { on = localStorage.getItem('lens') !== 'off'; } catch { /* private mode */ }
  hero.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    if (!on || e.buttons || e.target.closest('.hero-text, a, button, input')) { if (shown || pending) hide(); return; }
    show(e.clientX, e.clientY, false);
  });
  hero.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse' && (shown || pending)) hide(); });
  addEventListener('scroll', () => { if (shown && !holding) hide(); }, { passive: true });
  // a small button in the corner turns it off and on (remembered)
  const btn = document.createElement('button');
  btn.type = 'button'; btn.className = 'lens-btn';
  btn.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M15.5 15.5 L21 21" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>';
  const label = () => { btn.setAttribute('aria-pressed', String(on)); btn.title = on ? 'Magnifying glass: on' : 'Magnifying glass: off'; btn.setAttribute('aria-label', btn.title); };
  label();
  btn.addEventListener('click', () => {
    on = !on; label();
    try { localStorage.setItem('lens', on ? 'on' : 'off'); } catch { /* private mode */ }
    if (!on) hide();
  });
  hero.appendChild(btn);

  /* ---- a finger: press and hold, then move ---- */
  let down = null, holdTimer = 0, holding = false, noClick = false;
  const letGo = () => { clearTimeout(holdTimer); down = null; if (holding) { holding = false; hide(); noClick = true; setTimeout(() => { noClick = false; }, 450); } };
  hero.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') return;
    if (!e.isPrimary || e.target.closest('.hero-text, a, button, input')) { letGo(); return; }
    down = { id: e.pointerId, x: e.clientX, y: e.clientY };
    clearTimeout(holdTimer);
    holdTimer = setTimeout(() => { if (down) { holding = true; show(down.x, down.y, true); } }, 380);
  });
  document.addEventListener('pointermove', (e) => {
    if (!down || e.pointerId !== down.id) return;
    if (holding) { e.stopPropagation(); show(e.clientX, e.clientY, true); } // (the scene must not slide sideways meanwhile)
    else if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > 9) letGo(); // a swipe after all
  }, true);
  document.addEventListener('pointerup', (e) => { if (down && e.pointerId === down.id) letGo(); }, true);
  document.addEventListener('pointercancel', (e) => { if (down && e.pointerId === down.id) letGo(); }, true);
  hero.addEventListener('touchmove', (e) => { if (holding && e.cancelable) e.preventDefault(); }, { passive: false }); // nor the page scroll
  hero.addEventListener('contextmenu', (e) => { if (down || holding) e.preventDefault(); });
  document.addEventListener('click', (e) => { if (noClick) { noClick = false; e.stopPropagation(); e.preventDefault(); } }, true); // lifting the finger is not a tap
  // the first time on a phone: say that it is there
  setTimeout(() => {
    try { if (!matchMedia('(hover: none)').matches || localStorage.getItem('lensHint')) return; localStorage.setItem('lensHint', '1'); } catch { return; }
    if (typeof toast === 'function') toast('Press and hold the landscape to look closer.');
  }, 9000);
})();

document.documentElement.dataset.boot += ' lens';
