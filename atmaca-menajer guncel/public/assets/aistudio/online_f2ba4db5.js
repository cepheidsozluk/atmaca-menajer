/* Online takım senkronu (db) */
// ONLINE
let DB = null, ME = null, TEAMS = {}, live = false, lastO = -1;
(async () => {
    try {
        const u = await claude.use('user'), db = await claude.use('db');
        if (!u || !db)
            return;
        ME = await u.id();
        DB = db;
        db.collection('teams').onSnapshot(s => { TEAMS = {}; s.docs.forEach(d => { const x = d.data(); if (x)
            TEAMS[d.id] = x; }); live = true; sync(); if (tab == 'lig' || tab == 'home')
            render(); });
    }
    catch (e) { }
})();
function sync() { if (!DB || !ME)
    return; const o = teamOvr(), k = o + S.name; if (k === lastO)
    return; lastO = k; DB.doc('teams/' + ME).set({ name: S.name, ovr: o, t: Date.now() }).catch(() => { }); }
