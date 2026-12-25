/* 台灣 16 張麻將引擎：向聽、進張、機率模型、算台、牌局流程。
   牌的編號：0-8 萬、9-17 筒、18-26 條、27-33 東南西北中發白、34-41 花牌。 */
(function (root) {
'use strict';
const NUM = '一二三四五六七八九', HONOR = '東南西北中發白', FLOWER = '春夏秋冬梅蘭竹菊', SUIT = '萬筒條';
const name = t => t < 27 ? (t % 9 + 1) + SUIT[Math.floor(t / 9)] : t < 34 ? HONOR[t - 27] : FLOWER[t - 34];
const G = [], RK = [], PW = [];
for (let t = 0; t < 34; t++) { G[t] = t < 27 ? Math.floor(t / 9) : 3; RK[t] = t < 27 ? t % 9 : t - 27; PW[t] = 5 ** RK[t]; }

/* ---------- 向聽：每一門牌「湊成 m 組面子＋p 個眼」最少還差幾張 ---------- */
const memo = [new Map(), new Map()];
function suitTable(key, honor) {
  const M = memo[honor ? 1 : 0]; let r = M.get(key); if (r) return r;
  const n = honor ? 7 : 9; let cur = new Uint8Array(108).fill(99); cur[0] = 0; // [a][b][p][m]，a、b 為前一、二格開始的順子數
  let k = key;
  for (let i = 0; i < n; i++) {
    const have = k % 5; k = (k - have) / 5; const nx = new Uint8Array(108).fill(99);
    for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) for (let p = 0; p < 2; p++) for (let m = 0; m < 6; m++) {
      const c = cur[((a * 3 + b) * 2 + p) * 6 + m]; if (c >= 99) continue;
      const sMax = !honor && i < n - 2 ? 2 : 0;
      for (let s = 0; s <= sMax; s++) for (let t = 0; t < 2; t++) for (let q = 0; q < 2 - p; q++) {
        const need = a + b + s + 3 * t + 2 * q, mm = m + s + t; if (need > 4 || mm > 5) continue;
        const v = c + Math.max(0, need - have), at = ((s * 3 + a) * 2 + p + q) * 6 + mm; if (v < nx[at]) nx[at] = v;
      }
    }
    cur = nx;
  }
  r = cur.slice(0, 12); M.set(key, r); return r;
}
function merge(A, B, M) {
  const R = new Uint8Array(12).fill(99);
  for (let m = 0; m <= M; m++) { let x = 99, y = 99;
    for (let k = 0; k <= m; k++) { x = Math.min(x, A[k] + B[m - k]); y = Math.min(y, A[6 + k] + B[m - k], A[k] + B[6 + m - k]); }
    R[m] = x; R[6 + m] = y; }
  return R;
}
function final(A, B, M) { let y = 99; for (let k = 0; k <= M; k++) y = Math.min(y, A[6 + k] + B[M - k], A[k] + B[6 + M - k]); return y; }
function keys(h) { const K = [0, 0, 0, 0]; for (let i = 0; i < 34; i++) if (h[i]) K[G[i]] += h[i] * PW[i]; return K; }
const tab = (g, k) => suitTable(k, g === 3);
/** 還差幾張就胡（0＝已胡、1＝聽牌）；M＝手上還要湊幾組面子 */
function cost(h, M) { const K = keys(h); return final(merge(tab(0, K[0]), tab(1, K[1]), M), merge(tab(2, K[2]), tab(3, K[3]), M), M); }
/** 進張：哪些牌能讓「還差幾張」減少，以及還剩幾張沒看到 */
function ukeire(h, M, c, un) {
  const K = keys(h), T = [0, 1, 2, 3].map(g => tab(g, K[g])), a = merge(T[0], T[1], M), b = merge(T[2], T[3], M);
  const O = [merge(T[1], b, M), merge(T[0], b, M), merge(a, T[3], M), merge(a, T[2], M)], tiles = []; let n = 0;
  for (let t = 0; t < 34; t++) { if (h[t] >= 4) continue; const g = G[t];
    if (final(tab(g, K[g] + PW[t]), O[g], M) < c) { tiles.push(t); n += Math.max(0, un[t]); } }
  return { n, tiles };
}

/* ---------- 機率模型（數字全部來自 Excel） ---------- */
let D = null; const setData = d => { D = d; };
const cls = t => t >= 27 ? 4 : Math.min(3, RK[t] > 4 ? 8 - RK[t] : RK[t]);
const band = n => n <= 6 ? 0 : n <= 12 ? 1 : 2;
const UE = [[0, 2, 4, 6, 8, 12, 999], [8, 16, 24, 36, 52, 72, 999]];
/** 胡牌率：依向聽數、進張數、牌牆剩餘張數查表內插；row 6 是「已報聽」 */
function winRow(row, u, w) {
  const wx = Math.max(0, Math.min(9, (w - 4) / 8)), w0 = Math.min(8, Math.floor(wx)), wf = wx - w0, c = D.uc[row];
  let i = 0; while (i < 5 && u > c[i + 1]) i++; const uf = Math.max(0, Math.min(1, (u - c[i]) / (c[i + 1] - c[i]))), W = D.win[row];
  return (1 - wf) * ((1 - uf) * W[w0][i] + uf * W[w0][i + 1]) + wf * ((1 - uf) * W[w0 + 1][i] + uf * W[w0 + 1][i + 1]);
}
const winP = (s, u, w) => s > 5 ? Math.pow(.6, s - 5) * winRow(5, u, w) : winRow(Math.max(0, s), u, w);

/* ---------- 看對手 ---------- */
const tenP = o => o.decl ? 1 : D.ten[Math.min(24, o.disc.length)][Math.min(5, o.melds.length)];
/** 對手 o 對牌 t 的狀態：0 現物、1 全筋（或被壁擋住）、2 半筋、3 無筋 */
function status(o, t, un) {
  if (o.own[t]) return 0; if (t >= 27) return 3;
  const r = RK[t]; let open = 0, sides = 0;
  if (r >= 3) { sides++; if (!o.own[t - 3] && un[t - 1] > 0 && un[t - 2] > 0) open++; }
  if (r <= 5) { sides++; if (!o.own[t + 3] && un[t + 1] > 0 && un[t + 2] > 0) open++; }
  return open === 0 ? 1 : open < sides ? 2 : 3;
}
/** 對手像不像在收同一種花色：lv 0 沒有、1 有點像、2 很像；g 是哪一門 */
function suspect(o) {
  let f = -1, n = 0; for (const m of o.melds) if (m.kind !== '暗槓') { const s = G[m.tiles[0]]; n++; if (s < 3) { if (f >= 0 && f !== s) return { lv: 0, g: -1 }; f = s; } }
  const c = [0, 0, 0, 0], k = o.disc.length; o.disc.forEach(t => c[G[t]]++);
  if (f < 0) { const z = [0, 1, 2].filter(q => !c[q]); return k >= 7 && z.length === 1 ? { lv: 1, g: z[0] } : { lv: 0, g: -1 }; }
  if (k >= 4 && c[f] === 0) return { lv: n >= 2 ? 2 : 1, g: f };
  if (k >= 6 && c[f] === 1 && n >= 2) return { lv: 1, g: f };
  return { lv: 0, g: -1 };
}
const sigClass = (t, g) => t >= 27 ? 1 : G[t] === g ? 0 : 2;
/** 對手若已聽牌，剛好在等 t 的機率 */
function waitP(o, t, un, mine, sp = suspect(o)) {
  if (o.passed.has(t)) return 0;
  const seen = Math.max(0, Math.min(3, mine ? 3 - un[t] : 4 - un[t]));
  return Math.min(.95, D.dan[band(o.disc.length)][cls(t)][status(o, t, un)][seen] * (sp.lv ? D.sig[sp.lv][sigClass(t, sp.g)] : 1));
}
const honorTai = (g, p, t) => t < 27 ? 0 : (t >= 31) + (t === 27 + g.round % 4) + (t === 27 + (p - g.dealer + 4) % 4);
function flowerTai(g, p) { const f = g.pl[p].flowers, s = (p - g.dealer + 4) % 4; let n = f.filter(x => (x - 34) % 4 === s).length; for (const o of [0, 4]) if ([0, 1, 2, 3].every(i => f.includes(34 + o + i))) n += 2; return n; }
/** 放槍給 j 平均要付幾台（含底 5 台） */
function lossTo(g, p, j, lv) { const o = g.pl[j]; return 5 + D.ext[lv] + (o.decl ? 1 : 0) + flowerTai(g, j) + (j === g.dealer || p === g.dealer ? 1 + 2 * g.streak : 0) + o.melds.reduce((a, m) => a + (m.kind === '吃' ? 0 : honorTai(g, j, m.tiles[0])), 0); }
function foes(g, p) { return [1, 2, 3].map(k => { const j = (p + k) % 4, o = g.pl[j], sp = suspect(o); return { j, o, sp, ten: tenP(o), loss: lossTo(g, p, j, sp.lv) }; }); }
/** 打出 t 的放槍率，附每位對手的拆解；pay 是平均要賠的台數 */
function danger(g, p, t, un, fs = foes(g, p)) {
  let safe = 1, pay = 0; const mine = g.pl[p].h[t] > 0;
  const parts = fs.map(f => { const b = waitP(f.o, t, un, mine, f.sp), lp = f.ten * b; safe *= 1 - lp; pay += lp * f.loss; return { j: f.j, ten: f.ten, wait: b, lp, loss: f.loss, sp: f.sp, decl: f.o.decl, st: f.o.passed.has(t) ? -1 : status(f.o, t, un) }; });
  return { p: 1 - safe, parts, pay };
}
/** 讀牌：估計對手 o 手上每種牌的期望張數與「至少一張」機率 */
function read(o, un) {
  const R = D.read, U = un.reduce((a, b) => a + b, 0), hs = o.h.reduce((a, b) => a + b, 0), lam = [], base = [], sp = suspect(o); let sum = 0;
  for (let t = 0; t < 34; t++) {
    let x = R.cb[cls(t)][band(o.disc.length)]; if (sp.lv) x += R.sig[(sp.lv - 1) * 3 + sigClass(t, sp.g)];
    o.disc.forEach((y, i) => { if (y !== t && (t >= 27 || G[y] !== G[t])) return; const k = Math.abs(y - t); if (k > 3) return; x += (i < 5 ? R.early : R.late)[k]; });
    base[t] = un[t] * hs / U; lam[t] = base[t] * Math.exp(x); sum += lam[t];
  }
  return lam.map((v, t) => { const f = v * hs / sum, pr = l => un[t] ? 1 - Math.pow(1 - Math.min(.95, l / un[t]), un[t]) : 0; return { t, p: pr(f), base: pr(base[t]) }; });
}

/* ---------- 做牌方向：0 一般、1–3 混一色、4–6 清一色、7 碰碰胡 ---------- */
const PLAN = ['一般牌型', '混一色（萬）', '混一色（筒）', '混一色（條）', '清一色（萬）', '清一色（筒）', '清一色（條）', '碰碰胡'];
function pungCost(H, M) {
  let a = 0, b = 0, c = 0; for (const n of H) if (n >= 3) a++; else if (n === 2) b++; else if (n) c++;
  let need = M + 1, s = 0, tr = M; while (need > 0) { const v = a ? (a--, 3) : b ? (b--, 2) : c ? (c--, 1) : 0; if (!v) break; if (tr > 0) { s += v; tr--; } else s += Math.min(2, v); need--; } return 3 * M + 2 - s;
}
const planOk = (o, k) => o.melds.every(m => { const g = G[m.tiles[0]]; return k <= 3 ? g === 3 || g === k - 1 : k <= 6 ? g === k - 4 : m.kind !== '吃'; });
function planCost(K, H, M, k) { return k === 0 ? final(merge(tab(0, K[0]), tab(1, K[1]), M), merge(tab(2, K[2]), tab(3, K[3]), M), M) : k <= 3 ? final(tab(k - 1, K[k - 1]), tab(3, K[3]), M) : k <= 6 ? tab(k - 4, K[k - 4])[6 + M] : pungCost(H, M); }
function planUke(K, H, M, k, c, un) {
  if (k === 0) return ukeire(H, M, c, un); const tiles = []; let n = 0;
  for (let t = 0; t < 34; t++) { if (un[t] <= 0 || H[t] >= 4) continue; const g = G[t]; let x;
    if (k === 7) { if (H[t] >= 3) continue; H[t]++; x = pungCost(H, M); H[t]--; }
    else { if (g !== (k - 1) % 3 && !(g === 3 && k <= 3)) continue; const Q = K.slice(); Q[g] += PW[t]; x = planCost(Q, H, M, k); }
    if (x < c) { tiles.push(t); n += un[t]; } }
  return { n, tiles };
}
function plans(o, K, H, M) { const c = [planCost(K, H, M, 0)]; for (let k = 1; k < 8; k++) { c[k] = 99; if (planOk(o, k)) { const x = planCost(K, H, M, k); if (x <= c[0] + 3) c[k] = x; } } return c; }
const isOpen = o => o.melds.some(m => m.kind !== '暗槓');
/** 固定收入：底 5 台＋花＋莊家（閒家自摸或胡莊家時才收得到，取三分之一） */
const fixedV = (g, p) => 5 + flowerTai(g, p) + (g.pl[p].decl ? 1 : 0) + (p === g.dealer ? 1 + 2 * g.streak : (1 + 2 * g.streak) / 3);
function planV(g, p, H, k) {
  const o = g.pl[p]; let v = 0;
  for (let t = 27; t < 34; t++) { const x = honorTai(g, p, t); if (!x) continue; if (H[t] >= 3) v += x; else if (H[t] === 2) v += x * (k === 7 ? .8 : k >= 4 && k <= 6 ? 0 : .4); }
  for (const m of o.melds) if (m.kind !== '吃') v += honorTai(g, p, m.tiles[0]);
  v += isOpen(o) ? .33 : 1.67;
  if (k >= 1 && k <= 3) v += 4; else if (k >= 4 && k <= 6) v += 8; else if (k === 7) { v += 4; const c = H.filter(n => n >= 3).length + o.melds.filter(m => m.kind === '暗槓').length; if (c >= 2) v += c >= 4 ? 5 : c === 3 ? 2 : .8; }
  return v;
}
/** 已聽牌：把每一張等的牌實際算一次台，取平均（放槍 67%、自摸 33%） */
function exactV(g, p, H, M, un) {
  const w = ukeire(H, M, 1, un).tiles, o = g.pl[p], me = { h: H, melds: o.melds, flowers: o.flowers }; let s = 0, n = 0;
  const ctx = { seatWind: (p - g.dealer + 4) % 4, roundWind: g.round % 4, waits: w.length };
  for (const t of w) { if (un[t] <= 0) continue; H[t]++; const a = taiOf(me, { ...ctx, tile: t, self: false }).n, b = taiOf(me, { ...ctx, tile: t, self: true }).n; H[t]--; s += un[t] * (.67 * a + .33 * b); n += un[t]; }
  return n ? s / n - flowerTai(g, p) : 0;
}
const corr = (T, k, s) => T[k === 0 ? 0 : k === 7 ? 2 : 1][Math.max(0, Math.min(5, s))];
/** 評估打完後的 16 張：每個做牌方向算「胡牌率×收入」，取最高的 */
function evalState(g, p, H, K, M, un, c, mn, top) {
  let best = { ev: -1 }; const fx = fixedV(g, p), wl = g.live(); let ns, nu, nt;
  for (let k = 0; k < 8; k++) { if (c[k] >= 90) continue; const s = c[k] - 1, u = planUke(K, H, M, k, c[k], un); let w = winP(s, u.n, wl);
    if (mn && c[k] > mn[k]) w = Math.min(w, top[k] * .9);
    if (k === 0) { ns = s; nu = u.n; nt = u.tiles; } else if (s === 0) continue;
    w = Math.min(.97, w * corr(D.corW, k, s)); const v = (fx + (k === 0 && s === 0 ? exactV(g, p, H, M, un) : planV(g, p, H, k))) * corr(D.corV, k, s), ev = w * v;
    if (ev > best.ev) best = { ev, w, v, s, u: u.n, tiles: u.tiles, k }; }
  return Object.assign(best, { ns, nu, nt });
}
const GAIN = 1.66, KAPPA = .065, COACH_L = .7;
/** 列出每一種打法並評分（單位：台）。
    分數＝胡牌率×平均收入×1.66×(1−放槍率) − 攻守權重×平均賠出，早巡的孤張字牌另加一點 */
function analyse(g, p, L) {
  const me = g.pl[p], un = g.unseen(p), M = 5 - me.melds.length, h = me.h, C = {}, mn = new Array(8).fill(99), top = new Array(8).fill(0), wl = g.live(), ts = [];
  for (let t = 0; t < 34; t++) if (h[t]) { h[t]--; const K = keys(h); C[t] = { K, c: plans(me, K, h, M) }; h[t]++; ts.push(t); C[t].c.forEach((x, k) => { mn[k] = Math.min(mn[k], x); }); }
  for (const t of ts) { h[t]--; C[t].c.forEach((x, k) => { if (x === mn[k] && x < 90) top[k] = Math.max(top[k], winP(x - 1, planUke(C[t].K, h, M, k, x, un).n, wl)); }); h[t]++; }
  const fs = foes(g, p), hb = Math.max(0, Math.min(1, (wl - 24) / 36));
  return ts.map(t => {
    h[t]--; const e = evalState(g, p, h, C[t].K, M, un, C[t].c, mn, top); h[t]++; const d = danger(g, p, t, un, fs), lone = t >= 27 && h[t] === 1;
    const sc = e.ev * GAIN * (1 - d.p) - L * d.pay + 1e-4 * e.u - 1e-4 * (t >= 27 ? 0 : 5 - Math.abs(RK[t] - 4)) - 5e-3 * (C[t].c[0] - mn[0]) + (lone && e.s >= 1 && e.k === 0 ? KAPPA * hb * (honorTai(g, p, t) ? .95 : 1) : 0);
    return { t, ...e, d: d.p, pay: d.pay, parts: d.parts, lone, sc };
  }).sort((a, b) => b.sc - a.sc);
}
/** 報聽划不划算：多 1 台，但手牌鎖死。回傳平均多賺的台數 */
function declareGain(g, u, v) { return (winRow(6, u, g.live()) * (v + 1) - winRow(0, u, g.live()) * v) * GAIN; }

/* ---------- 算台 ---------- */
function decompose(h, M, cb) {
  h = h.slice(); const sets = [];
  (function go(i, pair) {
    while (i < 34 && !h[i]) i++;
    if (i === 34) { if (pair >= 0 && sets.length === M) cb(sets.slice(), pair); return; }
    if (h[i] >= 3) { h[i] -= 3; sets.push(['刻', i]); go(i, pair); sets.pop(); h[i] += 3; }
    if (i < 27 && RK[i] < 7 && h[i + 1] && h[i + 2]) { h[i]--; h[i + 1]--; h[i + 2]--; sets.push(['順', i]); go(i, pair); sets.pop(); h[i]++; h[i + 1]++; h[i + 2]++; }
    if (pair < 0 && h[i] >= 2) { h[i] -= 2; go(i, i); h[i] += 2; }
  })(0, -1);
}
/** ctx: {tile, self, seatWind(0-3), roundWind, kong, last, rob, first, waits} */
function taiOf(pl, ctx) {
  const full = pl.h, base = [], add = (a, n, v) => a.push([n, v]);
  const closed = pl.melds.every(m => m.kind === '暗槓');
  if (closed && ctx.self) add(base, '門清自摸', 3); else if (closed) add(base, '門清', 1); else if (ctx.self) add(base, '自摸', 1);
  for (const f of pl.flowers) if ((f - 34) % 4 === ctx.seatWind) add(base, '正花 ' + name(f), 1);
  for (const o of [0, 4]) if ([0, 1, 2, 3].every(i => pl.flowers.includes(34 + o + i))) add(base, '花槓', 2);
  if (ctx.waits === 1 && !(pl.melds.length === 5 && !closed)) add(base, '獨聽', 1);
  if (ctx.kong && ctx.self) add(base, '槓上開花', 1);
  if (ctx.last) add(base, ctx.self ? '海底撈月' : '河底撈魚', 1);
  if (ctx.rob) add(base, '搶槓', 1);
  if (ctx.decl) add(base, '報聽', 1);
  if (ctx.first && ctx.self) add(base, '天胡', 16);
  if (pl.melds.length === 5 && !closed) add(base, ctx.self ? '半求人' : '全求人', ctx.self ? 1 : 2);
  const all = full.slice(); pl.melds.forEach(m => m.tiles.forEach(t => all[t]++));
  const suits = [0, 1, 2].filter(g => all.slice(g * 9, g * 9 + 9).some(Boolean)), hon = all.slice(27).some(Boolean);
  if (!suits.length) add(base, '字一色', 16); else if (suits.length === 1) hon ? add(base, '混一色', 4) : add(base, '清一色', 8);
  let best = null;
  decompose(full, 5 - pl.melds.length, (sets, pair) => {
    const a = base.slice(), open = pl.melds.map(m => [m.kind === '吃' ? '順' : '刻', m.tiles[0], m.kind]);
    const trip = sets.concat(open).filter(s => s[0] === '刻').map(s => s[1]);
    const dr = trip.filter(t => t >= 31), wd = trip.filter(t => t >= 27 && t < 31);
    if (dr.length === 3) add(a, '大三元', 8); else if (dr.length === 2 && pair >= 31) add(a, '小三元', 4); else dr.forEach(t => add(a, name(t) + '刻', 1));
    if (wd.length === 4) add(a, '大四喜', 16); else if (wd.length === 3 && pair >= 27 && pair < 31) add(a, '小四喜', 8);
    else { if (wd.includes(27 + ctx.roundWind)) add(a, '圈風 ' + name(27 + ctx.roundWind), 1); if (wd.includes(27 + ctx.seatWind)) add(a, '門風 ' + name(27 + ctx.seatWind), 1); }
    if (trip.length === 5) add(a, '碰碰胡', 4);
    // 暗刻：別人放槍湊成的那一刻不算（若該牌也能算在順子或眼裡則算）
    let conc = sets.filter(s => s[0] === '刻').length + pl.melds.filter(m => m.kind === '暗槓').length;
    if (!ctx.self && sets.some(s => s[0] === '刻' && s[1] === ctx.tile) && pair !== ctx.tile && !sets.some(s => s[0] === '順' && ctx.tile >= s[1] && ctx.tile <= s[1] + 2)) conc--;
    if (conc >= 5) add(a, '五暗刻', 8); else if (conc === 4) add(a, '四暗刻', 5); else if (conc === 3) add(a, '三暗刻', 2);
    if (!trip.length && !hon && !pl.flowers.length && !ctx.self && ctx.waits > 1 && sets.some(s => s[0] === '順' && ((s[1] === ctx.tile && RK[ctx.tile] < 6) || (s[1] + 2 === ctx.tile && RK[ctx.tile] > 2)))) add(a, '平胡', 2);
    const n = a.reduce((x, y) => x + y[1], 0); if (!best || n > best.n) best = { n, list: a, sets, pair };
  });
  return best || { n: 0, list: base, sets: [], pair: -1 };
}

/* ---------- 牌局 ---------- */
const STYLE = [{ L: COACH_L, q: 1 }, { L: 1.2, q: .3 }, { L: .7, q: .6 }, { L: .4, q: .9 }]; // L 攻守權重、q 划算時報聽的比例
class Game {
  /** io: {ask(p,kind,options)→Promise, on(event,data)→Promise, human:Set} */
  constructor(io, opt) { this.io = io; Object.assign(this, { dealer: 0, streak: 0, round: 0, rnd: Math.random, base: 100, tai: 20 }, opt); }
  live() { return this.bk - this.fr - 16; }
  unseen(p) { const u = []; for (let t = 0; t < 34; t++) u[t] = 4 - this.pub[t] - this.pl[p].h[t]; return u; }
  draw(p, back) { const o = this.pl[p]; for (;;) { if (this.live() <= 0) return -1; const t = back ? this.wall[--this.bk] : this.wall[this.fr++]; if (t < 34) { o.h[t]++; return t; } o.flowers.push(t); back = true; } }
  refresh(p) { const o = this.pl[p], M = 5 - o.melds.length; o.waits = cost(o.h, M) === 1 ? ukeire(o.h, M, 1, this.unseen(p)).tiles : []; }
  winner(from, t) { const r = []; for (let k = 1; k < 4; k++) { const j = (from + k) % 4; if (this.pl[j].waits.includes(t) && !this.pl[j].guo) r.push(j); } return r; }
  pass(t, from) { for (let j = 0; j < 4; j++) if (j !== from) this.pl[j].passed.add(t); }
  async canRon(from, t) { for (const j of this.winner(from, t)) { if (!this.io.human.has(j) || await this.io.ask(j, 'ron', { t, from })) return j; this.pl[j].guo = true; } return -1; } // 放棄胡 → 過水，到自己下次摸牌前不能再胡別人的牌
  meld(p, kind, tiles, from) { this.pl[p].melds.push({ kind, tiles, from }); this.pl[p].waits = []; }
  async play() {
    const W = []; for (let i = 0; i < 136; i++) W.push(i >> 2); for (let i = 34; i < 42; i++) W.push(i);
    for (let i = 143; i > 0; i--) { const j = Math.floor(this.rnd() * (i + 1)); [W[i], W[j]] = [W[j], W[i]]; }
    Object.assign(this, { wall: W, fr: 0, bk: 144, pub: new Array(34).fill(0), log: [], result: null, last: null });
    this.pl = [0, 1, 2, 3].map(i => ({ h: new Array(34).fill(0), melds: [], disc: [], river: [], flowers: [], own: {}, passed: new Set(), waits: [], tenAt: 0, decl: 0, guo: false, L: STYLE[i].L }));
    for (let p = 0; p < 4; p++) for (let k = 0; k < 16; k++) this.draw(p);
    let p = this.dealer, need = true, claimed = false, drawn = -1, kong = false, first = true;
    for (let j = 0; j < 4; j++) this.refresh(j);
    await this.io.on('deal', {});
    for (;;) {
      const o = this.pl[p]; this.turn = p;
      if (need) { drawn = this.draw(p); if (drawn < 0) break; kong = false; o.guo = false; await this.io.on('draw', { p, t: drawn }); }
      need = true;
      if (!claimed) {
        let again = true;
        while (again) {
          again = false; const M = 5 - o.melds.length;
          if (cost(o.h, M) === 0 && (!this.io.human.has(p) || await this.io.ask(p, 'tsumo', { t: drawn }))) return this.finish(p, p, drawn, { kong, first });
          first = false;
          if (this.live() <= 0 || o.decl) break;
          const opts = []; for (let t = 0; t < 34; t++) { if (o.h[t] === 4) opts.push({ t, kind: '暗槓' }); else if (o.h[t] && o.melds.some(m => m.kind === '碰' && m.tiles[0] === t)) opts.push({ t, kind: '加槓' }); }
          if (!opts.length) break;
          const c0 = Math.min(...o.h.map((n, d) => { if (!n) return 99; o.h[d]--; const c = cost(o.h, M); o.h[d]++; return c; }));
          let pick = null;
          if (this.io.human.has(p)) pick = await this.io.ask(p, 'kong', { opts });
          else pick = opts.find(k => { if (k.kind === '加槓') return o.h[k.t] === 1; o.h[k.t] = 0; const c = cost(o.h, M - 1); o.h[k.t] = 4; return c <= c0; });
          if (!pick) break;
          const t = pick.t; this.pub[t] = 4;
          if (pick.kind === '暗槓') { o.h[t] = 0; this.meld(p, '暗槓', [t, t, t, t], p); }
          else { o.h[t]--; const m = o.melds.find(m => m.kind === '碰' && m.tiles[0] === t); m.kind = '加槓'; m.tiles.push(t);
            const w = await this.canRon(p, t); if (w >= 0) return this.finish(w, p, t, { rob: true }); this.pass(t, p); }
          await this.io.on('meld', { p, kind: pick.kind, t });
          drawn = this.draw(p, true); if (drawn < 0) return this.finish(-1); kong = true; again = true; await this.io.on('draw', { p, t: drawn });
        }
      }
      first = false;
      let t = drawn, decl = false;
      if (!o.decl) {
        if (this.io.human.has(p)) { const a = await this.io.ask(p, 'discard', { drawn: claimed ? -1 : drawn }); t = typeof a === 'object' ? a.t : a; decl = !!a.decl; }
        else { const b = analyse(this, p, o.L)[0]; t = b.t; decl = b.ns === 0 && this.rnd() < STYLE[p].q && b.nu > 0 && declareGain(this, b.nu, b.v) > 0; }
      }
      o.h[t]--; this.pub[t]++; o.disc.push(t); if (!o.own[t]) o.own[t] = o.disc.length;
      if (!o.decl) o.passed = new Set(); o.passed.add(t); this.refresh(p); if (o.waits.length && !o.tenAt) o.tenAt = o.disc.length;
      if (decl && o.waits.length && this.live() >= 4) o.decl = o.disc.length; else decl = false;
      o.river.push({ t, from: !claimed && t === drawn, decl });
      claimed = false; this.last = { p, t, decl }; await this.io.on('discard', { p, t, decl });
      const w = await this.canRon(p, t); if (w >= 0) return this.finish(w, p, t, {});
      this.pass(t, p); if (this.live() <= 0) break;
      const c = await this.claim(p, t);
      if (c) { o.river.pop(); const q = this.pl[c.j]; q.waits = [];
        if (c.kind === '碰') { q.h[t] -= 2; this.pub[t] += 2; this.meld(c.j, '碰', [t, t, t], p); }
        else if (c.kind === '槓') { q.h[t] = 0; this.pub[t] = 4; this.meld(c.j, '明槓', [t, t, t, t], p); }
        else { c.use.forEach(x => { q.h[x]--; this.pub[x]++; }); this.meld(c.j, '吃', [t, ...c.use].sort((a, b) => a - b), p); }
        p = c.j; need = false; claimed = true; this.turn = p; await this.io.on('meld', { p, kind: c.kind, t, from: this.last.p });
        if (c.kind === '槓') { drawn = this.draw(p, true); if (drawn < 0) break; kong = true; claimed = false; await this.io.on('draw', { p, t: drawn }); }
        continue; }
      p = (p + 1) % 4;
    }
    return this.finish(-1);
  }
  chows(j, t) { const h = this.pl[j].h, r = []; if (t >= 27) return r; for (let o = -2; o <= 0; o++) { if (RK[t] + o < 0 || RK[t] + o + 2 > 8) continue; const use = [0, 1, 2].map(q => t + o + q).filter(x => x !== t); if (use.every(x => h[x])) r.push(use); } return r; }
  /** 不吃碰（或等待中）時的評估 */
  stay(j) { const o = this.pl[j], M = 5 - o.melds.length, K = keys(o.h), e = evalState(this, j, o.h, K, M, this.unseen(j), plans(o, K, o.h, M)); if (o.decl) { e.w = winRow(6, e.nu, this.live()); e.ev = e.w * e.v; } e.sc = e.ev * GAIN; return e; }
  /** 試算吃碰之後最好的打法 */
  after(j, use, t) {
    const o = this.pl[j], pong = use[0] === t; use.forEach(x => { o.h[x]--; this.pub[x]++; }); o.melds.push({ kind: pong ? '碰' : '吃', tiles: pong ? [t, t, t] : [t, ...use].sort((a, b) => a - b) });
    const r = analyse(this, j, o.L).filter(x => pong || x.t !== t); o.melds.pop(); use.forEach(x => { o.h[x]++; this.pub[x]--; }); return r[0];
  }
  async claim(p, t) {
    for (let k = 1; k < 4; k++) { const j = (p + k) % 4, o = this.pl[j]; if (o.decl || o.h[t] < 2) { if (k === 1 && this.io.human.has(j)) break; continue; }
      if (this.io.human.has(j)) { const a = await this.io.ask(j, 'claim', { t, from: p, pong: true, kong: o.h[t] === 3, chows: k === 1 ? this.chows(j, t) : [] }); if (a) return { j, ...a }; if (k === 1) return null; continue; }
      const M = 5 - o.melds.length, c0 = cost(o.h, M);
      if (o.h[t] === 3) { o.h[t] = 0; const c1 = cost(o.h, M - 1); o.h[t] = 3; if (c1 <= c0) return { j, kind: '槓' }; }
      if (this.after(j, [t, t], t).sc > this.stay(j).sc) return { j, kind: '碰' }; }
    const j = (p + 1) % 4, ch = this.pl[j].decl ? [] : this.chows(j, t);
    if (this.io.human.has(j)) { // 沒有對子可碰，但別家可能先碰
      for (let k = 2; k < 4; k++) { const q = (p + k) % 4, o = this.pl[q]; if (o.decl || o.h[t] < 2) continue; const M = 5 - o.melds.length, c0 = cost(o.h, M);
        if (o.h[t] === 3) { o.h[t] = 0; const c1 = cost(o.h, M - 1); o.h[t] = 3; if (c1 <= c0) return { j: q, kind: '槓' }; }
        if (this.after(q, [t, t], t).sc > this.stay(q).sc) return { j: q, kind: '碰' }; }
      if (!ch.length || this.pl[j].h[t] >= 2) return null;
      const a = await this.io.ask(j, 'claim', { t, from: p, pong: false, kong: false, chows: ch }); return a ? { j, ...a } : null;
    }
    let best = null; for (const use of ch) { const a = this.after(j, use, t); if (a && (!best || a.sc > best.sc)) best = { sc: a.sc, use }; }
    return best && best.sc > this.stay(j).sc ? { j, kind: '吃', use: best.use } : null;
  }
  async finish(win, from, t, ctx) {
    const r = { win, from, t, self: win >= 0 && win === from, delta: [0, 0, 0, 0], dealer: this.dealer, streak: this.streak };
    if (win >= 0) { const o = this.pl[win]; if (!r.self) o.h[t]++;
      o.h[t]--; const waits = ukeire(o.h, 5 - o.melds.length, 1, new Array(34).fill(1)).tiles.length; o.h[t]++;
      r.tai = taiOf(o, { tile: t, self: r.self, seatWind: (win - this.dealer + 4) % 4, roundWind: this.round % 4, last: this.live() <= 0, waits, decl: o.decl > 0, ...ctx });
      const dt = 1 + 2 * this.streak, payers = r.self ? [0, 1, 2, 3].filter(j => j !== win) : [from];
      r.dealerTai = 0;
      for (const j of payers) { const d = j === this.dealer || win === this.dealer ? dt : 0; r.dealerTai = Math.max(r.dealerTai, d); const v = this.base + this.tai * (r.tai.n + d); r.delta[j] -= v; r.delta[win] += v; }
      for (const q of this.pl) q.final = 1; }
    this.result = r;
    if (win === this.dealer || win < 0) this.streak++; else { this.streak = 0; this.dealer = (this.dealer + 1) % 4; if (this.dealer === 0) this.round++; }
    await this.io.on('end', r); return r;
  }
}
const api = { name, G, RK, cost, ukeire, analyse, danger, foes, suspect, read, status, tenP, waitP, winP, winRow, taiOf, declareGain, honorTai, setData, Game, cls, band, GAIN, UE, HONOR, PLAN, COACH_L, get data() { return D; } };
if (typeof module !== 'undefined') module.exports = api; else root.MJ = api;
})(typeof self !== 'undefined' ? self : this);
