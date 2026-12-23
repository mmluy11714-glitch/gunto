/* Claude の中（claude.ai のページ）で開いたときの段位AI。キーは要らず、開いた人の Claude の利用枠を使う。
   答えに数秒〜1分ほどかかるので、少しだけ待ち、間に合わなければ前の方針（無ければ Hard）で打って、次の手番から使う */
const CLAUDE_AI = (() => {
  const inside = !!(window.claude && typeof window.claude.use === 'function');
  const WAIT = 8000, KEEP = 3;         // 1手番に待つ長さ(ms)、同じ方針を使う手番の数
  let sample = null, g = null, st = {};
  if(inside){
    document.documentElement.classList.add('in-claude');   // ネット対戦とキーの欄を隠す（どちらもこの中では使えない）
    Promise.resolve(window.claude.use('sample')).then(s => { sample = s; }, () => {});
  }
  const clean = s => String(s || '').replace(/[<>&"'`]/g, '').replace(/\s+/g, ' ').trim().slice(0, 30);
  async function ask(pid){
    const r = await sample.json(aiBoardText(pid) + '\n' +
      '返事は JSON だけ。例：{"focus":"city","reason":"鉱石と小麦が厚い"}', {cache: false});
    if(!r || !Object.prototype.hasOwnProperty.call(AI_FOCUS, r.focus)) throw {code: 'invalid_json'};
    return {focus: r.focus, reason: clean(r.reason)};
  }
  function take(p, s){
    if(!s.got) return;
    p.aiFocus = s.got.focus; s.age = 0;
    log(p.name + 'は' + AI_FOCUS[p.aiFocus].ja + 'を狙う' + (s.got.reason ? '（' + s.got.reason + '）' : ''));
    s.got = null;
  }
  async function plan(p){
    if(g !== G){ g = G; st = {}; }     // 新しい局
    const game = G, s = st[p.id] || (st[p.id] = {age: KEEP, got: null, run: null, bad: 0});
    take(p, s);
    if(++s.age > KEEP && !s.run && !s.got){
      s.run = ask(p.id).then(r => { s.got = r; s.bad = 0; }, e => {
        const code = e && e.code;
        // 断られた・使えない環境なら、この局はもう聞かない。混雑や形式違いは2回続いたらやめる
        const never = /not_granted|disabled|not_declared|removed|session_expired|rate_limited/.test(code || '');
        if((never || ++s.bad >= 2) && G === game && !G.aiOff){
          G.aiOff = true;
          G.players.forEach(x => { x.aiFocus = null; });
          log('Claudeを使えないので、この局は' + LEVEL_JA.strong + 'として進める');
        }
      }).then(() => { s.run = null; });
    }
    if(s.run && !p.aiFocus){
      await Promise.race([s.run, wait(WAIT)]);
      if(G === game && !G.aiOff) take(p, s);
    }
  }
  return {inside, plan, ready: () => !!sample};
})();
