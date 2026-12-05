/* Lig motoru: fikstür, maç simülasyonu, puan tablosu */
const BOT = ['Çay Bahçesi SK', 'Karadeniz Fırtına', 'Fındıklı Gençlik', 'Ardeşen Spor', 'Pazar 53 FK', 'Çamlıhemşin SK', 'İyidere Atmacaları', 'Güneysu Yeşil', 'Derepazarı SK', 'Ayder Yaylaspor', 'Kalkandere FK', 'İkizdere Dağspor', 'Hemşin Gücü', 'Zihni Derin FK', 'Fırtına Vadisi', 'Sahil Kartalları', 'Muhabbet 53 SK', 'Tezgâh Spor', 'Hamsi Birliği'];
// LİG: herkes her gün herkesle oynar, sonuçlar tohumlu (deterministik)
const EPOCH = Date.UTC(2026, 11, 5, 18, 0, 0), SEASON = 7, DAY = 864e5;
const D = () => { const t = Date.now() + S.off * DAY; return t < EPOCH ? 0 : Math.floor((t - EPOCH) / DAY) + 1; };
function mk(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const hs = s => { let h = 7; for (const c of s)
    h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h; };
const pois = (l, r) => { let L = Math.exp(-l), k = 0, p = 1; do {
    k++;
    p *= r();
} while (p > L); return k - 1; };
function teams() {
    let l = Object.entries(TEAMS).filter(([id]) => id !== ME).map(([id, x]) => ({ id, name: x.name || 'Menajer', ovr: x.ovr || 50 })).sort((a, b) => a.id < b.id ? -1 : 1).slice(0, 19);
    l.push({ id: ME || 'me', name: S.name, ovr: teamOvr(), me: 1 });
    l.sort((a, b) => a.id < b.id ? -1 : 1);
    for (let i = 0; l.length < 20; i++)
        l.push({ id: 'b' + i, name: BOT[i], ovr: 60 + (i * 7 % 17) });
    return l;
}
function match(T, d, i, j) {
    const r = mk(hs(d + '|' + T[i].id + T[j].id)), h = (d + i + j) % 2 ? i : j, a = h == i ? j : i, dd = T[h].ovr - T[a].ovr;
    const hg = pois(1.4 * Math.exp(dd / 22), r), ag = pois(1.1 * Math.exp(-dd / 22), r), ev = [];
    [[hg, h], [ag, a]].forEach(([g, t]) => { for (let k = 0; k < g; k++)
        ev.push([1 + (r() * 89 | 0), t, 1, 'Gol · ' + T[t].name]); });
    if (r() < .6)
        ev.push([1 + (r() * 89 | 0), r() < .5 ? h : a, 0, 'Sarı kart']);
    if (r() < .1)
        ev.push([1 + (r() * 89 | 0), h, 0, 'Kırmızı kart']);
    ev.sort((x, y) => x[0] - y[0]);
    return { h, a, hg, ag, ev };
}
function season(T) {
    const dn = D(), s = Math.max(0, Math.floor((dn - 1) / SEASON)), n = dn ? ((dn - 1) % SEASON) + 1 : 0, t = T.map((x, i) => ({ i, o: 0, g: 0, b: 0, m: 0, f: 0, y: 0, p: 0, av: 0 }));
    for (let d = 0; d < n; d++)
        for (let i = 0; i < 20; i++)
            for (let j = i + 1; j < 20; j++) {
                const m = match(T, s * SEASON + d, i, j), H = t[m.h], A = t[m.a];
                H.o++;
                A.o++;
                H.f += m.hg;
                H.y += m.ag;
                A.f += m.ag;
                A.y += m.hg;
                if (m.hg > m.ag) {
                    H.g++;
                    A.m++;
                }
                else if (m.hg < m.ag) {
                    A.g++;
                    H.m++;
                }
                else {
                    H.b++;
                    A.b++;
                }
            }
    t.forEach(x => { x.av = x.f - x.y; x.p = x.g * 3 + x.b; });
    return { s, n, dayAbs: s * SEASON + n - 1, tab: [...t].sort((a, b) => b.p - a.p || b.av - a.av || b.f - a.f || a.i - b.i) };
}
