/* 迷你 Excel 讀取器：用瀏覽器內建的解壓縮與 XML 解析，不需要外部套件，離線可用。
   readXlsx(ArrayBuffer) → { 工作表名稱: [[儲存格, …], …] } */
async function readXlsx(buf) {
  const v = new DataView(buf), u8 = new Uint8Array(buf), dec = new TextDecoder(); let e = buf.byteLength - 22;
  while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error('這不是有效的 .xlsx 檔（可能還在儲存中）');
  const n = v.getUint16(e + 10, true); let p = v.getUint32(e + 16, true); const files = {};
  for (let i = 0; i < n; i++) {
    const m = v.getUint16(p + 10, true), cs = v.getUint32(p + 20, true), nl = v.getUint16(p + 28, true), xl = v.getUint16(p + 30, true), cl = v.getUint16(p + 32, true), at = v.getUint32(p + 42, true);
    files[dec.decode(u8.subarray(p + 46, p + 46 + nl))] = { m, cs, at }; p += 46 + nl + xl + cl;
  }
  const text = async f => { const x = files[f]; if (!x) return null; const s = x.at + 30 + v.getUint16(x.at + 26, true) + v.getUint16(x.at + 28, true), raw = u8.slice(s, s + x.cs);
    return x.m === 0 ? dec.decode(raw) : new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text(); };
  const xml = async f => { const t = await text(f); return t == null ? null : new DOMParser().parseFromString(t, 'application/xml'); };
  const all = (d, t) => [...d.getElementsByTagNameNS('*', t)];
  const ss = await xml('xl/sharedStrings.xml'), str = ss ? all(ss, 'si').map(s => all(s, 't').map(t => t.textContent).join('')) : [];
  const wb = await xml('xl/workbook.xml'), rel = await xml('xl/_rels/workbook.xml.rels'); if (!wb || !rel) throw new Error('Excel 內容不完整');
  const path = {}; all(rel, 'Relationship').forEach(r => path[r.getAttribute('Id')] = r.getAttribute('Target').replace(/^\/?(xl\/)?/, 'xl/'));
  const out = {};
  for (const s of all(wb, 'sheet')) {
    const id = s.getAttribute('r:id') || s.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id'), d = await xml(path[id]), rows = [];
    for (const c of all(d, 'c')) {
      const m = /([A-Z]+)(\d+)/.exec(c.getAttribute('r')); let col = 0; for (const ch of m[1]) col = col * 26 + ch.charCodeAt(0) - 64;
      const t = c.getAttribute('t'), val = all(c, 'v')[0]; let x = val ? val.textContent : null;
      if (t === 's') x = str[+x]; else if (t === 'inlineStr') x = all(c, 't').map(q => q.textContent).join(''); else if (x !== null && t !== 'str' && t !== 'e') x = +x;
      (rows[m[2] - 1] ||= [])[col - 1] = x;
    }
    out[s.getAttribute('name')] = Array.from(rows, r => Array.from(r || [], x => x ?? null));
  }
  return out;
}
/* 工作表 → 引擎要用的機率表；欄位不對就丟出看得懂的錯誤 */
function buildData(book) {
  const need = { 聽牌率: ['巡', '副露組數', '使用值'], 放槍率: ['階段', '牌類', '關係', '其他已見張數', '使用值'], 胡牌率: ['向聽數', '牌牆區', '進張區', '平均進張數', '使用值'],
    早打讀牌: ['早打數字', '牌A', '牌B', '持有率'], 讀牌倍率: ['組別', '序', '倍率'], 聽牌型: ['名稱', '胡牌率'], 做牌訊號: ['訊號', '牌的關係', '倍率'], 牌路校正: ['牌路', '向聽數', '胡牌率倍率', '收入倍率'], 對手台數: ['訊號', '平均台數'], 打法實驗: ['打法', '胡牌率', '放槍率'], 校準: ['項目', '預測', '實際', '樣本數'] };
  const T = {};
  for (const s in need) {
    if (!book[s]) throw new Error(`Excel 缺少工作表「${s}」`);
    const [head, ...rows] = book[s]; for (const c of need[s]) if (!head.includes(c)) throw new Error(`工作表「${s}」缺少欄位「${c}」`);
    T[s] = rows.filter(r => r.length && r[0] !== null).map((r, i) => { const o = {}; head.forEach((k, j) => o[k] = r[j]);
      for (const c of need[s]) if (['使用值', '持有率', '倍率', '胡牌率', '放槍率', '平均進張數', '胡牌率倍率', '收入倍率', '平均台數'].includes(c) && !(typeof o[c] === 'number' && isFinite(o[c]) && o[c] >= 0 && (/倍率|平均/.test(c) || o[c] <= 1))) throw new Error(`工作表「${s}」第 ${i + 2} 列的「${c}」不是合理的數字：${o[c]}`);
      return o; });
  }
  const arr = (...d) => d.length > 1 ? Array.from({ length: d[0] }, () => arr(...d.slice(1))) : new Array(d[0]).fill(0);
  const D = { ten: arr(25, 6), dan: arr(3, 5, 4, 4), win: arr(7, 10, 7), uc: arr(7, 7), sig: arr(3, 3).map(r => r.fill(1)), ext: arr(3), corW: arr(3, 6), corV: arr(3, 6), pair: arr(10, 9, 9), read: { cb: arr(5, 3), early: arr(4), late: arr(4), sig: arr(6) }, T };
  const B = ['早盤', '中盤', '晚盤'], C = ['1、9', '2、8', '3、7', '4、5、6', '字牌'], R = ['現物', '全筋', '半筋', '無筋'];
  for (const r of T.聽牌率) D.ten[r.巡][r.副露組數] = r.使用值;
  for (const r of T.放槍率) { const a = B.indexOf(r.階段), b = C.indexOf(r.牌類), c = R.indexOf(r.關係); if (a < 0 || b < 0 || c < 0) throw new Error(`工作表「放槍率」有不認得的分類：${r.階段}／${r.牌類}／${r.關係}`); D.dan[a][b][c][r.其他已見張數] = r.使用值; }
  for (const r of T.胡牌率) { D.win[r.向聽數][r.牌牆區][r.進張區] = r.使用值; D.uc[r.向聽數][r.進張區] = r.平均進張數; }
  for (const r of T.早打讀牌) { D.pair[r.早打數字][r.牌A - 1][r.牌B - 1] = r.持有率; D.pair[r.早打數字][r.牌B - 1][r.牌A - 1] = r.持有率; }
  for (const r of T.讀牌倍率) { const x = Math.log(Math.max(1e-4, r.倍率)); if (r.組別 === '基本') D.read.cb[Math.floor(r.序 / 3)][r.序 % 3] = x; else D.read[r.組別 === '早巡打過' ? 'early' : r.組別 === '做牌訊號' ? 'sig' : 'late'][r.序] = x; }
  const LV = ['沒有', '有點像', '很像'], RL = ['同花色', '字牌', '其他花色'], PN = ['一般牌型', '混一色／清一色', '碰碰胡'];
  for (const r of T.做牌訊號) D.sig[LV.indexOf(r.訊號)][RL.indexOf(r.牌的關係)] = r.倍率;
  for (const r of T.對手台數) D.ext[LV.indexOf(r.訊號)] = r.平均台數;
  for (const r of T.牌路校正) { const a = PN.indexOf(r.牌路); if (a < 0) throw new Error('工作表「牌路校正」有不認得的牌路：' + r.牌路); D.corW[a][r.向聽數] = r.胡牌率倍率; D.corV[a][r.向聽數] = r.收入倍率; }
  return D;
}
if (typeof module !== 'undefined') module.exports = { buildData };
