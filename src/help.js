/* 遊び方の画面。選んでいるシナリオの分だけを1枚で出す */
(() => {
  const $ = id => document.getElementById(id);
  const cost = c => Object.entries(c).map(([r, n]) => RES_JA[r] + n).join('・');
  // そのシナリオだけの決まり
  const OWN = {
    shores: ['本島から船で小さな島へ渡る。小さな島に初めて開拓地を建てると、島ごとに+2点。'],
    four: ['最初に開拓地を置いた島が「始めた島」。ほかの島に初めて開拓地を建てるたびに+2点。'],
    fog: ['伏せたタイルの角に届く船か街道を置くと、タイルがめくれる。陸なら数字が付き、資源を1枚もらう。'],
    desert: ['本島から始める。砂漠の向こうの土地と東の小島に、それぞれ初めて開拓地を建てると+2点。'],
    tribe: ['開拓地は数字のある地形にだけ建てられる。盗賊も数字のある地形にだけ置く。', '船を建てる・動かすと、辺に置かれた勝利点・発展カード・港の札を拾う。', '拾った港は、自分の海岸の開拓地の隣に置く。'],
    cloth: ['開拓地3軒で始める。小島には建てられない。', '小島の村と航路（船）を結ぶと布が1枚。その後は村の数字が出るたびに布が届く。布2枚で1点。', '布の尽きた村が5つ以上になると、その手番の終わりに点の多い人の勝ち。'],
    pirates: ['出目のたびに海賊船が進み、隣の建物の持ち主を襲う。騎士は航路の船を戦艦にする。', '船の航路は、上陸地点を通って自分の砦へ1本だけ伸ばす。', '航路が砦に届くと手番の終わりに攻撃する。3回勝つと砦が自分の開拓地になる。'],
    wonders: ['小さな島に初めて建てるたびに+1点。', '条件を満たした驚異を1人1つ選び、同じ費用で4段まで建てる。'],
    newworld: ['島の並びは毎回ランダム。始めた島以外の島に初めて建てるたびに+1点。', '始める前に、順番に港を置く。'],
    landho: ['伏せた海域を船で探る。陸を見つけると資源1枚、海なら金貨2枚。', '入植者を船で運び、陸の角に着けると開拓地を無料で建てられる。'],
    piratelairs: ['金の川の海賊の砦には、船で船員を送る。合計3人で陥落し、関わった人の任務が進む。'],
    fish: ['海賊の砦に加え、漁場の魚群を船で評議会の島へ届ける。'],
    spice: ['魚の任務に加え、香辛料の村に船員を置いて袋を積み、評議会の島へ届ける。村ごとに恩恵がある。'],
    explorers: ['海賊の砦：船員を合計3人送ると陥落する。', '魚：漁場の魚群を船で評議会の島へ届ける。', '香辛料：村に船員を置いて袋を積み、評議会の島へ届ける。']
  };
  function sections(){
    const key = CFG.scenario, S = scenarioOf(), sea = S.exp === 'seafarers', ex = S.exp === 'explorers';
    const n = G && !$('setupModal').classList.contains('show') ? G.vpTarget : CFG.vp;
    const out = [];
    const award = [];
    if(key !== 'pirates' && key !== 'cloth') award.push('最長の' + (sea ? '交易路' : '街道') + '（5本以上）2点');
    if(key !== 'pirates') award.push('最大の騎士力（騎士3枚以上）2点');
    let win;
    if(ex) win = `自分の手番で${n}点になれば勝ち。開拓地1点、港町2点` + (key === 'landho' ? '。' : '、任務の目盛りと特別点。');
    else if(key === 'wonders') win = `驚異を4段まで建てるか、${n}点以上で驚異の段がいちばん高ければ、自分の手番で勝ち。`;
    else {
      win = (key === 'pirates' ? `自分の砦を落として${n}点になれば勝ち。` : `自分の手番で${n}点になれば勝ち。`)
          + '開拓地1点、都市2点' + award.map(a => '、' + a).join('') + (key === 'pirates' ? '。' : '、勝利点カード1点。');
    }
    out.push(['勝ち方', win]);
    out.push(['手番の流れ', ex
      ? 'サイコロを振る → 交換と建設 → 航海 → 手番を終える。出た目の地形に接する開拓地と港町は資源1枚。7以外で何も受け取らなかった人は金貨1枚。'
      : 'サイコロを振る → 交渉する → 建てる → 手番を終える。出た目の地形に接する開拓地は資源1枚、都市は2枚。']);
    let costs;
    if(ex){
      const names = {road:'街道', settlement:'開拓地', harbor:'港町', ship:'船', settler:'入植者', crew:'船員'};
      costs = Object.keys(names).filter(k => !(k === 'crew' && key === 'landho')).map(k => `${names[k]}：${cost(COST_X[k])}`);
      costs.push('交換：同じ資源3枚で資源か金貨1枚。金貨2枚で資源1枚（1手番2回）。');
    } else {
      costs = [`街道：${cost(COST.road)}`, `開拓地：${cost(COST.settlement)}`, `都市：${cost(COST.city)}`, `発展カード：${cost(DEV_COST)}`];
      if(sea) costs.push(`船：${cost(COST.ship)}（1手番に1隻、航路の先端の船を動かせる）`);
    }
    out.push(['建てる費用', costs.join('\n')]);
    let seven;
    if(ex) seven = '7が出たら、手札8枚以上の人は半分を捨てる。' + (key === 'landho' ? '' : '振った人は海賊船を置き、そこに船を持つ相手から1枚奪う。海賊船の海を通る船は金貨1枚を払う。');
    else if(key === 'pirates') seven = '7が出たら、手札8枚以上の人は半分を捨てる。振った人は好きな相手から1枚奪う。';
    else seven = '7が出たら、手札8枚以上の人は半分を捨てる。振った人は盗賊' + (sea ? 'か海賊船' : '') + 'を動かし、接する相手から1枚奪う。盗賊のいる地形は資源が出ない。';
    out.push([ex && key === 'landho' || key === 'pirates' ? '7が出たら' : ex ? '7と海賊' : '7と盗賊', seven]);
    const own = (OWN[key] || []).slice();
    if(G && G.hexes && G.hexes.some(h => h.type === 'gold') && !ex) own.push('金の川は、好きな資源を受け取れる。');
    if(own.length) out.push(['このシナリオの決まり', own.join('\n')]);
    if(key === 'base') out.push(['はじめの配置', '開拓地と街道を2回ずつ置く。開拓地どうしは2辺以上離す。数字が6・8に近いほど出やすい。']);
    return out;
  }
  function open(){
    $('helpTitle').textContent = `遊び方（${scenarioOf().name}）`;
    const box = $('helpBody');
    box.innerHTML = '';
    sections().forEach(([h, t]) => {
      const a = document.createElement('h3'); a.textContent = h;
      box.append(a, ...t.split('\n').map(line => { const p = document.createElement('p'); p.textContent = line; return p; }));
    });
    $('helpModal').classList.add('show');
  }
  $('helpBtn').onclick = () => { resumeAudio(); open(); };
  $('closeHelp').onclick = () => $('helpModal').classList.remove('show');
})();
