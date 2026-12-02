/* tobin.io
   No dependencies. The page works without this file; it adds the theme switch,
   the live figure in the intro, and the mockup review notes. */
(() => {
  'use strict';

  const root = document.documentElement;
  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => [...ctx.querySelectorAll(sel)];
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const systemDark = matchMedia('(prefers-color-scheme: dark)');

  const main = $('main');
  const sections = $$('section[data-map]', main);
  const live = Object.fromEntries($$('[data-live]').map((node) => [node.dataset.live, node]));

  /* ── Theme ─────────────────────────────────────────────── */

  const currentTheme = () => root.dataset.theme || (systemDark.matches ? 'dark' : 'light');

  $('[data-theme-toggle]')?.addEventListener('click', () => {
    const next = currentTheme() === 'dark' ? 'light' : 'dark';
    root.dataset.theme = next;
    try { localStorage.setItem('theme', next); } catch { /* private mode */ }
    syncThemeColor();
    writeChecks();
  });
  systemDark.addEventListener('change', () => { syncThemeColor(); writeChecks(); });

  // Keep the browser chrome the same colour as the page, including after a manual switch.
  function syncThemeColor() {
    const bg = getComputedStyle(root).getPropertyValue('--bg').trim();
    for (const meta of $$('meta[name="theme-color"]')) meta.content = bg;
  }

  /* ── The checks in Fig. 1 are real ─────────────────────── */

  // Resolve any CSS colour to sRGB bytes by letting a canvas parse it.
  const probe = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  function toRgb(color) {
    probe.clearRect(0, 0, 1, 1);
    probe.fillStyle = color;
    probe.fillRect(0, 0, 1, 1);
    return probe.getImageData(0, 0, 1, 1).data;
  }
  function luminance([r, g, b]) {
    const lin = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
    return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  }
  function bodyContrast() {
    // Read the tokens, not the body's computed colours: those are mid-transition right after a theme change.
    const style = getComputedStyle(root);
    const a = luminance(toRgb(style.getPropertyValue('--ink').trim()));
    const b = luminance(toRgb(style.getPropertyValue('--bg').trim()));
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  }
  function pageLinks() {
    const all = $$('a[href]').filter((a) => !a.closest('.sheet, .notes') && !a.classList.contains('note-n'));
    const dead = all.filter((a) => {
      const href = a.getAttribute('href');
      return href.startsWith('#') && href.length > 1 && !document.getElementById(href.slice(1));
    });
    return { count: all.length, ok: dead.length === 0 };
  }
  function writeChecks() {
    if (!live.checks) return;
    requestAnimationFrame(() => {
      const links = pageLinks();
      const ratio = bodyContrast();
      const mark = (ok) => `<span class="ok">${ok ? '✓' : '✗'}</span>`;
      live.checks.innerHTML = [
        `<span>${links.count} links ${mark(links.ok)}</span>`,
        `<span>contrast ${ratio.toFixed(1)} ${mark(ratio >= 7)}</span>`,
        `<span>motion ${reducedMotion.matches ? 'reduced' : 'on'} ${mark(true)}</span>`,
      ].join(' ');
    });
  }

  /* ── The sheet: this page, drawn to scale in height ────── */

  const sheet = $('.sheet');
  const SVG = 'http://www.w3.org/2000/svg';
  const make = (name, attrs, parent, text) => {
    const node = document.createElementNS(SVG, name);
    for (const [key, value] of Object.entries(attrs || {})) node.setAttribute(key, value);
    if (text != null) node.textContent = text;
    parent?.appendChild(node);
    return node;
  };
  const snap = (v) => Math.round(v) + 0.5;
  const stroke = (g, x, y, w, cls = 's-soft') =>
    make('path', { class: `${cls} d`, pathLength: 1, d: `M${snap(x)} ${snap(y)}h${Math.max(0, Math.round(w))}` }, g);
  const box = (g, x, y, w, h) =>
    make('rect', { class: 's-soft d', pathLength: 1, x: snap(x), y: snap(y), width: Math.max(0, Math.round(w)), height: Math.max(0, Math.round(h)) }, g);

  // A small wireframe for each kind of section.
  const glyph = {
    intro(g, x, y, w, h) {
      if (h < 20) return;
      const bars = h > 40 ? [0.5, 0.48, 0.3] : [0.5, 0.34];
      bars.forEach((f, i) => stroke(g, x, y + 2 + i * 7, w * f, 's-thick'));
      if (h > 30) [0.44, 0.36].forEach((f, i) => stroke(g, x, y + 8 + bars.length * 7 + i * 5, w * f));
      box(g, x + w * 0.62, y - 12, w * 0.38, h + 14);
    },
    work(g, x, y, w, h) {
      const rows = Math.min(3, Math.floor(h / 11));
      if (rows < 1) return;
      const rowHeight = h / rows;
      for (let i = 0; i < rows; i++) {
        const top = y + i * rowHeight + 2;
        make('circle', { class: 's-mid d', pathLength: 1, cx: snap(x + 3), cy: snap(top + 3), r: 3 }, g);
        stroke(g, x + 12, top + 3, w * 0.26, 's-thick');
        if (rowHeight > 16) stroke(g, x + 12, top + 11, w * 0.44);
        if (rowHeight > 24) stroke(g, x + 12, top + 16, w * 0.36);
        box(g, x + w * 0.7, top, w * 0.3, Math.max(6, Math.min(rowHeight - 8, 30)));
      }
    },
    experience(g, x, y, w, h) {
      const rows = Math.max(0, Math.min(9, Math.floor(h / 8)));
      for (let i = 0; i < rows; i++) {
        const top = y + 2 + i * (h / rows);
        stroke(g, x, top, w * 0.12);
        stroke(g, x + w * 0.2, top, w * 0.28, 's-mid');
        stroke(g, x + w * 0.56, top, w * (i % 3 === 1 ? 0.3 : 0.44));
      }
    },
    about(g, x, y, w, h) {
      const lines = Math.max(0, Math.min(6, Math.floor(h / 6)));
      for (let i = 0; i < lines; i++) stroke(g, x, y + 2 + i * 6, w * (i === lines - 1 ? 0.3 : i % 2 ? 0.5 : 0.56));
      for (let i = 0; i < Math.min(3, Math.floor(h / 12)); i++) stroke(g, x + w * 0.7, y + 2 + i * 12, w * 0.3, 's-mid');
    },
    contact(g, x, y, w, h) {
      if (h < 8) return;
      stroke(g, x, y + h * 0.5, w * 0.64, 's-thick');
    },
  };

  let svg = null;
  let viewport = null;
  let geometry = null;

  function drawSheet() {
    if (!sheet || !main) return;
    if (!svg) {
      $('.sheet-fallback', sheet)?.remove();
      svg = make('svg', { focusable: 'false' }, sheet);
    }
    const size = svg.getBoundingClientRect();
    const width = Math.round(size.width);
    const height = Math.round(size.height);
    if (!width || !height) return;

    const hidden = new Set($$('a[data-off]', svg).map((a) => a.dataset.for));
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    svg.replaceChildren();

    const gutterRight = 42;
    const gutterTop = 20;
    const x0 = 0.5;
    const y0 = gutterTop + 0.5;
    const pageWidth = width - gutterRight - 1;
    const pageHeight = height - gutterTop - 1;
    const mainBox = main.getBoundingClientRect();
    const scale = pageHeight / mainBox.height;

    geometry = {
      top: mainBox.top + scrollY,
      scale,
      y0,
      pageHeight,
      tops: sections.map((s) => s.getBoundingClientRect().top + scrollY),
    };

    // Width dimension across the top, labelled with the real viewport width.
    const dimY = 8.5;
    const label = String(innerWidth);
    const labelWidth = label.length * 5.6 + 12;
    make('path', { class: 's-dim', d: `M${x0} ${dimY}H${x0 + pageWidth}M${x0} ${dimY - 4}v8M${x0 + pageWidth} ${dimY - 4}v8` }, svg);
    make('rect', { class: 's-knock', x: x0 + pageWidth / 2 - labelWidth / 2, y: dimY - 6, width: labelWidth, height: 12 }, svg);
    make('text', { class: 's-num', x: x0 + pageWidth / 2, y: dimY + 3.2, 'text-anchor': 'middle' }, svg, label);

    const rects = sections.map((s) => s.getBoundingClientRect());
    const edges = rects.map((r) => Math.round((r.top - mainBox.top) * scale) + y0);
    edges.push(y0 + pageHeight);

    sections.forEach((section, i) => {
      const rect = rects[i];
      const top = edges[i];
      const tall = edges[i + 1] - top;
      const link = make('a', { href: `#${section.id}`, 'aria-label': `Go to ${section.dataset.map}`, 'data-for': section.id }, svg);
      if (hidden.has(section.id)) link.setAttribute('data-off', '');

      make('rect', { class: 's-hit', x: x0, y: top, width: pageWidth, height: tall }, link);
      if (i) make('path', { class: 's-line d', pathLength: 1, d: `M${x0} ${top}H${x0 + pageWidth}` }, link);
      if (tall > 18) make('text', { class: 's-label', x: x0 + 9, y: top + 14.5 }, link, section.dataset.map);
      glyph[section.dataset.kind]?.(make('g', {}, link), x0 + 9, top + 23, pageWidth - 18, tall - 32);

      // Height dimension down the right-hand side, in real pixels.
      const dimX = x0 + pageWidth + 8;
      make('path', { class: 's-dim', d: `M${dimX - 3} ${top}h6M${dimX - 3} ${top + tall}h6M${dimX} ${top}v${tall}` }, link);
      if (tall > 12) make('text', { class: 's-num', x: dimX + 6, y: top + tall / 2 + 3 }, link, Math.round(rect.height));
    });

    make('rect', { class: 's-line', x: x0, y: y0, width: pageWidth, height: pageHeight, 'pointer-events': 'none' }, svg);
    viewport = make('rect', { class: 's-view', x: x0 + 2, width: pageWidth - 4, y: y0, height: 0 }, svg);
    trackScroll();
  }

  function trackScroll() {
    if (!geometry || !viewport) return;
    const { top, scale, y0, pageHeight, tops } = geometry;
    const clamp = (v) => Math.max(0, Math.min(pageHeight, v));
    const from = clamp((scrollY - top) * scale);
    const to = clamp((scrollY + innerHeight - top) * scale);
    viewport.setAttribute('y', y0 + from + 2);
    viewport.setAttribute('height', Math.max(0, to - from - 4));

    // The current section is the last one whose top has passed 40% of the way down the screen.
    const line = scrollY + innerHeight * 0.4;
    let current = sections[0];
    sections.forEach((section, i) => { if (tops[i] <= line) current = section; });
    for (const a of $$('a[data-for]', svg)) a.toggleAttribute('aria-current', a.dataset.for === current.id);
    for (const a of $$('.top nav a')) {
      if (a.getAttribute('href') === `#${current.id}`) a.setAttribute('aria-current', 'location');
      else a.removeAttribute('aria-current');
    }
  }

  function writeMeasurements() {
    if (live.count) live.count.textContent = sections.length;
    if (live.names) live.names.textContent = sections.map((s) => s.dataset.map.toLowerCase()).join(', ');
    if (live.size) live.size.textContent = `${innerWidth} × ${Math.round(root.scrollHeight)} px`;
    if (live.viewport) live.viewport.textContent = `${innerWidth} × ${innerHeight}`;
  }

  let queued = false;
  function refresh() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      writeMeasurements();
      drawSheet();
    });
  }

  let scrolling = false;
  addEventListener('scroll', () => {
    if (scrolling) return;
    scrolling = true;
    requestAnimationFrame(() => { scrolling = false; trackScroll(); });
  }, { passive: true });
  addEventListener('resize', refresh);
  if (main && 'ResizeObserver' in window) new ResizeObserver(refresh).observe(main);
  document.fonts?.ready.then(refresh);

  /* ── Play the run ──────────────────────────────────────── */

  const steps = $$('.trace .step');
  const loop = $('.trace .loop');
  let timers = [];

  function finish() {
    timers.forEach(clearTimeout);
    timers = [];
    steps.forEach((s) => { s.removeAttribute('data-off'); s.removeAttribute('data-active'); });
    loop?.removeAttribute('data-off');
    $$('a[data-for]', svg || sheet).forEach((a) => { a.removeAttribute('data-off'); a.removeAttribute('data-drawing'); });
  }

  function play() {
    finish();
    if (reducedMotion.matches || !svg) return;

    const blocks = $$('a[data-for]', svg);
    steps.forEach((s) => s.setAttribute('data-off', ''));
    loop?.setAttribute('data-off', '');
    blocks.forEach((b) => b.setAttribute('data-off', ''));

    const at = (ms, fn) => timers.push(setTimeout(fn, ms));
    let t = 350;
    steps.forEach((step, i) => {
      at(t, () => {
        steps.forEach((s) => s.removeAttribute('data-active'));
        step.removeAttribute('data-off');
        step.setAttribute('data-active', '');
      });
      if (step.hasAttribute('data-builds')) {
        // Query again at fire time: a resize may have redrawn the sheet since play() began.
        blocks.forEach((b, j) => at(t + 250 + j * 300, () => {
          const block = $(`a[data-for="${b.dataset.for}"]`, svg);
          block?.removeAttribute('data-off');
          block?.setAttribute('data-drawing', '');
        }));
        t += 250 + blocks.length * 300;
      } else {
        t += 480;
      }
      // The loop closes once the check has run.
      if (i === steps.length - 2) at(t - 200, () => loop?.removeAttribute('data-off'));
    });
    at(t + 900, finish);
  }

  const replay = $('[data-replay]');
  if (replay) {
    replay.hidden = false;
    replay.addEventListener('click', play);
  }

  /* ── Mockup review notes (remove before launch) ────────── */

  const notes = $('[data-notes]');
  if (notes) {
    const flagged = $$('[data-note]');
    const list = $('.notes-list', notes);
    const button = $('[data-notes-toggle]', notes);

    flagged.forEach((node, i) => {
      const n = i + 1;
      node.id ||= `noted-${n}`;
      const marker = document.createElement('a');
      marker.className = 'note-n';
      marker.href = `#note-${n}`;
      marker.textContent = n;
      marker.setAttribute('aria-label', `Review note ${n}`);
      node.appendChild(marker);

      const item = document.createElement('li');
      item.id = `note-${n}`;
      const back = document.createElement('a');
      back.href = `#${node.id}`;
      back.textContent = node.dataset.note;
      item.appendChild(back);
      list.appendChild(item);
    });

    const show = (on) => {
      root.toggleAttribute('data-notes-on', on);
      list.hidden = !on;
      button.setAttribute('aria-expanded', String(on));
      button.textContent = on ? 'Hide mockup notes' : `${flagged.length} mockup notes`;
    };
    button.addEventListener('click', () => show(list.hidden));
    notes.hidden = false;
    show(new URLSearchParams(location.search).has('notes'));
  }

  /* ── Start ─────────────────────────────────────────────── */

  syncThemeColor();
  writeMeasurements();
  drawSheet();
  writeChecks();

  // Play once, the first time the figure is actually on screen.
  const figure = $('#run');
  if (figure && svg && !reducedMotion.matches && 'IntersectionObserver' in window) {
    const seen = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      seen.disconnect();
      play();
    }, { threshold: 0.35 });
    seen.observe(figure);
  }
})();
