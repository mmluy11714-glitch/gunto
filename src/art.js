/* 手札やカードの絵。盤に置く3Dの模型をそのまま撮った物（assets/art/res.webp・dev.webp。作り方は テスト/画面確認/icons.js）。
   文字の絵文字はそのまま残し、絵が読めた時だけ上から替える。文字を残すのは、
   ネット対戦と途中保存が「押したボタンの文字」で同じ物を探すため                              */
const picRes = r => `<i class="pic r-${r}">${RES_ICON[r]}</i>`;
// 費用の文字列（🪵 🧱2 など）の絵文字を、手札と同じ絵にする
const picCost = t => Object.keys(RES_ICON).reduce((s, r) => s.split(RES_ICON[r]).join(picRes(r)), String(t));
const picDev = t => `<i class="pic d-${t}">${DEV_ICON[t] || ''}</i>`;
[['res', 'art'], ['dev', 'art-dev']].forEach(([f, c]) => {
  const im = new Image();
  im.onload = () => document.documentElement.classList.add(c);
  im.src = `assets/art/${f}.webp`;
});
