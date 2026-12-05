/* Kadro ekranı: tahta, sürükle-bırak, oyuncu detayı */
function kadro() {
    const sl = slots(), bench = C.filter(c => S.cards[c.id] && !S.lu.includes(c.id)).sort((a, b) => ovr(b) - ovr(a));
    V(`<div class="pad"><h2 class="d">İlk 11 · ${teamOvr()}</h2>
<select class="fm" aria-label="Diziliş" onchange="setFm(this.value)">${FMS.map(([g, l]) => `<optgroup label="${g}">${l.map(f => `<option ${f == S.fm ? 'selected' : ''}>${f}</option>`).join('')}</optgroup>`).join('')}</select>
<div class="pitch" id="pitch">${sl.map(([p, x, y], i) => { const c = C[S.lu[i]]; return `<button class="sl ${c ? '' : 'e'}" style="left:${x}%;top:${y}%" onpointerdown="dn(event,${i})" onclick="if(event.detail==0)tap(${i})"><u class="${c ? 'r' + c.r : ''}">${c ? eff(c, p) : '+'}</u><span>${c ? esc(c.n.split(' ')[0]) : p}</span></button>`; }).join('')}</div>
<button class="go" onclick="auto()">Otomatik diz</button><button class="ghost" style="margin-left:8px" onclick="S.lu.fill(null);save();render()">Boşalt</button>
<p class="mu">Dokun: detay. Sürükle: yer değiştir. Mevki dışı %12 güç kaybı.</p>
<h3 class="d" style="font-size:30px;margin:26px 0 4px">Yedekler</h3>${bench.map(c => `<button class="pr" onclick="det(${c.id})"><em class="r${c.r}">${ovr(c)}</em><b>${c.n}</b><span>${c.p} · Sv.${S.cards[c.id]}</span></button>`).join('') || '<p class="mu">Yedek yok.</p>'}</div>`);
}
const cl = () => {
    const s = document.querySelector('.sheet');
    if (!s) return;
    s.classList.add('out');
    setTimeout(() => { if (document.querySelector('.sheet.out')) $('sh').innerHTML = ''; }, 200);
};
document.addEventListener('keydown', e => { if (e.key == 'Escape')
    cl(); });
function fill(ids) { const u = new Set(); return slots().map(([p]) => { let b = null, bv = -1; ids.forEach(id => { if (!u.has(id)) {
    const e = eff(C[id], p);
    if (e > bv) {
        bv = e;
        b = id;
    }
} }); if (b != null)
    u.add(b); return b; }); }
const auto = () => { S.lu = fill(C.filter(c => S.cards[c.id]).map(c => c.id)); save(); render(); };
function setFm(f) { const pool = S.lu.filter(x => x != null); S.fm = f; S.lu = fill(pool); save(); render(); }
const tap = i => S.lu[i] != null ? det(S.lu[i], i) : pick(i);
function dn(e, i) {
    const el = e.currentTarget, pr = $('pitch').getBoundingClientRect(), x0 = e.clientX, y0 = e.clientY;
    let mv = false;
    el.setPointerCapture(e.pointerId);
    el.onpointermove = ev => { const dx = ev.clientX - x0, dy = ev.clientY - y0; if (!mv && Math.hypot(dx, dy) > 8) {
        mv = true;
        el.style.zIndex = 5;
    } if (mv)
        el.style.transform = `translate(calc(-50% + ${dx}px),calc(-50% + ${dy}px)) scale(1.15)`; };
    el.onpointercancel = () => render();
    el.onpointerup = ev => {
        el.onpointermove = el.onpointerup = null;
        if (!mv) {
            tap(i);
            return;
        }
        const px = (ev.clientX - pr.left) / pr.width * 100, py = (ev.clientY - pr.top) / pr.height * 100;
        let b = -1, bd = 1e9;
        slots().forEach(([p, x, y], j) => { const d = Math.hypot((x - px) * pr.width / 100, (y - py) * pr.height / 100); if (d < bd) {
            bd = d;
            b = j;
        } });
        if (b >= 0 && b != i && bd < 56) {
            [S.lu[i], S.lu[b]] = [S.lu[b], S.lu[i]];
            save();
        }
        render();
    };
}
function det(id, i) {
    const c = C[id], L = c.p == 'K' ? LK : LB, n = S.cards[id];
    $('sh').innerHTML = `<div class="sheet" onclick="if(event.target==this)cl()"><div><div class="row" style="border:0;padding:0 0 10px"><div><h2 class="d" style="font-size:40px;margin:0">${c.n}</h2><span>${c.p} · ${RN[c.r]} · Sv.${n}</span></div><div class="ovb r${c.r}">${ovr(c)}</div></div>
${L.map((l, k) => { const v = st(c, k); return `<div class="bs"><i>${l}</i><div><u style="width:${v}%;background:hsl(${Math.round(v * 1.3)} 70% 50%)"></u></div><b>${v}</b></div>`; }).join('')}
<p class="mu">Seviye bonusu +${Math.min(9, n - 1)} (${n} kopya). Genel güç, mevkiye göre ağırlıklı ortalamadır.</p>
<div style="display:flex;gap:8px;flex-wrap:wrap">${i != null ? `<button class="go" onclick="pick(${i})">Değiştir</button><button class="ghost" style="margin:0" onclick="setSl(${i},null)">Boşalt</button>` : ''}<button class="ghost" style="margin:0" onclick="cl()">Kapat</button></div></div></div>`;
}
function pick(i) {
    const p = slots()[i][0], l = C.filter(c => S.cards[c.id]).sort((a, b) => eff(b, p) - eff(a, p));
    $('sh').innerHTML = `<div class="sheet" onclick="if(event.target==this)cl()"><div><div class="row" style="border:0;padding:0 0 6px"><h2 class="d" style="font-size:34px;margin:0">${p} seç</h2><button class="ghost" style="margin:0" onclick="cl()">Kapat</button></div>${l.map(c => `<button class="pr" onclick="setSl(${i},${c.id})"><em class="r${c.r}">${eff(c, p)}</em><div><b>${c.n}</b><div class="mini">${c.s.map((v, k) => st(c, k)).join(' · ')}</div></div><span>${c.p} · Sv.${S.cards[c.id]}${S.lu.includes(c.id) ? ' · dizili' : ''}</span></button>`).join('')}${S.lu[i] != null ? `<button class="pr" onclick="setSl(${i},null)">Boşalt</button>` : ''}</div></div>`;
}
function setSl(i, id) { if (id != null) {
    const j = S.lu.indexOf(id);
    if (j >= 0)
        S.lu[j] = null;
} S.lu[i] = id; save(); cl(); render(); }
