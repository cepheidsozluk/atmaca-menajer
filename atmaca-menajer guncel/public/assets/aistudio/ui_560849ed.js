/* Sekmeler, render, kart bileşeni */
const IC = { home: '<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>', kadro: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M4 12h16"/><circle cx="12" cy="12" r="2.5"/>', lig: '<path d="M5 20V10M12 20V4M19 20v-7"/>', oyun: '<circle cx="12" cy="12" r="8"/><path d="M12 8l3 2-1 4h-4l-1-4z"/>', gacha: '<rect x="6" y="3" width="12" height="18" rx="2"/><path d="M9 8h6"/>' };
const TABS = [['home', 'Kulüp'], ['kadro', 'Kadro'], ['lig', 'Lig'], ['oyun', 'Oyun'], ['gacha', 'Gacha']];
let tab = 'home', sel = null, bn = 0, shown = [];
function nav() { $('nav').innerHTML = TABS.map(([k, l]) => `<button class="${k == tab ? 'on' : ''}" onclick="go('${k}')"><svg viewBox="0 0 24 24">${IC[k]}</svg>${l}</button>`).join(''); showAp(); }
function render() { sync(); nav(); ({ home, kadro, lig, oyun, gacha })[tab](); }
const V = h => $('v').innerHTML = h;
const tc = (c, n) => { const L = c.p == 'K' ? LK : LB; return `<div class="tc r${c.r} ${n ? 'new' : ''}" style="animation-delay:${n || 0}ms">${cardArt(c)}<div><span class="o">${ovr(c)}</span> <small>${RN[c.r]} · ${c.p} · Sv.${S.cards[c.id] || 1}</small></div><div><b>${c.n}</b><div class="st">${L.map((l, k) => `<span>${st(c, k)} <i>${l}</i></span>`).join('')}</div></div></div>`; };

/* Animasyon yardımcıları */
const reduced = matchMedia('(prefers-reduced-motion:reduce)').matches;
const anim = (el, kf, o) => !reduced && el ? el.animate(kf, { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)', ...o }) : null;
function go(k) {
    tab = k; sel = null; stopPen(); $('sh').innerHTML = ''; nav();
    const v = $('v'), out = anim(v, [{ opacity: 1 }, { opacity: 0, transform: 'translateY(-8px)' }], { duration: 130, fill: 'forwards' });
    const swap = () => { render(); scrollTo(0, 0); anim(v, [{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], { duration: 300 }); };
    out ? setTimeout(() => { out.cancel(); swap(); }, 130) : swap();
}
let apShown = null;
function showAp() {
    const el = $('ap');
    if (apShown !== null && !reduced && apShown !== S.ap) {
        const f = apShown, to = S.ap, t0 = performance.now();
        apShown = to;
        const step = n => { const p = Math.min(1, (n - t0) / 500); el.innerHTML = '<b>' + Math.round(f + (to - f) * p) + '</b> AP'; if (p < 1) requestAnimationFrame(step); };
        requestAnimationFrame(step);
        return;
    }
    apShown = S.ap; el.innerHTML = '<b>' + S.ap + '</b> AP';
}
