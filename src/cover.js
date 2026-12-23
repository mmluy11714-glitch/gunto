/* 表紙。盤の準備は、この裏で進む */
(() => {
  const el = document.getElementById('cover'), go = document.getElementById('coverGo'), re = document.getElementById('coverRe');
  if(!el) return;
  if(NET.on || window.ISLAND_NET || /[?&]room=/.test(location.search)){ el.remove(); return; }   // 部屋に入る人には出さない
  const close = () => { el.classList.add('bye'); setTimeout(() => el.remove(), 450); };
  const s = SAVE.peek();
  if(s && s.info){
    const m = s.info.vp[0], top = Math.max(...s.info.vp.slice(1));
    re.hidden = false;
    re.querySelector('small').textContent = `あなた${m}点、相手は${top}点`;
  }
  go.onclick = () => { resumeAudio(); close(); };
  re.onclick = async () => {
    resumeAudio();
    re.disabled = go.disabled = true;
    re.querySelector('span').textContent = '島へ戻っている……';
    document.getElementById('setupModal').classList.remove('show');
    await new Promise(r => setTimeout(r, 60));
    if(!await SAVE.resume()){
      ['offerModal','tradeModal','negoModal','devModal','pickModal','repliesModal','choiceModal'].forEach(id => { const m = document.getElementById(id); if(m) m.classList.remove('show'); });
      newGame(); buildScene(); render(); openSetup(); showHint('前の島は、見失ってしまった');
    }
    close();
  };
})();
