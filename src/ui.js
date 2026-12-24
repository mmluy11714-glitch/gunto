/* 窓の閉じ方：右上の×・外押し・Esc・戻る。
   閉じるときは必ず「閉じる」ボタンを押したことにする。ネット対戦は、押したボタンを拾って全員に送るため */
(() => {
  const CLOSE = {tradeModal:'closeTrade', negoModal:'closeNego', devModal:'closeDev', logModal:'closeLog',
                 prefsModal:'closePrefs', netModal:'netClose', helpModal:'closeHelp'};
  const box = Object.keys(CLOSE).map(id => document.getElementById(id));
  box.forEach(m => {
    const b = document.getElementById(CLOSE[m.id]);
    b.className = 'x'; b.title = '閉じる'; b.setAttribute('aria-label', '閉じる');
    m.querySelector('.modal').prepend(b);
  });
  // いちばん手前の窓。閉じられない窓（申し出の返事など）が手前にあれば、何もしない
  const top = () => {
    const open = [...document.querySelectorAll('.modal-bg.show')].filter(m => getComputedStyle(m).display !== 'none');
    open.sort((a, b) => (+getComputedStyle(a).zIndex || 0) - (+getComputedStyle(b).zIndex || 0));
    const m = open.pop();
    return m && CLOSE[m.id] ? m : null;
  };
  const close = m => document.getElementById(CLOSE[m.id]).click();

  let downOn = null;
  window.addEventListener('pointerdown', e => { downOn = e.target; }, true);
  // document より先に受ける（ネット対戦の受け口が、そこで止めるため）
  window.addEventListener('click', e => {
    const m = e.target;
    if(!m.classList || !m.classList.contains('modal-bg') || !CLOSE[m.id] || (downOn && downOn !== m)) return;
    e.stopPropagation();
    close(m);
  }, true);
  window.addEventListener('keydown', e => {
    if(e.key !== 'Escape') return;
    const m = top();
    if(!m) return;
    e.preventDefault(); e.stopImmediatePropagation();
    close(m);
  }, true);

  // 戻る：窓が開いている間だけ履歴を1つ積み、戻るで窓を閉じる
  let mine = false, skip = 0;
  const sync = () => {
    const open = !!top();
    try{
      if(open && !mine){ mine = true; history.pushState({win: 1}, ''); }
      else if(!open && mine){ mine = false; skip++; history.back(); }
    }catch(e){ /* 履歴を触れない所では、戻るだけ効かない */ }
  };
  let timer = 0;
  const later = () => { clearTimeout(timer); timer = setTimeout(sync, 30); };   // 窓から窓へ移る間は待つ
  box.forEach(m => new MutationObserver(later).observe(m, {attributes: true, attributeFilter: ['class']}));
  window.addEventListener('popstate', () => {
    if(skip){ skip--; return; }
    mine = false;
    const m = top();
    if(m){ close(m); later(); }
  });

  if(window.PHRASE)
    document.querySelectorAll('.modal, #hint, #bannerText, #awardFx, #devFx, #talk').forEach(el => PHRASE.watchText(el));
})();
