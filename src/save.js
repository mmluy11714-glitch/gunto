/* 途中保存（1人で遊ぶ局）。盤そのものではなく「種と、押した順」を残し、開くときに早送りで並べ直す。
   ネット対戦で途中から入った人の追いつき方と同じ（netFind・netFindPick・netIdle を使う）。
   段位AIの席がある局は、答えが毎回変わるので残さない                                        */
const SAVE = (() => {
  const KEY = 'island_save', VER = 3;
  let R = null, mute = false;
  // 並べ直した盤が、残した時と同じかを確かめる印
  const sig = () => JSON.stringify([RNG_S, G.turn, G.phase, G.turnCount, G.players.map(p => [RES.map(r => p.res[r]), p.dev.length, p.vp, p.gold])]);
  const put = () => { try{ localStorage.setItem(KEY, JSON.stringify(R)); }catch(e){} };
  const drop = () => { R = null; try{ localStorage.removeItem(KEY); }catch(e){} };
  const read = () => { try{ const o = JSON.parse(localStorage.getItem(KEY)); return o && o.v === VER && o.ev && o.ev.length ? o : null; }catch(e){ return null; } };
  function add(ev){
    if(!R || mute || NET.on || !G || G.phase === 'over') return;
    if(CFG.autoNo !== R.auto){ R.auto = CFG.autoNo; R.ev.push({t:'auto', n: CFG.autoNo}); }
    ev.s = sig();
    if(R.ev.length) delete R.ev[R.ev.length - 1].s;       // 確かめるのは最後の1手だけ
    R.ev.push(ev);
    R.info = {t: G.turnCount, vp: G.players.map(p => p === G.players[0] ? p.vp : p.vpPublic), at: Date.now()};
    put();
  }
  document.addEventListener('click', e => {
    if(!R || mute || NET.on) return;
    const root = netRegionOf(e.target);
    if(!root) return;
    let el = e.target;
    while(el && el !== root && el.tagName !== 'BUTTON' && !el.onclick) el = el.parentElement;
    if(!el || el === root || el.disabled || el.dataset.nolog) return;
    add({t:'click', root: root.id, path: netPathOf(el, root), txt: netText(el)});
  }, true);
  const tick = () => new Promise(r => setTimeout(r, 0));
  async function calm(){
    const t0 = Date.now();
    for(let k = 0; k < 3;){ await tick(); k = netIdle() ? k + 1 : 0; if(Date.now() - t0 > 60000) throw new Error('止まらない'); }
  }
  return {
    peek: read, drop, add,
    // 新しい局の始め：種を決めて記録を始める
    begin(){
      if(NET.on || mute) return;
      const seed = (Math.random() * 4294967296) >>> 0;
      rngSeed(seed); lastHumanId = 0;
      drop();
      if(CFG.slots.slice(0, CFG.count).some(s => s.type === 'ai')) return;
      R = {v: VER, seed, cfg: JSON.parse(JSON.stringify({...CFG, aiKey: ''})), auto: CFG.autoNo, ev: []};
    },
    pick(d){
      const c = {};
      Object.keys(d).forEach(k => { const v = d[k]; if(k !== 'seg' && (v === null || typeof v !== 'object' || Array.isArray(v))) c[k] = v; });
      add({t:'pick', d: c});
    },
    async resume(){
      const o = read();
      if(!o) return false;
      const keep = {};
      NET_LOCAL.forEach(k => { if(k !== 'autoNo') keep[k] = CFG[k]; });
      const auto = CFG.autoNo;
      CFG = {...CFG, ...JSON.parse(JSON.stringify(o.cfg)), ...keep};
      mute = true; NET.fast = true;
      let ok = true;
      try{
        rngSeed(o.seed); lastHumanId = 0;
        start();
        for(const ev of o.ev){
          await calm();
          if(ev.s && ev.s !== sig()) throw new Error('盤が合わない');
          if(ev.t === 'auto') CFG.autoNo = ev.n;
          else if(ev.t === 'esc') cancelSelecting();
          else if(ev.t === 'pick'){ const d = netFindPick(ev.d); if(!d) throw new Error('印が無い'); handlePick(d); }
          else { const el = netFind(ev); if(!el || el.disabled) throw new Error('押す物が無い ' + ev.txt); el.click(); }
        }
        await calm();
      }catch(e){ console.warn('[save]', e.message); ok = false; }
      mute = false; NET.fast = false; CFG.autoNo = auto; applySpeed();
      if(ok){ R = o; render(); } else drop();
      return ok;
    }
  };
})();
