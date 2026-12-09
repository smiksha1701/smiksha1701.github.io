// Project-page figures rebuilt from real run data: the FaunaCodec deer clip (H.264 run), the FovCon Inter4K
// window 0878 and the HOIDiNi baseline samples rendered in Blender. Each figure plays while it is on screen and
// has a Pause button. With reduced motion turned on in the system, each plays once and stops, with a Replay button.
// Every figure is readable without this script, on its still frame.
(() => {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const pad2 = (n) => String(n).padStart(2, '0');
  const pad3 = (n) => String(n).padStart(3, '0');
  const clamp = (v) => Math.min(1, Math.max(0, v));
  const pingpong = (k, n) => { k = Math.floor(k) % (2 * n - 2); return k < n ? k : 2 * n - 2 - k; };
  const figs = [];

  const add = (el, f) => {
    f.el = el; f.t = 0; f.visible = false; f.paused = false;
    const btn = el.querySelector('.motion');
    f.label = () => { if (btn) { btn.textContent = f.done ? 'Replay' : f.paused ? 'Play' : 'Pause'; btn.setAttribute('aria-pressed', String(f.paused)); } };
    if (btn) {
      btn.hidden = false;
      btn.addEventListener('click', () => {
        if (f.done) { f.done = false; f.paused = false; f.t = 0; } else f.paused = !f.paused;
        f.label();
      });
    }
    figs.push(f);
    return f;
  };

  const io = new IntersectionObserver((entries) => {
    for (const e of entries) { const f = figs.find((x) => x.el === e.target); if (f) f.visible = e.isIntersecting; }
  }, { threshold: 0.25 });

  let last = performance.now();
  const loop = (now) => {
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    for (const f of figs) {
      if (!f.ready || !f.visible || f.paused || f.done) continue;
      f.t += dt;
      if (f.t >= f.dur) {
        if (reduce.matches) { f.t = f.dur - 0.001; f.done = true; f.label(); } else f.t %= f.dur;
      }
      f.draw(f.t);
    }
    requestAnimationFrame(loop);
  };

  const loadSeq = (urls) => Promise.all(urls.map((u) => { const im = new Image(); im.src = u; return im.decode().then(() => u).catch(() => u); }));

  // A plain frame sequence (the Blender renders).
  document.querySelectorAll('[data-anim="seq"]').forEach((el) => {
    const img = el.querySelector('img'), n = +el.dataset.count, fps = +el.dataset.fps || 10, base = el.dataset.src;
    const urls = Array.from({ length: n }, (_, i) => `${base}${pad2(i)}.webp`);
    const f = add(el, { dur: n / fps, draw(t) { const i = Math.min(n - 1, Math.floor(t * fps)); if (i !== this.i) { this.i = i; img.src = urls[i]; } } });
    window.addEventListener('load', () => loadSeq(urls).then(() => { f.ready = true; }));
  });

  // FaunaCodec, deployment chain: the archive travels from the field to the browser.
  const chain = document.querySelector('[data-anim="chain"]');
  if (chain) {
    add(chain, {
      ready: true, dur: 6,
      draw(t) {
        const ease = (x) => x * x * (3 - 2 * x);
        const leg = clamp((t - 0.4) / 4.6) * 3, k = Math.min(2, Math.floor(leg));
        chain.style.setProperty('--p', ((k + ease(clamp(leg - k))) / 3).toFixed(4));
        chain.classList.toggle('is-arrived', t > 5.3);
      },
    });
  }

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
    const f = add(edge, {
      draw(t) { const n = this.d.steps.length, k = Math.min(n - 1, Math.floor(t * 15)); if (k !== this.f) { this.f = k; this.frame(k); } },
      frame(k) {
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
    });
    try {
      const d = JSON.parse(document.getElementById('edge-data').textContent);
      f.d = d; f.f = -1; f.roiCum = []; f.bgCum = []; f.dur = (d.steps.length + 18) / 15;
      let r = 0, b = 0;
      for (const s of d.steps) { if (s.rk) r++; if (s.bk) b++; f.roiCum.push(r); f.bgCum.push(b); }
      f.ready = true;
    } catch (e) { /* the still frame stays */ }
  }

  // FaunaCodec, on the server: the rebuilt tiles fill in, then the composite row.
  const lanes = document.querySelector('[data-anim="lanes"]');
  if (lanes) {
    const order = [
      ...lanes.querySelectorAll('tbody tr:nth-child(1) td.made'),
      ...lanes.querySelectorAll('tbody tr:nth-child(2) td.made'),
      ...lanes.querySelectorAll('tbody tr:nth-child(3) td'),
    ];
    add(lanes, {
      ready: true, dur: 9, shown: -1,
      draw(t) {
        const shown = t < 0.8 ? 0 : Math.min(order.length, Math.floor((t - 0.8) / 0.32) + 1);
        if (shown === this.shown) return;
        this.shown = shown;
        order.forEach((td, i) => td.classList.toggle('is-off', i >= shown));
      },
    });
  }

  // FovCon pipeline: a gaze point travels while the window plays.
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
    const seq = (p) => Array.from({ length: 16 }, (_, i) => `assets/fv/${p}${pad2(i)}.webp`);
    const f = add(pipe, {
      dur: 12,
      draw(t) {
        const w = (2 * Math.PI * t) / 12;
        place(50 + 30 * Math.sin(w), 55 + 22 * Math.sin(2 * w + 1));
        const i = pingpong(t * 10, 16);
        if (i === this.i) return;
        this.i = i;
        for (const k of ['l', 'b', 's']) for (const im of imgs[k]) im.src = this.seq[k][i];
        pz.b.style.backgroundImage = `url(${this.seq.b[i]})`; pz.s.style.backgroundImage = `url(${this.seq.s[i]})`;
      },
    });
    window.addEventListener('load', () => Promise.all(['l', 'b', 's'].map((p) => loadSeq(seq(p)))).then(([l, b, s]) => { f.seq = { l, b, s }; f.ready = true; }));
  }

  for (const f of figs) { f.label(); io.observe(f.el); }
  requestAnimationFrame(loop);
})();
