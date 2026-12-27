/* 合作办学: open a line, filter and sort the board, compare up to three programmes. */
(() => {
  const page = document.querySelector('.jb');
  if (!page) return;
  const EN = document.documentElement.lang === 'en', $ = s => page.querySelector(s), $$ = (s, r = page) => [...r.querySelectorAll(s)];
  const list = $('.jb-rows'), rows = $$('.jb-row'), chips = $$('.jb-chips button'), region = $('#jb-reg'), sort = $('#jb-sort'), count = $('#jb-count');
  const tray = $('.jb-tray'), openBtn = $('.jb-open'), dialog = $('.jb-dialog'), box = $('.jb-tablebox'), MAX = 3;
  let subject = 'all', picked = [];
  $('.jb-tools').hidden = false;

  function toggle(row, on) {
    const b = row.querySelector('h3 button');
    if (on === undefined) on = b.getAttribute('aria-expanded') !== 'true';
    b.setAttribute('aria-expanded', on); row.querySelector('.jb-more').hidden = !on; row.classList.toggle('is-open', on);
  }
  rows.forEach(row => row.querySelector('.jb-line').addEventListener('click', event => {
    if (event.target.closest('.jb-pick') || String(getSelection())) return;
    toggle(row);
  }));

  function update() {
    let n = 0;
    rows.forEach(r => { r.hidden = !((subject === 'all' || r.dataset.sub.split(' ').includes(subject)) && (region.value === 'all' || r.dataset.reg === region.value)); if (!r.hidden) n++; });
    const fee = r => +r.dataset.fee, unknown = r => fee(r) === 999;
    const order = sort.value === 'reg' ? rows : [...rows].sort((a, b) => unknown(a) - unknown(b) || (sort.value === 'low' ? fee(a) - fee(b) : fee(b) - fee(a)));
    order.forEach(r => list.append(r));
    count.textContent = EN ? `${n} ${n === 1 ? 'programme' : 'programmes'}` : `${n} 个项目`;
    $('.jb-none').hidden = n > 0;
  }
  chips.forEach(c => c.addEventListener('click', () => { subject = c.dataset.sub; chips.forEach(o => o.setAttribute('aria-pressed', o === c)); update(); }));
  region.addEventListener('change', update); sort.addEventListener('change', update);

  function pick() {
    rows.forEach(r => {
      const b = r.querySelector('.jb-pick'), on = picked.includes(r);
      b.setAttribute('aria-pressed', on); b.disabled = !on && picked.length === MAX;
    });
    tray.hidden = !picked.length; openBtn.disabled = picked.length < 2;
    const left = picked.length;
    tray.querySelector('p').textContent = EN ? (left === 1 ? '1 chosen. Pick one or two more.' : `${left} chosen${left === MAX ? ', the most you can compare' : ''}`) : (left === 1 ? '已选 1 个，再选 1–2 个就能对比' : `已选 ${left} 个${left === MAX ? '，最多 3 个' : ''}`);
  }
  rows.forEach(r => r.querySelector('.jb-pick').addEventListener('click', () => { picked = picked.includes(r) ? picked.filter(o => o !== r) : [...picked, r]; pick(); }));
  $('.jb-clear').addEventListener('click', () => { const first = picked[0]; picked = []; pick(); first.querySelector('.jb-pick').focus(); });

  const W = EN ? { city: 'City', len: 'Length', fee: 'Tuition a year', note: 'About the fee', to: 'Overseas', major: 'Study areas', year: 'Source' } : { city: '城市', len: '学制', fee: '国内学费', note: '费用说明', to: '海外衔接', major: '专业方向', year: '资料来源' };
  openBtn.addEventListener('click', () => {
    const table = document.createElement('table'), head = table.createTHead().insertRow(), body = table.createTBody();
    head.insertCell();
    picked.forEach(r => {
      const th = document.createElement('th'), small = document.createElement('small'); th.scope = 'col'; th.className = 'r-' + r.dataset.reg;
      small.textContent = r.querySelector('.jb-name p').textContent; th.append(r.querySelector('h3 button').textContent, small); head.append(th);
    });
    const line = (label, get) => {
      const tr = body.insertRow(), th = document.createElement('th'); th.scope = 'row'; th.textContent = label; tr.append(th);
      picked.forEach(r => { const td = tr.insertCell(), found = get(r); td.className = 'r-' + r.dataset.reg; td.append(found ? (found.cloneNode ? found.cloneNode(true) : found) : '—'); });
    };
    line(W.city, r => r.querySelector('.jb-city').textContent);
    line(W.len, r => r.querySelector('.jb-track'));
    line(W.fee, r => r.querySelector('.jb-fee'));
    line(W.note, r => { const n = r.querySelector('.jb-fn'); return n && n.textContent; });
    line(W.to, r => r.querySelector('.jb-more dd').textContent);
    line(W.major, r => r.querySelector('.jb-majors'));
    line(W.year, r => { const a = r.querySelector('.jb-more dd a'), copy = a.cloneNode(true); copy.style.textDecoration = 'underline'; return copy; });
    table.classList.toggle('is-two', picked.length === 2); box.replaceChildren(table); dialog.showModal();
  });
  $('.jb-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });

  // A link straight to one programme opens it.
  const direct = location.hash && rows.find(r => '#' + r.id === location.hash);
  if (direct) toggle(direct, true);
  pick();
})();
