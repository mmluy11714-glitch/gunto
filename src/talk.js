/* 相手のひとこと。見た目だけの物なので、盤の乱数（rng）と局の状態（G）には触らない
   （触ると、ネット対戦の盤が食い違い、途中保存も戻せなくなる）                       */
const TALK = (() => {
  // 席ごとの口ぶり：1 ローワン＝ぶっきらぼう、2 エレノア＝丁寧で鋭い、3 フィン＝陽気
  const V = {
    1: {hello:['いい島だ。もらうぞ。','よろしく。手加減はしない。'], settle:['ここに決めた。','悪くない土地だ。'],
        city:['石で組むか。','でかくしてやった。'], robbed:['……覚えておく。','おい。それは、要るやつだ。'],
        steal:['悪いな。借りるだけだ。','置いておくほうが悪い。'], deal:['取引成立だ。','まあ、いいだろう。'],
        refuse:['その話は、乗れん。','安く見られたもんだ。'], award:['これは、おれのだ。'], lost:['抱えすぎたか……。'],
        near:['あと少しだ。','もう止まらんぞ。'], warn:['おまえ、勝つ気だな。'], win:['いい勝負だった。'], lose:['次は、負けん。']},
    2: {hello:['お手やわらかに。ふふ。','地図は、もう覚えました。'], settle:['ここ、いただきますね。','風通しのいい場所。'],
        city:['ようやく、街らしく。','塔からの眺めが楽しみです。'], robbed:['あら。手癖のわるいこと。','数えてあったんですよ、それ。'],
        steal:['少し、分けていただきます。','お留守だったもので。'], deal:['いいお話でした。','お互いさま、ですね。'],
        refuse:['条件が、甘いですね。','ほかを当たってくださいな。'], award:['これは、わたしがお預かりします。'], lost:['欲ばりは、だめですね。'],
        near:['見えてきましたよ、終わりが。','もう、数えてあります。'], warn:['そろそろ、あなたを止めないと。'], win:['計算どおり、です。'], lose:['まいりました。もう一局？']},
    3: {hello:['やった、一番乗り！　……じゃない？','いい天気。いい島。最高！'], settle:['ここ、ぼくの！','ひつじが見える家だ。'],
        city:['見て、見て！　でっかい！','お祭りしようよ。'], robbed:['ああっ、ぼくのおやつ代！','ひどいや。'],
        steal:['えへへ、もーらい。','ごめんね。半分だけごめん。'], deal:['まいどあり！','やった、交換成立！'],
        refuse:['うーん、それはちょっと。','もう一声！'], award:['一番って、いい響き！'], lost:['風で飛んでった……。'],
        near:['あれ？　もしかして勝てる？','どきどきしてきた。'], warn:['ねえ、だれか止めてよ！'], win:['勝った！　ほんとに？'], lose:['くやしい！　もう一回！']}
  };
  // 持ち味をにおわせる言葉。名前は決着まで伏せてあるので、打ち方と合わせて読む
  const P = {
    solid:['足もとから、ひとつずつ。','急がば、まわれ。'], single:['ほしい物は、ひとつだけ。','これさえ集まれば。'],
    roader:['道は、どこまでも続く。','つないだ者が、勝つ。'], devy:['札を、もう一枚。','いい札が来る気がする。'],
    trader:['取りかえっこ、歓迎。','損して、得とれ。'], wild:['今日は、こっちの気分。','なんとなく、ここ。'],
    golder:['金貨は、裏切らない。','財布が重い。いいことだ。'], careful:['先頭には、何も渡さない。','石橋は、たたいて渡る。'],
    saver:['むだづかいは、なし。','今は、ためる時。'], spicer:['いい香りがする。','香辛料の船は、まだか。'],
    castler:['家より、城。','道は、短くていい。'], seafolk:['潮のにおいがする。','波の向こうが、気になる。'],
    sailor:['海が荒れそうだ。','無理をしない航海。'], mason:['大仕事が、待っている。','石を、もうひとつ。'],
    porter:['港は、押さえておく。','船着き場のそばが、いい。'], spread:['何でも、少しずつ。','かごは、分けておく。'],
    pipper:['六と八。話は、それから。','数字は、うそをつかない。'], knighty:['騎士を、もう一人。','盗賊には、出ていってもらう。'],
    hermit:['取引は、しない主義。','一人で、じゅうぶん。']
  };
  const BIG = new Set(['hello','robbed','steal','near','warn','award']);      // 間があいていなくても言う
  let last = 0, timer = 0, said = {}, before = '';
  const pick = a => { const b = a.length > 1 ? a.filter(x => x !== before) : a; return before = b[Math.floor(Math.random() * b.length)]; };
  const cpu = pid => G && G.players[pid] && G.players[pid].cpu;
  function show(pid, text){
    const el = document.getElementById('talk'), seat = document.getElementById('seat-' + seatOf(pid));
    if(!el || !seat || !text || NET.fast) return;
    const r = seat.getBoundingClientRect(), right = r.left > innerWidth / 2, up = r.top > innerHeight / 2;
    el.className = (right ? 'r ' : '') + (up ? 'up' : '');
    el.style.cssText = (right ? `right:${Math.round(innerWidth - r.right)}px;` : `left:${Math.round(r.left)}px;`) +
      (up ? `bottom:${Math.round(innerHeight - r.top + 9)}px;` : `top:${Math.round(r.bottom + 9)}px;`) +
      `--pc:${G.players[pid].css}`;
    el.textContent = text;
    void el.offsetWidth;
    el.classList.add('show');
    clearTimeout(timer);
    timer = setTimeout(() => el.classList.remove('show'), 2600);
    last = Date.now();
  }
  function say(pid, key, chance){
    if(!cpu(pid) || !V[pid] || !V[pid][key] || NET.fast) return;
    if(chance !== undefined && Math.random() > chance) return;
    if(Date.now() - last < (BIG.has(key) ? 1500 : 6000)) return;
    show(pid, pick(V[pid][key]));
  }
  return {
    say,
    reset(){ said = {}; last = 0; const el = document.getElementById('talk'); if(el) el.classList.remove('show'); },
    any(key, chance){ const L = G.players.filter(p => p.cpu); if(L.length) say(L[Math.floor(Math.random() * L.length)].id, key, chance); },
    // 手番の始めに：あと一歩の人がいれば触れ、いなければ、たまに持ち味をにおわせる
    turn(pid){
      if(!cpu(pid)) return;
      const goal = G.vpTarget - 2, me = G.players[pid];
      if(publicVP(me) >= goal && !said['n' + pid]){ said['n' + pid] = 1; say(pid, 'near'); return; }
      const h = G.players.find(p => !p.cpu && publicVP(p) >= goal);
      if(h && !said['w' + h.id]){ said['w' + h.id] = 1; say(pid, 'warn'); return; }
      if(me.persona && P[me.persona] && Math.random() < .16 && Date.now() - last > 9000) show(pid, pick(P[me.persona]));
    },
    line: (pid, key) => V[pid] && V[pid][key] ? pick(V[pid][key]) : ''
  };
})();
