/* 牌面：全部用 SVG 畫，左上角小字給新手認牌 */
const TILE = (() => {
  const RED = '#c8202f', GRN = '#0b7a4b', BLU = '#1d3f94', SER = 'font-family="Noto Serif TC,DFKai-SB,BiauKai,PMingLiU,serif" font-weight="900" text-anchor="middle"';
  const dot = (x, y, r, c) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/><circle cx="${x}" cy="${y}" r="${r * .55}" fill="none" stroke="#fffdf6" stroke-width="${r * .2}"/>`;
  const P = { 1: [[50, 72, 27, RED]], 2: [[50, 44, 17, GRN], [50, 100, 17, BLU]], 3: [[27, 40, 14, BLU], [50, 72, 14, RED], [73, 104, 14, GRN]], 4: [[30, 46, 15, BLU], [70, 46, 15, GRN], [30, 98, 15, GRN], [70, 98, 15, BLU]],
    5: [[27, 42, 13, BLU], [73, 42, 13, GRN], [50, 72, 13, RED], [27, 102, 13, GRN], [73, 102, 13, BLU]], 6: [[32, 38, 13, GRN], [68, 38, 13, GRN], [32, 76, 13, RED], [68, 76, 13, RED], [32, 107, 13, RED], [68, 107, 13, RED]],
    7: [[25, 34, 10, GRN], [50, 43, 10, GRN], [75, 52, 10, GRN], [34, 82, 11, RED], [66, 82, 11, RED], [34, 109, 11, RED], [66, 109, 11, RED]],
    8: [0, 1, 2, 3].flatMap(i => [[33, 33 + i * 26, 11, BLU], [67, 33 + i * 26, 11, BLU]]), 9: [0, 1, 2].flatMap(i => [[23, 38 + i * 34, 12, [GRN, RED, BLU][i]], [50, 38 + i * 34, 12, [GRN, RED, BLU][i]], [77, 38 + i * 34, 12, [GRN, RED, BLU][i]]]) };
  const bar = (x, y, h, c, r = 0) => `<g transform="rotate(${r} ${x} ${y})"><rect x="${x - 5}" y="${y - h / 2}" width="10" height="${h}" rx="5" fill="${c}"/><rect x="${x - 6.5}" y="${y - 3}" width="13" height="6" rx="3" fill="${c}"/></g>`;
  const S = { 2: [[50, 46, 38, GRN], [50, 98, 38, BLU]], 3: [[50, 46, 38, RED], [30, 98, 38, GRN], [70, 98, 38, BLU]], 4: [[30, 46, 38, GRN], [70, 46, 38, BLU], [30, 98, 38, BLU], [70, 98, 38, GRN]],
    5: [[24, 46, 38, GRN], [76, 46, 38, BLU], [50, 72, 38, RED], [24, 98, 38, BLU], [76, 98, 38, GRN]], 6: [24, 50, 76].flatMap(x => [[x, 46, 38, GRN], [x, 98, 38, BLU]]),
    7: [[50, 35, 27, RED], ...[24, 50, 76].flatMap((x, i) => [[x, 72, 28, [GRN, BLU, GRN][i]], [x, 107, 28, [GRN, BLU, GRN][i]]])],
    8: [[20, 46, 38, GRN], [80, 46, 38, GRN], [40, 46, 38, GRN, 28], [60, 46, 38, GRN, -28], [20, 98, 38, BLU], [80, 98, 38, BLU], [40, 98, 38, BLU, -28], [60, 98, 38, BLU, 28]],
    9: [24, 50, 76].flatMap((x, i) => [38, 73, 108].map(y => [x, y, 28, [GRN, RED, BLU][i]])) };
  const face = t => {
    const lab = MJ.name(t);
    let g = '';
    if (t < 9) g = `<text x="50" y="66" font-size="50" fill="${BLU}" ${SER}>${'一二三四五六七八九'[t]}</text><text x="50" y="121" font-size="54" fill="${RED}" ${SER}>萬</text>`;
    else if (t < 18) g = P[t - 8].map(a => dot(...a)).join('');
    else if (t === 18) g = `<path d="M50 118C46 96 47 80 50 60" stroke="${GRN}" stroke-width="13" stroke-linecap="round" fill="none"/><path d="M50 74C28 70 20 52 22 34C42 38 52 54 50 74Z" fill="${GRN}"/><path d="M51 84C74 82 82 66 81 48C60 52 50 66 51 84Z" fill="${BLU}"/><circle cx="50" cy="96" r="7" fill="${RED}"/>`;
    else if (t < 27) g = S[t - 17].map(a => bar(...a)).join('');
    else if (t === 33) g = `<rect x="20" y="32" width="60" height="82" rx="5" fill="none" stroke="${BLU}" stroke-width="7"/>`;
    else if (t < 34) g = `<text x="50" y="98" font-size="70" fill="${t === 31 ? RED : t === 32 ? GRN : BLU}" ${SER}>${lab}</text>`;
    const corner = t < 27 ? `<text x="8" y="22" font-size="21" font-weight="700" fill="#5a5343" font-family="Noto Sans TC,sans-serif">${t % 9 + 1}</text>` : '';
    return `<svg viewBox="0 0 100 136" aria-hidden="true">${g}${corner}</svg>`;
  };
  const cache = {};
  return (t, cls = '') => `<span class="tile ${cls}" role="img" aria-label="${MJ.name(t)}">${cache[t] ||= face(t)}</span>`;
})();
