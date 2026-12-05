/* Dizilişler ve mevki üretimi */
const FMS = [['4’lü savunma', ['4-4-2', '4-4-2 (Elmas / Baklava)', '4-4-1-1', '4-3-3', '4-3-3 (Atak)', '4-3-3 (Defansif)', '4-3-3 (Sahte 9)', '4-2-3-1', '4-2-2-2', '4-2-4', '4-1-4-1', '4-1-2-1-2', '4-1-3-2', '4-3-1-2', '4-3-2-1 (Noel Ağacı)', '4-5-1', '4-6-0']],
    ['3’lü savunma', ['3-5-2', '3-4-3', '3-4-3 (Elmas)', '3-4-1-2', '3-4-2-1', '3-1-4-2', '3-2-4-1', '3-3-3-1', '3-3-1-3', '3-3-2-2', '3-5-1-1', '3-6-1', '3-2-5 (WM Dizilimi)']],
    ['5’li savunma', ['5-3-2', '5-4-1', '5-2-3', '5-2-1-2', '5-2-2-1', '5-1-3-1', '5-1-2-2']],
    ['Tarihi ve klasik', ['2-3-5 (Piramit)', '2-3-2-3 (Metodo / WW)', '1-1-8', '1-2-7', '2-2-6', '3-2-2-3', '4-2-4 (Brezilya Ekolü)', '1-3-3-3 (Libero Sistemi)', '1-4-3-2']]];
const LAY = { '4-4-2 (Elmas / Baklava)': [4, 1, 2, 1, 2], '3-4-3 (Elmas)': [3, 1, 2, 1, 3] }, _sc = {};
function slots() {
    const f = S.fm;
    if (_sc[f])
        return _sc[f];
    let rows = LAY[f] || f.match(/^[\d-]+/)[0].split('-').map(Number), nf = 0;
    if (rows[rows.length - 1] == 0) {
        rows = rows.slice(0, -1);
        nf = 1;
    }
    const R = rows.length, out = [['K', 50, 90]];
    rows.forEach((n, r) => {
        const y = (R == 1 ? 45 : 76 - 62 * r / (R - 1)) + (/Atak/.test(f) && r == R - 2 ? -5 : 0) + (/Defansif/.test(f) && r == 1 ? 5 : 0);
        for (let i = 0; i < n; i++) {
            const x = n == 1 ? 50 : 12 + 76 * i / (n - 1), e = n >= 4 && (i == 0 || i == n - 1), m = r - 1;
            let p;
            if (r == 0)
                p = e ? 'BEK' : 'STP';
            else if (r == R - 1 && !nf)
                p = n >= 4 ? (e ? 'KNT' : 'FV') : n == 3 ? (i == 1 ? 'FV' : 'KNT') : 'FV';
            else if (m == 0)
                p = n >= 4 ? (e ? 'KNT' : 'OS') : n == 3 ? (i == 1 ? 'DOS' : 'OS') : 'DOS';
            else
                p = n >= 4 ? (e ? 'KNT' : 'OS') : n == 3 ? (i == 1 ? 'OS' : 'KNT') : 'OS';
            if (/Sahte 9/.test(f) && r == R - 1 && i == (n - 1) / 2)
                p = 'OS';
            out.push([p, x, y]);
        }
    });
    return _sc[f] = out;
}
