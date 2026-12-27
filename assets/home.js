/* Homepage globe: a real-time Earth (one WebGL shader, no libraries).
   It turns continuously and carries a label for every study destination, in the page's language.
   Drag to spin it any way round. Choosing a place in the list flies there and stays; the button beside it opens the page. */
(() => {
  const EN = document.documentElement.lang === 'en';
  const ASSETS = document.currentScript.src.replace(/home\.js.*$/, '');
  const hero = document.querySelector('.world');
  if (!hero) return;
  const canvas = hero.querySelector('.world-globe');
  const overlay = hero.querySelector('.world-lines');
  const stage = hero.querySelector('.world-stage');
  const toggle = hero.querySelector('.world-toggle');
  const steps = [...hero.querySelectorAll('[data-turn]')];
  const links = [...hero.querySelectorAll('.world-go button')];
  const go = hero.querySelector('.world-link'), goText = go.firstElementChild, goAll = [go.getAttribute('href'), goText.textContent];
  const ctx = overlay.getContext('2d');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const RAD = Math.PI / 180;
  const SPIN = 6;        // degrees per second while destinations face the viewer
  const SPIN_OCEAN = 15; // faster across empty ocean
  const DWELL = 1900;    // how long one destination stays highlighted

  const toVec = (lat, lon) => [Math.cos(lat*RAD)*Math.sin(lon*RAD), Math.sin(lat*RAD), Math.cos(lat*RAD)*Math.cos(lon*RAD)];
  const spots = [...hero.querySelectorAll('.spot')].map(el => ({
    el, page: el.dataset.page, lat: +el.dataset.lat, lon: +el.dataset.lon, vec: toVec(+el.dataset.lat, +el.dataset.lon),
    word: el.querySelector('.spot-word'), tag: el.querySelector('.spot-tag'), side: el.className.match(/spot-(left|right|top)/)[1], hellos: el.dataset.hello.split('|').map(h => h.split(':')), turn: 0, seen: 0, view: [0, 0, -1]
  }));
  spots.forEach(s => { s.at = s.side; });
  const origin = spots.find(s => s.page === 'china');

  // The camera leans north over Europe and America, south over Australia and New Zealand.
  const LEAN = [[-180,-6],[-150,12],[-100,27],[0,27],[60,20],[104,11],[135,3],[172,-13],[180,-12]];
  const wrap = lon => ((lon + 180) % 360 + 360) % 360 - 180;
  function leanFor(lon) {
    lon = wrap(lon);
    const i = LEAN.findIndex((p, k) => k && lon <= p[0]);
    const [x0, y0] = LEAN[i-1], [x1, y1] = LEAN[i], t = (lon - x0)/(x1 - x0);
    return y0 + (y1 - y0)*(.5 - Math.cos(Math.PI*t)/2);
  }
  const ease = t => t < .5 ? 4*t*t*t : 1 - Math.pow(-2*t + 2, 3)/2;

  const view = { lon: 128, tilt: leanFor(128) };
  let W = 0, H = 0, dpr = 1, gpr = 1, quality = 1, settled = false, cx = 0, cy = 0, R = 0;
  const slow = { sum: 0, n: 0, before: 0, quality: 1 };
  let speed = 0, tiltSpeed = 0, flight = null, active = null, dwellUntil = 0, restUntil = 0, last = 0;
  let paused = reduced.matches, held = null, chosen = null, overGlobe = false, drag = null, dragged = false;
  let gapX = 13, visible = true, frame = 0, gl = null, uniforms = null, ready = false;

  const measure = s => { s.w = s.tag.offsetWidth; s.h = s.tag.offsetHeight; };
  function layout() {
    const box = hero.getBoundingClientRect(), spot = stage.getBoundingClientRect();
    W = box.width; H = box.height;
    dpr = Math.min(devicePixelRatio || 1, 2);
    gpr = Math.min(dpr, Math.sqrt(2.6e6/(W*H)))*quality; // cap the shader's pixel count on large, dense screens
    [[canvas, gpr], [overlay, dpr]].forEach(([c, k]) => { c.width = Math.round(W*k); c.height = Math.round(H*k); });
    cx = spot.left - box.left + spot.width/2; cy = spot.top - box.top + spot.height/2; R = spot.width/2;
    gapX = innerWidth <= 760 ? 9 : 13; spots.forEach(measure);
  }
  // Earth-fixed vector -> view space (x right, y up, z towards the viewer)
  function project(v) {
    const a = -view.lon*RAD, t = view.tilt*RAD;
    const x = v[0]*Math.cos(a) + v[2]*Math.sin(a), z = -v[0]*Math.sin(a) + v[2]*Math.cos(a);
    return [x, v[1]*Math.cos(t) - z*Math.sin(t), v[1]*Math.sin(t) + z*Math.cos(t)];
  }

  const VERT = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  const FRAG = `#extension GL_OES_standard_derivatives : enable
  precision highp float;
  uniform vec2 uCenter;uniform float uR,uLon,uTilt,uDrift,uAlpha;uniform sampler2D uDay,uCloud;
  const float PI=3.14159265;
  vec3 unview(vec3 p){float c=cos(uTilt),s=sin(uTilt);vec3 q=vec3(p.x,p.y*c+p.z*s,-p.y*s+p.z*c);c=cos(uLon);s=sin(uLon);return vec3(q.x*c+q.z*s,q.y,-q.x*s+q.z*c);}
  vec2 uv(vec3 d,float shift){float u=atan(d.x,d.z)/(2.*PI)+.5+shift;return vec2(u,.5-asin(clamp(d.y,-1.,1.))/PI);}
  vec3 tex(sampler2D s,vec2 a){vec2 b=vec2(fract(a.x+.5)-.5,a.y);vec2 f=vec2(fract(a.x),a.y);return fwidth(b.x)<fwidth(f.x)?texture2D(s,b).rgb:texture2D(s,f).rgb;}
  void main(){
    vec2 q=(gl_FragCoord.xy-uCenter)/uR;float r=length(q);
    vec3 sun=normalize(vec3(-.55,.62,.62));
    vec2 dir=q/max(r,.0001);float lit=smoothstep(-1.1,.9,dot(dir,normalize(sun.xy)));
    float halo=r>1.?exp(-(r-1.)*7.)*.55+exp(-(r-1.)*34.)*.45:1.;
    vec3 haloCol=vec3(HALO);
    vec4 outer=vec4(haloCol,1.)*halo*mix(.25,1.,lit);
    float z=sqrt(max(0.,1.-r*r));vec3 n=vec3(q,z);vec3 d=unview(n);
    vec3 day=tex(uDay,uv(d,0.));
    float sea=smoothstep(.015,.10,day.b-day.r);
    vec3 land=pow(day,vec3(.74))*vec3(1.10,1.10,1.02);
    float depth=smoothstep(.10,.62,day.b);
    vec3 water=mix(vec3(.010,.105,.310),vec3(.120,.420,.690),depth);
    vec3 col=mix(land,water,sea);
    float ndl=dot(n,sun);
    float cloud=tex(uCloud,uv(d,uDrift)).r;float shade=tex(uCloud,uv(unview(normalize(n+sun*.012)),uDrift)).r;
    col*=1.-shade*.35;
    col+=sea*pow(max(dot(reflect(-sun,n),vec3(0.,0.,1.)),0.),26.)*vec3(.40,.46,.50)*(1.-cloud);
    col=mix(col,vec3(1.),smoothstep(.06,.9,cloud)*.92);
    float light=smoothstep(-.32,.95,ndl);
    col=col*mix(vec3(.07,.14,.32),vec3(1.14),light)+vec3(.002,.028,.095)*(1.-light);
    float rim=pow(1.-z,2.6);
    col=mix(col,vec3(.56,.82,1.),rim*(.25+.72*smoothstep(-.2,.7,ndl)));
    float edge=clamp((1.-r)*uR+.5,0.,1.);
    gl_FragColor=mix(outer,vec4(col,1.),edge)*uAlpha;
  }`;

  function start(day, cloud) {
    gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false });
    if (!gl || !gl.getExtension('OES_standard_derivatives')) { gl = null; return; }
    const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
    const halo = (getComputedStyle(hero).getPropertyValue('--halo') || '1.,1.,1.').trim();
    const program = gl.createProgram();
    [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG.replace('HALO', halo)]].forEach(([type, source]) => {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source); gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(shader));
      gl.attachShader(program, shader);
    });
    gl.linkProgram(program); gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,3,-1,-1,3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.bindAttribLocation(program, 0, 'p');
    gl.vertexAttribPointer(gl.getAttribLocation(program, 'p'), 2, gl.FLOAT, false, 0, 0);
    [day, cloud].forEach((image, unit) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    });
    uniforms = {};
    ['uCenter','uR','uLon','uTilt','uDrift','uAlpha','uDay','uCloud'].forEach(n => uniforms[n] = gl.getUniformLocation(program, n));
    gl.uniform1i(uniforms.uDay, 0); gl.uniform1i(uniforms.uCloud, 1); gl.uniform1f(uniforms.uAlpha, 1);
    ready = true; hero.classList.add('is-live'); wake();
  }

  /* Labels ------------------------------------------------------------- */
  function highlight(list) {
    const pages = new Set(list.map(s => s.page));
    spots.forEach(s => {
      const on = list.includes(s);
      if (on && !s.el.classList.contains('is-active')) {
        const [text, lang] = s.hellos[s.turn++ % s.hellos.length];
        s.word.textContent = text; s.word.lang = lang; s.seen = performance.now();
      }
      if (s.el.classList.contains('is-active') !== on) { s.el.classList.toggle('is-active', on); measure(s); }
    });
    links.forEach(a => a.classList.toggle('is-here', pages.has(a.dataset.page)));
    active = list;
  }
  function chooseActive(now) {
    if (held || now < dwellUntil) return;
    // Of the places facing the viewer, take the one shown longest ago.
    const front = spots.filter(s => s.view[2] > .55 && Math.abs(s.view[0]) < .5 && !s.out).sort((a, b) => a.seen - b.seen);
    const pick = front.find(s => !active || !active.includes(s)) || front[0];
    if (pick ? !(active && active.includes(pick)) : active && active.length) highlight(pick ? [pick] : []);
    dwellUntil = now + (pick ? DWELL : 200);
  }
  function placeLabels() {
    const taken = [];
    const order = active ? [...active, ...spots.filter(s => !active.includes(s))] : spots;
    spots.forEach(s => { s.view = project(s.vec); });
    const dots = spots.filter(s => s.view[2] > .2).map(s => ({ s, x: cx + s.view[0]*R, y: cy - s.view[1]*R }));
    order.forEach(s => {
      const p = s.view, x = R + p[0]*R, y = R - p[1]*R, list = s.el.classList;
      s.el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
      // Labels are fully shown or hidden, never left half-faded and hard to read.
      const front = p[2] > (list.contains('is-front') ? .2 : .26);
      list.toggle('is-front', front);
      if (!front) { s.out = true; return; }
      // The highlighted card may switch sides to stay inside the picture; the others keep their side.
      const spot = side => {
        const l = cx - R + (side === 'left' ? x - gapX - s.w : side === 'right' ? x + gapX : x - s.w*.72);
        const t = cy - R + (side === 'top' ? y - gapX - s.h : side === 'bottom' ? y + gapX : y - s.h/2);
        return { side, left: l, top: t, out: l < 4 || l + s.w > W - 4 || t + s.h > H - 4 };
      };
      const sides = active && active.includes(s) ? [s.at, s.side, 'right', 'top', 'left', 'bottom'] : [s.side];
      const best = sides.map(spot).find(b => !b.out) || spot(s.side);
      if (best.side !== s.at) { list.replace('spot-' + s.at, 'spot-' + best.side); s.at = best.side; }
      const { left, top } = best, air = list.contains('is-tucked') ? 8 : 2;
      s.out = best.out;
      const touches = taken.some(t => left < t.r + air && left + s.w > t.l - air && top < t.b + air && top + s.h > t.t - air)
        || dots.some(d => d.s !== s && d.x > left - 9 && d.x < left + s.w + 9 && d.y > top - 9 && d.y < top + s.h + 9);
      list.toggle('is-tucked', s.out || touches);
      if (!s.out && !touches) taken.push({ l: left, r: left + s.w, t: top, b: top + s.h });
    });
  }

  /* Routes from China to every destination ------------------------------ */
  const routes = spots.filter(s => s !== origin).map(s => {
    const a = origin.vec, b = s.vec, angle = Math.acos(a[0]*b[0] + a[1]*b[1] + a[2]*b[2]), lift = Math.min(.09, .02 + angle*.04), points = [];
    for (let i = 0; i <= 64; i++) {
      const t = i/64, k1 = Math.sin((1-t)*angle)/Math.sin(angle), k2 = Math.sin(t*angle)/Math.sin(angle), h = 1 + lift*Math.sin(Math.PI*t);
      points.push([0,1,2].map(j => (a[j]*k1 + b[j]*k2)*h));
    }
    return { spot: s, points };
  });
  function drawRoutes() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    routes.forEach(({ spot, points }) => {
      const on = active && active.includes(spot);
      ctx.beginPath(); let pen = false;
      points.forEach(v => {
        const p = project(v);
        if (p[2] < 0 && Math.hypot(p[0], p[1]) < 1) { pen = false; return; }
        const x = cx + p[0]*R, y = cy - p[1]*R;
        if (pen) ctx.lineTo(x, y); else ctx.moveTo(x, y); pen = true;
      });
      ctx.lineWidth = on ? 2.5 : 1; ctx.strokeStyle = on ? '#ffcf70' : '#ffffff73'; ctx.stroke();
    });
  }

  /* Motion -------------------------------------------------------------- */
  function flyTo(lat, lon) {
    const turn = wrap(lon - view.lon), tilt = Math.max(-28, Math.min(34, lat - 12));
    speed = tiltSpeed = 0;
    if (reduced.matches) { view.lon = wrap(lon); view.tilt = tilt; flight = null; wake(); return; }
    flight = { start: performance.now(), ms: 700 + Math.min(900, Math.abs(turn)*6), lon: view.lon, tilt: view.tilt, turn, rise: tilt - view.tilt };
    wake();
  }
  function move(now, dt) {
    if (flight) {
      const t = Math.min(1, (now - flight.start)/flight.ms), e = ease(t);
      view.lon = flight.lon + flight.turn*e; view.tilt = flight.tilt + flight.rise*e;
      if (t === 1) { flight = null; view.lon = wrap(view.lon); }
      return true;
    }
    if (drag) return true;
    const auto = !paused && !held;
    const facing = spots.some(s => s.view[2] > .35 && Math.abs(s.view[0]) < .8);
    // The Earth turns eastwards, so the longitude facing the viewer decreases.
    const goal = auto ? -(overGlobe ? SPIN*.5 : facing ? SPIN : SPIN_OCEAN) : 0;
    const grip = 1 - Math.exp(-dt*(held ? 9 : 2.2));
    speed += (goal - speed)*grip; tiltSpeed += (0 - tiltSpeed)*grip;
    view.lon = wrap(view.lon + speed*dt);
    view.tilt = Math.max(-88, Math.min(88, view.tilt + tiltSpeed*dt));
    if (auto && now > restUntil) view.tilt += (leanFor(view.lon) - view.tilt)*(1 - Math.exp(-dt*1.1));
    return auto || Math.abs(speed) > .05 || Math.abs(tiltSpeed) > .05;
  }
  // Slow graphics hardware: draw the Earth with fewer pixels so it keeps turning smoothly.
  // If fewer pixels do not help, something else is slow, so go back to the sharper picture.
  function pace(gap) {
    if (!ready || settled || !gap || gap > 250) return;
    slow.sum += gap;
    if (++slow.n < 45) return;
    const mean = slow.sum/slow.n; slow.sum = slow.n = 0;
    if (slow.before && mean > slow.before*.85) { quality = slow.quality; settled = true; layout(); }
    else if (mean > 34 && quality > .5) { slow.before = mean; slow.quality = quality; quality *= .75; layout(); }
    else slow.before = 0;
  }
  function render(now) {
    frame = 0;
    const gap = last ? now - last : 0, dt = Math.min(.12, gap/1000); last = now;
    pace(gap);
    const moving = move(now, dt);
    if (ready) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(uniforms.uCenter, cx*gpr, (H - cy)*gpr); gl.uniform1f(uniforms.uR, R*gpr);
      gl.uniform1f(uniforms.uLon, view.lon*RAD); gl.uniform1f(uniforms.uTilt, view.tilt*RAD);
      gl.uniform1f(uniforms.uDrift, reduced.matches ? 0 : -now/900000 % 1);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    placeLabels();
    const before = active;
    chooseActive(now);
    if (active !== before) placeLabels();
    drawRoutes();
    if (moving) wake(); else last = 0;
  }
  function wake() { if (!frame && visible && !document.hidden) frame = requestAnimationFrame(render); }

  /* Pointer: labels, destination list, dragging ------------------------- */
  function hold(page, only) { held = page; highlight(only ? [only] : spots.filter(s => s.page === page)); wake(); }
  function letGo() { if (chosen) { hold(chosen); return; } held = null; dwellUntil = performance.now() + 900; restUntil = performance.now() + 900; wake(); }
  const mouse = fn => event => { if (event.pointerType !== 'touch') fn(event); };
  spots.forEach(s => {
    s.el.addEventListener('pointerenter', mouse(() => { if (!drag) hold(s.page, s); }));
    s.el.addEventListener('pointerleave', mouse(() => { if (!drag) letGo(); }));
    s.el.addEventListener('dragstart', event => event.preventDefault());
    s.el.addEventListener('click', event => { if (dragged) event.preventDefault(); });
  });
  /* Choosing a destination: the globe goes there and waits, and the button now leads to that page. */
  const THE = { usa: 'the United States', uk: 'the United Kingdom' };
  function choose(page) {
    chosen = page;
    links.forEach(b => b.setAttribute('aria-pressed', b.dataset.page === page));
    if (page) {
      const name = links.find(b => b.dataset.page === page).textContent.replace(/\s*[（(].*$/, '');
      go.setAttribute('href', page + '.html');
      goText.textContent = EN ? 'Study in ' + (THE[page] || name.replace(/^Mainland/, 'mainland')) : '了解' + name + '留学';
      const targets = spots.filter(s => s.page === page), mid = key => targets.reduce((n, s) => n + s[key], 0)/targets.length;
      hold(page); flyTo(mid('lat'), mid('lon'));
    } else { go.setAttribute('href', goAll[0]); goText.textContent = goAll[1]; letGo(); }
    apply();
  }
  links.forEach(b => b.addEventListener('click', () => choose(chosen === b.dataset.page ? null : b.dataset.page)));
  stage.addEventListener('pointerenter', mouse(() => { overGlobe = true; }));
  stage.addEventListener('pointerleave', mouse(() => { overGlobe = false; }));
  stage.addEventListener('pointerdown', event => {
    if (event.button) return;
    drag = { x: event.clientX, y: event.clientY, x0: event.clientX, y0: event.clientY, t: performance.now() };
    dragged = false; flight = null; speed = tiltSpeed = 0; wake();
  });
  addEventListener('pointermove', event => {
    if (!drag) return;
    if (!dragged) {
      if (Math.hypot(event.clientX - drag.x0, event.clientY - drag.y0) < 5) return;
      dragged = true; held = chosen = null; choose(null); stage.classList.add('is-held');
      try { stage.setPointerCapture(event.pointerId); } catch (_) {}
    }
    const now = performance.now(), dt = Math.max(.008, (now - drag.t)/1000), k = 57.3/R;
    const dLon = -(event.clientX - drag.x)*k, dTilt = event.pointerType === 'touch' ? 0 : (event.clientY - drag.y)*k;
    view.lon = wrap(view.lon + dLon); view.tilt = Math.max(-88, Math.min(88, view.tilt + dTilt));
    speed = speed*.6 + Math.max(-240, Math.min(240, dLon/dt))*.4; tiltSpeed = tiltSpeed*.6 + Math.max(-160, Math.min(160, dTilt/dt))*.4;
    drag.x = event.clientX; drag.y = event.clientY; drag.t = now; wake();
  });
  const release = () => {
    if (!drag) return;
    if (performance.now() - drag.t > 90) speed = tiltSpeed = 0; // stopped before letting go: no throw
    drag = null; stage.classList.remove('is-held'); restUntil = performance.now() + 3500; wake();
  };
  addEventListener('pointerup', release); addEventListener('pointercancel', release);

  // Arrow buttons do everything dragging does, for keyboards, switches and single taps.
  steps.forEach(button => button.addEventListener('click', () => {
    if (chosen) choose(null);
    const [lon, tilt] = button.dataset.turn.split(',').map(Number);
    const end = Math.max(-88, Math.min(88, view.tilt + tilt));
    speed = tiltSpeed = 0; restUntil = performance.now() + 4000;
    if (reduced.matches) { view.lon = wrap(view.lon + lon); view.tilt = end; }
    else flight = { start: performance.now(), ms: 500, lon: view.lon, tilt: view.tilt, turn: lon, rise: end - view.tilt };
    wake();
  }));

  function apply() {
    const still = paused || !!chosen;
    toggle.classList.toggle('is-paused', still);
    toggle.querySelector('span').textContent = EN ? (still ? 'Spin' : 'Pause') : (still ? '转动' : '暂停');
    toggle.setAttribute('aria-label', EN ? (still ? 'Spin the globe' : 'Pause the globe') : (still ? '转动地球' : '暂停转动地球'));
    wake();
  }
  toggle.closest('.world-controls').hidden = false;
  toggle.addEventListener('click', () => { if (chosen) { paused = false; choose(null); } else { paused = !paused; apply(); } });
  reduced.addEventListener('change', () => { paused = reduced.matches; apply(); });
  document.addEventListener('visibilitychange', () => { last = 0; wake(); });
  new ResizeObserver(() => { layout(); wake(); }).observe(hero);
  new IntersectionObserver(entries => { visible = entries[0].isIntersecting; last = 0; wake(); }).observe(hero);
  canvas.addEventListener('webglcontextlost', event => { event.preventDefault(); ready = false; hero.classList.remove('is-live'); });

  layout(); highlight([origin]); dwellUntil = performance.now() + 2600; apply();
  const big = innerWidth*Math.min(devicePixelRatio || 1, 2) > 1000;
  const load = src => { const image = new Image(); image.src = ASSETS + 'globe/' + src; return image.decode().then(() => image); };
  Promise.all([load(big ? 'earth-4096.webp' : 'earth-2048.webp'), load(big ? 'clouds-2048.webp' : 'clouds-1024.webp')])
    .then(([day, cloud]) => start(day, cloud)).catch(error => console.warn('Globe unavailable', error));
  })();
