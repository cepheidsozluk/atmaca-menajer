/* Lig ekranı */
function lig() {
    const T = teams(), R = season(T), me = T.findIndex(x => x.me), nx = new Date(EPOCH + (D() + (-S.off * 0)) * DAY - S.off * DAY), ms = Math.max(0, EPOCH + D() * DAY - (Date.now() + S.off * DAY)), cd = Math.floor(ms / 36e5) + ' sa ' + Math.floor(ms % 36e5 / 6e4) + ' dk';
    let mine = [];
    if (R.n) {
        for (let j = 0; j < 20; j++)
            if (j != me) {
                const i = Math.min(me, j), k = Math.max(me, j);
                const m = match(T, R.dayAbs, i, k);
                mine.push(m);
            }
    }
    const rank = R.tab.findIndex(x => x.i == me);
    V(`<div class="pad"><h2 class="d">Rize Süper Ligi</h2><p class="mu">${live ? 'Online · gerçek menajerler + botlar' : 'Çevrimdışı önizleme · botlarla'} · Sezon ${R.s + 1}, gün ${R.n}/${SEASON}</p>
<p class="mu">Sonraki maç günü: ${cd} sonra (21:00). Her gün 20 takım birbiriyle oynar.</p>
${mine.length ? `<h3 class="d" style="font-size:30px;margin:26px 0 4px">Bugünkü maçların</h3>${mine.map((m, k) => { const my = m.h == me, gf = my ? m.hg : m.ag, ga = my ? m.ag : m.hg; return `<button class="mr ${gf > ga ? 'w' : gf < ga ? 'l' : ''}" onclick="sel=sel==${k}?null:${k};render()"><b>${m.hg}–${m.ag}</b><span>${esc(T[m.h].name)} – ${esc(T[m.a].name)}</span></button>${sel == k ? `<ul class="tl">${m.ev.map(e => `<li class="${e[2] ? '' : 'k'}"><em>${e[0]}’</em>${esc(e[3])}</li>`).join('') || '<li class="k">Olaysız geçti</li>'}</ul>` : ''}`; }).join('')}` : '<p>İlk maç günü henüz oynanmadı.</p>'}
<div style="margin:22px 0"><button class="ghost" onclick="S.off++;save();render()">+1 gün (test)</button></div>
<div class="scroll"><table><tr><th>#</th><th>Takım</th><th>O</th><th>G</th><th>B</th><th>M</th><th>AV</th><th>P</th></tr>
${R.tab.map((x, i) => `<tr class="${x.i == me ? 'me' : ''} ${R.n && i < 3 ? 'u' : R.n && i > 16 ? 'l' : ''}"><td>${i + 1}</td><td>${esc(T[x.i].name)}</td><td>${x.o}</td><td>${x.g}</td><td>${x.b}</td><td>${x.m}</td><td>${x.av}</td><td><b>${x.p}</b></td></tr>`).join('')}</table></div>
${R.n >= SEASON ? `<p class="d" style="font-size:32px;margin-top:24px">${rank == 0 ? 'Şampiyonsun' : rank < 3 ? 'Üst lige yükseldin' : rank > 16 ? 'Alt lige düştün' : 'Ligde kaldın'}</p>` : ''}</div>`);
}
