/* 外教口语 page: the voice ribbon in the hero, portrait placeholders, chat links. */
(() => {
  const hero = document.querySelector('.sp-hero');
  if (!hero) return;
  const canvas = hero.querySelector('.sp-wave');
  const ctx = canvas.getContext('2d');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const LINES = 64;
  let W = 0, H = 0, clock = 7.2, energy = 1, last = 0, frame = 0, liveUntil = performance.now() + 4200;

  function size() {
    const box = hero.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
    W = box.width; H = box.height;
    canvas.width = Math.round(W*dpr); canvas.height = Math.round(H*dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a)/(b - a))); return t*t*(3 - 2*t); };
  function draw() {
    ctx.clearRect(0, 0, W, H);
    const phone = W <= 760, low = phone ? H - 104 : H*.93, high = phone ? H - 112 : H*.54, tall = phone ? 88 : Math.min(H*.42, 290), step = phone ? 5 : 8;
    const ink = ctx.createLinearGradient(0, 0, W, 0);
    ink.addColorStop(0, '#01216900'); ink.addColorStop(.06, '#012169'); ink.addColorStop(.5, '#01549a'); ink.addColorStop(.76, '#007c8c'); ink.addColorStop(1, '#012169');
    ctx.strokeStyle = ink; ctx.lineJoin = 'round';
    for (let i = 0; i < LINES; i++) {
      const u = i/(LINES - 1)*2 - 1, edge = Math.abs(u);
      ctx.globalAlpha = .2 + .6*Math.pow(edge, 4) + .12*(1 - edge); ctx.lineWidth = edge > .985 ? 2.2 : 1.1;
      ctx.beginPath();
      for (let x = -step; x <= W + step; x += step) {
        const t = x/W;
        const grow = .012 + Math.pow(smooth(phone ? -.1 : .2, 1.04, t), 1.5);
        const twist = Math.sin(t*7.4 - clock*.55), sway = Math.sin(t*5.1 - clock*.8 + 1.3), beat = Math.sin(t*23 - clock*1.9 + u*1.1)*Math.sin(t*9.3 + clock*.4);
        const y = low + (high - low)*smooth(.36, .92, t) + tall*grow*(u*twist*.92 + sway*.34 + beat*.17);
        if (x < 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  function tick(now) {
    frame = 0;
    const dt = Math.min(.05, (now - (last || now))/1000); last = now;
    const goal = now < liveUntil ? 1 : 0;
    energy += (goal - energy)*(1 - Math.exp(-dt*1.8));
    clock += dt*energy*1.25;
    draw();
    // The ribbon settles by itself after a few seconds and only moves again when someone interacts.
    if (goal || energy > .02) wake(); else last = 0;
  }
  function wake() { if (!frame && !document.hidden) frame = requestAnimationFrame(tick); }

  hero.addEventListener('pointermove', event => {
    if (reduced.matches || event.pointerType === 'touch') return;
    liveUntil = performance.now() + 900; wake();
  });
  new ResizeObserver(() => { size(); draw(); }).observe(hero);
  document.addEventListener('visibilitychange', () => { last = 0; wake(); });

  /* Portrait placeholders: a different voice print for each teacher until a photo is added. */
  const tones = [['#6db4e6', '#12519a', '#ffffff'], ['#3fb3b8', '#04606f', '#ffffff'], ['#7f9fe8', '#1b2f86', '#ffffff']];
  document.querySelectorAll('.sp-grid:not([hidden]) .sp-photo canvas').forEach((face, k) => {
    const g = face.getContext('2d'), w = face.width = 720, h = face.height = 1080, [top, low, line] = tones[k % 3];
    const wash = g.createLinearGradient(0, 0, w*.4, h); wash.addColorStop(0, top); wash.addColorStop(.75, low); g.fillStyle = wash; g.fillRect(0, 0, w, h);
    const cx = w*(.5 + .05*(k - 1)), cy = h*.33;
    // Three translucent echoes behind the rings give the print some depth.
    for (let e = 3; e > 0; e--) { g.globalAlpha = .10; g.fillStyle = '#fff'; ring(g, cx, cy, e*13 + 4, k); g.fill(); }
    g.strokeStyle = line; g.lineWidth = 1.7;
    for (let r = 1; r <= 58; r++) { g.globalAlpha = Math.max(.08, .85 - r*.0135); ring(g, cx, cy, r, k); g.stroke(); }
  });
  function ring(g, cx, cy, r, k) {
    g.beginPath();
    for (let a = 0; a <= 360; a += 3) {
      const q = a*Math.PI/180, s = r/40;
      const d = r*10.4*(1 + s*.13*Math.sin(q*(3 + k) + r*.13 + k*2) + s*.07*Math.sin(q*(5 + k*2) - r*.21) + .03*Math.sin(q*11 + r*.5 + k));
      const x = cx + d*Math.cos(q), y = cy + d*1.1*Math.sin(q);
      if (a) g.lineTo(x, y); else g.moveTo(x, y);
    }
    g.closePath();
  }

  /* Situations: on wide screens one is always open; on phones each opens and closes in place. */
  const scenes = document.querySelector('.sp-scenes');
  if (scenes) {
    const wide = matchMedia('(min-width:900px)'), tabs = [...scenes.querySelectorAll('h3 button')];
    const set = (tab, on) => { tab.setAttribute('aria-expanded', on); document.getElementById(tab.getAttribute('aria-controls')).classList.toggle('is-open', on); };
    const only = tab => tabs.forEach(other => set(other, other === tab));
    const isOpen = tab => tab.getAttribute('aria-expanded') === 'true';
    tabs.forEach(tab => tab.addEventListener('click', () => wide.matches ? only(tab) : set(tab, !isOpen(tab))));
    wide.addEventListener('change', () => { if (wide.matches) only(tabs.find(isOpen) || tabs[0]); });
    only(tabs[0]); scenes.classList.add('is-live');
  }

  /* Chat buttons open the site's own help panel; without it the link still opens the chat page. */
  document.querySelectorAll('[data-open-chat]').forEach(link => link.addEventListener('click', event => {
    const launcher = document.querySelector('.support-launcher'), panel = document.querySelector('.chat-panel');
    if (!launcher || !panel) return;
    event.preventDefault();
    if (panel.hidden) launcher.click();
    panel.querySelector('.support-chat').focus();
  }));

  size(); if (reduced.matches) draw(); else wake();
})();
