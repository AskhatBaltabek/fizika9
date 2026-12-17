// Оқушының жеке кабинеті: кіру / тіркелу және жеке тақта (ағымдағы тапсырма, тарих, нәтижелер, режим, мақсат).

const WEEK = ['Дс', 'Сс', 'Ср', 'Бс', 'Жм', 'Сн', 'Жк'];
const AVATARS = ['🧑‍🎓', '👩‍🎓', '👨‍🎓', '🧑‍🔬', '👩‍🔬', '🚀', '⚛️', '🔭', '🦊', '🐱', '🐼', '🦉', '⭐'];
const dayKey = ts => { const d = new Date(ts); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const pct0 = (a, b) => b ? Math.round(a / b * 100) : 0;
const fmtDate = ts => {
  const d = new Date(ts), today = dayKey(Date.now()), yest = dayKey(addDays(new Date(), -1));
  const hm = d.toLocaleTimeString('kk-KZ', { hour: '2-digit', minute: '2-digit' });
  if (dayKey(ts) === today) return `Бүгін, ${hm}`;
  if (dayKey(ts) === yest) return `Кеше, ${hm}`;
  return `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}, ${hm}`;
};

function renderCabinet() {
  document.title = SESSION.student ? 'Жеке кабинет — Білім Айна' : 'Кіру — Білім Айна';
  return SESSION.student ? renderDash() : renderAuth();
}

// ---------- Кіру / тіркелу ----------
function renderAuth(mode = 'login') {
  const root = document.getElementById('cab');
  root.innerHTML = `
    <section class="auth-wrap">
      <div class="auth-hero">
        <div class="auth-atom">${ICONS.atom}</div>
        <h1>Жеке кабинет</h1>
        <p>Нәтижелерің сақталады, мұғалімің үлгеріміңді көреді, ал сен күндік серияң мен мақсатың арқылы алға жылжисың.</p>
        <ul>
          <li>📊 Барлық тапсырмалар бойынша үлгерім</li>
          <li>🔥 Күндік режим және мақсат</li>
          <li>📱 Кез келген құрылғыдан кіру</li>
        </ul>
      </div>
      <div class="cab-card auth-card">
        <div class="tabs">
          <button class="${mode === 'login' ? 'on' : ''}" data-mode="login">Кіру</button>
          <button class="${mode === 'register' ? 'on' : ''}" data-mode="register">Тіркелу</button>
        </div>
        ${mode === 'login' ? `
        <form id="f-login">
          <label>Логин<input name="login" required autocomplete="username" autocapitalize="none"></label>
          <label>Құпиясөз<input name="password" type="password" required autocomplete="current-password"></label>
          <button class="btn btn-primary" type="submit">Кіру</button>
          <p class="hint-text">Құпиясөзді ұмытсаң — мұғаліміңе айт, ол жаңасын береді.</p>
          <p class="hint-text">Мұғалімсіз бе? Логин орнына email жазыңыз — <a href="admin.html">мұғалім кабинетіне</a> кіресіз.</p>
          <div class="msg" id="msg"></div>
        </form>` : `
        <form id="f-register">
          <label>Аты-жөнің<input name="name" required maxlength="60" autocomplete="name" placeholder="Мысалы: Асел Серікқызы"></label>
          <label>Сынып коды <span class="hint">(мұғаліміңнен ал)</span><input name="classCode" required maxlength="10" placeholder="K7QM3X" style="text-transform:uppercase" autocapitalize="characters"></label>
          <label>Логин <span class="hint">(латын әріптері мен сандар)</span><input name="login" required minlength="3" maxlength="30" pattern="[A-Za-z0-9][A-Za-z0-9._-]{2,29}" autocomplete="username" autocapitalize="none" placeholder="asel_9a"></label>
          <label>Құпиясөз <span class="hint">(кемінде 6 таңба)</span><input name="password" type="password" required minlength="6" autocomplete="new-password"></label>
          <button class="btn btn-primary" type="submit">Тіркелу</button>
          <div class="msg" id="msg"></div>
        </form>`}
      </div>
    </section>`;
  root.querySelectorAll('.tabs button').forEach(b => b.onclick = () => renderAuth(b.dataset.mode));
  const form = root.querySelector('form');
  form.onsubmit = async e => {
    e.preventDefault();
    const msg = root.querySelector('#msg'), btn = form.querySelector('button[type=submit]');
    msg.className = 'msg'; msg.textContent = 'Күте тұр...'; btn.disabled = true;
    try {
      const data = Object.fromEntries(new FormData(form));
      // Мұғалім осы формаға email жазса — мұғалім ретінде кіргіземіз де, мұғалім кабинетіне жібереміз
      if (mode === 'login' && data.login.includes('@')) {
        await api('/api/auth/login', { email: data.login.trim().toLowerCase(), password: data.password });
        location.href = 'admin.html';
        return;
      }
      await api(mode === 'login' ? '/api/student/login' : '/api/student/register', data);
      location.reload();   // жаңа сессиямен бетті қайта жүктейміз
    } catch (err) {
      msg.className = 'msg err'; msg.textContent = err.message; btn.disabled = false;
    }
  };
}

// ---------- Жеке тақта ----------
function stats() {
  const all = DATA.flatMap(t => t.tasks.map((x, k) => ({ ...x, topic: t, num: k + 1, max: maxOf(x) })));
  const byId = Object.fromEntries(all.map(x => [x.id, x]));
  const attempted = all.filter(x => scores[x.id] != null);
  const earned = attempted.reduce((a, x) => a + scores[x.id], 0);
  const attemptedMax = attempted.reduce((a, x) => a + x.max, 0);
  const totalMax = all.reduce((a, x) => a + x.max, 0);

  // Ағымдағы тапсырма: соңғы жұмыс істеген бөлімдегі келесі аяқталмаған тапсырма, болмаса — алғашқы аяқталмаған
  const unfinished = x => scores[x.id] == null || scores[x.id] < x.max;
  const last = [...PROGRESS].reverse().find(a => byId[a[0]]);
  let current = null;
  if (last) {
    const lt = byId[last[0]];
    const inTopic = all.filter(x => x.topic === lt.topic);
    current = inTopic.slice(inTopic.indexOf(lt)).find(unfinished) || inTopic.find(unfinished);
  }
  current = current || all.find(unfinished) || null;

  // Күндік режим
  const days = new Set(PROGRESS.map(a => dayKey(a[5])));
  let streak = 0;
  for (let d = days.has(dayKey(Date.now())) ? new Date() : addDays(new Date(), -1); days.has(dayKey(d)); d = addDays(d, -1)) streak++;
  const sorted = [...new Set(PROGRESS.map(a => { const d = new Date(a[5]); d.setHours(12, 0, 0, 0); return d.getTime(); }))].sort((a, b) => a - b);
  let best = 0, run = 0;
  sorted.forEach((t, i) => { run = i && Math.round((t - sorted[i - 1]) / 864e5) === 1 ? run + 1 : 1; best = Math.max(best, run); });
  const todayTasks = new Set(PROGRESS.filter(a => dayKey(a[5]) === dayKey(Date.now())).map(a => a[0])).size;

  return { all, byId, attempted, earned, attemptedMax, totalMax, current, days, streak, bestStreak: best, todayTasks };
}

function renderDash() {
  const me = SESSION.student, st = stats();
  const root = document.getElementById('cab');
  const quality = pct0(st.earned, st.attemptedMax);
  const goal = me.goal || 3;
  const monday = addDays(new Date(), -((new Date().getDay() + 6) % 7));
  const cur = st.current;
  const topicOf = cur && cur.topic;
  const topicGot = topicOf ? topicOf.tasks.reduce((a, x) => a + (scores[x.id] || 0), 0) : 0;
  const topicMax = topicOf ? topicOf.tasks.reduce((a, x) => a + maxOf(x), 0) : 0;
  const history = [...PROGRESS].reverse().filter(a => st.byId[a[0]]);

  root.innerHTML = `
    <section class="cab-hero">
      <div class="cab-ava${me.avatar ? ' emoji' : ''}">${me.avatar || esc(initials(me.name))}</div>
      <div class="cab-hello">
        <h1>Қош келдің, ${esc(me.name.split(' ')[0])}!</h1>
        <p>9-сынып • Физика${me.className ? ` • ${esc(me.className)} сыныбы` : ''}</p>
      </div>
      <div class="cab-deco">${ICONS.atom}</div>
      <button class="cab-gear" id="open-settings" title="Баптаулар" aria-label="Баптаулар">⚙</button>
    </section>

    <div class="cab-grid">
      <div class="cab-col">
        <section class="cab-card current">
          <div class="cc-head"><span class="cc-ic bolt">⚡</span><h2>Ағымдағы тапсырма</h2><a class="more" href="tasks.html">Барлығын көру →</a></div>
          ${cur ? `
          <div class="cur-body">
            ${cur.image ? `<img class="cur-img" src="${esc(cur.image)}" alt="">` : `<div class="cur-img ic">${ICONS[cur.topic.icon] || ''}</div>`}
            <div class="cur-info">
              <div class="cur-topic">${esc(cur.topic.title)} · ${cur.num}-тапсырма</div>
              <h3>${esc(cur.title)}</h3>
              <div class="cur-meta">${scores[cur.id] != null ? `Ең жақсы нәтиже: ${fmt(scores[cur.id])} / ${cur.max}` : `${cur.max} балл · әлі орындалмаған`}</div>
              <div class="bar"><span style="width:${pct0(topicGot, topicMax)}%"></span></div>
              <div class="bar-label">Бөлім бойынша: ${fmt(topicGot)} / ${topicMax} балл (${pct0(topicGot, topicMax)}%)</div>
            </div>
            <a class="btn btn-primary cur-go" href="topic.html?t=${cur.topic.id}#task-${cur.num}">${scores[cur.id] != null ? 'Жалғастыру' : 'Бастау'} →</a>
          </div>` : `<p class="empty-note">🎉 Барлық тапсырма толық балмен орындалды! Нәтижелеріңді төменнен қара.</p>`}
        </section>

        <section class="cab-card">
          <div class="cc-head"><span class="cc-ic">📈</span><div><h2>Менің оқу тарихым</h2><p class="cc-sub">Өткен тапсырмалар туралы ақпарат</p></div>
            ${history.length > 5 ? '<button class="more" id="toggle-history">Барлығы →</button>' : ''}</div>
          ${history.length ? `<ul class="hist" id="hist">${history.slice(0, 30).map((a, i) => {
            const x = st.byId[a[0]];
            return `<li class="${i >= 5 ? 'extra' : ''}"><a href="topic.html?t=${x.topic.id}#task-${x.num}">
              <span class="h-date">${fmtDate(a[5])}</span>
              <span class="h-title">${esc(x.title)}<small>${esc(x.topic.title)} · ${x.num}-тапсырма</small></span>
              <span class="h-score ${a[2] >= a[3] ? 'ok' : a[2] > 0 ? 'part' : 'no'}">${fmt(a[2])} / ${a[3]}</span></a></li>`;
          }).join('')}</ul>` : '<p class="empty-note">Әлі бірде-бір тапсырма тексерілмеген. «Ағымдағы тапсырмадан» баста!</p>'}
        </section>

        <section class="cab-card">
          <div class="cc-head"><span class="cc-ic">🏆</span><div><h2>Соңғы нәтижелерім</h2><p class="cc-sub">Бөлімдер бойынша жиналған балл</p></div></div>
          <ul class="res-list">${DATA.filter(t => t.tasks.length).map(t => {
            const max = t.tasks.reduce((a, x) => a + maxOf(x), 0), got = t.tasks.reduce((a, x) => a + (scores[x.id] || 0), 0);
            const n = t.tasks.filter(x => scores[x.id] != null).length;
            return `<li class="${n ? '' : 'untouched'}"><a href="topic.html?t=${t.id}#result">
              <span class="r-ic">${ICONS[t.icon] || ''}</span>
              <span class="r-main"><b>${esc(t.title)}</b><span class="bar"><span style="width:${pct0(got, max)}%"></span></span></span>
              <span class="r-num"><b>${fmt(got)} / ${max}</b><small>${n}/${t.tasks.length} тапсырма</small></span></a></li>`;
          }).join('')}</ul>
        </section>

        <section class="cab-card search-card">
          <div class="cc-head"><span class="cc-ic">🔎</span><div><h2>Тақырып бойынша іздеу</h2><p class="cc-sub">Қажетті тақырыпты таңда немесе тапсырманы ізде</p></div></div>
          <form class="cab-search" action="tasks.html"><input name="q" type="search" placeholder="Мысалы: үйкеліс, Кеплер, импульс..."><button class="btn btn-primary" type="submit">Іздеу</button></form>
          <div class="chips">${DATA.filter(t => t.tasks.length).map(t => `<a class="chip" href="topic.html?t=${t.id}">${esc(t.title.replace(/ негіздері$/, ''))}</a>`).join('')}</div>
        </section>
      </div>

      <div class="cab-col side-col">
        <section class="cab-card overall">
          <div class="cc-head"><span class="cc-ic">📊</span><h2>Жалпы үлгерімім</h2></div>
          <div class="ov-row">
            <div><div class="big">${st.attempted.length ? quality + '%' : '—'}</div><div class="cc-sub">Жалпы нәтиже${st.attempted.length ? '' : ': тапсырма орындап көр'}</div></div>
            <div class="trophy">🏆</div>
          </div>
          <div class="bar big-bar"><span style="width:${quality}%"></span></div>
          <div class="ov-stats">
            <div><b>${st.attempted.length}/${st.all.length}</b><span>тапсырма орындалды</span></div>
            <div><b>${fmt(st.earned)}/${st.totalMax}</b><span>балл жиналды</span></div>
          </div>
        </section>

        <section class="cab-card streak">
          <div class="cc-head"><span class="cc-ic fire">🔥</span><div><h2>Күндік режим</h2>
            <p class="cc-sub">${st.streak} күн қатарынан • Ең жақсы серия — ${st.bestStreak}</p></div></div>
          <div class="week">${WEEK.map((w, i) => {
            const d = addDays(monday, i), k = dayKey(d), isToday = k === dayKey(Date.now()), future = d > new Date() && !isToday;
            return `<div class="wd ${st.days.has(k) ? 'on' : ''} ${isToday ? 'today' : ''} ${future ? 'future' : ''}"><span class="dot">${st.days.has(k) ? '✓' : ''}</span>${w}</div>`;
          }).join('')}</div>
          <div class="tip">💡 ${st.days.has(dayKey(Date.now())) ? 'Бүгінгі күн есептелді! Ертең де бір тапсырма орында — серияң үзілмейді.' : 'Күн сайын кемінде бір тапсырма орында, сериянды жалғастыр!'}</div>
        </section>

        <section class="cab-card goal">
          <div class="cc-head"><span class="cc-ic">🎯</span><div><h2>Менің мақсатым</h2><p class="cc-sub">Күніне ${goal} тапсырма орындау</p></div>
            <div class="stepper"><button data-d="-1" aria-label="Азайту">−</button><b>${goal}</b><button data-d="1" aria-label="Көбейту">+</button></div></div>
          <div class="goal-row"><span class="flag">🚩</span><div class="bar"><span style="width:${Math.min(100, pct0(st.todayTasks, goal))}%"></span></div><b>${st.todayTasks}/${goal}</b></div>
          <p class="goal-note">${st.todayTasks >= goal ? '🎉 Бүгінгі мақсатқа жеттің! Жарайсың!' : `Мақсатыңа жету үшін бүгін тағы ${goal - st.todayTasks} тапсырма орында.`}</p>
        </section>
      </div>
    </div>`;

  const tg = root.querySelector('#toggle-history');
  if (tg) tg.onclick = () => { const h = root.querySelector('#hist'); h.classList.toggle('all'); tg.textContent = h.classList.contains('all') ? 'Жасыру ↑' : 'Барлығы →'; };
  root.querySelectorAll('.stepper button').forEach(b => b.onclick = async () => {
    const g = Math.max(1, Math.min(10, goal + Number(b.dataset.d)));
    if (g === goal) return;
    try { SESSION.student = (await api('/api/student/settings', { goal: g })).me; renderDash(); } catch (e) { alertBox(e.message); }
  });
  root.querySelector('#open-settings').onclick = openSettings;
  showRankChip(root);
}

// «🏆 Рейтингте N-орын» — сәлемдесудің астында; рейтингке жүктелмесе, ештеңе көрсетпейміз
async function showRankChip(root) {
  try {
    const d = await api('/api/rating');
    const mine = d.rows.find(r => r.id === d.viewer.id);
    const hello = root.querySelector('.cab-hello');
    if (!hello || hello.querySelector('.rank-chip')) return;
    const place = mine ? 1 + d.rows.filter(r => r.points > mine.points).length : 0;
    hello.insertAdjacentHTML('beforeend', `<a class="rank-chip" href="rating.html">🏆 ${mine ? `Рейтинг: ${place}-орын` : 'Оқушылар рейтингі'} →</a>`);
  } catch { /* рейтинг міндетті емес */ }
}

function alertBox(text) {
  let t = document.getElementById('cab-toast');
  if (!t) { t = document.createElement('div'); t.id = 'cab-toast'; t.className = 'cab-toast'; document.body.append(t); }
  t.textContent = text; t.hidden = false;
  clearTimeout(alertBox.t); alertBox.t = setTimeout(() => { t.hidden = true; }, 3500);
}

// ---------- Баптаулар ----------
function openSettings() {
  const me = SESSION.student;
  const wrap = document.createElement('div');
  wrap.className = 'modal-bg';
  wrap.innerHTML = `
    <div class="modal cab-card" role="dialog" aria-modal="true" aria-label="Баптаулар">
      <div class="cc-head"><span class="cc-ic">⚙</span><h2>Баптаулар</h2><button class="x" aria-label="Жабу">✕</button></div>
      <form id="f-settings">
        <label>Аты-жөнің<input name="name" value="${esc(me.name)}" required maxlength="60"></label>
        <div class="lbl">Аватар</div>
        <div class="avatars">
          <button type="button" data-a="" class="${me.avatar ? '' : 'on'}"><span class="ini">${esc(initials(me.name))}</span></button>
          ${AVATARS.map(a => `<button type="button" data-a="${a}" class="${me.avatar === a ? 'on' : ''}">${a}</button>`).join('')}
        </div>
        <details class="pw"><summary>Құпиясөзді өзгерту</summary>
          <label>Қазіргі құпиясөз<input name="currentPassword" type="password" autocomplete="current-password"></label>
          <label>Жаңа құпиясөз <span class="hint">(кемінде 6 таңба)</span><input name="newPassword" type="password" minlength="6" autocomplete="new-password"></label>
        </details>
        <p class="hint-text">Логин: <b>${esc(me.login)}</b>${me.className ? ` · Сынып: <b>${esc(me.className)}</b>` : ''}</p>
        <div class="msg" id="smsg"></div>
        <div class="modal-btns"><button type="button" class="btn btn-ghost" id="logout">Шығу</button><button class="btn btn-primary" type="submit">Сақтау</button></div>
      </form>
    </div>`;
  document.body.append(wrap);
  let avatar = me.avatar || '';
  const close = () => wrap.remove();
  wrap.querySelector('.x').onclick = close;
  wrap.onclick = e => { if (e.target === wrap) close(); };
  document.addEventListener('keydown', function esc(e) { if (e.key === 'Escape') { close(); document.removeEventListener('keydown', esc); } });
  wrap.querySelectorAll('.avatars button').forEach(b => b.onclick = () => {
    avatar = b.dataset.a;
    wrap.querySelectorAll('.avatars button').forEach(x => x.classList.toggle('on', x === b));
  });
  wrap.querySelector('#logout').onclick = async () => {
    try { await api('/api/student/logout', {}); } catch {}
    location.reload();
  };
  wrap.querySelector('form').onsubmit = async e => {
    e.preventDefault();
    const f = e.target, msg = wrap.querySelector('#smsg');
    const body = { name: f.name.value, avatar };
    if (f.newPassword.value) Object.assign(body, { currentPassword: f.currentPassword.value, newPassword: f.newPassword.value });
    try {
      SESSION.student = (await api('/api/student/settings', body)).me;
      close(); updateAccount(); renderDash();
      alertBox(body.newPassword ? 'Сақталды, құпиясөз өзгертілді ✓' : 'Сақталды ✓');
    } catch (err) { msg.className = 'msg err'; msg.textContent = err.message; }
  };
  wrap.querySelector('input[name=name]').focus();
}
