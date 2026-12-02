// Figures rebuilt from real run data: the FaunaCodec deer clip (H.264 run) and the FovCon Inter4K window 0878.
// They play as the page scrolls: each figure's frame follows its position in the viewport, so nothing moves
// unless the reader scrolls. Every figure is readable without this script, on its still frame.
(() => {
  const pad2 = (n) => String(n).padStart(2, '0');
  const pad3 = (n) => String(n).padStart(3, '0');
  const clamp = (v) => Math.min(1, Math.max(0, v));
  const pingpong = (k, n) => { k = Math.floor(k) % (2 * n - 2); return k < n ? k : 2 * n - 2 - k; };
  const figs = [];

  // 0 when the figure's top reaches 85% down the screen, 1 when its bottom rises to 40%.
  const through = (el) => {
    const r = el.getBoundingClientRect(), vh = window.innerHeight;
    return clamp((0.85 * vh - r.top) / (0.45 * vh + r.height));
  };

  // Preload a numbered frame sequence; resolves once every frame has decoded.
  const loadSeq = (prefix, count) => Promise.all(Array.from({ length: count }, (_, i) => {
    const im = new Image(); im.src = `assets/fv/${prefix}${pad2(i)}.webp`;
    return im.decode().then(() => im.src).catch(() => im.src);
  }));

  // Hero: the FovCon window plays under the lens as the page leaves the first screen.
  const hero = document.querySelector('.viewer');
  if (hero) {
    const base = hero.querySelector('.fovea__base'), lens = hero.querySelector('.fovea__lens');
    const f = {
      progress: () => clamp(window.scrollY / Math.max(1, hero.offsetTop + hero.offsetHeight)),
      seek(p) { const i = pingpong(p * 45, 16); if (i !== this.i) { this.i = i; base.src = this.b[i]; lens.src = this.s[i]; } },
    };
    figs.push(f);
    window.addEventListener('load', () => Promise.all([loadSeq('b', 16), loadSeq('s', 16)]).then(([b, s]) => { f.b = b; f.s = s; f.ready = true; update(); }));
  }

  // FaunaCodec, deployment chain: the archive travels from the field to the browser.
  const chain = document.querySelector('[data-anim="chain"]');
  if (chain) figs.push({ ready: true, progress: () => through(chain), seek(p) { chain.style.setProperty('--p', p.toFixed(4)); } });

  // FaunaCodec, on the camera.
  const edge = document.querySelector('[data-anim="edge"]');
  if (edge) {
    const q = (s) => edge.querySelector(s);
    const cam = q('[data-cam]'), box = q('[data-box]'), roi = q('[data-roi]'), bg = q('[data-bg]');
    const fr = q('[data-frame]'), src = q('[data-src]'), rk = q('[data-rk]'), bk = q('[data-bk]'), head = q('[data-head]');
    const ticks = [...edge.querySelectorAll('.sched .t')];
    const meters = {}, counts = {};
    edge.querySelectorAll('[data-m]').forEach((m) => { meters[m.dataset.m] = m; });
    edge.querySelectorAll('[data-c]').forEach((c) => { counts[c.dataset.c] = c; });
    const f = {
      progress: () => through(edge),
      seek(p) { const n = this.d.steps.length, k = Math.round(p * (n - 1)); if (k !== this.f) { this.f = k; this.draw(k); } },
      draw(k) {
        const d = this.d, s = d.steps[k], C = d.cols;
        const at = (i, rows) => `${(i % C) * 100 / (C - 1)}% ${rows > 1 ? Math.floor(i / C) * 100 / (rows - 1) : 0}%`;
        cam.style.backgroundPosition = at(k, d.rows.cam);
        if (s.r >= 0) roi.style.backgroundPosition = at(s.r, d.rows.roi);
        if (s.b >= 0) bg.style.backgroundPosition = at(s.b, d.rows.bg);
        roi.classList.toggle('is-new', s.rk); bg.classList.toggle('is-new', s.bk);
        if (s.box) {
          box.setAttribute('x', Math.round(s.box[0] * 1280)); box.setAttribute('y', Math.round(s.box[1] * 720));
          box.setAttribute('width', Math.round((s.box[2] - s.box[0]) * 1280)); box.setAttribute('height', Math.round((s.box[3] - s.box[1]) * 720));
        }
        box.classList.toggle('is-det', k % 15 === 0);
        fr.textContent = `frame ${pad3(k)}`;
        src.textContent = s.conf == null ? 'no animal' : `${k % 15 === 0 ? 'detector' : 'tracked'}, conf ${s.conf.toFixed(2)}`;
        const r = this.roiCum[k], b = this.bgCum[k];
        rk.textContent = r; bk.textContent = b;
        const x = ((k + 0.5) * 300 / d.steps.length).toFixed(2);
        head.setAttribute('x1', x); head.setAttribute('x2', x);
        for (const tk of ticks) tk.classList.toggle('fut', +tk.dataset.f > k);
        const set = (key, v, tot) => { meters[key].style.transform = `scaleX(${(v / tot).toFixed(4)})`; counts[key].textContent = `${v}/${tot}`; };
        set('roi', r, d.roi_total); set('bg', b, d.bg_total);
        set('fd', k + 1, d.frames_total); set('det', k + 1, d.frames_total);
      },
    };
    try {
      const d = JSON.parse(document.getElementById('edge-data').textContent);
      f.d = d; f.f = -1; f.roiCum = []; f.bgCum = [];
      let r = 0, b = 0;
      for (const s of d.steps) { if (s.rk) r++; if (s.bk) b++; f.roiCum.push(r); f.bgCum.push(b); }
      f.ready = true;
    } catch (e) { /* the still frame stays */ }
    figs.push(f);
  }

  // FaunaCodec, on the server: the rebuilt tiles fill in, then the composite row.
  const lanes = document.querySelector('[data-anim="lanes"]');
  if (lanes) {
    const order = [
      ...lanes.querySelectorAll('tbody tr:nth-child(1) td.made'),
      ...lanes.querySelectorAll('tbody tr:nth-child(2) td.made'),
      ...lanes.querySelectorAll('tbody tr:nth-child(3) td'),
    ];
    figs.push({
      ready: true, shown: -1,
      progress: () => through(lanes),
      seek(p) {
        const shown = Math.round(p * order.length);
        if (shown === this.shown) return;
        this.shown = shown;
        order.forEach((td, i) => td.classList.toggle('is-off', i >= shown));
      },
    });
  }

  // FovCon pipeline: the gaze point travels and the window plays as the figure passes.
  const pipe = document.querySelector('[data-anim="pipe"]');
  if (pipe) {
    const imgs = { l: [...pipe.querySelectorAll('img[data-seq="l"]')], b: [...pipe.querySelectorAll('img[data-seq="b"]')], s: [...pipe.querySelectorAll('img[data-seq="s"]')] };
    const pz = { b: pipe.querySelector('[data-pz="b"]'), s: pipe.querySelector('[data-pz="s"]') };
    const gaze = pipe.querySelector('[data-gaze]');
    const place = (x, y) => {
      gaze.style.setProperty('--x', `${x}%`); gaze.style.setProperty('--y', `${y}%`);
      const pos = `${x.toFixed(2)}% ${y.toFixed(2)}%`;
      pz.b.style.backgroundPosition = pos; pz.s.style.backgroundPosition = pos;
    };
    place(58, 52);
    const f = {
      progress: () => through(pipe),
      seek(p) {
        const t = p * Math.PI * 3;
        place(50 + 30 * Math.sin(t * 0.9), 55 + 22 * Math.sin(t * 1.4 + 1));
        const i = pingpong(p * 60, 16);
        if (i === this.i) return;
        this.i = i;
        for (const k of ['l', 'b', 's']) for (const im of imgs[k]) im.src = this.seq[k][i];
        pz.b.style.backgroundImage = `url(${this.seq.b[i]})`; pz.s.style.backgroundImage = `url(${this.seq.s[i]})`;
      },
    };
    figs.push(f);
    window.addEventListener('load', () => Promise.all([loadSeq('l', 16), loadSeq('b', 16), loadSeq('s', 16)]).then(([l, b, s]) => { f.seq = { l, b, s }; f.ready = true; update(); }));
  }

  // One read of the layout per frame, only when the page has scrolled or resized.
  let queued = false;
  function update() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; for (const f of figs) if (f.ready) f.seek(f.progress()); });
  }
  window.addEventListener('scroll', update, { passive: true });
  window.addEventListener('resize', update);
  update();
})();
