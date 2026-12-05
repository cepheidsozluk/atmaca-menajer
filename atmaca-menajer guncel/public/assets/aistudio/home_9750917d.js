/* Kulüp ekranı */
const accrued = () => Math.floor(Math.min(8, (Date.now() - S.afk) / 36e5) * 20);
function home() {
    const T = teams(), R = season(T), rk = R.n ? R.tab.findIndex(x => T[x.i].me) + 1 : '–', fl = S.lu.filter(x => x != null).length;
    V(`<div class="hero"><input value="${esc(S.name)}" maxlength="18" aria-label="Kulüp adı" onchange="S.name=this.value||'Menajer';save();nav()"><div class="d big">${teamOvr()}</div><small>takım genel gücü</small></div>
<div class="pad"><button class="row" onclick="go('kadro')"><div><h3 class="d">İlk 11</h3><span>${fl}/11 dizildi</span></div><span>›</span></button>
<button class="row" onclick="go('lig')"><div><h3 class="d">Lig · ${rk}. sıra</h3><span>${live ? 'Online' : 'Çevrimdışı önizleme'}</span></div><span>›</span></button>
<div class="row"><div><h3 class="d">Kulüp geliri</h3><span>${accrued()} AP birikti</span></div><button class="go" onclick="S.ap+=accrued();S.afk=Date.now();save();render()">Topla</button></div></div>
<div class="pad" style="padding-bottom:6px"><h2 class="d">Kartlar</h2></div>
<div class="strip">${C.filter(c => S.cards[c.id]).sort((a, b) => ovr(b) - ovr(a)).map(c => `<button onclick="det(${c.id})">${tc(c)}</button>`).join('')}</div>
<div class="pad"><button class="ghost" onclick="if(confirm('Tüm ilerleme silinsin mi?')){localStorage.removeItem('atmaca3');location.reload()}">Sıfırla</button></div>`);
}
