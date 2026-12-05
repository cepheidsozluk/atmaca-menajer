/* Oyuncu durumu (kayıt), kart gücü hesabı */
let S = { fm: '4-3-3', ap: 500, cards: {}, lu: Array(11).fill(null), name: 'Menajer ' + (100 + rnd() * 899 | 0), off: 0, pity: 0, afk: Date.now() };
[11, 12, 17, 14, 7, 13, 16, 6, 18, 15, 10].forEach(i => S.cards[i] = 1);
try {
    const x = localStorage.getItem('atmaca3');
    if (x)
        S = JSON.parse(x);
}
catch (e) { }
if (!S.fm)
    S.fm = '4-3-3';
const save = () => { try {
    localStorage.setItem('atmaca3', JSON.stringify(S));
}
catch (e) { } };
const st = (c, k) => c.s[k] + Math.min(9, (S.cards[c.id] || 1) - 1), ovr = c => Math.round(W[c.p].reduce((a, w, k) => a + w * st(c, k), 0));
const eff = (c, p) => c ? Math.round(ovr(c) * (c.p == p ? 1 : .88)) : 40;
const teamOvr = () => Math.round(slots().reduce((a, s, i) => a + eff(C[S.lu[i]], s[0]), 0) / 11);
