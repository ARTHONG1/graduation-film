// 글꼴 파일 없이 글자를 그린다.
// 자모와 알파벳을 '획의 중심선'으로만 적어 두고, 서체마다 다른 붓으로 살을 붙인다.
// 한글은 초성·중성·종성을 조합하므로 완성형 11,172자를 모두 그릴 수 있다.
// M 이동 · L 직선 · Q 곡선 · A 타원호(cx cy rx ry 시작각 끝각) · O 고리(cx cy rx ry) · D 점(x y)

const JAMO = {
  ㄱ: 'M0 0 L1 0 L1 1', ㄴ: 'M0 0 L0 1 L1 1', ㄷ: 'M0 0 L1 0 M0 0 L0 1 L1 1', ㄹ: 'M0 0 L1 0 L1 .5 L0 .5 L0 1 L1 1',
  ㅁ: 'M0 0 L0 1 M0 0 L1 0 L1 1 M0 1 L1 1', ㅂ: 'M0 0 L0 1 M1 0 L1 1 M0 .48 L1 .48 M0 1 L1 1', ㅅ: 'M.5 0 Q.47 .62 0 1 M.48 .36 Q.66 .82 1 1', ㅇ: 'O.5 .5 .5 .5',
  ㅈ: 'M.04 0 L.96 0 M.55 0 Q.48 .64 0 1 M.48 .42 Q.66 .84 1 1', ㅊ: 'M.5 0 L.5 .2 M.04 .24 L.96 .24 M.54 .24 Q.48 .72 0 1 M.48 .56 Q.66 .88 1 1',
  ㅋ: 'M0 0 L1 0 L1 1 M0 .47 L1 .47', ㅌ: 'M0 0 L1 0 M0 .5 L.95 .5 M0 0 L0 1 L1 1', ㅍ: 'M0 0 L1 0 M.28 0 L.31 1 M.72 0 L.69 1 M0 1 L1 1', ㅎ: 'M.5 0 L.5 .16 M0 .23 L1 .23 O.5 .71 .4 .29',
  // 세로 모음 앞에서는 끝이 왼쪽으로 흐른다
  'ㄱ|': 'M0 0 L1 0 Q.96 .66 .1 1', 'ㅋ|': 'M0 0 L1 0 Q.96 .66 .1 1 M0 .47 L.9 .44', 'ㄴ|': 'M0 0 L0 1 L1 .95', 'ㄷ|': 'M0 0 L.94 0 M0 0 L0 1 L1 .95', 'ㅌ|': 'M0 0 L.94 0 M0 .5 L.9 .5 M0 0 L0 1 L1 .95',
};
const CHO = [...'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'], JUNG = [...'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ'], JONG = ['', ...'ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ'];
const PAIR = { ㄲ: 'ㄱㄱ', ㄸ: 'ㄷㄷ', ㅃ: 'ㅂㅂ', ㅆ: 'ㅅㅅ', ㅉ: 'ㅈㅈ', ㄳ: 'ㄱㅅ', ㄵ: 'ㄴㅈ', ㄶ: 'ㄴㅎ', ㄺ: 'ㄹㄱ', ㄻ: 'ㄹㅁ', ㄼ: 'ㄹㅂ', ㄽ: 'ㄹㅅ', ㄾ: 'ㄹㅌ', ㄿ: 'ㄹㅍ', ㅀ: 'ㄹㅎ', ㅄ: 'ㅂㅅ' };
const MIX = { ㅘ: 'ㅗㅏ', ㅙ: 'ㅗㅐ', ㅚ: 'ㅗㅣ', ㅝ: 'ㅜㅓ', ㅞ: 'ㅜㅔ', ㅟ: 'ㅜㅣ', ㅢ: 'ㅡㅣ' };

// 세로 0 = 대문자 꼭대기, 1 = 기준선, .3 = 소문자 높이. 맨 앞 수는 글자 폭(H = 1)
const LATIN = {
  A: '1.08 M0 1 L.5 0 L1 1 M.18 .66 L.82 .66', B: '.94 M0 0 L0 1 M0 0 L.5 0 A.5 .24 .42 .24 -90 90 L0 .48 M.5 .48 A.5 .74 .5 .26 -90 90 L0 1', C: '.98 A.5 .5 .5 .5 -42 -318', D: '1 M0 0 L0 1 M0 0 L.4 0 A.4 .5 .6 .5 -90 90 L0 1',
  E: '.8 M0 0 L0 1 M0 0 L1 0 M0 .48 L.86 .48 M0 1 L1 1', F: '.76 M0 0 L0 1 M0 0 L1 0 M0 .5 L.86 .5', G: '1 A.5 .5 .5 .5 -42 -338 L1 .55 L.58 .55', H: '1 M0 0 L0 1 M1 0 L1 1 M0 .49 L1 .49', I: '0 M.5 0 L.5 1', J: '.7 M1 0 L1 .72 A.5 .72 .5 .28 0 165',
  K: '1.02 M0 0 L0 1 M1 0 L.04 .62 M.36 .42 L1 1', L: '.76 M0 0 L0 1 L1 1', M: '1.26 M0 1 L0 0 L.5 .78 L1 0 L1 1', N: '1.05 M0 1 L0 0 L1 1 L1 0', O: '1 O.5 .5 .5 .5', P: '.92 M0 0 L0 1 M0 0 L.5 0 A.5 .28 .5 .28 -90 90 L0 .56', Q: '1 O.5 .5 .5 .5 M.6 .76 L1 1.08',
  R: '.98 M0 0 L0 1 M0 0 L.5 0 A.5 .27 .48 .27 -90 90 L0 .54 M.48 .54 L1 1', S: '.92 A.5 .26 .48 .26 -22 -270 A.5 .76 .5 .24 -90 158', T: '.96 M0 0 L1 0 M.5 0 L.5 1', U: '1 M0 0 L0 .66 A.5 .66 .5 .34 180 0 L1 0', V: '1.06 M0 0 L.5 1 L1 0', W: '1.6 M0 0 L.26 1 L.5 .1 L.74 1 L1 0', X: '1.02 M0 0 L1 1 M1 0 L0 1', Y: '1.02 M0 0 L.5 .54 L1 0 M.5 .54 L.5 1', Z: '.88 M0 0 L1 0 L0 1 L1 1',
  a: '.8 A.46 .5 .44 .2 -160 0 L.9 1 M.9 .6 L.44 .6 A.42 .8 .42 .2 -90 -270 L.9 .94', b: '.86 M0 0 L0 1 O.5 .65 .5 .35', c: '.76 A.5 .65 .5 .35 -40 -320', d: '.86 M1 0 L1 1 O.5 .65 .5 .35', e: '.84 M.02 .63 L1 .63 A.5 .65 .5 .35 0 -318', f: '.5 A.95 .24 .5 .24 -80 -180 L.45 1 M0 .32 L.95 .32',
  g: '.86 O.5 .65 .5 .35 M1 .31 L1 1.04 A.5 1.04 .5 .25 0 150', h: '.84 M0 0 L0 1 M0 .62 A.5 .62 .5 .32 -180 0 L1 1', i: '0 M.5 .32 L.5 1 D.5 .08', j: '.3 M1 .32 L1 1.04 A.4 1.04 .6 .24 0 100 D1 .08', k: '.82 M0 0 L0 1 M.92 .31 L.04 .74 M.32 .6 L1 1', l: '0 M.5 0 L.5 1',
  m: '1.4 M0 .31 L0 1 M0 .56 A.25 .56 .25 .26 -180 0 L.5 1 M.5 .56 A.75 .56 .25 .26 -180 0 L1 1', n: '.84 M0 .31 L0 1 M0 .62 A.5 .62 .5 .32 -180 0 L1 1', o: '.86 O.5 .65 .5 .35', p: '.86 M0 .31 L0 1.3 O.5 .65 .5 .35', q: '.86 M1 .31 L1 1.3 O.5 .65 .5 .35', r: '.5 M0 .31 L0 1 M0 .62 A.7 .62 .7 .31 -180 -75',
  s: '.74 A.5 .48 .46 .18 -25 -270 A.5 .83 .5 .17 -90 155', t: '.52 M.42 .08 L.42 .78 A.86 .78 .44 .22 180 95 M0 .32 L.95 .32', u: '.84 M0 .31 L0 .68 A.5 .68 .5 .32 180 0 M1 .31 L1 1', v: '.86 M0 .31 L.5 1 L1 .31', w: '1.32 M0 .31 L.27 1 L.5 .38 L.73 1 L1 .31', x: '.82 M0 .31 L1 1 M1 .31 L0 1', y: '.86 M0 .31 L.52 1 M1 .31 L.28 1.3', z: '.74 M0 .31 L1 .31 L0 1 L1 1',
  0: '.9 O.5 .5 .5 .5', 1: '.42 M0 .2 L1 0 L1 1', 2: '.88 A.5 .28 .5 .28 -172 28 L0 1 L1 1', 3: '.88 A.47 .26 .45 .26 -155 90 M.4 .52 L.47 .52 A.47 .76 .53 .24 -90 155', 4: '.94 M.74 1 L.74 0 L0 .7 L1 .7', 5: '.88 M.94 0 L.12 0 L.07 .46 A.47 .69 .53 .31 -140 148', 6: '.9 A.5 .32 .5 .32 -28 -180 L0 .7 O.5 .69 .5 .31', 7: '.86 M0 0 L1 0 L.34 1', 8: '.9 O.5 .245 .43 .245 O.5 .745 .5 .255', 9: '.9 A.5 .68 .5 .32 152 0 L1 .3 O.5 .31 .5 .31',
  '.': '0 D.5 .97', ',': '.08 D.6 .97 M.75 1 L.1 1.17', '!': '0 M.5 0 L.5 .7 D.5 .97', '?': '.72 A.5 .25 .5 .25 -170 60 L.5 .6 L.5 .72 D.5 .97', '·': '0 D.5 .52', ':': '0 D.5 .4 D.5 .97', ';': '.08 D.6 .4 D.6 .97 M.75 1 L.1 1.17', '-': '.5 M0 .56 L1 .56', '–': '.8 M0 .56 L1 .56', '—': '1.5 M0 .56 L1 .56', '_': '1 M0 1.08 L1 1.08', '~': '.95 M0 .6 Q.24 .4 .5 .55 Q.76 .7 1 .48',
  '+': '.8 M0 .56 L1 .56 M.5 .28 L.5 .84', '=': '.8 M0 .42 L1 .42 M0 .7 L1 .7', '/': '.6 M1 -.06 L0 1.08', '&': '1.1 M1 1 L.25 .32 A.47 .2 .27 .2 150 380 L.16 .62 A.36 .77 .36 .23 -125 -300 L1 .5', '%': '1.2 O.2 .22 .2 .22 O.8 .78 .2 .22 M.86 0 L.14 1', '#': '1 M.34 0 L.2 1 M.8 0 L.66 1 M0 .32 L1 .32 M0 .68 L1 .68', '*': '.5 M.5 0 L.5 .4 M0 .1 L1 .3 M1 .1 L0 .3', '@': '1.3 O.5 .56 .2 .22 M.7 .34 L.7 .66 A.85 .66 .15 .14 180 0 A.5 .55 .5 .55 0 -310',
  '(': '.3 M1 -.06 Q-.55 .52 1 1.12', ')': '.3 M0 -.06 Q1.55 .52 0 1.12', '[': '.3 M1 -.04 L0 -.04 L0 1.1 L1 1.1', ']': '.3 M0 -.04 L1 -.04 L1 1.1 L0 1.1', "'": '0 M.5 0 L.5 .24', '"': '.3 M0 0 L0 .24 M1 0 L1 .24', '‘': '.1 M1 0 L0 .24', '’': '.1 M1 0 L0 .24', '“': '.42 M.3 0 L0 .24 M1 0 L.7 .24', '”': '.42 M.3 0 L0 .24 M1 0 L.7 .24', '…': '.9 D0 .97 D.5 .97 D1 .97',
  '<': '.7 M1 .22 L0 .56 L1 .9', '>': '.7 M0 .22 L1 .56 L0 .9', '▸': '.4 M0 .3 L1 .56 L0 .82 L0 .3 M0 .56 L.5 .56', '♡': '1.2 M.5 1 Q-.3 .5 .06 .2 Q.3 -.02 .5 .32 Q.7 -.02 .94 .2 Q1.3 .5 .5 1', '★': '1.2 M.2 1 L.5 .02 L.8 1 L0 .38 L1 .38 L.2 1',
};

const parse = s => [...s.matchAll(/([MLQAOD])([^MLQAOD]*)/g)].map(m => [m[1], ...(m[2].match(/-?(?:\d+\.?\d*|\.\d+)/g) ?? []).map(Number)]);
const memo = new Map(), P = s => { let v = memo.get(s); if (!v) memo.set(s, v = parse(s)); return v; };

// 서체: tk 세로획, tn 가로획 두께 · sq 둥근 획의 각진 정도(2 = 타원)
const STYLE = {
  serif: { tk: .108, tn: .042, sq: 2.1, top: -.82, H: .93, W: .95, adv: .95, off: .0, cap: .745, base: 0, lw: .56, sb: .055, sp: .27 },
  sans: { tk: .108, tn: .098, sq: 2.7, top: -.79, H: .85, W: .83, adv: .87, off: .02, cap: .81, base: 0, lw: .325, sb: .055, sp: .25, ltk: .152 },
  pen: { tk: .054, tn: .05, sq: 2, top: -.69, H: .75, W: .6, adv: .635, off: .02, cap: .48, base: -.1, lw: .3, sb: .05, sp: .27 },
};

/* ── 중심선 만들기 ── */
function flat(cmds, map, sq, detail = 1) { // → [{pts:[[x,y]…], ring, dot}]
  const out = []; let cur = null, x = 0, y = 0; const pow = v => Math.sign(v) * Math.abs(v) ** (2 / sq);
  const go = (px, py) => { if (!cur) out.push(cur = { pts: [] }); const q = map(px, py), l = cur.pts.at(-1); if (!l || Math.hypot(l[0] - q[0], l[1] - q[1]) > 1e-4) cur.pts.push(q); x = px; y = py; };
  const arc = (cx, cy, rx, ry, a, b) => { const n = Math.max(6, Math.round(Math.abs(b - a) / 9 * detail)); for (let i = 0; i <= n; i++) { const t = (a + (b - a) * i / n) * Math.PI / 180; go(cx + rx * pow(Math.cos(t)), cy + ry * pow(Math.sin(t))); } };
  for (const [k, ...v] of cmds) {
    if (k === 'M') { cur = null; go(v[0], v[1]); } else if (k === 'L') go(v[0], v[1]);
    else if (k === 'Q') { const [cx, cy, ex, ey] = v, sx = x, sy = y, n = 14; for (let i = 1; i <= n; i++) { const t = i / n, u = 1 - t; go(u * u * sx + 2 * u * t * cx + t * t * ex, u * u * sy + 2 * u * t * cy + t * t * ey); } }
    else if (k === 'A') { if (out.at(-1) !== cur) cur = null; arc(...v); }
    else if (k === 'O') { cur = null; arc(v[0], v[1], v[2], v[3], -90, -450); cur.ring = true; cur = null; }
    else if (k === 'D') { out.push({ dot: map(v[0], v[1]) }); cur = null; }
  } return out;
}
const boxMap = (x, y, w, h) => (a, b) => [x + a * w, y + b * h];

// 초성·중성·종성이 놓일 자리(0..1 네모 안)
function hangul(cho, jung, jong) {
  const parts = [], put = (j, x0, y0, x1, y1, side) => {
    if (PAIR[j]) { const [a, b] = PAIR[j], w = x1 - x0, k = a === b ? .44 : a === 'ㄹ' || a === 'ㄴ' ? .42 : .44; put(a, x0, y0, x0 + w * k, y1, side && a !== 'ㄱ'); put(b, x1 - w * (a === b ? .44 : .46), y0, x1, y1, side); return; }
    // 닫힌 글자는 조금 작게, 갈라진 글자는 조금 넓게 두어야 크기가 같아 보인다
    const w = x1 - x0, h = y1 - y0, ix = { ㅁ: .06, ㅂ: .05, ㅇ: .02, ㅅ: -.05, ㅈ: -.04, ㅊ: -.04, ㅎ: -.02 }[j] ?? 0, iy = { ㅁ: .05, ㅇ: .01, ㄴ: .06 }[j] ?? 0;
    parts.push({ j, cmds: P(JAMO[side && JAMO[j + '|'] ? j + '|' : j]), map: boxMap(x0 + w * ix, y0 + h * iy, w * (1 - 2 * ix), h * (1 - 2 * iy)) });
  };
  const vow = s => parts.push({ v: 1, cmds: P(s), map: (a, b) => [a, b] }), n = v => +v.toFixed(3);
  // 세로 모음. x 는 첫 기둥, b 는 아래 끝
  const stand = (v, x, b, reach) => {
    const y = k => n(b * k), at = (v === 'ㅑ' || v === 'ㅕ' || v === 'ㅒ' || v === 'ㅖ') ? [.33, .56] : [.45], two = 'ㅐㅒㅔㅖ'.includes(v), left = 'ㅓㅕㅔㅖ'.includes(v), x2 = n(x + .175), e = two ? .0 : 0;
    if (left) for (const k of at) vow(`M${n(x - reach)} ${y(k)} L${x} ${y(k)}`);
    vow(`M${x} ${two ? .035 : e} L${x} ${n(two ? b - .045 : b)}`);
    if (two) { if (!left) for (const k of at) vow(`M${x} ${y(k)} L${x2} ${y(k)}`); vow(`M${x2} 0 L${x2} ${b}`); } else if (!left && v !== 'ㅣ') for (const k of at) vow(`M${x} ${y(k)} L${n(x + .2)} ${y(k)}`);
  };
  const lay = (v, x0, x1, bar, up, down) => { // 가로 모음
    const c = (x0 + x1) / 2, w = x1 - x0, xs = v === 'ㅛ' || v === 'ㅠ' ? [c - w * .17, c + w * .17] : [c];
    if (v === 'ㅗ' || v === 'ㅛ') for (const q of xs) vow(`M${n(q)} ${up} L${n(q)} ${bar}`); vow(`M${n(x0)} ${bar} L${n(x1)} ${bar}`); if (v === 'ㅜ' || v === 'ㅠ') for (const q of xs) vow(`M${n(q)} ${bar} L${n(q)} ${down}`);
  };
  const mix = MIX[jung], dbl = PAIR[cho] ? 1 : 0, two = 'ㅐㅒㅔㅖ'.includes(jung), left = 'ㅓㅕㅔㅖ'.includes(jung);
  const tick = cho === 'ㅊ' || cho === 'ㅎ' ? .06 : 0;
  if (mix) {
    const [a, b] = mix, t2 = 'ㅐㅔ'.includes(b), X = t2 ? .73 : .82 - (b === 'ㅏ' ? .05 : 0), r = X - (b === 'ㅓ' || b === 'ㅔ' ? .15 : .1);
    put(cho, .1 - dbl * .05, jong ? .05 - tick * .6 : .08 - tick, r - .06 + dbl * .02, jong ? .31 : .43);
    if (jong) { lay(a, .02, r + .02, a === 'ㅜ' ? .43 : .5, .34, .6); stand(b, X, .62, .13); } else { lay(a, .02, r + .02, a === 'ㅜ' ? .6 : .73, .5, .92); stand(b, X, 1, .13); }
    if (b === 'ㅓ' || b === 'ㅔ') for (const p of parts.slice(-4)) { const c = p.cmds; if (p.v && c.length === 2 && Math.abs(c[0][2] - c[1][2]) < 1e-6 && Math.abs(c[1][1] - X) < 1e-6) c[0] = [...c[0]], p.cmds = [['M', c[0][1], (jong ? .54 : .74)], ['L', X, (jong ? .54 : .74)]]; }
    if (jong) put(jong, .22, .72, .84, .975);
  } else if ('ㅗㅛㅜㅠㅡ'.includes(jung)) {
    const u = jung === 'ㅜ' || jung === 'ㅠ', o = jung === 'ㅗ' || jung === 'ㅛ';
    if (jong) { put(cho, .22 - dbl * .06, .03 - tick * .7, .78 + dbl * .06, u ? .275 : .285); lay(jung, .02, .98, u ? .415 : o ? .53 : .475, .335, .61); put(jong, .22, u ? .72 : .68, .78, .985); }
    else { put(cho, .2 - dbl * .07, .06 - tick, .8 + dbl * .07, u ? .43 : o ? .48 : .54); lay(jung, .0, 1, u ? .63 : o ? .83 : .84, .56, 1); }
  } else {
    const X = jung === 'ㅣ' ? .8 : two ? (left ? .665 : .64) : left ? .79 : .705, r = left ? X - (two ? .17 : .2) : X - (two ? .13 : .17);
    put(cho, two || dbl ? .04 : .08, (jong ? .06 : .13) - tick, r + (dbl ? .02 : 0), jong ? .47 : .79, true); stand(jung, X, jong ? .58 : 1, left ? (two ? .15 : .21) : 0);
    if (jong) put(jong, .22, .695, X + (two ? .175 : 0), .98);
  }
  return parts;
}

/* ── 살 붙이기 ── */
const len = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const area = p => { let s = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; s += a[0] * b[1] - b[0] * a[1]; } return s; };
const simple = p => area(p) > 0 ? p.slice().reverse() : p; // 겹친 획이 서로 지워지지 않게 방향을 맞춘다
const disc = (x, y, rx, ry = rx, n = 20) => simple(Array.from({ length: n }, (_, i) => [x + rx * Math.cos(i / n * 6.28319), y + ry * Math.sin(i / n * 6.28319)]));
function sweep(pts, wid, { cap = 0, miter = false, ring = false, round = false } = {}) { // 중심선을 따라 두께를 준 외곽선
  const n = pts.length, L = [], R = [];
  for (let i = 0; i < n; i++) {
    let a = pts[i - 1], b = pts[i + 1]; if (ring) { a ??= pts[n - 2]; b ??= pts[1]; } const p = pts[i], h = wid(i) / 2;
    const d1 = a && [(p[0] - a[0]) / len(a, p), (p[1] - a[1]) / len(a, p)], d2 = b && [(b[0] - p[0]) / len(b, p), (b[1] - p[1]) / len(b, p)], d = d1 && d2 ? [d1[0] + d2[0], d1[1] + d2[1]] : d1 ?? d2, m = Math.hypot(...d) || 1, u = [d[0] / m, d[1] / m], nx = -u[1], ny = u[0];
    let k = 1; if (miter && d1 && d2) k = Math.min(2.1, 1 / Math.max(.2, Math.abs(d1[0] * u[0] + d1[1] * u[1])));
    const e = !a ? -cap : !b ? cap : 0, x = p[0] + u[0] * e, y = p[1] + u[1] * e; L.push([x + nx * h * k, y + ny * h * k]); R.push([x - nx * h * k, y - ny * h * k]);
    if (round && (!a || !b)) { const s = a ? 1 : -1, A = Math.atan2(u[1] * s, u[0] * s), cur = []; for (let j = 1; j < 7; j++) { const t = A + Math.PI / 2 - j * Math.PI / 7; cur.push([x + h * Math.cos(t), y + h * Math.sin(t)]); } if (s > 0) L.push(...cur); else R.push(...cur); }
  }
  return L.concat(R.reverse());
}
function split(pts, deg) { // 꺾인 곳에서 획을 나눈다
  const out = [[pts[0]]], c = Math.cos(deg * Math.PI / 180);
  for (let i = 1; i < pts.length; i++) { out.at(-1).push(pts[i]); const a = pts[i - 1], b = pts[i], d = pts[i + 1]; if (d && ((b[0] - a[0]) * (d[0] - b[0]) + (b[1] - a[1]) * (d[1] - b[1])) / (len(a, b) * len(b, d)) < c) out.push([b]); }
  return out;
}

function serif(strokes, S, w, latin) { // 명조: 가로는 가늘고 세로는 굵다. 머리와 맺음을 붙인다
  const polys = [], tk = S.tk * w * (latin ? 1.08 : 1), tn = S.tn * (latin ? .9 : 1), runs = [], F = latin ? .8 : 1;
  for (const s of strokes) {
    if (s.dot) { polys.push(disc(...s.dot, tk * .68)); continue; }
    if (s.ring) { const P = s.pts, ys = P.map(p => p[1]), r = (Math.max(...ys) - Math.min(...ys)), k = latin ? 1 : Math.min(1, .62 + r * .9); polys.push(sweep(P, i => { const a = P[i - 1] ?? P.at(-2), b = P[i + 1] ?? P[1], v = Math.abs(b[1] - a[1]) / len(a, b); return tn + (tk * k * (latin ? 1.06 : .86) - tn) * v ** 1.5; }, { ring: true })); if (!latin) { const [x, y] = P[0]; polys.push(simple([[x - .035, y - tn * 1.25], [x + .012, y - tn * .9], [x + .05, y + tn * .5], [x - .012, y + tn * .5]])); } continue; }
    split(s.pts, 38).forEach((p, i, all) => { if (p.length > 1) { const a = p[0], b = p.at(-1), dx = b[0] - a[0], dy = b[1] - a[1]; runs.push({ p, a, b, dx, dy, line: p.length === 2, first: !i, last: i === all.length - 1, hz: Math.abs(dy) < Math.abs(dx) * .2 && p.length === 2, vt: Math.abs(dx) < Math.abs(dy) * .12 && p.length === 2 }); } });
  }
  const V = runs.filter(r => r.vt), H = runs.filter(r => r.hz), onV = q => V.some(r => Math.abs(q[0] - (r.a[0] + r.b[0]) / 2) < .03 && q[1] > Math.min(r.a[1], r.b[1]) - .02 && q[1] < Math.max(r.a[1], r.b[1]) + .02), near = (q, r) => len(q, r) < .03;
  for (const r of runs) {
    const { p, a, b } = r, n = p.length;
    if (r.hz) {
      polys.push(sweep(p, () => tn)); const e = a[0] < b[0] ? b : a, y = e[1], x = e[0], corner = runs.some(q => q !== r && !q.hz && near(q.a, e) && q.b[1] > y + .02);
      if (corner && !latin) polys.push(simple([[x - .09, y - tn / 2], [x + tk * .12, y - tn / 2 - .034], [x + tk * .52, y + .008], [x + tk * .5, y + .05], [x - tk * .45, y + tn]]));
      else if (!onV(e) && !corner) polys.push(simple([[x - .085 * F, y - tn / 2], [x - .018 * F, y - tn / 2 - .036 * F], [x + .022 * F, y + tn * .1], [x + .01, y + tn / 2], [x - .085 * F, y + tn / 2]]));
      if (latin && !onV(e) && y > .3 * S.cap * -1) continue;
    } else if (r.vt) {
      const t = a[1] < b[1] ? a : b, d = a[1] < b[1] ? b : a, h = tk / 2, joined = H.some(q => near(q.a, t) || near(q.b, t)), foot = H.some(q => near(q.a, d) || near(q.b, d)), y0 = t[1] - tn / 2, y1 = d[1] + tn / 2, X = t[0], X1 = d[0];
      polys.push(latin ? simple([[X - h, y0], [X + h, y0], [X1 + h, y1], [X1 - h, y1]]) : simple([[X - h, y0 + (joined ? 0 : .03)], [X + h, y0 + (joined ? 0 : .02)], [X1 + h * .96, y1 - (foot ? 0 : .012)], [X1 + h * .2, y1 + (foot ? 0 : .006)], [X1 - h * .94, y1 - (foot ? 0 : .004)]]));
      if (latin) { for (const [q, up] of [[t, 1], [d, -1]]) { if (Math.abs(q[1]) > .001 && Math.abs(q[1] + S.cap) > .001 && Math.abs(q[1] + S.cap * .69) > .02) continue; const rt = H.some(z => near(z.a, q)), y = q[1] - up * tn / 2, L = .062; polys.push(simple([[q[0] - h - L, y], [q[0] + h + (rt ? 0 : L), y], [q[0] + h + (rt ? 0 : L), y + up * tn * .9], [q[0] + h, y + up * tn * 1.9], [q[0] - h, y + up * tn * 1.9], [q[0] - h - L, y + up * tn * .9]])); } }
      else if (!joined) { const s = Math.min(1, (d[1] - t[1]) / .3 + .35); polys.push(simple([[X - h - .044 * s, y0 - .012], [X - h * .2, y0 - .004], [X + h * .82, y0 + .014], [X + h, y0 + .04], [X + h, y0 + .1 * s], [X - h, y0 + .1 * s], [X - h - .006, y0 + .046 * s]])); }
    } else if (r.line && latin) { // 영문 사선: 내려가며 오른쪽이면 굵게
      const thick = r.dx * r.dy > 0; polys.push(sweep(p, () => thick ? tk : tn * 1.15, { cap: tn / 2 }));
      for (const q of [a, b]) if ((Math.abs(q[1]) < .001 || Math.abs(q[1] + S.cap) < .001 || Math.abs(q[1] + S.cap * .69) < .02) && !runs.some(z => z !== r && (near(z.a, q) || near(z.b, q)))) { const up = Math.abs(q[1]) < .001 ? -1 : 1, y = q[1] - up * tn / 2; polys.push(simple([[q[0] - tk * .5 - .05, y], [q[0] + tk * .5 + .05, y], [q[0] + tk * .5 + .05, y + up * tn], [q[0] - tk * .5 - .05, y + up * tn]])); }
    } else if (latin) polys.push(sweep(p, i => { const A = p[Math.max(0, i - 1)], B = p[Math.min(n - 1, i + 1)], v = Math.abs(B[1] - A[1]) / (len(A, B) || 1); return tn * 1.05 + (tk * 1.04 - tn) * v ** 1.4; }, { cap: .004 }));
    else { // 삐침은 굵게 시작해 가늘게, 파임은 가늘게 시작해 굵게
      const left = r.dx < 0, k = i => i / (n - 1); if (r.line) { polys.push(sweep(p, i => i ? tk * .5 : tk * .9)); continue; }
      polys.push(sweep(p, i => left ? tk * (1.02 - .74 * k(i) ** 1.25) : tk * (.42 + .72 * Math.sin(Math.min(1, k(i) * 1.12) * Math.PI * .5) ** 1.3), { cap: .004 }));
      if (left && r.first && !H.some(q => q.a[0] < a[0] && q.b[0] > a[0] && Math.abs(q.a[1] - a[1]) < .03)) polys.push(simple([[a[0] - tk * .85, a[1] - .02], [a[0] + tk * .3, a[1] - .006], [a[0] + tk * .52, a[1] + .03], [a[0] + tk * .46, a[1] + .08], [a[0] - tk * .5, a[1] + .06]]));
    }
  }
  return polys.map(p => ({ p }));
}
function sans(strokes, S, w, latin) { // 고딕: 굵기가 고르고 끝이 반듯하다
  const tk = (latin ? S.ltk : S.tk) * w, tn = latin ? tk * .92 : S.tn * w;
  return strokes.flatMap(s => {
    if (s.dot) { const [x, y] = s.dot, h = tk * .54; return [{ p: simple([[x - h, y - h], [x + h, y - h], [x + h, y + h], [x - h, y + h]]) }]; }
    const p = s.pts, wid = i => { const A = p[i - 1] ?? (s.ring ? p.at(-2) : p[i]), B = p[i + 1] ?? (s.ring ? p[1] : p[i]), v = Math.abs(B[1] - A[1]) / (len(A, B) || 1); return tn + (tk - tn) * v; };
    return [{ p: sweep(p, wid, { ring: s.ring, miter: true, cap: s.ring ? 0 : tn * (latin ? .46 : .5) }) }];
  });
}
const noise = s => { const v = Math.sin(s * 127.1) * 43758.5453; return (v - Math.floor(v)) * 2 - 1; };
function pen(strokes, S, w, latin, seed) { // 손글씨: 모서리가 둥글고 손이 조금씩 흔들린다. 획 순서와 길이를 함께 남긴다
  return strokes.map((s, si) => {
    const e = seed + si * 7.7, tk = S.tk * (latin ? .96 : 1) * (.94 + .1 * noise(e + .3)); if (s.dot) return { p: disc(s.dot[0], s.dot[1], tk * .66, tk * .72, 14), c: [s.dot, [s.dot[0] + .01, s.dot[1] + .01]], w: tk * 1.3 };
    let p = s.pts; if (s.ring) { const cut = p.slice(0, -1), k = 2, d = [...cut.slice(k), ...cut.slice(0, k)]; p = [...d, d[0], d[1], d[2]].map((q, i, a) => { const o = i / a.length; return [q[0] + .016 * (o - .5) * w, q[1] - .02 * (1 - o)]; }); }
    // 곧은 획을 촘촘히 나누고 모서리를 둥글린 뒤 흔든다
    let d = [p[0]]; for (let i = 1; i < p.length; i++) { const n = Math.max(1, Math.round(len(p[i - 1], p[i]) / .035)); for (let j = 1; j <= n; j++) d.push([p[i - 1][0] + (p[i][0] - p[i - 1][0]) * j / n, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * j / n]); }
    for (let r = 0; r < 3; r++) d = d.map((q, i) => i && i < d.length - 1 ? [(d[i - 1][0] + q[0] * 2 + d[i + 1][0]) / 4, (d[i - 1][1] + q[1] * 2 + d[i + 1][1]) / 4] : q);
    const N = d.length - 1 || 1, bx = .013 * noise(e + 1.1), by = .013 * noise(e + 2.7), tx = .014 * noise(e + 5.2), ty = .012 * noise(e + 4.1), dx = d[N][0] - d[0][0], dy = d[N][1] - d[0][1], hz = !s.ring && Math.abs(dy) < Math.abs(dx) * .3;
    d = d.map((q, i) => { const t = i / N, b = Math.sin(t * Math.PI); return [q[0] + bx * b + tx * (t - .5) - (q[1] + .3) * .045, q[1] + by * b + ty * (t - .5) - (hz ? dx * .055 * (t - .5) : 0)]; });
    const wid = i => { const t = i / N; return tk * (1.1 - .1 * t - .34 * Math.max(0, t - .82) / .18 * (s.ring ? .4 : 1) + .06 * Math.sin(t * 9 + e)); };
    return { p: sweep(d, wid, { round: true }), c: d, w: tk };
  });
}
const BRUSH = { serif, sans, pen };

/* ── 글자 하나 ── */
const cache = new Map();
function glyph(style, ch, alt = 0) {
  const key = style + alt + ch; let g = cache.get(key); if (g !== undefined) return g;
  const S = STYLE[style], code = ch.codePointAt(0); let polys = null, adv = 0;
  if (ch === ' ' || ch === '\u00a0') { polys = []; adv = S.sp; }
  else if (code >= 0xac00 && code <= 0xd7a3 || code >= 0x3131 && code <= 0x3163) {
    const s = code - 0xac00; let parts, W = S.W, top = S.top, Hh = S.H, x = S.off + S.tk / 2, seed = code % 997 + alt * 31.7; adv = S.adv;
    if (s >= 0) {
      const v = JUNG[Math.floor(s % 588 / 28)], f = JONG[s % 28]; parts = hangul(CHO[Math.floor(s / 588)], v, f);
      if (style === 'pen') { const flat = 'ㅗㅛㅜㅠㅡ'.includes(v), wide = MIX[v] || 'ㅐㅒㅔㅖ'.includes(v); W *= flat ? .84 : wide ? 1.06 : .95; adv = W + .055; top += f ? -.03 : .06; Hh = f ? .87 : flat ? .62 : .7; x -= .02; top += .02 * noise(seed); }
    } else { parts = []; const a = JAMO[ch] || PAIR[ch] ? ch : null; if (a) { const box = (j, x0, x1) => parts.push({ cmds: P(JAMO[j]), map: boxMap(x0, .2, x1 - x0, .62) }); if (PAIR[a]) { box(PAIR[a][0], .05, .44); box(PAIR[a][1], .56, .95); } else box(a, .15, .85); } else parts = hangul('ㅇ', ch, '').filter(p => p.v); if (style === 'pen') { W *= .85; adv = W + .06; } }
    const n = parts.reduce((a, p) => a + p.cmds.filter(c => c[0] !== 'M').length, 0), w = Math.max(style === 'sans' ? .62 : .7, Math.min(1.06, 1.13 - n * .022)), iw = W - (style === 'pen' ? .04 : S.tk), ih = Hh - (style === 'sans' ? S.tn : S.tn);
    const strokes = parts.flatMap(p => flat(p.cmds, (a, b) => { const [u, v] = p.map(a, b); return [x + u * iw, top + v * ih]; }, S.sq));
    polys = BRUSH[style](strokes, S, w, false, seed);
  } else if (LATIN[ch]) {
    const [, r, body] = LATIN[ch].match(/^([\d.]+) (.*)$/), tk = S.ltk ?? S.tk, i = style === 'serif' ? S.tn / 2 : tk / 2, w = r * S.lw, x = S.sb + tk / 2, cap = S.cap - 2 * i;
    const D = { ...S, cap: S.cap - 2 * i }, strokes = flat(P(body), (a, b) => [x + a * w, (b - 1) * cap], S.sq); adv = w + tk + 2 * S.sb;
    polys = BRUSH[style](strokes, D, 1, true, code + alt * 31.7).map(o => ({ ...o, p: o.p.map(q => [q[0], q[1] - i + S.base]), c: o.c?.map(q => [q[0], q[1] - i + S.base]) }));
  }
  if (!polys) { cache.set(key, null); return null; }
  let path = null; g = { adv, polys, get path() { if (!path) { path = new Path2D(); for (const { p } of polys) { path.moveTo(...p[0]); for (let i = 1; i < p.length; i++) path.lineTo(...p[i]); path.closePath(); } } return path; } };
  cache.set(key, g); return g;
}

/* ── 캔버스에 붙이기 ── */
const REST = '"Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", sans-serif', NAME = { FilmPen: 'pen', FilmSerif: 'serif', FilmSans: 'sans' };
export const F = { pen: z => `${z}px FilmPen, ${REST}`, serif: z => `${z}px FilmSerif, ${REST}`, sans: z => `${z}px FilmSans, ${REST}` };
const which = g => { const m = g.font.match(/([\d.]+)px "?(Film\w+)/); return m && NAME[m[2]] ? [NAME[m[2]], +m[1]] : null; };
const seg = globalThis.Intl?.Segmenter ? new Intl.Segmenter('ko', { granularity: 'grapheme' }) : null, chars = s => seg && /[^\u0000-\u00ff\u2000-\u206f\u3130-\u318f\uac00-\ud7a3]/.test(s) ? [...seg.segment(s)].map(x => x.segment) : [...s];
export const canDraw = ch => !!glyph('pen', ch);

// 한 줄을 이루는 글자들. 획으로 못 그리는 글자(이모지 등)는 기기의 글꼴에 맡긴다
function line(g, s, style, z) {
  let x = 0; const out = [], n = {}; for (const ch of chars(s.normalize('NFC'))) { const k = style === 'pen' ? (n[ch] = (n[ch] ?? -1) + 1) % 3 : 0, q = glyph(style, ch, k); out.push({ ch, q, x }); x += q ? q.adv * z : g.rawMeasure(ch).width; } out.width = x; return out;
}
const start = (g, w) => g.textAlign === 'center' ? -w / 2 : g.textAlign === 'right' || g.textAlign === 'end' ? -w : 0, rise = (g, z) => g.textBaseline === 'middle' ? z * .34 : g.textBaseline === 'top' ? z * .8 : 0;
export function inked(g) {
  if (g.rawMeasure) return g; g.rawMeasure = g.measureText.bind(g); const raw = g.fillText.bind(g);
  g.measureText = s => { const f = which(g); return f ? { width: line(g, String(s), ...f).width } : g.rawMeasure(s); };
  g.fillText = (s, x, y, max) => {
    const f = which(g); if (!f) return max === undefined ? raw(s, x, y) : raw(s, x, y, max); const z = f[1], l = line(g, String(s), ...f), X = x + start(g, l.width), Y = y + rise(g, z), all = new Path2D();
    for (const o of l) if (o.q) all.addPath(o.q.path, new DOMMatrix([z, 0, 0, z, X + o.x, Y])); g.fill(all);
    const al = g.textAlign, bl = g.textBaseline; for (const o of l) if (!o.q) { g.textAlign = 'left'; g.textBaseline = 'alphabetic'; raw(o.ch, X + o.x, Y); } g.textAlign = al; g.textBaseline = bl;
  };
  return g;
}

// 손으로 쓰는 장면: 획을 순서대로, k(0..1)만큼만 긋는다. 펜 끝의 자리를 돌려준다
export function script(g, s, z) {
  g.save(); g.font = F.pen(z); const l = line(g, s, 'pen', z); g.restore(); const st = []; let tot = 0;
  for (const o of l) { if (!o.q) { st.push({ o, a: tot, d: .5 }); tot += .6; continue; } for (const q of o.q.polys) { let d = 0; const at = q.c.map((p, i) => d += i ? len(p, q.c[i - 1]) : 0); st.push({ o, q, at, a: tot, d }); tot += d + .12; } tot += .1; }
  return {
    width: l.width, total: tot,
    at(d) { // 획을 d만큼 그었을 때 펜 끝의 자리
      let i = st.length - 1; while (i > 0 && st[i].a > d) i--; const e = st[i]; if (!e) return [0, 0]; if (!e.q) return [e.o.x + z * .3, -z * .3];
      const k = Math.min(e.d, Math.max(0, d - e.a)); let j = 0; while (j < e.at.length - 1 && e.at[j + 1] <= k) j++; const p = e.q.c[j]; return [e.o.x + p[0] * z, p[1] * z];
    },
    draw(g, x, y, from, to) { // from 이후에 새로 그어진 부분만 더한다
      for (const e of st) {
        if (e.a + e.d <= from || e.a >= to) continue; g.save(); g.translate(x + e.o.x, y); g.scale(z, z);
        if (!e.q) { if (to >= e.a + e.d) { g.scale(1 / z, 1 / z); g.font = F.pen(z); g.textAlign = 'left'; g.fillText(e.o.ch, 0, 0); } g.restore(); continue; }
        const k = to - e.a; if (k >= e.d) { g.beginPath(); e.q.p.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.closePath(); g.fill(); }
        else { const f = Math.max(0, from - e.a); g.beginPath(); let on = false; for (let i = 0; i < e.at.length && e.at[i] <= k; i++) { const p = e.q.c[i]; if (e.at[i + 1] < f) continue; on ? g.lineTo(...p) : g.moveTo(...p); on = true; } if (on) { g.lineWidth = e.q.w * .94; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = g.fillStyle; g.stroke(); } }
        g.restore();
      }
    },
  };
}
