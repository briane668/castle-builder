// 城誌只顯示當局資料。城名用文字節點，避免玩家輸入被解析成標記。
import { cls } from './troops.js';
import { badge } from './icons.js';
import { ROLE } from './realm.js';
import { S, G, RANK, rank, banners, heraldry, appoint, relieve, isCaptain } from './game.js';

export function setupLedger(onSave, onFocus) {
  const book = document.querySelector('#ledger'), get = q => book.querySelector(q);
  const name = get('input'), list = get('.records');
  get('.flags').innerHTML = banners.map((b,i) => `<label style="--ink:${b.color}">
    <input type="radio" name="banner" value="${i}"><span>${b.sign} ${b.name}</span></label>`).join('');
  function records() {
    const active = [...S.men].sort((a,b) => b.kills - a.kills);
    const rows = active;
    get('.counts').textContent = `在役 ${active.length}　住民 ${S.folks.length}`;
    list.replaceChildren();
    for (const m of rows) {
      const row = document.createElement('div'), info = document.createElement('div');
      const captain = isCaptain(m), serving = S.men.includes(m);
      const status = cls(m).n;
      const title = document.createElement('b');
      title.textContent = (captain ? '★ 隊長 ' : '') + m.name + ' · ' + RANK[rank(m)];
      info.append(title, document.createElement('br'), `${m.from ? m.from + '逃來的' : ''}${status}　出戰 ${m.served || 0} 波　擊倒 ${m.kills} 人${m.downs ? `　倒下 ${m.downs} 次` : ''}`);
      for (const {wave,note} of m.memories || []) {
        const memory = document.createElement('small');
        memory.textContent = '第 ' + wave + ' 波 · ' + note;
        memory.style.display = 'block';
        info.append(memory);
      }
      row.innerHTML = badge(m.cls || m.kind, cls(m).lv); row.append(info);
      function action(text, fn) {
        const b = document.createElement('button');
        b.type = 'button'; b.textContent = text; b.onclick = fn; row.append(b);
      }
      if (serving) action('找人', () => { book.close(); onFocus(m); });
      if (captain || (serving && rank(m))) action(captain ? '卸任' : '任命', () => {
        if (captain ? relieve(m) : appoint(m)) records();
      });
      list.append(row);
    }
    for (const f of S.folks) { const row = document.createElement('div'), info = document.createElement('div'), t = document.createElement('b'), q = ROLE[f.r]; t.textContent = f.name + ' · ' + q.n; info.append(t, document.createElement('br'), `${f.from}逃來的，第 ${f.wave} 波後住進城裡。${q.d}`); row.innerHTML = badge(q.icon); row.append(info); list.append(row); }
  }
  get('form').onsubmit = e => {
    e.preventDefault();
    if (!heraldry(name.value, Number(get(':checked').value))) {
      name.setCustomValidity('請輸入城名'); name.reportValidity(); return;
    }
    book.close(); onSave();
  };
  name.oninput = () => name.setCustomValidity('');
  get('.close').onclick = () => book.close();
  return () => {
    if (!G.day || book.open) return;
    name.value = S.castleName; name.setCustomValidity('');
    get(`[value="${S.banner}"]`).checked = true;
    records(); book.showModal(); book.scrollTop = 0;
  };
}
