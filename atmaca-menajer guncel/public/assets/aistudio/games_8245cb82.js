/* Oyun salonu: penaltı */
// PENALTI
let P = null;
const stopPen = () => { if (P) {
    cancelAnimationFrame(P.raf);
    P = null;
} };
function oyun() {
    V(`<div class="pad"><h2 class="d">Penaltı</h2><div class="goal"><div class="keeper" id="kp"></div><div class="ball" id="bl"></div></div>
<div class="msg d" id="ms">Hazır</div><div class="bar"><i id="mk"></i></div><div class="dots" id="ds">${'<u></u>'.repeat(5)}</div><button class="bigbtn" id="sb" onclick="shoot()">Başla</button></div>`);
    P = { n: 0, combo: 0, won: 0, pos: 0, dir: 1, on: false, sp: 1.5 };
}
function loop() { if (!P || !P.on)
    return; P.pos += P.dir * P.sp; if (P.pos >= 100 || P.pos <= 0)
    P.dir *= -1; $('mk').style.left = `calc(${P.pos}% - 4px)`; P.raf = requestAnimationFrame(loop); }
function shoot() {
    if (P.n >= 5)
        return oyun();
    if (!P.on) {
        P.on = true;
        $('sb').textContent = 'Vur';
        $('ms').textContent = '';
        $('bl').style.cssText = $('kp').style.cssText = '';
        loop();
        return;
    }
    P.on = false;
    cancelAnimationFrame(P.raf);
    const d = Math.abs(P.pos - 50), far = d > 22, g = d <= 10 || (!far && rnd() < .5), bx = Math.max(4, Math.min(92, P.pos));
    $('bl').style.cssText = `left:calc(${bx}% - 15px);bottom:${far ? 170 : 60 + rnd() * 50}px;transform:scale(.6)`;
    $('kp').style.left = (g ? (bx < 50 ? 85 : 5) : Math.max(2, Math.min(85, bx - 10))) + '%';
    P.n++;
    let r = 0;
    if (g) {
        P.combo++;
        r = Math.round(15 * (1 + (P.combo - 1) * .5));
        P.won += r;
    }
    else
        P.combo = 0;
    $('ms').textContent = g ? 'GOL +' + r + (P.combo > 1 ? ' · x' + P.combo : '') : far ? 'Auta' : 'Kurtardı';
        popMsg();
    $('ds').children[P.n - 1].className = g ? 'g' : 'm';
    P.sp += .45;
    $('sb').textContent = P.n >= 5 ? 'Tekrar oyna (+' + P.won + ' AP)' : 'Sıradaki atış';
    if (P.n >= 5) {
        S.ap += P.won;
        save();
        nav();
    }
}

function popMsg() { const m = $('ms'); m.classList.remove('pop'); void m.offsetWidth; m.classList.add('pop'); }
