// Құпиясөз өрістеріне «көз» батырмасы: басқанда құпиясөз көрінеді, тағы басқанда жасырылады.
// Формалар кейін салынатындықтан (кабинет, баптаулар терезесі), жаңа өрістерді MutationObserver арқылы табамыз.
(function () {
  const EYE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
  const EYE_OFF = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.6 5.1A10.6 10.6 0 0112 5c6.4 0 10 7 10 7a17.6 17.6 0 01-3.2 4.2M6.6 6.6C3.8 8.4 2 12 2 12s3.6 7 10 7a9.7 9.7 0 005.4-1.6"/><path d="M9.9 9.9a3 3 0 004.2 4.2"/><path d="M3 3l18 18"/></svg>';

  function setShown(input, btn, shown) {
    input.type = shown ? 'text' : 'password';
    btn.innerHTML = shown ? EYE_OFF : EYE;
    btn.setAttribute('aria-pressed', String(shown));
    btn.setAttribute('aria-label', shown ? 'Құпиясөзді жасыру' : 'Құпиясөзді көрсету');
    btn.title = btn.getAttribute('aria-label');
  }

  function enhance(input) {
    if (input.dataset.eye) return;
    input.dataset.eye = '1';
    const wrap = document.createElement('span');
    wrap.className = 'pw-wrap';
    input.parentNode.insertBefore(wrap, input);
    wrap.append(input);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'pw-eye';
    wrap.append(btn);
    setShown(input, btn, false);
    btn.addEventListener('click', e => {
      e.preventDefault();
      setShown(input, btn, input.type === 'password');
      input.focus({ preventScroll: true });
    });
    // Жібергенде қайта жасырамыз: браузер құпиясөзді дұрыс сақтасын, экранда ашық қалмасын
    input.form?.addEventListener('submit', () => setShown(input, btn, false), true);
  }

  const scan = root => root.querySelectorAll?.('input[type=password]:not([data-eye])').forEach(enhance);
  new MutationObserver(list => list.forEach(m => m.addedNodes.forEach(n => {
    if (n.nodeType !== 1) return;
    if (n.matches('input[type=password]')) enhance(n); else scan(n);
  }))).observe(document.documentElement, { childList: true, subtree: true });
  scan(document);
})();
