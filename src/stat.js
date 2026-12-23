/* 決着の画面：席ごとの点と内訳、出目、相手の持ち味の種明かし、通算の戦績 */
const STAT = (() => {
  let dice = {};
  const KEY = 'island_rec';
  const load = () => { try{ return JSON.parse(localStorage.getItem(KEY)) || {n:0, w:0, s:0}; }catch(e){ return {n:0, w:0, s:0}; } };
  const esc = s => String(s).replace(/[&<>"]/g, c => '&#' + c.charCodeAt(0) + ';');
  return {
    reset(){ dice = {}; },
    dice(n){ dice[n] = (dice[n] || 0) + 1; },
    end(winner, won, mine){
      let rec = load();
      if(mine){
        rec.n++; if(won){ rec.w++; rec.s++; } else rec.s = 0;
        try{ localStorage.setItem(KEY, JSON.stringify(rec)); }catch(e){}
      }
      const box = document.getElementById('endMore');
      if(!box) return;
      const rows = G.players.slice().sort((a, b) => (b === winner) - (a === winner) || b.vp - a.vp).map(p => {
        const t = p.cpu ? TALK.line(p.id, p === winner ? 'win' : 'lose') : '';
        return `<div class="er"><span class="swatch" style="background:${p.css}"></span>` +
          `<b style="color:${P_TXT[p.id]}">${esc(p.name)}</b><i>${p.vp}／${G.vpTarget}点</i>` +
          `<span class="ep">${p.random && p.persona ? PERSONAS[p.persona].ja : ''}</span>` +
          `<span class="eb"><u style="width:${Math.min(100, p.vp / G.vpTarget * 100)}%;background-color:${p.css}"></u></span>` +
          `<span class="en">${vpParts(p).join('　')}</span>` +
          (t ? `<span class="et">「${t}」</span>` : '') + '</div>';
      }).join('');
      const top = Object.entries(dice).sort((a, b) => b[1] - a[1])[0];
      box.innerHTML = rows + '<p class="es">' +
        [top ? `いちばん出た目は${top[0]}、${top[1]}回。` : '', mine ? `通算${rec.n}戦${rec.w}勝。` + (rec.s > 1 ? `${rec.s}連勝中。` : '') : ''].join('') + '</p>';
    }
  };
})();
