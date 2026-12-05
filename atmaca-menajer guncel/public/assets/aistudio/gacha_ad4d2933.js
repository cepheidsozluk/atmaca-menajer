/* Gacha: bannerlar ve çekiliş (Convene tarzı) */
const BANNER_END = EPOCH + 28 * DAY;
// art: banner görseli yolu (örn. 'img/banners/dadas-hamsi.png'), feat: öne çıkan kart id, up: SR rate-up kart id'leri
const BN = [
    { k: 'l1', tag: 'LİMİTED', kind: 'Öne Çıkan Kart Çekilişi', n: 'Dadaş Hamsi', feat: 19, up: [3, 5, 4], c: 200, w: [40, 30, 22, 4, 4], pity: 30, th: 'a', art: null },
    { k: 'l2', tag: 'LİMİTED', kind: 'Öne Çıkan Kart Çekilişi', n: 'Karadeniz Fırtınası', feat: 20, up: [4, 3, 5], c: 200, w: [40, 30, 22, 4, 4], pity: 30, th: 'b', art: null },
    { k: 's', tag: 'STANDART', kind: 'Standart Kart Çekilişi', n: 'Atmaca Kadro', feat: 0, up: [], c: 100, w: [60, 28, 10, 2, 0], pity: 0, th: 's', art: null }
];
const pt = b => (S.pt && S.pt[b.k]) || 0;
const left = () => { const ms = Math.max(0, BANNER_END - (Date.now() + S.off * DAY)); return Math.floor(ms / DAY) + 'g ' + Math.floor(ms % DAY / 36e5) + 'sa'; };
const mini = c => `<div class="mc r${c.r}"><b>${ovr(c)}</b><small>${esc(c.n.split(' ')[0])}</small></div>`;
function pickBn(i) {
    bn = i; render();
    anim(document.querySelector('.cv'), [{ opacity: 0, transform: 'translateX(18px)' }, { opacity: 1, transform: 'none' }]);
}
function gacha() {
    const b = BN[bn], f = C[b.feat], p = pt(b);
    const rule = 'Her 10 çekilişte en az 1 SR veya üzeri kart garantili.' + (b.pity ? ` ${b.pity} çekiliş içinde bir UR kart garantili.` : '');
    V(`<div class="gc"><div class="bl">${BN.map((x, i) => `<button class="bt ${x.th} ${i == bn ? 'on' : ''}" onclick="pickBn(${i})"><i>${x.tag}</i>${x.n}</button>`).join('')}</div>
<div class="cv ${b.th}">${b.art ? `<div class="bg" style="background-image:url(${esc(b.art)})"></div>` : ''}
<div class="kind">${b.kind}</div><h3 class="d">${b.n}</h3>
<div class="mu">Kalan: ${b.pity ? left() : 'Süresiz'}</div>
<p class="rule">${rule}<br>UR %${b.w[4]} · SSR %${b.w[3]} · SR %${b.w[2]}</p>
<div class="ft">${tc(f)}${b.pity ? '<span class="up">UP!</span>' : ''}</div>
${b.up.length ? `<div class="mu">SR öne çıkanlar</div><div class="ru">${b.up.map(id => mini(C[id])).join('')}</div>` : ''}
${b.pity ? `<div class="pb"><u style="width:${p / b.pity * 100}%"></u></div><div class="mu">UR garantisi ${p}/${b.pity}</div>` : ''}
<div class="bb"><button class="go" ${S.ap < b.c ? 'disabled' : ''} onclick="pull(1)">×1 · ${b.c} AP</button><button class="go" ${S.ap < b.c * 9 ? 'disabled' : ''} onclick="pull(10)">×10 · ${b.c * 9} AP</button></div></div></div>`);
}
function one(b, force) {
    let r = 0, x = rnd() * 100, a = 0;
    if (b.pity && pt(b) >= b.pity - 1) r = 4;
    else for (let j = 0; j < 5; j++) { a += b.w[j]; if (x < a) { r = j; break; } }
    if (force && r < 2) r = 2;
    if (b.pity) { S.pt = S.pt || {}; S.pt[b.k] = r == 4 ? 0 : pt(b) + 1; }
    let l = C.filter(c => c.r == r);
    if (r == 4 && b.pity && rnd() < .7) l = [C[b.feat]];
    if (r == 2 && b.up.length && rnd() < .5) l = b.up.map(i => C[i]);
    return l[rnd() * l.length | 0];
}
function pull(n) {
    const b = BN[bn], cost = n == 10 ? b.c * 9 : b.c;
    if (S.ap < cost) return;
    S.ap -= cost;
    const out = [];
    for (let k = 0; k < n; k++) out.push(one(b, n == 10 && k == 9 && !out.some(c => c.r >= 2)));
    out.forEach(c => S.cards[c.id] = (S.cards[c.id] || 0) + 1);
    out.sort((a, b) => b.r - a.r);
    save(); render(); reveal(out);
}
function reveal(list) {
    $('sh').innerHTML = `<div class="sheet" onclick="if(event.target==this)cl()"><div><div class="row" style="border:0;padding:0 0 4px"><h2 class="d" style="font-size:36px;margin:0">Çekiliş sonucu</h2><button class="go" onclick="cl()">Tamam</button></div><div class="grid rg">${list.map((c, k) => tc(c, k * 130)).join('')}</div></div></div>`;
}
