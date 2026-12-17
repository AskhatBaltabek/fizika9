// Оқушылар рейтингі: үздік үштік (тұғыр), қалғандардың тізімі, «Сенің орның», кезең мен сынып сүзгісі.

const RT = { period: 'all', cls: 'all', data: null };
const MEDALS = ['🥇', '🥈', '🥉'];
const fmtPts = n => String(Math.round(n * 10) / 10).replace('.', ',');

async function renderRating() {
  const root = document.getElementById('rt');
  if (!SESSION.student && !SESSION.teacher) return renderRatingGuest(root);
  root.innerHTML = '<div class="rt-loading">Жүктелуде...</div>';
  try {
    RT.data = await api('/api/rating?period=' + RT.period);
  } catch (e) {
    root.innerHTML = `<div class="empty">Рейтингті жүктеу мүмкін болмады: ${esc(e.message)}</div>`;
    return;
  }
  drawRating();
}

function renderRatingGuest(root) {
  root.innerHTML = `
    <section class="cab-card rt-guest">
      <div class="rt-trophy">🏆</div>
      <h1>Оқушылар рейтингі</h1>
      <p>Рейтингті көру және оған қосылу үшін жеке кабинетке кір. Әр орындалған тапсырма саған балл әкеледі.</p>
      <div class="rt-guest-btns">
        <a class="btn btn-primary" href="cabinet.html">Кіру / Тіркелу</a>
        <a class="btn btn-ghost" href="admin.html">Мұғалім кабинеті</a>
      </div>
    </section>`;
}

// Тең балл — бір орын (1, 1, 3 ...)
function ranked(rows) {
  let place = 0;
  return rows.map((r, i) => {
    if (i === 0 || r.points !== rows[i - 1].points) place = i + 1;
    return { ...r, place };
  });
}

const rtAva = (r, cls = '') => `<span class="rt-ava${r.avatar ? ' emoji' : ''} ${cls}">${r.avatar || esc(initials(r.name))}</span>`;

function drawRating() {
  const root = document.getElementById('rt'), d = RT.data;
  const meId = d.viewer.kind === 'student' ? d.viewer.id : null;
  if (RT.cls !== 'all' && !d.classes.some(c => c.id === RT.cls)) RT.cls = 'all';
  const rows = ranked(d.rows.filter(r => RT.cls === 'all' || r.classId === RT.cls));
  const idle = d.idle.filter(c => RT.cls === 'all' || c === RT.cls).length;
  const me = rows.find(r => r.id === meId);
  const top = rows.slice(0, 3), rest = rows.slice(3);
  const leader = rows[0]?.points || 0;

  // «Сенің орның»: келесі орынға дейін қанша балл қалды
  let meCard = '';
  if (meId) {
    if (me) {
      const ahead = rows.filter(r => r.points > me.points).pop();
      meCard = `
        <section class="cab-card rt-me">
          ${rtAva(me, 'big')}
          <div class="rt-me-info">
            <div class="rt-me-place"><b>${me.place}</b>-орын <span>/ ${rows.length}</span></div>
            <div class="rt-me-sub">${fmtPts(me.points)} балл · ${me.tasks} тапсырма · сапа ${me.quality}%</div>
          </div>
          <div class="rt-me-next"><span>${me.place === 1
            ? (rows.filter(r => r.place === 1).length > 1 ? '🤝 Көшбасшылармен тең! Бір тапсырма — және сен жалғыз біріншісің.' : '👑 Сен көшбасшысың! Орныңды сақта.')
            : `Келесі орынға дейін <b>${fmtPts(ahead.points - me.points)}</b> балл`}</span>
            <a class="more" href="cabinet.html">Тапсырмаға өту →</a></div>
        </section>`;
    } else {
      meCard = `
        <section class="cab-card rt-me empty-me">
          <div class="rt-me-info"><div class="rt-me-place">Сен әлі рейтингте жоқсың</div>
            <div class="rt-me-sub">${RT.period === 'week' ? 'Осы аптада' : 'Әзірге'} бір де тапсырма тексерілмеген. Бір тапсырма орында — тізімге қосыласың!</div></div>
          <a class="btn btn-primary" href="cabinet.html">Бастау →</a>
        </section>`;
    }
  }

  const podium = top.length ? `
    <section class="rt-podium n${top.length}">
      ${top.map((r, i) => `
        <div class="pod o${i + 1} c${Math.min(r.place, 3)}${r.id === meId ? ' me' : ''}">
          <div class="pod-medal">${MEDALS[r.place - 1] || MEDALS[2]}</div>
          ${rtAva(r, 'pod-ava')}
          <div class="pod-name">${esc(r.name)}${r.id === meId ? ' <span class="you">сен</span>' : ''}</div>
          ${r.className ? `<div class="pod-cls">${esc(r.className)}</div>` : ''}
          <div class="pod-pts">${fmtPts(r.points)} <small>балл</small></div>
          <div class="pod-meta">${r.tasks} тапсырма · ${r.quality}%</div>
          <div class="pod-step">${r.place}</div>
        </div>`).join('')}
    </section>` : '';

  const list = rest.length ? `
    <section class="cab-card rt-list">
      <div class="rt-row rt-th"><span>Орын</span><span>Оқушы</span><span class="hide-sm">Тапсырма</span><span class="hide-sm">Сапа</span><span>Балл</span></div>
      ${rest.map(r => `
        <div class="rt-row${r.id === meId ? ' me' : ''}">
          <span class="rt-place">${r.place}</span>
          <span class="rt-who">${rtAva(r)}<span><b>${esc(r.name)}${r.id === meId ? ' <span class="you">сен</span>' : ''}</b>${r.className ? `<small>${esc(r.className)}</small>` : ''}</span></span>
          <span class="hide-sm">${r.tasks}</span>
          <span class="hide-sm">${r.quality}%</span>
          <span class="rt-pts"><b>${fmtPts(r.points)}</b><i class="bar"><span style="width:${leader ? Math.round(r.points / leader * 100) : 0}%"></span></i></span>
        </div>`).join('')}
    </section>` : '';

  root.innerHTML = `
    <section class="rt-head">
      <div>
        <h1>🏆 Оқушылар рейтингі</h1>
        <p>Әр тапсырманың ең жақсы нәтижесі қосылады. Көбірек тапсырма орында — жоғары көтеріл!</p>
      </div>
      <div class="seg" role="tablist">
        <button data-period="all" class="${RT.period === 'all' ? 'on' : ''}">Барлық уақыт</button>
        <button data-period="week" class="${RT.period === 'week' ? 'on' : ''}">Осы апта</button>
      </div>
    </section>
    ${d.classes.length > 1 ? `<div class="rt-chips">
      <button data-cls="all" class="${RT.cls === 'all' ? 'on' : ''}">Барлық сыныптар</button>
      ${d.classes.map(c => `<button data-cls="${esc(c.id)}" class="${RT.cls === c.id ? 'on' : ''}">${esc(c.name)}${c.id === d.viewer.classId ? ' · менің сыныбым' : ''}</button>`).join('')}
    </div>` : ''}
    ${meCard}
    ${rows.length ? podium + list : `
      <section class="cab-card rt-empty">
        <div class="rt-trophy">🏁</div>
        <p>${RT.period === 'week' ? 'Осы аптада әлі ешкім тапсырма орындамаған.' : 'Әзірге ешкім тапсырма орындамаған.'} Бірінші болып көр!</p>
        <a class="btn btn-primary" href="tasks.html">Тапсырмаларға өту</a>
      </section>`}
    <p class="rt-note">${RT.period === 'week' ? 'Осы апта — дүйсенбіден бері орындалған тапсырмалар. ' : ''}${idle ? `Әлі бастамаған: ${idle} оқушы. ` : ''}Тең балл жинағандар бір орынды бөліседі.${d.viewer.kind === 'teacher' ? ' Мұғалімге оқушылардың толық аты көрінеді, оқушыларға — қысқа (Асел С.).' : ''}</p>`;

  root.querySelectorAll('[data-period]').forEach(b => b.onclick = () => { if (RT.period !== b.dataset.period) { RT.period = b.dataset.period; renderRating(); } });
  root.querySelectorAll('[data-cls]').forEach(b => b.onclick = () => { RT.cls = b.dataset.cls; drawRating(); });
}
