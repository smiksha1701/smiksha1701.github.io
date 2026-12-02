// Animations rebuilt from real run data: the FaunaCodec deer clip (H.264 run) and the FovCon Inter4K window 0878.
// Every figure is readable without this script; with reduced motion each one stays on its still frame.
(() => {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const pad2 = (n) => String(n).padStart(2, '0');
  const pad3 = (n) => String(n).padStart(3, '0');
  const anims = [];

  // One loop drives every figure that is on screen and not paused.
  const add = (el, a) => {
    a.el = el; a.visible = false; a.paused = false; a.t = 0;
    const btn = el.querySelector('.motion');
    if (btn) {
      btn.hidden = false;
      btn.addEventListener('click', () => {
        a.paused = !a.paused;
        btn.setAttribute('aria-pressed', String(a.paused));
        btn.textContent = a.paused ? 'Play' : 'Pause';
        el.classList.toggle('is-paused', a.paused);
      });
    }
    anims.push(a);
    return a;
  };

  const io = new IntersectionObserver((entries) => {
    for (const e of entries) { const a = anims.find((x) => x.el === e.target); if (a) a.visible = e.isIntersecting; }
  }, { rootMargin: '80px' });

  let last = performance.now();
  const loop = (now) => {
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (!reduce.matches) for (const a of anims) if (a.visible && !a.paused && a.ready) { a.t += dt; a.tick(a.t); }
    requestAnimationFrame(loop);
  };

  // Preload a numbered frame sequence; resolves once every frame has decoded.
  const loadSeq = (prefix, count) => Promise.all(Array.from({ length: count }, (_, i) => {
    const im = new Image(); im.src = `assets/fv/${prefix}${pad2(i)}.webp`;
    return im.decode().then(() => im.src).catch(() => im.src);
  }));
  const pingpong = (t, fps, n) => { const k = Math.floor(t * fps) % (2 * n - 2); return k < n ? k : 2 * n - 2 - k; };

  // Hero: the FovCon window plays under the lens.
  const hero = document.querySelector('.viewer');
  if (hero) {
    const base = hero.querySelector('.fovea__base'), lens = hero.querySelector('.fovea__lens');
    const a = add(hero, { tick(t) { const i = pingpong(t, 10, 16); if (i !== this.i) { this.i = i; base.src = this.b[i]; lens.src = this.s[i]; } } });
    window.addEventListener('load', () => Promise.all([loadSeq('b', 16), loadSeq('s', 16)]).then(([b, s]) => { a.b = b; a.s = s; a.ready = true; }));
    io.observe(hero);
  }

  // FaunaCodec, deployment chain: the archive travels in CSS; the button pauses it.
  const chain = document.querySelector('[data-anim="chain"]');
  if (chain) { add(chain, { tick() {} }); }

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
    const a = add(edge, {
      tick(t) {
        const d = this.d, n = d.steps.length, hold = 18;
        const f = Math.floor(t * 15) % (n + hold);
        if (f >= n || f === this.f) return;
        this.f = f; this.draw(f);
      },
      draw(f) {
        const d = this.d, s = d.steps[f], C = d.cols;
        const at = (i, rows) => `${(i % C) * 100 / (C - 1)}% ${rows > 1 ? Math.floor(i / C) * 100 / (rows - 1) : 0}%`;
        cam.style.backgroundPosition = at(f, d.rows.cam);
        if (s.r >= 0) roi.style.backgroundPosition = at(s.r, d.rows.roi);
        if (s.b >= 0) bg.style.backgroundPosition = at(s.b, d.rows.bg);
        roi.classList.toggle('is-new', s.rk); bg.classList.toggle('is-new', s.bk);
        if (s.box) {
          box.setAttribute('x', Math.round(s.box[0] * 1280)); box.setAttribute('y', Math.round(s.box[1] * 720));
          box.setAttribute('width', Math.round((s.box[2] - s.box[0]) * 1280)); box.setAttribute('height', Math.round((s.box[3] - s.box[1]) * 720));
        }
        box.classList.toggle('is-det', f % 15 === 0);
        fr.textContent = `frame ${pad3(f)}`;
        src.textContent = s.conf == null ? 'no animal' : `${f % 15 === 0 ? 'detector' : 'tracked'}, conf ${s.conf.toFixed(2)}`;
        const r = this.roiCum[f], b = this.bgCum[f];
        rk.textContent = r; bk.textContent = b;
        const x = ((f + 0.5) * 300 / d.steps.length).toFixed(2);
        head.setAttribute('x1', x); head.setAttribute('x2', x);
        for (const tk of ticks) tk.classList.toggle('fut', +tk.dataset.f > f);
        const set = (k, v, tot) => { meters[k].style.transform = `scaleX(${(v / tot).toFixed(4)})`; counts[k].textContent = `${v}/${tot}`; };
        set('roi', r, d.roi_total); set('bg', b, d.bg_total);
        set('fd', f + 1, d.frames_total); set('det', f + 1, d.frames_total);
      },
    });
    Promise.resolve().then(() => JSON.parse(document.getElementById('edge-data').textContent)).then((d) => {
      a.d = d; a.f = -1;
      let r = 0, b = 0; a.roiCum = []; a.bgCum = [];
      for (const s of d.steps) { if (s.rk) r++; if (s.bk) b++; a.roiCum.push(r); a.bgCum.push(b); }
      a.ready = true;
    }).catch(() => {});
    io.observe(edge);
  }

  // FaunaCodec, on the server: arrived tiles first, then the rebuilt ones, then the composite.
  const lanes = document.querySelector('[data-anim="lanes"]');
  if (lanes) {
    const order = [
      ...lanes.querySelectorAll('tbody tr:nth-child(1) td.made'),
      ...lanes.querySelectorAll('tbody tr:nth-child(2) td.made'),
      ...lanes.querySelectorAll('tbody tr:nth-child(3) td'),
    ];
    const a = add(lanes, {
      ready: true,
      tick(t) {
        const cyc = 10, k = t % cyc;
        const shown = k < 1 ? 0 : Math.min(order.length, Math.floor((k - 1) / 0.36) + 1);
        if (shown === this.shown) return;
        this.shown = shown;
        order.forEach((td, i) => td.classList.toggle('is-off', i >= shown));
      },
    });
    io.observe(lanes);
    reduce.addEventListener('change', () => { if (reduce.matches) order.forEach((td) => td.classList.remove('is-off')); });
    a.shown = -1;
  }

  // FovCon pipeline: a gaze point moves over the playing window.
  const pipe = document.querySelector('[data-anim="pipe"]');
  if (pipe) {
    const imgs = { l: [...pipe.querySelectorAll('img[data-seq="l"]')], b: [...pipe.querySelectorAll('img[data-seq="b"]')], s: [...pipe.querySelectorAll('img[data-seq="s"]')] };
    const pz = { b: pipe.querySelector('[data-pz="b"]'), s: pipe.querySelector('[data-pz="s"]') };
    const gaze = pipe.querySelector('[data-gaze]');
    const a = add(pipe, {
      tick(t) {
        const x = 50 + 30 * Math.sin(t * 0.45), y = 55 + 22 * Math.sin(t * 0.7 + 1);
        this.place(x, y);
        const i = pingpong(t, 10, 16);
        if (i === this.i) return;
        this.i = i;
        for (const k of ['l', 'b', 's']) for (const im of imgs[k]) im.src = this.seq[k][i];
        pz.b.style.backgroundImage = `url(${this.seq.b[i]})`; pz.s.style.backgroundImage = `url(${this.seq.s[i]})`;
      },
      place(x, y) {
        gaze.style.setProperty('--x', `${x}%`); gaze.style.setProperty('--y', `${y}%`);
        const p = `${x.toFixed(2)}% ${y.toFixed(2)}%`;
        pz.b.style.backgroundPosition = p; pz.s.style.backgroundPosition = p;
      },
    });
    a.place(58, 52);
    window.addEventListener('load', () => Promise.all([loadSeq('l', 16), loadSeq('b', 16), loadSeq('s', 16)]).then(([l, b, s]) => { a.seq = { l, b, s }; a.ready = true; }));
    io.observe(pipe);
  }

  for (const a of anims) io.observe(a.el);
  requestAnimationFrame(loop);
})();
