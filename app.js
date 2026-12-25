/* 牌桌畫面、教練面板、資料載入 */
{
const $ = s => document.getElementById(s), N = MJ.name, pct = (x, d = 1) => x <= 0 ? '0%' : x < .0005 ? '<0.1%' : (x * 100).toFixed(d) + '%';
const WHO = ['我', '下家', '對家', '上家'], BOT = [null, ['穩穩', '防守型'], ['小平', '均衡型'], ['衝衝', '進攻型']], WIND = '東南西北';
const TAI = v => Math.max(0, v - 5).toFixed(1), PTS = x => Math.round(x * 20);
let ask = null, sel = -1, list = null, drawn = -1, focus = 3, mapKind = 'hold', scores = [0, 0, 0, 0], dec = null, noteT = '', runId = 0, saved = null, step = 0, replaying = false, bad = [], mode = STORE.get('mode') || 'simple', tag = '';
scores = STORE.get('sc') || scores; scores[0] = STORE.log.reduce((a, r) => a + r.d, 0);
let G = null, carry = { dealer: 0, streak: 0, round: 0 };

/* ---------- 對手出牌解讀 ---------- */
function reading(j, t, un) {
  const mine = G.pl[0].h[t] ? `你手上也有 ${N(t)}，現在打出的放槍率是 ${pct(MJ.danger(G, 0, t, un).p)}。` : '';
  const o = G.pl[j], sp = MJ.suspect(o), more = o.decl ? '他已經報聽，之後只會摸什麼打什麼，直到胡牌。' : sp.lv && o.disc.length > 5 ? `他${sp.lv === 2 ? '一直' : '幾乎'}沒打${'萬筒條'[sp.g]}子，真人這樣打常是在做清一色或混一色。機器人的數據還看不出特別危險，但上真人牌桌要小心。` : '';
  return more + read1(j, t) + mine;
}
function read1(j, t) {
  const o = G.pl[j], n = o.disc.lastIndexOf(t) + 1, early = n <= 4, D = MJ.data;
  if (t >= 27) return `${N(t)}是字牌，只能湊對子或刻子。${early ? '早早打掉，通常表示他手上只有這一張，還看不出在做什麼。' : '到這時候才打，前面可能一直留著等對子，或是把它當安全牌。'}`;
  const r = t % 9, base = Math.floor(t / 9) * 9, P = D.pair, best = [];
  for (const [a, b] of [[r + 1, r + 2], [r - 1, r + 1], [r - 2, r - 1]]) if (a >= 0 && b <= 8) best.push({ a, b, p: P[r + 1][a][b], q: P[0][a][b] });
  best.sort((x, y) => x.p / x.q - y.p / y.q); const c = best[0], S = '萬筒條'[base / 9], suji = `另外，和它差 3 的 ${[r - 3, r + 3].filter(x => x >= 0 && x < 9).map(x => x + 1).join('、')}${S} 是筋牌，對他稍微安全。`;
  if (early) return `早巡就打 ${N(t)}：他同時有 ${c.a + 1}、${c.b + 1}${S} 的機率約 ${pct(c.p, 0)}，平常是 ${pct(c.q, 0)}。是「比較不可能有」，不是「一定沒有」。${suji}`;
  const f = Math.exp(D.read.late[1]);
  return `第 ${n} 巡才打 ${N(t)}：他有隔壁那張的機率約是平常的 ${f.toFixed(2)} 倍。愈晚打的牌透露愈少，也可能是拆搭子或已經聽牌。${suji}`;
}
const stName = s => ['現物（他打過）', '全筋', '半筋', '無筋'][s] ?? '剛過（同巡沒人胡）';

/* ---------- 教練怎麼說 ---------- */
/** a 比 b 好在哪、差在哪，寫成具體數字 */
function versus(a, b) {
  const up = [], down = [], w = a.w - b.w, d = b.d - a.d, v = a.v - b.v;
  if (Math.abs(w) >= .002) (w > 0 ? up : down).push(`胡牌率${w > 0 ? '高' : '低'} ${(Math.abs(w) * 100).toFixed(1)}%`);
  if (Math.abs(d) >= .002) (d > 0 ? up : down).push(`放槍率${d > 0 ? '低' : '高'} ${(Math.abs(d) * 100).toFixed(1)}%`);
  if (Math.abs(v) >= .15) (v > 0 ? up : down).push(`胡到平均${v > 0 ? '多' : '少'} ${Math.abs(v).toFixed(1)} 台`);
  if (!up.length && !down.length) return '兩張幾乎一樣好，打哪張都可以';
  return up.length ? up.join('、') + (down.length ? `，代價是${down.join('、')}` : '') : down.join('、') + '，但留下的牌比較有發展';
}
/** 一句話說明教練為什麼選這張 */
function because(l) {
  const b = l[0], c = l.find(x => x.lone && x !== b), nb = N(b.t), nx = l[1];
  const dir = b.k ? `這手牌適合做${MJ.PLAN[b.k]}，胡到平均 ${TAI(b.v)} 台。` : '', cmp = nx ? `和第二選擇 ${N(nx.t)} 比：${versus(b, nx)}。` : '';
  if (b.ns === 0) return `打 ${nb} 就聽牌。${dir}${cmp}`;
  if (b.lone && !b.k) return `${nb}只有一張。字牌不能組順子，要再摸到同一張才有用，所以先打。`;
  if (c && !b.k) { const cn = N(c.t);
    if (c.ns > b.ns) return `先留${cn}：打 ${nb} 離聽牌比較近。${cmp}`;
    if (b.nu > c.nu) return `先留${cn}：打 ${nb} 之後，有用的牌多 ${b.nu - c.nu} 張。${cmp}`;
    if (c.d > b.d + .0005) return `先留${cn}：現在打 ${nb} 比較安全（放槍率 ${pct(b.d)}，${cn}是 ${pct(c.d)}）。`;
    return `先留${cn}：它現在很安全，留到後面有人聽牌時再打。`; }
  return dir + (cmp || `打 ${nb} 最好。`);
}
const risk = d => d < .02 ? ['安全', 'r0'] : d < .06 ? ['小心', 'r1'] : ['危險', 'r2'];

/* ---------- 畫面 ---------- */
const handTiles = h => h.flatMap((n, t) => Array(n).fill(t)), tw = (t, w) => TILE(t).replace('class="tile', `style="--w:${w}px" class="tile`);
function render() {
  if (replaying) return;
  const open = $('oOpen').checked || G.result;
  for (const j of [1, 2, 3]) { const o = G.pl[j], n = o.h.reduce((a, b) => a + b, 0);
    $('s' + j).innerHTML = `<div class="plate ${G.turn === j && !G.result ? 'on' : ''}"><b>${WHO[j]} ${BOT[j][0]}</b>${G.dealer === j && !G.result ? '（莊）' : ''}<br><small>${BOT[j][1]}　${scores[j]} 點</small>${o.decl ? '<br><span class="ting">報聽</span>' : ''}</div>
      <div class="backs" role="img" aria-label="手牌 ${n} 張">${open ? handTiles(o.h).map(t => tw(t, 19)).join('') : '<i></i>'.repeat(n)}</div>
      ${o.melds.length ? `<div class="melds">${o.melds.map(m => `<span class="set">${m.tiles.map(t => tw(t, 21)).join('')}</span>`).join('')}</div>` : ''}
      ${o.flowers.length ? `<div class="fl">花 ${o.flowers.map(N).join(' ')}</div>` : ''}`; }
  for (let j = 0; j < 4; j++) { const R = G.pl[j].river; $('r' + j).innerHTML = R.map((x, i) => TILE(x.t, (G.last && G.last.p === j && i === R.length - 1 && !G.gone ? 'new' : '') + (x.from ? ' cut' : '') + (x.decl ? ' dc' : ''))).join(''); }
  const wind = WIND[(4 - G.dealer) % 4], me = G.pl[0];
  $('mid').innerHTML = `${WIND[G.round % 4]}風圈<b>${Math.max(0, G.live())}</b>張牌可摸<br>我是${wind}家${G.dealer === 0 ? '（莊）' : ''}`;
  $('m0').innerHTML = (me.decl ? '<span class="ting">我已報聽</span>' : '') + me.melds.map(m => `<span class="set">${m.tiles.map(t => TILE(t)).join('')}</span>`).join('') + (me.flowers.length ? `<span class="fl">花 ${me.flowers.map(N).join(' ')}</span>` : '');
  const coach = $('oCoach').checked, act = ask && ask.kind === 'discard', h = handTiles(me.h); let dr = -1;
  if (drawn >= 0 && me.h[drawn] && G.turn === 0) { h.splice(h.lastIndexOf(drawn), 1); h.push(drawn); dr = h.length - 1; }
  const seen = {};
  $('hand').innerHTML = h.map((t, i) => { const a = list && act && list.find(x => x.t === t), first = !seen[t]; seen[t] = 1; const r = a && risk(a.d);
    return `<button data-t="${t}" class="${i === dr ? 'drawn ' : ''}${act && sel === t && first ? 'sel ' : ''}${coach && act && list[0].t === t && first ? 'best' : ''}" ${act ? '' : 'aria-disabled="true"'} aria-label="${N(t)}${a && coach ? `，放槍率 ${pct(a.d)}，${r[0]}` : ''}">${TILE(t)}${act && coach ? (simple() ? `<span class="rk ${r[1]}">${r[0]}</span>` : pct(a.d)) : '&nbsp;'}</button>`; }).join('');
  bar(); if (coach) panel(); else $('coach').innerHTML = '<h2>教練提示已關閉</h2><p class="dim">先自己判斷，這局結束後再對答案。戰績和錯題本仍會記錄你和教練選的一不一樣。</p>';
}
const simple = () => mode === 'simple', canDecl = a => a && a.ns === 0 && a.nu > 0 && G.live() > 4 && !G.pl[0].decl;
function bar() {
  const b = $('bar'); if (!ask) { b.innerHTML = `<span>${G.result ? '' : G.pl[0].decl ? '已報聽，自動摸打中。' + noteT : noteT}</span>`; return; }
  const c = $('oCoach').checked, k = ask.kind, o = ask.o;
  if (k === 'discard') { const a = list.find(x => x.t === sel), dc = canDecl(a), dg = dc && MJ.declareGain(G, a.nu, a.v) > 0;
    b.innerHTML = `<button class="btn ${c && dc && !dg ? 'rec' : ''}" data-a="go">打出 ${TILE(sel)}${N(sel)}</button>${dc ? `<button class="btn ${c && dg ? 'rec' : ''}" data-a="decl">打出並報聽（多 1 台）</button>` : ''}<span>${dc ? '報聽後不能再換牌' : '點一下選牌，再點一下打出'}</span>`; return; }
  if (k === 'tsumo' || k === 'ron') { b.innerHTML = `<button class="btn hu" data-a="yes">胡！（${N(o.t)}${k === 'ron' ? '，' + WHO[o.from] + '放槍' : '，自摸'}）</button><button class="btn" data-a="no">先不胡</button>${k === 'ron' ? '<span>不胡就算過水，下次摸牌前不能胡別人的牌</span>' : ''}`; return; }
  if (k === 'kong') { b.innerHTML = o.opts.map((x, i) => `<button class="btn" data-k="${i}">${x.kind} ${TILE(x.t)}</button>`).join('') + '<button class="btn" data-a="no">不槓</button>'; return; }
  b.innerHTML = list.map((x, i) => `<button class="btn ${c && i === 0 ? 'rec' : ''}" data-c="${i}">${x.kind}${x.kind === '吃' ? ' ' + x.use.concat(o.t).sort((p, q) => p - q).map(t => TILE(t)).join('') : ''}</button>`).join('') + `<span>${WHO[o.from]}打 ${N(o.t)}，要拿嗎？</span>`;
}
function three(a, t) { const r = risk(a.d); return `<div class="big">${t >= 0 ? TILE(t) : ''}<div><b>${pct(a.d)}</b><span>放槍率・${r[0]}</span></div><div><b>${pct(a.w, 0)}</b><span>胡牌率</span></div><div><b>${TAI(a.v)}</b><span>胡到平均幾台</span></div></div>`; }
function panel() {
  const un = G.unseen(0), U = un.reduce((a, b) => a + b, 0), S = simple(); let H = `<div class="seg" role="group" aria-label="面板詳細程度"><button data-v="simple" aria-pressed="${S}">新手模式</button><button data-v="full" aria-pressed="${!S}">完整數據</button></div>`, tail = '';
  const l = G.last && G.last.p !== 0 ? G.last : G.lastBot;
  const say = l ? `<div class="say">${TILE(l.t)}<h2>${WHO[l.p]}剛打 ${N(l.t)}${l.decl ? '，並報聽' : ''}</h2><p>${reading(l.p, l.t, un)}</p></div>` : `<div class="say">${TILE(31)}<h2>還沒有人出牌</h2><p>對手一出牌，這裡就會說明那張牌透露了什麼。</p></div>`;
  if (ask && ask.kind === 'discard') {
    const a = list.find(x => x.t === sel) || list[0], best = list[0], use = a.tiles.filter(t => un[t] > 0);
    H += (S ? '' : say) + three(a, a.t) + (a === best ? `<p class="say" style="display:block"><b>為什麼建議這張：</b>${because(list)}</p>` : `<p class="say" style="display:block"><b>和教練的 ${N(best.t)} 比：</b>你選的 ${N(a.t)} ${versus(a, best)}。平均每次差 ${Math.max(0, PTS(best.sc - a.sc))} 點。</p>`);
    if (canDecl(a)) { const g = MJ.declareGain(G, a.nu, a.v); H += `<p class="say" style="display:block"><b>要不要報聽：</b>${g > 0 ? `建議報。多 1 台，平均多賺約 ${Math.max(1, PTS(g))} 點；但報了就不能換牌，對手也會開始防你。` : '先不要報。報聽後胡牌率下降的損失，比多 1 台還大。'}</p>`; }
    if (a.k) H += `<p><b>目前方向：</b>${MJ.PLAN[a.k]}，還差 ${a.s} 張聽牌。</p>`;
    H += `<div class="why"><p><span>${a.s === 0 ? '打完就聽牌，等：' : `打完還差 ${a.s} 張才聽牌，有用的牌：`}</span><span>${use.length} 種 ${a.u} 張</span></p><p><span>${use.slice(0, 12).map(t => N(t) + '×' + un[t]).join('、')}${use.length > 12 ? '…' : ''}</span></p>${S ? '' : `<p class="dim"><span>下一張就摸到的機率（${a.u} ÷ 未見 ${U} 張）</span><span>${pct(a.u / U)}</span></p>`}</div>`;
    if (S) { H += say; $('coach').innerHTML = H; return; }
    tail = `<div class="why"><h2>放槍率怎麼來的</h2>${a.parts.map(p => `<p><span>${WHO[p.j]}：聽牌 ${pct(p.ten, 0)} × 等這張 ${pct(p.wait)}<span class="dim">　${a.t >= 27 && p.st === 3 ? '字牌' : stName(p.st)}</span></span><span>${pct(p.lp)}</span></p>`).join('')}<p class="dim"><span>萬一放槍，平均要賠</span><span>${a.d > 0 ? Math.round(a.pay / a.d * 20) + ' 點' : '—'}</span></p></div>`;
    H += `<div><h2>各種打法比較（最上面是教練建議）</h2><div class="opts">${list.slice(0, 5).concat(list.slice(5).filter(x => x === a)).map(x => `<button data-t="${x.t}" aria-pressed="${x === a}" aria-label="${N(x.t)}，胡牌率 ${pct(x.w)}，放槍率 ${pct(x.d)}，平均 ${TAI(x.v)} 台">${TILE(x.t)}<span class="m"><i style="background:var(--win);width:${Math.min(100, x.w * 100 / Math.max(.2, best.w * 1.15))}%"></i>${pct(x.w)}</span><span class="m"><i style="background:var(--risk);width:${Math.min(100, x.d * 500)}%"></i>${pct(x.d)}</span><span class="dim">${TAI(x.v)} 台</span></button>`).join('')}</div><p class="lg"><span><i class="key" style="background:var(--win)"></i>胡牌率</span><span><i class="key" style="background:var(--risk)"></i>放槍率</span><span>右邊是胡到平均幾台</span></p></div>`;
  } else if (ask && ask.kind === 'claim') {
    const b = list[0]; H += `<div><h2>要不要拿這張 ${N(ask.o.t)}？</h2><p class="say" style="display:block"><b>建議${b.kind}。</b>${b.kind === '過' ? (list[1] ? `拿了之後${versus(list[1], b)}。` : '') : b.d ? `和不拿比：${versus(b.d, { ...list.find(x => x.kind === '過'), d: b.d.d })}。` : '槓牌可以多摸一張。'}</p>
      <table><tr><th>選擇<th class="n">胡牌率<th class="n">平均台<th class="n">接著打</tr>${list.map(x => `<tr><td>${x.kind}${x.kind === '吃' ? x.use.concat(ask.o.t).sort((a, b) => a - b).map(t => t % 9 + 1).join('') : ''}<td class="n">${pct(x.w)}<td class="n">${TAI(x.v)}<td class="n">${x.d ? N(x.d.t) : '—'}</tr>`).join('')}</table></div>`;
    if (S) { $('coach').innerHTML = H; return; }
  } else { H += say; if (!me17()) { const s = G.stay(0); H += `<div class="why"><h2>我現在的牌</h2><p><span>${s.ns <= 0 ? '已經聽牌，等 ' + s.nt.map(N).join('、') : `還差 ${s.s} 張聽牌${s.k ? '，方向是' + MJ.PLAN[s.k] : ''}`}</span><span>${s.tiles.length} 種 ${s.u} 張</span></p><p><span><i class="key" style="background:var(--win)"></i>目前胡牌率</span><span>${pct(s.w)}</span></p></div>`; } }
  const o = G.pl[focus], sp = MJ.suspect(o), R = MJ.read(o, un), wait = mapKind === 'wait';
  const val = R.map(x => wait ? (un[x.t] > 0 ? MJ.waitP(o, x.t, un, G.pl[0].h[x.t] > 0, sp) : 0) : x.p), mx = wait ? .16 : .7;
  const ord = R.filter(x => un[x.t] > 0), hi = ord.slice().sort((a, b) => b.p - a.p).slice(0, 5), lo = ord.filter(x => x.base > .12).sort((a, b) => a.p / a.base - b.p / b.base).slice(0, 5);
  H += `<div style="display:grid;gap:8px"><h2>猜對手的牌（按鈕上是他的聽牌率）</h2><div class="seg">${[3, 2, 1].map(j => `<button data-f="${j}" aria-pressed="${focus === j}">${WHO[j]} ${pct(MJ.tenP(G.pl[j]), 0)}</button>`).join('')}</div>
    <div class="seg"><button data-m="hold" aria-pressed="${!wait}">可能有的牌</button><button data-m="wait" aria-pressed="${wait}">如果他聽牌，在等什麼</button></div>
    <div class="map">${val.map((v, t) => { const k = Math.min(1, v / mx); return `<div class="${un[t] <= 0 ? 'gone' : ''}" style="background:color-mix(in srgb,var(--${wait ? 'risk' : 'win'}) ${Math.round(k * 100)}%,var(--card));color:light-dark(${k > .85 && !wait ? '#fff' : '#10262b'},#fff)">${N(t)}<small>${un[t] <= 0 ? '見光' : wait ? pct(v, v < .01 && v > 0 ? 1 : 0) : pct(v, 0)}</small></div>`; }).join('')}</div>
    ${wait ? '<p class="dim" style="font-size:14px">數字是「假設他已聽牌」的條件機率。真正的放槍率還要再乘上他的聽牌率。</p>' : `<p style="font-size:14px">最可能有：${hi.map(x => N(x.t)).join('、')}<br>比平常更不可能有：${lo.map(x => N(x.t)).join('、')}</p>`}</div>`;
  H += tail; const y = $('coach').scrollTop; $('coach').innerHTML = H; $('coach').scrollTop = y;
}
const me17 = () => G.pl[0].h.reduce((a, b) => a + b, 0) % 3 === 2;

/* ---------- 流程 ---------- */
const wait = ms => new Promise(r => setTimeout(r, ms));
const rng = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const io = { human: new Set([0]),
  async on(ev, d) {
    const my = runId, q = $('oFast').checked ? 130 : 620, w = ms => replaying ? null : wait(ms);
    if (ev === 'deal') { drawn = -1; dec = { n: 0, agree: 0, risk: 0, last: 0, tenAt: 0, lost: 0 }; bad = []; noteT = '發牌完成'; G.gone = false; render(); await w(q); }
    else if (ev === 'draw') { if (d.p === 0) drawn = d.t; noteT = d.p ? `${WHO[d.p]}思考中…` : ''; render(); if (d.p || G.pl[0].decl) await w(q * .7); }
    else if (ev === 'discard') { G.gone = false; if (d.p) { G.lastBot = { ...d }; focus = d.p; } else { drawn = -1; if (G.pl[0].tenAt) dec.tenAt = G.pl[0].tenAt; } noteT = `${WHO[d.p]}打 ${N(d.t)}${d.decl ? '，報聽！' : ''}`; render(); await w(d.p ? q * .8 : q * .3); }
    else if (ev === 'meld') { G.gone = true; noteT = `${WHO[d.p]}${d.kind} ${N(d.t)}`; drawn = -1; render(); await w(q); }
    else if (ev === 'end') { ask = null; list = null; replaying = false; end(d); }
    if (my !== runId) await new Promise(() => {});
  },
  ask(p, kind, o) { return new Promise(res => {
    ask = { kind, o, res }; list = null;
    if (kind === 'discard') { list = MJ.analyse(G, 0, MJ.COACH_L); sel = list[0].t; }
    if (kind === 'claim' && !(replaying && step < saved.ans.length)) { const st = G.stay(0), t = o.t, L = [{ kind: '過', w: st.w, v: st.v, sc: st.sc + 1e-9 }], add = (k, use) => { const a = G.after(0, use, t); if (a) L.push({ kind: k, use, w: a.w, v: a.v, sc: a.sc, d: a }); };
      if (o.pong) add('碰', [t, t]); for (const u of o.chows) add('吃', u);
      if (o.kong) { const h = G.pl[0].h, M = 5 - G.pl[0].melds.length, c0 = MJ.cost(h, M); h[t] = 0; const c1 = MJ.cost(h, M - 1); h[t] = 3; L.push({ kind: '槓', w: st.w, v: st.v, sc: c1 <= c0 ? st.sc + 1e-3 : -9 }); }
      list = L.sort((a, b) => b.sc - a.sc); }
    if (replaying && step < saved.ans.length) { const v = saved.ans[step++]; if (kind === 'discard') note(v.t); ask = null; list = null; res(v); return; } // 重新整理後：用紀錄的選擇快速重播
    replaying = false; render(); }); } };
function answer(v) { const a = ask; if (!a) return; ask = null; list = null; if (saved) { saved.ans.push(v === undefined ? null : v); step = saved.ans.length; STORE.hold(saved); } a.res(v); }
/** 記下這一手和教練的差距；差 3 點以上列入錯題候選 */
function note(t) {
  const a = list.find(x => x.t === t), b = list[0], gap = PTS(b.sc - a.sc), pk = x => ({ t: x.t, w: +x.w.toFixed(4), d: +x.d.toFixed(4), v: +x.v.toFixed(2), s: x.s, k: x.k });
  dec.n++; if (a === b) dec.agree++; dec.risk += a.d; dec.last = a.d; dec.lost += Math.max(0, gap);
  if (gap >= 3) bad.push({ gap, turn: G.pl[0].disc.length + 1, live: G.live(), hand: handTiles(G.pl[0].h), melds: G.pl[0].melds.map(m => m.tiles.slice()), foes: [3, 2, 1].map(j => ({ j, d: G.pl[j].disc.slice(), m: G.pl[j].melds.map(m => m.tiles.slice()), c: G.pl[j].decl ? 1 : 0 })), pick: pk(a), best: pk(b), txt: versus(b, a), why: a.d - b.d > .02 ? '太冒險' : b.w - a.w > .01 ? '胡得比較慢' : b.v - a.v > .3 ? '台數變小' : '留錯牌' });
}
function discard(t, decl) { note(t); answer({ t, decl: !!decl }); }
function end(r) {
  for (let i = 0; i < 4; i++) scores[i] += r.delta[i];
  STORE.opt('sc', scores); STORE.hold(null); saved = null; render(); const o = $('over'), me = r.delta[0], at = Date.now();
  const title = r.win < 0 ? '流局，沒有人胡' : r.self ? `${WHO[r.win]}自摸 ${N(r.t)}` : r.win === 0 ? `你胡了！${WHO[r.from]}放槍 ${N(r.t)}` : r.from === 0 ? `你放槍了：${WHO[r.win]}胡 ${N(r.t)}` : `${WHO[r.win]}胡 ${WHO[r.from]}的 ${N(r.t)}`;
  const tai = r.win >= 0 ? r.tai.list.concat(r.dealerTai ? [[r.streak ? `莊家連${r.streak}拉${r.streak}` : '莊家', r.dealerTai]] : []) : [], ag = dec.n ? Math.round(dec.agree / dec.n * 100) : 0, top = bad.sort((a, b) => b.gap - a.gap).slice(0, 3);
  const learn = r.from === 0 && r.win > 0 ? `打出那張時，教練估的放槍率是 ${pct(dec.last)}。${dec.last < .05 ? '這是低機率事件，不算打錯。' : '這個數字偏高，值得回想當時有沒有更安全的選擇。'}` : `${dec.tenAt ? '第 ' + dec.tenAt + ' 巡聽牌' : '這局沒有聽牌'}，${ag}% 的出牌和教練一樣。`;
  STORE.addMistakes(top.map((m, i) => ({ ...m, id: at + i })));
  o.innerHTML = `<div class="box" role="dialog" aria-label="本局結果"><h2>${title}</h2>${tai.length ? `<div class="tai">${tai.map(x => `<span>${x[0]} ${x[1]} 台</span>`).join('')}<span>共 ${r.tai.n + r.dealerTai} 台</span></div>` : r.win >= 0 ? '<p>沒有台，只算底分。</p>' : ''}
    <p>這局你 <b>${me > 0 ? '+' : ''}${me}</b> 點（底 100，每台 20），累計 ${scores[0]} 點。${learn}</p>
    ${top.length ? `<div class="rev"><h3>和教練差最多的 ${top.length} 手（已存進錯題本）</h3>${top.map(m => `<div>第 ${m.turn} 巡：你打 ${TILE(m.pick.t)} 教練打 ${TILE(m.best.t)} <span>${m.txt}。平均差 ${m.gap} 點</span></div>`).join('')}</div>` : dec.n ? '<p><b>這局沒有明顯的失誤。</b></p>' : ''}
    <div class="rev">${[0, 1, 2, 3].map(j => { const q = G.pl[j], w = r.win === j ? [] : q.waits; return `<div><strong>${WHO[j]}${r.win === j ? '（胡牌）' : w.length ? `（聽 ${w.map(N).join('、')}）` : '（沒聽牌）'}</strong><span class="set">${handTiles(q.h).map(t => TILE(t)).join('')}</span>${q.melds.map(m => `<span class="set">${m.tiles.map(t => TILE(t)).join('')}</span>`).join('')}</div>`; }).join('')}</div>
    <div class="bar" style="justify-content:flex-start"><button class="btn hu" id="next">下一局</button><a href="#review" style="color:var(--win)">看錯題本</a><a href="#record" style="color:var(--win)">看戰績</a></div></div>`;
  o.hidden = false; $('next').onclick = () => start();
  STORE.add({ at, res: r.win < 0 ? '流局' : r.win === 0 ? (r.self ? '自摸' : '胡牌') : r.from === 0 ? '放槍' : r.self ? '被自摸' : '別人放槍', d: me, tai: r.win === 0 ? r.tai.n + r.dealerTai : 0, ten: dec.tenAt, n: dec.n, ag: dec.agree, rk: +dec.risk.toFixed(4), lost: dec.lost, coach: $('oCoach').checked ? 1 : 0 });
}
async function start(old) {
  runId++; $('over').hidden = true; ask = null; list = null; sel = -1; step = 0;
  if (old && old.tag === tag) { saved = old; replaying = old.ans.length > 0; }
  else { if (G) carry = { dealer: G.dealer, streak: G.streak, round: G.round }; else if (old) carry = old.carry; else carry = STORE.get('carry') || carry; saved = { seed: Math.floor(Math.random() * 2 ** 31), carry, tag, ans: [] }; }
  STORE.opt('carry', saved.carry); STORE.hold(saved);
  G = new MJ.Game(io, { ...saved.carry, rnd: rng(saved.seed) }); const my = runId; await G.play(); if (my === runId) STORE.opt('carry', { dealer: G.dealer, streak: G.streak, round: G.round });
}
$('hand').onclick = e => { const b = e.target.closest('[data-t]'); if (!b || !ask || ask.kind !== 'discard') return; const t = +b.dataset.t; if (t === sel) discard(t); else { sel = t; render(); } };
$('bar').onclick = e => { const b = e.target.closest('button'); if (!b || !ask) return; const d = b.dataset;
  if (d.a === 'go') discard(sel); else if (d.a === 'decl') discard(sel, true); else if (d.a === 'yes') answer(true); else if (d.a === 'no') answer(null);
  else if (d.k) answer(ask.o.opts[+d.k]); else if (d.c) { const x = list[+d.c]; answer(x.kind === '過' ? null : { kind: x.kind, use: x.use }); } };
$('coach').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.t) sel = +b.dataset.t; if (b.dataset.f) focus = +b.dataset.f; if (b.dataset.m) mapKind = b.dataset.m; if (b.dataset.v) { mode = b.dataset.v; STORE.opt('mode', mode); } render(); };
for (const id of ['oCoach', 'oFast', 'oOpen']) $(id).onchange = () => { STORE.opt(id, $(id).checked); render(); };
for (const id of ['oCoach', 'oFast']) { const v = STORE.get(id); if (v !== undefined) $(id).checked = v; }

/* ---------- 資料來源：內建 → 同網站的 Excel → 手動選檔 ---------- */
const src = (m, bad) => { $('src').textContent = m; $('src').style.color = bad ? 'var(--hot)' : ''; };
const hash = D => { let h = 7; const s = JSON.stringify([D.ten, D.dan, D.win, D.uc, D.sig, D.ext, D.corW, D.corV]); for (let i = 0; i < s.length; i++) h = h * 31 + s.charCodeAt(i) | 0; return String(h); };
function use(D, label) {
  MJ.setData(D); const t = hash(D); if (tag && t !== tag && saved) { saved.tag = t + '!'; STORE.hold(saved); } tag = t; // 打到一半換數據，這局就不能用舊紀錄重播
  src('數據：' + label); PAGES.all(); if (G && G.pl && !G.result) { if (ask && ask.kind === 'discard') list = MJ.analyse(G, 0, MJ.COACH_L); render(); }
}
window.loadExcel = async (buf, label) => { try { use(buildData(await readXlsx(buf)), label); return true; } catch (e) { src('Excel 讀取失敗，沿用舊數據：' + e.message, true); return false; } };
use(buildData(window.MJ_BOOK), '內建（100 萬局模擬）');
/* 自己電腦：每 15 秒檢查 Excel。放在 GitHub 上：開啟網頁時讀一次，把新 Excel 傳上 GitHub 就會更新 */
const LOCAL = /^(127\.0\.0\.1|localhost)$/.test(location.hostname), HOSTED = LOCAL || /\.github\.io$/.test(location.hostname); let seenTag = '';
async function poll() {
  if (document.hidden && seenTag) return;
  try { const r = await fetch('mahjong-data.xlsx', { cache: 'no-store' }); if (!r.ok) throw new Error('找不到 mahjong-data.xlsx'); const m = r.headers.get('Last-Modified'), t = m + r.headers.get('Content-Length'); if (t === seenTag) return;
    if (await loadExcel(await r.arrayBuffer(), 'mahjong-data.xlsx，' + new Date(m || Date.now()).toLocaleString('zh-TW'))) seenTag = t; } catch (e) { src('連不到 Excel，沿用內建數據：' + e.message, true); }
}

const route = () => { const h = ['table', 'data', 'review', 'record', 'method'].includes(location.hash.slice(1)) ? location.hash.slice(1) : 'table'; for (const s of document.querySelectorAll('main>section')) s.hidden = s.id !== h; document.querySelectorAll('nav a').forEach(a => a.hash === '#' + h ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')); if (h !== 'table') PAGES[h](); scrollTo(0, 0); };
addEventListener('hashchange', route); route();
document.addEventListener('pointerover', e => { const t = e.target.closest('[data-tip]'), b = $('tip'); b.hidden = !t; if (t) b.textContent = t.dataset.tip; });
document.addEventListener('pointermove', e => { const b = $('tip'); if (!b.hidden) { b.style.left = Math.min(innerWidth - b.offsetWidth - 8, e.clientX + 12) + 'px'; b.style.top = Math.max(4, e.clientY - b.offsetHeight - 10) + 'px'; } });
window.__mj = { get G() { return G; }, get ask() { return ask; }, get list() { return list; }, answer, discard };
(async () => { if (HOSTED) { await Promise.race([poll(), wait(4000)]); if (LOCAL) setInterval(poll, 15000); } start(STORE.held()); })();
}
