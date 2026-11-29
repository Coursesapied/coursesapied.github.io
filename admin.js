/* =======================================================================
   Console administrateur (PC, adaptée au mobile)
   Chaque action passe par une fonction de la base qui revérifie :
   rôle admin + double authentification. Rien n'est décidé ici.
   ======================================================================= */
(function () {
  'use strict';
  var A = window.APP, CFG = window.CONFIG, sb = A.sb, S = A.S, M = A.M, $ = A.$, $$ = A.$$, esc = A.esc, ico = A.ico, rbadge = A.rbadge, RL = A.RL, toast = A.toast, nf = A.nf, fT = A.fT, medal = A.medal;
  var MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
  var hhmm = function (d) { return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); };
  function DT(iso) { if (!iso) return '—'; var d = new Date(iso), n = new Date(), y = new Date(n.getFullYear(), n.getMonth(), n.getDate() - 1); if (d.toDateString() === n.toDateString()) return 'Aujourd\'hui ' + hhmm(d); if (d.toDateString() === y.toDateString()) return 'Hier ' + hhmm(d); return d.getDate() + ' ' + MOIS[d.getMonth()] + (d.getFullYear() !== n.getFullYear() ? ' ' + d.getFullYear() : '') + ' ' + hhmm(d); }
  function DJ(iso) { if (!iso) return '—'; var d = new Date(iso); return d.getDate() + ' ' + MOIS[d.getMonth()] + ' ' + d.getFullYear(); }
  var ST = { actif: ['Actif', 'ok'], attente: ['En attente', 'wait'], bloque: ['Bloqué', 'blk'] };
  var CATS = [['5', '5 km'], ['10', '10 km'], ['semi', 'Semi-marathon'], ['marathon', 'Marathon'], ['trail', 'Trail'], ['autre', 'Autre']];
  var V = function (id) { var el = $('#' + id); return el ? el.value.trim() : ''; };
  var lsGet = function (k, d) { try { var v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } };
  var lsSet = function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  var siteURL = function () { return location.origin + location.pathname.replace(/index\.html$/, ''); };
  async function call(p, okMsg, errId) { var r; try { r = await p; } catch (e) { r = { error: e }; } if (r.error) { var m = A.errTxt(r.error); toast(m); var el = errId && $('#' + errId); if (el) el.textContent = 'Erreur : ' + m; try { console.error('[console admin]', r.error); } catch (er) {} return null; } if (okMsg) toast(okMsg); return r; }

  /* ---------- Squelette de la console ---------- */
  document.body.insertAdjacentHTML('beforeend', '<div class="con" id="con" hidden><aside class="cs" id="csb"><div class="cbr"><i>' + ico('access') + '</i><div><b class="gname">' + esc(CFG.nomGroupe) + '</b><small>Console administrateur</small></div></div><nav class="cnav" id="cnav"></nav><div class="cme"><div class="cmeh"><span class="cav">AD</span><div><b>Administrateur</b><small id="cmfa">' + ico('check') + 'Double authentification active</small></div></div><div class="cmeb">' + (CFG.apercu ? '' : '<button type="button" id="capx">' + ico('star') + 'Voir avec des exemples</button>') + '<button type="button" id="csite">' + ico('site') + 'Voir le site</button><button type="button" id="cout">' + ico('out') + 'Déconnexion</button></div></div></aside><div class="cscrim" id="cscrim"></div><main class="cmain"><header class="chd"><button type="button" class="cburg" id="cburg" aria-label="Menu">' + ico('menu') + '</button><div class="cttl"><small id="ccrumb">Console</small><h1 id="ctitle">Vue d\'ensemble</h1></div><label class="csr">' + ico('search') + '<input id="csq" placeholder="Rechercher un membre, un identifiant…" autocomplete="off"></label><button type="button" class="cbell" id="cbell" aria-label="Notifications">' + ico('notif') + '<i id="cbn" hidden></i></button><button type="button" class="cbtn" data-cp="create">+ Créer un compte</button></header><div class="cpg" id="cpg"></div></main><aside class="cdr" id="cdr" hidden></aside></div>');

  var CPN = [['dash', 'Vue d\'ensemble', 'dash'], ['users', 'Utilisateurs', 'users'], ['create', 'Créer un compte', 'create'], ['profiles', 'Profils', 'prof'], ['access', 'Accès et autorisations', 'access'], ['codes', 'Codes d\'invitation', 'codes'], ['courses', 'Courses et carte', 'courses'], ['results', 'Résultats', 'res'], ['notif', 'Notifications', 'notif'], ['log', 'Journal et sécurité', 'log'], ['settings', 'Paramètres du site', 'set']];
  var NEXTM = null, CUR = 'dash', UF = 'all', CDQ = '', DRW = null, MLA = null, DRAFT = null, EDIT = null, RCID = null, lastGen = null, delAsk = null;

  /* ---------- Données dérivées ---------- */
  function users() {
    return S.profils.filter(function (p) { return p.role !== 'admin'; }).map(function (p, i) {
      var n = A.nameOf(p), lc = S.journal.filter(function (j) { return j.profil_id === p.id && /^Connexion/.test(j.action); })[0], c = 0, km = 0, dp = 0;
      S.res.forEach(function (r) { if (r.coureur_id !== p.id || !r.valide) return; var co = M.byId[r.course_id]; if (!co) return; c++; km += co.km; dp += co.dp; });
      return { p: p, id: p.id, n: n, ini: A.iniOf(n), role: p.role, st: p.statut, test: p.compte_test, last: p.derniere_connexion, dev: lc ? lc.appareil : '', col: A.MC[i % A.MC.length], c: c, km: km, dp: dp };
    }).sort(function (a, b) { return (a.st === 'attente' ? 0 : 1) - (b.st === 'attente' ? 0 : 1) || a.n.localeCompare(b.n, 'fr'); });
  }
  var codeExp = function (x) { return x.statut === 'libre' && x.expire_le && new Date(x.expire_le) < new Date(); };
  var freeCodes = function () { return S.codes.filter(function (x) { return x.statut === 'libre' && !codeExp(x); }); };
  var pendRes = function () { return S.res.filter(function (r) { return !r.valide; }); };
  var courseName = function (id) { var c = M.byId[id]; return c ? c.n : '?'; };
  function notifs() {
    var L = [], pref = lsGet('notif_pref', {});
    users().filter(function (u) { return u.st === 'attente'; }).forEach(function (u) { L.push({ k: 'req', t: u.n + ' attend ta validation', s: 'Compte « ' + u.p.identifiant + ' » créé ' + DT(u.p.cree_le).toLowerCase(), w: u.p.cree_le, go: 'u:' + u.id }); });
    var lim = Date.now() - 30 * 864e5;
    S.journal.forEach(function (j) {
      if (new Date(j.quand) <= lim) return;
      if (j.resultat === 'non') { L.push({ k: 'sec', t: j.action, s: (j.identifiant || '?') + (j.appareil ? ' · ' + j.appareil : ''), w: j.quand, go: 'log' }); return; }
      /* nouveau membre entré directement avec son code (sans validation manuelle) */
      if (j.resultat === 'ok' && (/^Inscription/.test(j.action) || /^Code RUN-[0-9A-F]{6} utilisé/.test(j.action))) {
        var p = j.profil_id && M.people[j.profil_id], code = (j.action.match(/RUN-[0-9A-F]{6}/) || [])[0], c = code && S.codes.filter(function (x) { return x.code === code; })[0];
        L.push({ k: 'join', t: 'Nouveau membre : ' + (p ? A.nameOf(p) : j.identifiant || '?'), s: 'Identifiant « ' + (j.identifiant || '?') + ' »' + (code ? ' · code ' + code : '') + (c && c.pour ? ' prévu pour ' + c.pour : '') + (p ? ' · ' + RL[p.role].n : ''), w: j.quand, go: p ? 'u:' + p.id : 'users' });
      }
    });
    var pr = pendRes(); if (pr.length) L.push({ k: 'res', t: pr.length + ' temps à valider', s: pr.slice(0, 4).map(function (r) { return r.nom_coureur + ' (' + courseName(r.course_id) + ')'; }).join(', '), w: pr.map(function (r) { return r.cree_le; }).sort().pop(), go: 'results' });
    M.R.forEach(function (r) { if (!r.done && r.dj >= 0 && r.dj <= 7) L.push({ k: 'race', t: (r.dj ? 'J-' + r.dj : 'Aujourd\'hui') + ' : ' + r.n, s: r.ins.length + ' inscrit' + (r.ins.length > 1 ? 's' : ''), w: new Date(Date.now() - (7 - r.dj) * 36e5).toISOString(), go: 'courses' }); });
    S.codes.forEach(function (x) { if (x.statut === 'libre' && !codeExp(x) && new Date(x.expire_le) - Date.now() < 2 * 864e5) L.push({ k: 'code', t: 'Le code ' + x.code + ' expire bientôt', s: (x.pour ? 'Pour ' + x.pour + ' · ' : '') + 'expire le ' + DJ(x.expire_le), w: x.cree_le, go: 'codes' }); });
    return L.filter(function (n) { return pref[n.k] !== 0; }).sort(function (a, b) { return a.w < b.w ? 1 : -1; });
  }
  var unread = function () { var lu = lsGet('notif_lu', ''); return notifs().filter(function (n) { return n.w > lu; }).length; };

  /* ---------- Navigation ---------- */
  function navHTML() {
    var pe = users().filter(function (u) { return u.st === 'attente'; }).length, un = unread(), rr = pendRes().length;
    return CPN.map(function (p, i) { var b = p[0] === 'users' && pe ? '<em class="cbg o">' + pe + '</em>' : p[0] === 'notif' && un ? '<em class="cbg">' + un + '</em>' : p[0] === 'results' && rr ? '<em class="cbg o">' + rr + '</em>' : ''; return (i === 1 ? '<small class="cgrp">Membres</small>' : i === 5 ? '<small class="cgrp">Contenu</small>' : i === 8 ? '<small class="cgrp">Suivi</small>' : '') + '<button type="button" data-cp="' + p[0] + '"' + (p[0] === CUR ? ' class="on" aria-current="page"' : '') + '>' + ico(p[2]) + '<span>' + p[1] + '</span>' + b + '</button>'; }).join('');
  }
  async function loadFactors() { try { var lf = await sb.auth.mfa.listFactors(); S.factors = (lf.data && lf.data.totp) || []; } catch (e) { S.factors = []; } }
  async function openConsole(p) {
    if (!(S.me && S.me.role === 'admin' && S.aal === 'aal2')) return;
    $('#con').hidden = false; document.body.classList.add('incon'); A.closeAct();
    await loadFactors(); cgo(p || CUR);
  }
  function closeConsole() { if (MLA) { try { MLA.remove(); } catch (e) {} MLA = null; } $('#con').hidden = true; document.body.classList.remove('incon'); closeDrawer(); }
  function cgo(p, keepScroll) {
    var y = $('#cpg').scrollTop;
    if (MLA) { try { MLA.remove(); } catch (er) {} MLA = null; }
    if (p !== CUR) { EDIT = null; DRAFT = null; }
    CUR = p; $('#cnav').innerHTML = navHTML(); $('#con').classList.remove('nav');
    var t = CPN.filter(function (x) { return x[0] === p; })[0]; $('#ctitle').textContent = t ? t[1] : ''; $('#ccrumb').textContent = 'Console · ' + (t ? t[1] : '');
    var un = unread(); $('#cbn').textContent = un || ''; $('#cbn').hidden = !un;
    $('#cmfa').innerHTML = ico('check') + 'Double authentification active' + (S.factors.length > 1 ? ' · ' + S.factors.length + ' appareils' : '');
    $('#cpg').innerHTML = CP[p]();
    if (p === 'courses') setTimeout(courseMap, 30);
    $('#cpg').scrollTop = keepScroll ? y : 0;
  }
  function render() { if ($('#con').hidden) return; cgo(CUR, true); if (DRW && !$('#cdr').hidden) { if (DRW === 'mfa') return; openDrawer(DRW); } }

  /* ---------- Pages ---------- */
  function kpi(v, l, s, c, ic) { return '<div class="ck" style="--kc:' + c + '">' + ico(ic) + '<b>' + v + '</b><span>' + l + '</span><small>' + s + '</small></div>'; }
  var CP = {};
  CP.dash = function () {
    var U = users(), act = U.filter(function (u) { return u.st === 'actif'; }).length, pend = U.filter(function (u) { return u.st === 'attente'; }), t = M.tot;
    var p1 = U.filter(function (u) { return u.role === 'coureur' && u.st !== 'attente'; }).length, p2 = U.filter(function (u) { return u.role === 'visiteur' && u.st !== 'attente'; }).length;
    var lim7 = Date.now() - 7 * 864e5, cx7 = S.journal.filter(function (j) { return /^Connexion/.test(j.action) && new Date(j.quand) > lim7; }).length, alerts = S.journal.filter(function (j) { return j.resultat === 'non' && new Date(j.quand) > Date.now() - 30 * 864e5; }).length;
    var days = [], oth = [], today = new Date(); today.setHours(0, 0, 0, 0);
    for (var i = 0; i < 30; i++) { days.push(0); oth.push(0); }
    S.journal.forEach(function (j) { var d = new Date(j.quand); d.setHours(0, 0, 0, 0); var k = 29 - Math.round((today - d) / 864e5); if (k < 0 || k > 29) return; if (/^Connexion/.test(j.action)) days[k]++; else oth[k]++; });
    var W = 640, Hh = 170, mx = Math.max.apply(null, days.concat(oth, [3])) + 1, px = function (i) { return 10 + i * (W - 20) / 29; }, py = function (v) { return Hh - 24 - v / mx * (Hh - 40); };
    var line = days.map(function (v, i) { return (i ? 'L' : 'M') + px(i).toFixed(1) + ' ' + py(v).toFixed(1); }).join(''), line2 = oth.map(function (v, i) { return (i ? 'L' : 'M') + px(i).toFixed(1) + ' ' + py(v).toFixed(1); }).join('');
    var lab = function (k) { var d = new Date(today); d.setDate(d.getDate() - k); return d.getDate() + ' ' + MOIS[d.getMonth()]; };
    var C = 2 * Math.PI * 38, tot = p1 + p2 + 1, a1 = p1 / tot * C, a2 = p2 / tot * C, a3 = C / tot;
    var seg = function (len, off, col) { return len > 0.5 ? '<circle cx="50" cy="50" r="38" fill="none" stroke="' + col + '" stroke-width="14" stroke-dasharray="' + Math.max(0.1, len - 2).toFixed(1) + ' ' + (C - len + 2).toFixed(1) + '" stroke-dashoffset="' + (-off).toFixed(1) + '"/>' : ''; };
    var pr = pendRes(), fc = freeCodes();
    var todo = pend.map(function (u) { return '<div class="ctr">' + ico('create') + '<div><b>' + esc(u.n) + ' attend la validation</b><small>Identifiant « ' + esc(u.p.identifiant) + ' » · ' + DT(u.p.cree_le) + '</small></div><button type="button" class="mini y" data-cval="' + u.id + '">Accepter</button><button type="button" class="mini" data-u="' + u.id + '">Voir</button></div>'; }).join('') +
      (pr.length ? '<div class="ctr">' + ico('log') + '<div><b>' + pr.length + ' temps à valider</b><small>Envoyés par des membres</small></div><button type="button" class="mini" data-cp="results">Voir</button></div>' : '') +
      (fc.length ? '<div class="ctr">' + ico('codes') + '<div><b>' + fc.length + ' code' + (fc.length > 1 ? 's' : '') + ' pas encore utilisé' + (fc.length > 1 ? 's' : '') + '</b><small>' + fc.slice(0, 3).map(function (x) { return x.code; }).join(', ') + '</small></div><button type="button" class="mini" data-cp="codes">Gérer</button></div>' : '');
    var myLast = S.journal.filter(function (j) { return j.profil_id === S.user.id && /^Connexion/.test(j.action); });
    return '<div class="cgrid k5">' + kpi(act, 'Membres actifs', p1 + ' coureur' + (p1 > 1 ? 's' : '') + ' · ' + p2 + ' visiteur' + (p2 > 1 ? 's' : ''), '#2EE6C8', 'users') + kpi(pend.length, 'Demandes en attente', 'à valider', '#FF9A3D', 'create') + kpi(fc.length, 'Codes libres', 'non utilisés', '#7B4DFF', 'codes') + kpi(cx7, 'Connexions (7 j)', 'tous comptes confondus', '#5CA8FF', 'site') + kpi(alerts, 'Alertes sécurité', 'refus sur 30 jours', '#FF3D81', 'access') + '</div>' +
      '<div class="cgrid c21"><div class="cc2"><div class="cch"><b>Activité du site</b><span class="cleg"><i style="background:#2EE6C8"></i>Connexions<i style="background:#FF3D81"></i>Autres actions</span><small>30 derniers jours</small></div><svg class="cchart" viewBox="0 0 ' + W + ' ' + Hh + '" preserveAspectRatio="none" role="img" aria-label="Connexions par jour sur 30 jours"><defs><linearGradient id="cg1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2EE6C8" stop-opacity=".35"/><stop offset="1" stop-color="#2EE6C8" stop-opacity="0"/></linearGradient></defs>' + [0.25, 0.5, 0.75].map(function (q) { var yy = (Hh - 24 - q * (Hh - 40)).toFixed(0); return '<line x1="0" x2="' + W + '" y1="' + yy + '" y2="' + yy + '" stroke="rgba(255,255,255,.06)"/>'; }).join('') + '<path d="' + line + 'L' + px(29) + ' ' + (Hh - 24) + 'L' + px(0) + ' ' + (Hh - 24) + 'Z" fill="url(#cg1)"/><path class="al" pathLength="1" d="' + line + '" fill="none" stroke="#2EE6C8" stroke-width="2.4" vector-effect="non-scaling-stroke"/><path class="al" pathLength="1" d="' + line2 + '" fill="none" stroke="#FF3D81" stroke-width="2.4" vector-effect="non-scaling-stroke"/></svg><div class="cax"><span>' + lab(29) + '</span><span>' + lab(15) + '</span><span>Aujourd\'hui</span></div></div>' +
      '<div class="cc2"><div class="cch"><b>Répartition des profils</b></div><div class="cdon"><svg viewBox="0 0 100 100">' + seg(a1, 0, '#FF3D81') + seg(a2, a1, '#FF9A3D') + seg(a3, a1 + a2, '#2EE6C8') + '</svg><div>' + [['coureur', p1], ['visiteur', p2], ['admin', 1]].map(function (x) { return '<p>' + rbadge(x[0]) + '<span>' + RL[x[0]].n + '</span><b>' + x[1] + '</b></p>'; }).join('') + '</div></div></div></div>' +
      '<div class="cgrid c3"><div class="cc2"><div class="cch"><b>À traiter</b><small>' + (pend.length + (pr.length ? 1 : 0) + (fc.length ? 1 : 0)) + ' élément(s)</small></div>' + (todo || '<p class="xnote">Rien à traiter pour l\'instant ✓</p>') + '</div>' +
      '<div class="cc2"><div class="cch"><b>Activité récente</b><button type="button" class="lk" data-cp="log">Tout voir</button></div>' + (S.journal.length ? S.journal.slice(0, 6).map(function (l) { return '<div class="cact ' + ({ ok: 'ok', non: 'no', attente: 'wait' })[l.resultat] + '"><i></i><div><b>' + esc(l.identifiant || '?') + '</b> · ' + esc(l.action) + '<small>' + DT(l.quand) + (l.appareil ? ' · ' + esc(l.appareil) : '') + '</small></div></div>'; }).join('') : '<p class="xnote">Pas encore d\'activité.</p>') + '</div>' +
      '<div class="cc2"><div class="cch"><b>Sécurité de ton compte</b></div><div class="csec"><p class="ok">' + ico('check') + 'Double authentification active (' + S.factors.length + ' appareil' + (S.factors.length > 1 ? 's' : '') + ')</p>' + (S.factors.length < 2 ? '<p>' + ico('lock') + '<span>Pas d\'appareil de secours : <button type="button" class="lk" data-mfaadd>en ajouter un</button></span></p>' : '<p class="ok">' + ico('check') + 'Appareil de secours enregistré</p>') + '<p class="ok">' + ico('check') + 'Droits vérifiés par le serveur (règles de la base)</p><p>' + ico('site') + 'Connexion précédente : ' + (myLast[1] ? DT(myLast[1].quand) + (myLast[1].appareil ? ', ' + esc(myLast[1].appareil) : '') : '—') + '</p></div><div class="lockc">' + ico('clock') + '<div><b>Offre gratuite Supabase</b><small>Le projet se met en pause après 7 jours sans aucune visite. Une visite par semaine suffit. S\'il est en pause, clique sur « Restore » dans Supabase.</small></div></div></div></div>' +
      '<div class="cc2"><div class="cch"><b>Saison du groupe</b><small>' + nf(t.km) + ' km · D+ ' + nf(t.dp) + ' m · ' + t.courses + ' course' + (t.courses > 1 ? 's' : '') + ' terminée' + (t.courses > 1 ? 's' : '') + '</small></div>' + (M.R.length ? '<div class="cmini">' + M.R.slice(0, 12).map(function (r) { return '<div><span class="a" style="--g1:' + A.GR[r.cat][0] + ';--g2:' + A.GR[r.cat][1] + '">' + A.kmTxt(r.km) + '</span><b>' + esc(r.n) + '</b><small>' + esc(r.ville) + ' · ' + A.dateTxt(r.d, true) + '</small><em>' + (r.done ? (r.res[0] ? medal(1, 14) + esc(r.res[0].nom) : 'Résultats à saisir') : (r.dj ? 'J-' + r.dj : 'Aujourd\'hui')) + '</em></div>'; }).join('') + '</div>' : '<p class="xnote">Aucune course pour l\'instant. <button type="button" class="lk" data-cp="courses">Ajouter la première</button></p>') + '</div>';
  };
  CP.users = function () {
    var q = A.deacc(CDQ).toLowerCase();
    var U = users().filter(function (u) { return (UF === 'all' || (UF === 'wait' ? u.st === 'attente' : UF === 'blk' ? u.st === 'bloque' : UF === 'test' ? u.test : u.role === UF && u.st !== 'attente')) && (!q || A.deacc(u.n + ' ' + u.p.identifiant + ' ' + (u.p.nom || '')).toLowerCase().indexOf(q) >= 0); });
    return '<div class="cbar"><div class="cfl">' + [['all', 'Tous'], ['coureur', 'Coureurs'], ['visiteur', 'Visiteurs'], ['wait', 'En attente'], ['blk', 'Bloqués'], ['test', 'Comptes de test']].map(function (f) { return '<button type="button" data-uf="' + f[0] + '" aria-pressed="' + (UF === f[0]) + '">' + f[1] + '</button>'; }).join('') + '</div><button class="cbtn" type="button" data-cp="create">+ Créer un compte</button></div>' +
      '<div class="ctab"><div class="cth"><span>Membre</span><span>Profil</span><span>Statut</span><span class="hm">Dernière connexion</span><span class="hm">Appareil</span><span></span></div>' + U.map(function (u) { return '<button type="button" class="ctrw" data-u="' + u.id + '"><span class="cu"><i style="--c:' + u.col + '">' + u.ini + '</i><span><b>' + esc(u.n) + (u.test ? ' <em class="chip used">Test</em>' : '') + '</b><small>' + esc(u.p.identifiant) + '</small></span></span><span>' + rbadge(u.role) + '</span><span><em class="cs2 ' + ST[u.st][1] + '">' + ST[u.st][0] + '</em></span><span class="hm">' + DT(u.last) + '</span><span class="hm">' + esc(u.dev || '—') + '</span><span class="cgo">›</span></button>'; }).join('') + (U.length ? '' : '<p class="xnote" style="padding:16px">' + (S.profils.length > 1 ? 'Aucun membre ne correspond.' : 'Pas encore de membre : crée un code d\'invitation pour inviter la première personne.') + '</p>') + '</div>' +
      '<p class="xnote">Clique sur un membre pour l\'accepter, changer son profil, remettre son mot de passe à zéro, le bloquer ou rattacher ses anciens résultats.</p>';
  };
  function inviteMsg(code, pour) { return 'Salut' + (pour ? ' ' + pour.split(' ')[0] : '') + ' ! Voici ton accès au site du groupe ' + (S.params.nom_groupe || CFG.nomGroupe) + ' : ' + siteURL() + ' — Clique sur « Créer un compte », choisis ton identifiant et ton mot de passe, puis entre le code ' + code + ' (valable 7 jours, une seule fois).'; }
  function genBox() { if (!lastGen) return ''; var msg = inviteMsg(lastGen.c, lastGen.pour); return '<div class="newc"><span class="cd">' + lastGen.c + '</span><button class="btn" type="button" data-copy="' + esc(lastGen.c) + '">Copier</button></div><div class="cmsg"><small>Message prêt à envoyer (WhatsApp, SMS…)</small><p>' + esc(msg) + '</p><button class="btn s" type="button" data-copy="' + esc(msg) + '">Copier le message</button></div>'; }
  CP.create = function () {
    var vm = S.params.validation_manuelle !== false;
    return '<div class="cgrid c21"><form class="cc2 cform" id="cform" novalidate><div class="cch"><b>Inviter une personne</b><small>Pas d\'e-mail : tu lui donnes un code, elle crée son compte</small></div><div class="two"><div><label class="lb" for="cfp">Prénom</label><input class="in" id="cfp" placeholder="Prénom" maxlength="40"></div><div><label class="lb" for="cfn">Nom</label><input class="in" id="cfn" placeholder="Nom" maxlength="40"></div></div>' +
      '<p class="lb">Profil donné à l\'inscription</p><div class="cpr">' + ['coureur', 'visiteur'].map(function (r, i) { return '<label class="cprc" style="--rc:' + RL[r].c + '"><input type="radio" name="cfr" value="' + r + '"' + (i ? '' : ' checked') + '><span>' + rbadge(r) + '<b>' + RL[r].n + '</b><small>' + RL[r].d + '</small></span></label>'; }).join('') + '</div>' +
      '<label class="tg2"><span>Exiger ma validation après l\'inscription <em>réglage général</em></span><input type="checkbox" data-param="validation_manuelle"' + (vm ? ' checked' : '') + '><i></i></label><p class="err" id="cferr" role="alert"></p><button class="cta tl" type="submit">Créer le code d\'invitation</button>' + (lastGen && lastGen.from === 'create' ? genBox() : '') + '</form>' +
      '<div class="cc2"><div class="cch"><b>Comment ça marche</b></div><ol class="cstep"><li><b>Tu crées son code</b><span>Le serveur l\'enregistre avec le profil choisi (Coureur ou Visiteur). Personne d\'autre ne peut en créer.</span></li><li><b>Tu lui envoies</b><span>Copie le message prêt à envoyer : adresse du site + code (usage unique, 7 jours).</span></li><li><b>Il crée son compte</b><span>Il choisit lui-même son identifiant et son mot de passe : tu ne le connais jamais.</span></li><li><b>Tu valides</b><span>' + (vm ? 'Il apparaît « en attente » dans Utilisateurs : un clic sur Accepter et il accède au site.' : 'Validation automatique : il accède au site dès son inscription.') + '</span></li></ol><div class="lockc">' + ico('lock') + '<div><b>Aucun compte administrateur ne peut être créé ici</b><small>Le rôle admin se donne uniquement depuis Supabase (SQL Editor), protégé par ton propre compte.</small></div></div></div></div>';
  };
  var PERM = [
    ['Le site', 'Voir les courses, résultats et classements', 1, 1], ['Le site', 'Voir la carte, les médailles et les statistiques', 1, 1], ['Le site', 'Voir les inscrits de chaque course', 1, 1], ['Le site', 'Envoyer des bravos et des commentaires', 1, 1],
    ['Courir', 'S\'inscrire à une course (J\'y vais)', 1, 0], ['Courir', 'Ajouter mon temps (validé ensuite)', 1, 0], ['Courir', 'Apparaître dans les membres, classements et médailles', 1, 0],
    ['Mon espace', 'Modifier mes infos et mon mot de passe', 1, 1], ['Mon espace', 'Télécharger mes données', 1, 1],
    ['Administrer', 'Saisir, valider ou refuser les résultats', 0, 0, 1],
    ['Administrer', 'Créer des codes d\'invitation', 0, 0, 1], ['Administrer', 'Accepter, bloquer ou supprimer des comptes', 0, 0, 1], ['Administrer', 'Changer le profil d\'un membre', 0, 0, 1], ['Administrer', 'Remettre un mot de passe à zéro', 0, 0, 1], ['Administrer', 'Ajouter et modifier les courses', 0, 0, 1], ['Administrer', 'Supprimer le commentaire d\'un autre', 0, 0, 1], ['Administrer', 'Lire le journal de sécurité', 0, 0, 1], ['Administrer', 'Modifier les paramètres du site', 0, 0, 1]
  ];
  CP.profiles = function () {
    var U = users(), cnt = function (r) { return U.filter(function (u) { return u.role === r && u.st !== 'attente'; }).length; };
    return '<div class="cgrid c3">' + ['coureur', 'visiteur', 'admin'].map(function (r) { var n = r === 'admin' ? 1 : cnt(r), my = PERM.filter(function (p) { return r === 'admin' ? 1 : p[r === 'coureur' ? 2 : 3]; }).length; return '<div class="cc2 cprof" style="--rc:' + RL[r].c + '"><div class="cpt">' + rbadge(r) + (r === 'admin' ? ico('lock') : '') + '</div><h3>' + RL[r].n + '</h3><p>' + RL[r].d + '</p><div class="cpn"><div><b>' + n + '</b><small>compte' + (n > 1 ? 's' : '') + '</small></div><div><b>' + my + '/' + PERM.length + '</b><small>autorisations</small></div></div><div class="cpl">' + PERM.filter(function (p, q) { return p[0] === 'Courir' || q === 0 || q === 3; }).slice(0, 6).map(function (p) { var on = r === 'admin' ? 1 : p[r === 'coureur' ? 2 : 3]; return '<p class="' + (on ? 'y' : 'n') + '">' + ico(on ? 'check' : 'x') + p[1] + '</p>'; }).join('') + '</div>' + (r === 'admin' ? '<small class="cnote">Un seul compte, le tien. Double authentification obligatoire.</small>' : '<div class="cpb"><button type="button" class="mini" data-cp="access">Toutes les autorisations</button><button type="button" class="mini" data-ufgo="' + r + '">Voir les comptes</button></div>') + '</div>'; }).join('') + '</div>' +
      '<div class="cc2 cdiff"><div class="cch"><b>Ce que voit chaque profil</b><small>Même site, interface différente</small></div><div class="cdg"><div style="--rc:#FF3D81"><b>Coureur</b><span>Le site du groupe + « Mon espace » : tableau de bord, « J\'y vais », ajout de ses temps (validés par toi), infos perso. Apparaît dans les membres, les classements et les médailles. Badge rose.</span></div><div style="--rc:#FF9A3D"><b>Visiteur</b><span>Suit le groupe : voit les courses, les résultats, les médailles, la carte et les stats, envoie des bravos et des commentaires. Pas de temps, pas de « J\'y vais », n\'apparaît pas dans les membres. Badge orange.</span></div><div style="--rc:#2EE6C8"><b>Administrateur</b><span>Cette console : comptes, profils, codes, courses, résultats, journal, paramètres. Accès après double authentification.</span></div></div></div>';
  };
  CP.access = function () {
    var grp = '';
    return '<div class="cnote2">' + ico('access') + '<div><b>Ces règles sont appliquées par le serveur.</b><span>Même si quelqu\'un modifie l\'adresse de la page ou le code du site, la base de données refuse toute action non autorisée pour son profil (règles RLS de Supabase). Les actions « Administrer » exigent en plus la double authentification. Elles sont inscrites dans la base : pour en changer une, il faut modifier le script SQL.</span></div></div>' +
      '<div class="ctab cmx"><div class="cth"><span>Fonctionnalité</span><span>' + rbadge('coureur') + '</span><span>' + rbadge('visiteur') + '</span><span>' + rbadge('admin') + '</span></div>' + PERM.map(function (p) { var head = p[0] !== grp ? '<div class="cmg">' + p[0] + '</div>' : ''; grp = p[0]; return head + '<div class="cmr"><span>' + p[1] + '</span>' + [2, 3].map(function (c) { return '<span>' + (p[4] ? '<em class="clk" title="Réservé à l\'administrateur">' + ico('lock') + '</em>' : '<em class="clk' + (p[c] ? ' on' : '') + '">' + ico(p[c] ? 'check' : 'x') + '</em>') + '</span>'; }).join('') + '<span><em class="clk on">' + ico('check') + '</em></span></div>'; }).join('') + '</div>' +
      '<p class="xnote">Les lignes « Administrer » sont verrouillées : elles ne peuvent jamais être données à un profil Pro.</p>';
  };
  CP.codes = function () {
    var stc = function (x) { return codeExp(x) ? ['Expiré', 'off'] : ({ libre: ['Libre', 'free'], utilise: ['Utilisé', 'used'], annule: ['Annulé', 'off'] })[x.statut]; };
    var who = function (x) { var p = x.utilise_par && M.people[x.utilise_par]; return x.statut === 'utilise' ? 'Utilisé par ' + esc(p ? A.nameOf(p) : 'un compte supprimé') : esc(x.pour || '—'); };
    return '<div class="cgrid c21"><div class="cc2"><div class="cch"><b>Codes d\'invitation</b><small>' + S.codes.length + ' code' + (S.codes.length > 1 ? 's' : '') + '</small></div>' + (S.codes.length ? '<div class="ctab t5c"><div class="cth"><span>Code</span><span>Pour</span><span>Statut</span><span class="hm">Créé le</span><span></span></div>' + S.codes.map(function (x) { var s = stc(x); return '<div class="ctrw nb"><span><b class="ccode">' + x.code + '</b><small class="cpr2">' + RL[x.role].s + '</small></span><span>' + who(x) + '</span><span><span class="chip ' + s[1] + '">' + s[0] + '</span></span><span class="hm">' + DJ(x.cree_le) + '</span><span>' + (x.statut === 'libre' && !codeExp(x) ? '<button type="button" class="mini" data-ccx="' + x.code + '">Annuler</button>' : '') + '</span></div>'; }).join('') + '</div>' : '<p class="xnote">Aucun code pour l\'instant : génère le premier à droite.</p>') + '</div>' +
      '<div class="cc2 cgen"><div class="cch"><b>Générer un code</b></div><label class="lb" for="cgf">Pour qui ? (facultatif)</label><input class="in" id="cgf" placeholder="Prénom" maxlength="60"><p class="lb">Profil donné à l\'activation</p><div class="cpr two2">' + ['coureur', 'visiteur'].map(function (r, i) { return '<label class="cprc" style="--rc:' + RL[r].c + '"><input type="radio" name="cgr" value="' + r + '"' + (i ? '' : ' checked') + '><span>' + rbadge(r) + '<b>' + RL[r].n + '</b></span></label>'; }).join('') + '</div><p class="err" id="cgerr" role="alert"></p><button class="cta tl" type="button" id="cgb">Générer</button>' + (lastGen && lastGen.from === 'codes' ? genBox() : '') + '<p class="xnote">Un code ne sert qu\'une fois. Il expire au bout de 7 jours.</p></div></div>';
  };
  CP.courses = function () {
    var e = EDIT ? M.byId[EDIT] : null, c = e ? e.c : null;
    var form = (EDIT !== null || DRAFT) ? '<form class="caf" id="cfc" novalidate><p>' + ico('courses') + (e ? '<b>Modifier « ' + esc(e.n) + ' »</b>' : '<b>Nouvelle course</b>') + ' · clique sur la carte pour placer le départ.</p>' +
      '<label class="lb" for="can">Nom de la course</label><input class="in" id="can" maxlength="80" placeholder="ex. Foulées d\'automne" value="' + esc(c ? c.nom : '') + '">' +
      '<div class="two"><div><label class="lb" for="cav">Ville</label><input class="in" id="cav" maxlength="60" placeholder="ex. Lyon" value="' + esc(c ? c.ville : '') + '"></div><div><label class="lb" for="cdt">Date</label><input class="in" id="cdt" type="date" value="' + esc(c ? c.date_course : '') + '"></div></div>' +
      '<div class="two"><div><label class="lb" for="cak">Distance (km)</label><input class="in" id="cak" inputmode="decimal" placeholder="10" value="' + (c ? String(c.distance_km).replace('.', ',') : '') + '"></div><div><label class="lb" for="cad">D+ (m)</label><input class="in" id="cad" inputmode="numeric" placeholder="80" value="' + (c && c.denivele_m != null ? c.denivele_m : '') + '"></div></div>' +
      '<label class="lb" for="cct">Catégorie</label><select class="in" id="cct">' + CATS.map(function (k) { return '<option value="' + k[0] + '"' + ((c ? c.categorie : '10') === k[0] ? ' selected' : '') + '>' + k[1] + '</option>'; }).join('') + '</select>' +
      '<label class="lb" for="cde">Description (facultatif)</label><input class="in" id="cde" maxlength="200" placeholder="ex. Route, 2 boucles, départ au parc" value="' + esc(c ? c.description || '' : '') + '">' +
      '<label class="lb" for="cgs">Chercher le lieu sur la carte</label><div class="cgs"><input class="in" id="cgs" placeholder="ex. Parc de la Tête d\'Or, Lyon" autocomplete="off"><button type="button" class="btn s" id="cgsb">Chercher</button></div>' +
      '<p class="ccoord" id="cac">' + (DRAFT && DRAFT.lat != null ? 'Lieu : ' + DRAFT.lat.toFixed(4) + ', ' + DRAFT.lon.toFixed(4) : 'Lieu : pas encore choisi (clique sur la carte)') + '</p><p class="err" id="cfcerr" role="alert"></p>' +
      '<div class="cfa"><button class="cta tl" type="submit">' + (e ? 'Enregistrer' : 'Publier la course') + '</button><button class="btn s" type="button" id="cfx">Annuler</button>' + (e ? '<button class="mini n" type="button" data-cdelc="' + e.id + '">Supprimer la course</button>' : '') + '</div></form>' : '';
    return '<div class="cgrid c12"><div class="cc2"><div class="cch"><b>Courses</b><button type="button" class="cbtn sm" id="cadd">+ Ajouter une course</button></div>' + form +
      (M.R.length ? M.R.map(function (r) { return '<button type="button" class="ccr' + (EDIT === r.id ? ' on' : '') + '" data-cedit="' + r.id + '"><span class="a" style="--g1:' + A.GR[r.cat][0] + ';--g2:' + A.GR[r.cat][1] + '">' + A.kmTxt(r.km) + '</span><div><b>' + esc(r.n) + '</b><small>' + esc(r.ville) + ' · ' + A.dateTxt(r.d, true) + ' · D+ ' + nf(r.dp) + ' m' + (r.lat == null ? ' · pas sur la carte' : '') + '</small></div><em class="cs2 ' + (r.done ? 'ok' : 'wait') + '">' + (r.done ? 'Terminée' : r.dj ? 'J-' + r.dj : 'Aujourd\'hui') + '</em></button>' + (r.done || r.dj <= 0 ? '<button type="button" class="mini ctim" data-rgo="' + r.id + '">' + ico('clock') + 'Saisir les temps (' + S.res.filter(function (x) { return x.course_id === r.id; }).length + ')</button>' : ''); }).join('') : (form ? '' : '<p class="xnote">Aucune course. Clique sur « + Ajouter une course », ou directement sur la carte.</p>')) + '</div>' +
      '<div class="cc2 cmapw"><div class="cch"><b>Carte des courses</b><small>Zoom, déplacement, clic pour placer une course</small></div><div class="mlm big" id="mla"></div><p class="xnote">Fond de carte OpenFreeMap (gratuit, sans compte) · données © OpenStreetMap.</p></div></div>';
  };
  function courseMap() {
    var el = $('#mla'); if (!el || MLA) return;
    MLA = A.mkMap(el, function (r) { return '<div class="mpop"><small>' + A.dateTxt(r.d, true) + ' · ' + esc(r.ville) + '</small><b>' + esc(r.n) + '</b><span>' + A.kmTxt(r.km) + ' km · D+ ' + nf(r.dp) + ' m</span><button type="button" class="btn" data-cedit="' + r.id + '">Modifier</button></div>'; }, true);
    if (!MLA) return;
    MLA.on('click', function (e) { if (e.originalEvent && e.originalEvent.target && e.originalEvent.target.closest && e.originalEvent.target.closest('.mpin,.maplibregl-popup')) return; setDraft(e.lngLat.lat, e.lngLat.lng); });
    if (DRAFT && DRAFT.lat != null) MLA.on('load', function () { drawDraft(true); });
  }
  function drawDraft(fly) {
    if (!MLA || !DRAFT || DRAFT.lat == null) return;
    if (!MLA._draft) { var d = document.createElement('div'); d.className = 'mpin nw'; d.innerHTML = '<span></span><b>+</b>'; MLA._draft = new maplibregl.Marker({ element: d, anchor: 'bottom', draggable: true }).setLngLat([DRAFT.lon, DRAFT.lat]).addTo(MLA); MLA._draft.on('dragend', function () { var p = MLA._draft.getLngLat(); DRAFT.lat = p.lat; DRAFT.lon = p.lng; showCoord(); }); }
    else MLA._draft.setLngLat([DRAFT.lon, DRAFT.lat]);
    if (fly) MLA.flyTo({ center: [DRAFT.lon, DRAFT.lat], zoom: Math.max(MLA.getZoom(), 12), speed: 1.4 });
  }
  function showCoord() { var c = $('#cac'); if (c) c.textContent = 'Lieu : ' + DRAFT.lat.toFixed(4) + ', ' + DRAFT.lon.toFixed(4) + ' (tu peux déplacer l\'épingle blanche)'; }
  function setDraft(lat, lon, fly) {
    var had = !!$('#cfc'); DRAFT = DRAFT || {}; DRAFT.lat = lat; DRAFT.lon = lon;
    if (!had) { var keep = MLA; MLA = null; var host = $('#cpg'); var y = host.scrollTop; host.querySelector('.cgrid .cc2').outerHTML = new DOMParser().parseFromString('<div>' + CP.courses() + '</div>', 'text/html').querySelector('.cgrid .cc2').outerHTML; MLA = keep; host.scrollTop = y; }
    showCoord(); drawDraft(fly);
  }
  CP.results = function () {
    var done = M.R.filter(function (r) { return r.done || r.dj <= 0; }), pr = pendRes();
    if (RCID === null || !M.byId[RCID]) RCID = pr.length ? pr[0].course_id : (done[0] ? done[0].id : null);
    var r = RCID !== null ? M.byId[RCID] : null;
    var rows = r ? S.res.filter(function (x) { return x.course_id === r.id; }).map(function (x) { return { x: x, t: A.sec(x.temps) }; }).sort(function (a, b) { return (b.x.valide - a.x.valide) || a.t - b.t; }) : [];
    var done1 = {}; if (r) S.res.forEach(function (x) { if (x.course_id === r.id && x.coureur_id) done1[x.coureur_id] = 1; });
    var mem = S.profils.filter(function (p) { return p.role === 'coureur' && p.statut === 'actif' && !done1[p.id]; }).sort(function (a, b) { return A.nameOf(a).localeCompare(A.nameOf(b), 'fr'); });
    var sel = mem.some(function (p) { return p.id === NEXTM; }) ? NEXTM : (mem[0] ? mem[0].id : '');
    var srcL = { membre: 'Envoyé par le membre', encadrant: 'Saisi par un encadrant', 'import': 'Importé' };
    return (pr.length ? '<div class="cc2"><div class="cch"><b>À valider</b><small>' + pr.length + ' temps envoyés par des membres</small></div>' + pr.map(function (x) { var p = x.coureur_id && M.people[x.coureur_id]; return '<div class="ctr">' + ico('clock') + '<div><b>' + esc(p ? A.nameOf(p) : x.nom_coureur) + ' · ' + fT(A.sec(x.temps)) + '</b><small>' + esc(courseName(x.course_id)) + ' · envoyé ' + DT(x.cree_le).toLowerCase() + '</small></div><button type="button" class="mini y" data-rval="' + x.id + '">Valider</button><button type="button" class="mini n" data-rdel="' + x.id + '">Refuser</button></div>'; }).join('') + '</div>' : '') +
      (done.length ? '<div class="cgrid c21"><div class="cc2"><div class="cch"><b>Résultats de la course</b><select class="in csel" id="crc" aria-label="Choisir la course">' + done.map(function (c) { return '<option value="' + c.id + '"' + (c.id === RCID ? ' selected' : '') + '>' + esc(c.n) + ' · ' + A.dateTxt(c.d, true) + '</option>'; }).join('') + '</select></div>' +
        (rows.length ? '<div class="ctab t6r"><div class="cth"><span>#</span><span>Coureur</span><span>Temps</span><span class="hm">Allure</span><span>Statut</span><span></span></div>' + rows.map(function (o, k) { var x = o.x, p = x.coureur_id && M.people[x.coureur_id]; return '<div class="ctrw nb' + (x.valide ? '' : ' pend') + '"><span>' + (x.valide && k < 3 ? medal(k + 1, 20) : x.valide ? (k + 1) : '–') + '</span><span><b>' + esc(p ? A.nameOf(p) : x.nom_coureur) + '</b><small>' + (p ? 'Compte : ' + esc(p.identifiant) : 'Sans compte') + ' · ' + srcL[x.source] + '</small></span><span class="rtm" data-rtm="' + x.id + '"><b>' + fT(o.t) + '</b></span><span class="hm">' + (r.km ? A.fP(o.t / r.km) + ' /km' : '') + '</span><span><em class="cs2 ' + (x.valide ? 'ok' : 'wait') + '">' + (x.valide ? 'Validé' : 'À valider') + '</em></span><span class="cra">' + (x.valide ? '' : '<button type="button" class="mini y" data-rval="' + x.id + '">Valider</button>') + '<button type="button" class="mini" data-redit="' + x.id + '">Modifier</button><button type="button" class="mini n" data-rdel="' + x.id + '">Supprimer</button></span></div>'; }).join('') + '</div>' : '<p class="xnote">Aucun résultat pour cette course : ajoute-les à droite.</p>') + '</div>' +
        '<div class="cc2"><form id="cr1" novalidate><div class="cch"><b>Saisir les temps</b><small>' + (mem.length ? mem.length + ' membre' + (mem.length > 1 ? 's' : '') + ' sans temps' : 'Tous les membres ont un temps') + '</small></div><label class="lb" for="crm">Coureur</label><select class="in" id="crm">' + mem.map(function (p) { return '<option value="' + p.id + '"' + (p.id === sel ? ' selected' : '') + '>' + esc(A.nameOf(p)) + ' (' + esc(p.identifiant) + ')</option>'; }).join('') + '<option value=""' + (sel ? '' : ' selected') + '>— Quelqu\'un sans compte (nom libre) —</option></select><label class="lb" for="crn">Nom (si pas de compte)</label><input class="in" id="crn" maxlength="40" placeholder="ex. Léa R."' + (sel ? ' disabled' : '') + '><label class="lb" for="crt">Temps</label><input class="in" id="crt" autocomplete="off" inputmode="numeric" placeholder="ex. 44:10 ou 1:38:05"><p class="err" id="cr1e" role="alert"></p><button class="cta tl" type="submit">Ajouter et passer au suivant</button><p class="xnote">Astuce : tape le temps puis Entrée, le membre suivant est choisi tout seul.</p></form>' +
        '<form id="crb" novalidate><p class="lb" style="margin-top:22px">Coller plusieurs résultats</p><textarea class="in cta2" id="crx" rows="6" placeholder="Une ligne par coureur :&#10;Inès B. ; 44:10&#10;Léa R. ; 47:32"></textarea><p class="xnote">Le nom puis le temps, séparés par « ; ». Si le nom correspond à un membre, son compte est relié automatiquement.</p><p class="err" id="crbe" role="alert"></p><button class="cta tl" type="submit">Importer ces résultats</button></form></div></div>' : '<div class="cc2"><p class="xnote">Aucune course passée. Les résultats se saisissent une fois la course ajoutée (Courses et carte) et sa date atteinte.</p><button type="button" class="cbtn sm" data-cp="courses">Aller aux courses</button></div>');
  };
  CP.notif = function () {
    var L = notifs(), lu = lsGet('notif_lu', ''), pref = lsGet('notif_pref', {}), ic = { sec: 'access', req: 'create', res: 'log', race: 'flag', code: 'codes', join: 'users' };
    return '<div class="cc2"><div class="cch"><b>Notifications</b><button type="button" class="mini" id="cnr">Tout marquer comme lu</button></div>' + (L.length ? L.map(function (n) { return '<button type="button" class="cnf' + (n.w > lu ? ' un' : '') + ' ' + n.k + '" data-ngo="' + esc(n.go) + '">' + ico(ic[n.k] || 'notif') + '<div><b>' + esc(n.t) + '</b><small>' + esc(n.s) + '</small></div><em>' + DT(n.w) + '</em></button>'; }).join('') : '<p class="xnote">Aucune notification ✓</p>') + '</div>' +
      '<div class="cc2"><div class="cch"><b>Afficher les alertes</b><small>Sur cet appareil</small></div>' + [['join', 'Nouveau membre inscrit avec son code'], ['req', 'Nouvelle demande d\'inscription'], ['sec', 'Tentative refusée (admin, code invalide…)'], ['res', 'Temps envoyés à valider'], ['race', 'Course dans les 7 prochains jours'], ['code', 'Code d\'invitation qui expire bientôt']].map(function (x) { return '<label class="tg2"><span>' + x[1] + '</span><input type="checkbox" data-npref="' + x[0] + '"' + (pref[x[0]] !== 0 ? ' checked' : '') + '><i></i></label>'; }).join('') + '</div>';
  };
  CP.log = function () {
    var rr = { ok: ['Réussi', 'ok'], non: ['Refusé', 'blk'], attente: ['En attente', 'wait'] };
    return '<div class="cgrid c21"><div class="cc2"><div class="cch"><b>Journal des connexions et actions</b><small>' + (S.journal.length >= 300 ? '300 dernières entrées' : S.journal.length + ' entrée' + (S.journal.length > 1 ? 's' : '')) + '</small></div>' + (S.journal.length ? '<div class="ctab t5l"><div class="cth"><span>Quand</span><span>Qui</span><span>Action</span><span class="hm">Appareil</span><span>Résultat</span></div>' + S.journal.map(function (l) { return '<div class="ctrw nb' + (l.resultat === 'non' ? ' bad' : '') + '"><span class="ct2">' + DT(l.quand) + '</span><span><b>' + esc(l.identifiant || '?') + '</b></span><span>' + esc(l.action) + '</span><span class="hm">' + esc(l.appareil || '—') + '</span><span><em class="cs2 ' + rr[l.resultat][1] + '">' + rr[l.resultat][0] + '</em></span></div>'; }).join('') + '</div>' : '<p class="xnote">Le journal est vide pour l\'instant.</p>') + '</div>' +
      '<div class="cc2"><div class="cch"><b>Sécurité administrateur</b></div><div class="csec"><p class="ok">' + ico('check') + 'Double authentification obligatoire</p><p class="ok">' + ico('check') + 'Rôle admin donné uniquement depuis Supabase</p><p class="ok">' + ico('check') + 'Tentatives d\'accès refusées enregistrées ici</p></div><p class="lb">Appareils d\'authentification</p><div class="cdev">' + S.factors.map(function (f, i) { return '<p>' + ico('lock') + '<span><b>' + esc(f.friendly_name || 'Appareil ' + (i + 1)) + '</b><small>Ajouté le ' + DJ(f.created_at) + (i === 0 ? ' · principal' : '') + '</small></span>' + (S.factors.length > 1 ? '<button type="button" class="mini n" data-mfadel="' + f.id + '">Retirer</button>' : '') + '</p>'; }).join('') + '</div><button type="button" class="mini" data-mfaadd>+ Ajouter un appareil de secours</button>' +
      '<p class="lb">Cette session</p><div class="cdev"><p>' + ico('site') + '<span><b>' + esc(A.device()) + '</b><small>Connecté maintenant</small></span></p></div><p class="xnote">Pour couper l\'accès d\'un membre sur tous ses appareils : bloque son compte (Utilisateurs).</p></div></div>';
  };
  CP.settings = function () {
    var P = S.params, sw = function (l, on, attr, lock) { return '<label class="tg2' + (lock ? ' lockd' : '') + '"><span>' + l + (lock ? ' <em>' + ico('lock') + lock + '</em>' : '') + '</span><input type="checkbox"' + (on ? ' checked' : '') + (lock ? ' disabled' : '') + (attr ? ' ' + attr : '') + '><i></i></label>'; };
    return '<div class="cgrid c2"><div class="cc2"><div class="cch"><b>Identité du site</b></div><label class="lb" for="csn">Nom du groupe</label><input class="in" id="csn" maxlength="60" value="' + esc(P.nom_groupe || '') + '"><div class="ir"><small>Adresse du site</small><b>' + esc(siteURL()) + '</b></div><button type="button" class="mini" data-copy="' + esc(siteURL()) + '">Copier l\'adresse</button><div class="ir"><small>Langue</small><b>Français</b></div></div>' +
      '<div class="cc2"><div class="cch"><b>Inscriptions</b></div>' + sw('Code d\'invitation obligatoire', P.inscription_sans_code === false, 'id="cs1"') + sw('Validation manuelle par l\'administrateur', P.validation_manuelle !== false, 'id="cs2"') + sw('Les coureurs peuvent inviter des membres', false, '', 'administrateur seulement') + '<p class="xnote">Sans code obligatoire, une personne peut demander un compte : elle reste « en attente » jusqu\'à ta validation.</p></div>' +
      '<div class="cc2"><div class="cch"><b>Sécurité</b></div>' + sw('Double authentification pour l\'administrateur', true, '', 'obligatoire') + sw('Mot de passe : 8 caractères minimum, lettres et chiffres', true, '', 'réglé dans Supabase') + '<p class="xnote">« Rester connecté » (case à la connexion) garde la session sur l\'appareil. Sinon, elle se ferme avec le navigateur.</p></div>' +
      '<div class="cc2"><div class="cch"><b>Carte</b></div><div class="ir col"><small>Fond de carte</small><b>OpenFreeMap (style Liberty)</b><span class="lk2">' + ico('check') + 'Gratuit, sans clé ni compte · données © OpenStreetMap</span></div><div class="ir col"><small>Globe 3D</small><b>Points du monde intégrés au site</b><span class="lk2">' + ico('check') + 'Aucun service extérieur</span></div></div>' +
      '<div class="cc2"><div class="cch"><b>Données personnelles</b></div>' + sw('Consentement demandé à l\'inscription', true, '', 'toujours') + sw('Les membres peuvent télécharger leurs données', true, '', 'Mon espace') + sw('Suppression d\'un compte à la demande du membre', true, '', 'par toi, en un clic') + '</div></div><div class="csave"><p class="err" id="cserr" role="alert"></p><button class="cta tl" type="button" id="csv">Enregistrer les paramètres</button></div>';
  };

  /* ---------- Panneau de détail d'un membre ---------- */
  function openDrawer(id) {
    var u = users().filter(function (x) { return x.id === id; })[0]; if (!u) { closeDrawer(); return; }
    DRW = id;
    var free = {}; S.res.forEach(function (r) { if (!r.coureur_id) free[r.nom_coureur] = (free[r.nom_coureur] || 0) + 1; }); var fk = Object.keys(free).sort(function (a, b) { return a.localeCompare(b, 'fr'); });
    var guess = fk.filter(function (n) { return A.deacc(n).toLowerCase() === A.deacc(u.n).toLowerCase(); })[0];
    $('#cdr').innerHTML = '<div class="cdrh"><button type="button" class="cx2" id="cdx" aria-label="Fermer">' + ico('x') + '</button><span class="cdav" style="--c:' + u.col + '">' + u.ini + '</span><h3>' + esc(u.n) + '</h3><p>' + rbadge(u.role) + ' ' + RL[u.role].n + ' · ' + ST[u.st][0] + '</p></div>' +
      '<div class="cdrb">' + (u.st === 'actif' ? '<button type="button" class="cta tl cview" data-viewas="' + u.id + '">' + ico('site') + 'Voir le site comme ' + esc(u.p.prenom || u.p.identifiant) + '</button><p class="xnote" style="margin-top:4px">Sa page d\'accueil, son « Mon espace », ses temps (même ceux en attente) : exactement sa vue, en lecture seule.</p>' : '<p class="xnote">' + (u.st === 'attente' ? 'En attente : il ne voit que l\'écran « Ton compte attend la validation ».' : 'Bloqué : il ne peut plus se connecter.') + '</p>') + '<p class="lb">Informations</p>' + [['Identifiant', u.p.identifiant], ['Prénom et nom', ((u.p.prenom || '') + ' ' + (u.p.nom || '')).trim() || '—'], ['Membre depuis', DJ(u.p.cree_le)], ['Dernière connexion', DT(u.last)], ['Appareil', u.dev || '—'], ['Consentement données', 'Donné à l\'inscription ✓']].map(function (x) { return '<div class="ir"><small>' + x[0] + '</small><b>' + esc(x[1]) + '</b></div>'; }).join('') +
      '<label class="tg2"><span>Compte de test <em>caché des classements</em></span><input type="checkbox" data-ctest="' + u.id + '"' + (u.test ? ' checked' : '') + '><i></i></label>' +
      '<p class="lb">Ses courses</p><div class="cpn"><div><b>' + u.c + '</b><small>course' + (u.c > 1 ? 's' : '') + '</small></div><div><b>' + nf(u.km) + '</b><small>km</small></div><div><b>' + nf(u.dp) + '</b><small>m de D+</small></div></div>' +
      (u.role === 'coureur' ? memberResults(u) : '<p class="lb">Ses résultats</p><p class="xnote" style="margin-top:0">Profil Visiteur : il ne court pas avec le groupe, donc pas de temps. Passe-le en Coureur (ci-dessous) pour saisir ses résultats.</p>') +
      '<p class="lb">Profil</p><div class="cpr two2">' + ['coureur', 'visiteur'].map(function (r) { return '<label class="cprc" style="--rc:' + RL[r].c + '"><input type="radio" name="cdr" value="' + r + '"' + (u.role === r ? ' checked' : '') + ' data-setrole="' + u.id + '"><span>' + rbadge(r) + '<b>' + RL[r].n + '</b></span></label>'; }).join('') + '</div>' +
      '<p class="lb">Accès</p><div class="cdra">' + (u.st === 'attente' ? '<button type="button" class="mini y" data-cval="' + u.id + '">Accepter le compte</button><button type="button" class="mini n" data-cdel="' + u.id + '">Refuser et supprimer</button>' : '<button type="button" class="mini" data-rpw="' + u.id + '">Remettre le mot de passe à zéro</button><button type="button" class="mini" data-cblk="' + u.id + '">' + (u.st === 'bloque' ? 'Débloquer' : 'Bloquer') + '</button><button type="button" class="mini n" data-cdel="' + u.id + '">Supprimer le compte</button>') + '</div><div id="rpwo"></div>' +
      (fk.length ? '<p class="lb">Rattacher d\'anciens résultats</p><p class="xnote" style="margin-top:0">Résultats saisis ou importés sans compte : relie-les à ce membre pour qu\'ils comptent dans son profil.</p><div class="crat"><select class="in" id="cratn" aria-label="Nom dans les résultats">' + fk.map(function (n) { return '<option value="' + esc(n) + '"' + (n === guess ? ' selected' : '') + '>' + esc(n) + ' (' + free[n] + ')</option>'; }).join('') + '</select><button type="button" class="mini y" data-cratt="' + u.id + '">Rattacher</button></div>' : '') + '</div>';
    $('#cdr').hidden = false;
  }
  function memberResults(u) {
    var mine = S.res.filter(function (r) { return r.coureur_id === u.id; }).map(function (r) { return { r: r, c: M.byId[r.course_id] }; }).filter(function (o) { return o.c; }).sort(function (a, b) { return a.c.d < b.c.d ? 1 : -1; });
    var has = {}; mine.forEach(function (o) { has[o.c.id] = 1; });
    var opts = M.R.filter(function (c) { return (c.done || c.dj <= 0) && !has[c.id]; });
    var list = mine.length ? '<div class="cmr2">' + mine.map(function (o) { var t = A.sec(o.r.temps), k = -1; o.c.res.forEach(function (x, q) { if (x.id === o.r.id) k = q; }); return '<div class="cmrr"><span class="pos">' + (k >= 0 && k < 3 ? medal(k + 1, 20) : k >= 0 ? '<b>' + (k + 1) + 'e</b>' : '<b>–</b>') + '</span><div><b>' + esc(o.c.n) + '</b><small>' + A.dateTxt(o.c.d, true) + ' · ' + A.kmTxt(o.c.km) + ' km' + (o.r.valide ? '' : ' · <em class="cs2 wait">à valider</em>') + '</small></div><span class="rtm" data-rtm="' + o.r.id + '"><b>' + fT(t) + '</b></span><span class="cra">' + (o.r.valide ? '' : '<button type="button" class="mini y" data-rval="' + o.r.id + '">Valider</button>') + '<button type="button" class="mini" data-redit="' + o.r.id + '" aria-label="Modifier le temps">Modifier</button><button type="button" class="mini n" data-rdel="' + o.r.id + '" aria-label="Supprimer ce résultat">✕</button></span></div>'; }).join('') + '</div>' : '<p class="xnote" style="margin-top:0">Aucun résultat pour l\'instant.</p>';
    var form = opts.length ? '<form class="cadt" data-madd="' + u.id + '" novalidate><p class="lb">Ajouter un temps</p><select class="in" id="cmc" aria-label="Course">' + opts.map(function (c) { return '<option value="' + c.id + '">' + esc(c.n) + ' · ' + A.dateTxt(c.d, true) + ' · ' + A.kmTxt(c.km) + ' km</option>'; }).join('') + '</select><div class="cadr"><input class="in" id="cmt" autocomplete="off" inputmode="numeric" placeholder="Temps : 44:10 ou 1:38:05" aria-label="Temps"><button class="mini y" type="submit">Ajouter</button></div><p class="err" id="cme" role="alert"></p></form>' : (M.R.length ? '<p class="xnote">Il a déjà un temps pour toutes les courses passées.</p>' : '<p class="xnote">Ajoute d\'abord les courses (Courses et carte) pour pouvoir saisir ses temps.</p>');
    return '<p class="lb">Ses résultats</p>' + list + form;
  }
  function closeDrawer() { $('#cdr').hidden = true; DRW = null; delAsk = null; }
  async function mfaAdd() {
    DRW = 'mfa'; var used = S.factors.map(function (f) { return f.friendly_name; }), nm = 'Appareil de secours', k = 2; while (used.indexOf(nm) >= 0) nm = 'Appareil de secours ' + (k++);
    var lf = await sb.auth.mfa.listFactors(), all = (lf.data && lf.data.all) || []; for (var i = 0; i < all.length; i++) if (all[i].status !== 'verified') await sb.auth.mfa.unenroll({ factorId: all[i].id });
    var en = await sb.auth.mfa.enroll({ factorType: 'totp', friendlyName: nm, issuer: S.params.nom_groupe || CFG.nomGroupe });
    if (en.error) { toast(A.errTxt(en.error)); DRW = null; return; }
    $('#cdr').innerHTML = '<div class="cdrh"><button type="button" class="cx2" id="cdx" aria-label="Fermer">' + ico('x') + '</button><span class="cdav" style="--c:#2EE6C8">' + ico('lock') + '</span><h3>Appareil de secours</h3><p>Si tu perds ton téléphone, cet appareil te permet quand même d\'entrer.</p></div><form class="cdrb" id="cmfa2" data-fid="' + en.data.id + '" novalidate><p class="xnote">Sur ton autre appareil (iPad, ancien téléphone…), ouvre une application d\'authentification et scanne ce QR code.</p><div class="qr"><img alt="QR code de double authentification" src="' + en.data.totp.qr_code + '"></div><p class="hint">Ou saisis cette clé : <code class="sec">' + esc(en.data.totp.secret) + '</code></p><label class="lb" for="cotp">Code à 6 chiffres affiché sur cet appareil</label><input class="in code otp" id="cotp" inputmode="numeric" maxlength="6" autocomplete="one-time-code" placeholder="000000"><p class="err" id="cmfae" role="alert"></p><button class="cta tl" type="submit">Activer cet appareil</button></form>';
    $('#cdr').hidden = false;
  }

  /* ---------- Actions ---------- */
  async function act(fn) { await fn(); await A.refresh(); }
  function copy(txt) { var ok = function () { toast('Copié'); }, ko = function () { toast('Copie impossible : sélectionne le texte à la main'); }; try { navigator.clipboard.writeText(txt).then(ok, ko); } catch (er) { ko(); } }
  $('#con').addEventListener('click', async function (e) {
    var t = e.target, x;
    if ((x = t.closest('[data-copy]'))) { copy(x.dataset.copy); return; }
    if ((x = t.closest('[data-cp]'))) { closeDrawer(); cgo(x.dataset.cp); return; }
    if ((x = t.closest('[data-ngo]'))) { var g = x.dataset.ngo; if (g.indexOf('u:') === 0) { cgo('users'); openDrawer(g.slice(2)); } else cgo(g); return; }
    if ((x = t.closest('[data-ufgo]'))) { UF = x.dataset.ufgo; cgo('users'); return; }
    if ((x = t.closest('[data-uf]'))) { UF = x.dataset.uf; cgo('users', true); return; }
    if ((x = t.closest('[data-viewas]'))) { A.viewAs(x.dataset.viewas); return; }
    if ((x = t.closest('[data-u]'))) { delAsk = null; openDrawer(x.dataset.u); return; }
    if (t.closest('#cdx')) { closeDrawer(); return; }
    if (t.closest('#cburg')) { $('#con').classList.toggle('nav'); return; }
    if (t.closest('#cscrim')) { $('#con').classList.remove('nav'); return; }
    if (t.closest('#cbell')) { cgo('notif'); return; }
    if (t.closest('#capx')) { try { sessionStorage.setItem('apercu_vue', 'admin'); } catch (er) {} location.href = location.pathname + '?apercu'; return; }
    if (t.closest('#csite')) { closeConsole(); A.show('home'); toast('Tu vois le site comme un membre. Bouton Admin pour revenir.'); return; }
    if (t.closest('#cout')) { closeConsole(); A.signOut('Déconnecté de l\'administration'); return; }
    if (t.closest('[data-mfaadd]')) { await mfaAdd(); return; }
    if ((x = t.closest('[data-mfadel]'))) { if (x.dataset.sure !== '1') { x.dataset.sure = '1'; x.textContent = 'Confirmer'; x.classList.add('cf'); return; } var un = await sb.auth.mfa.unenroll({ factorId: x.dataset.mfadel }); if (un.error) { toast(A.errTxt(un.error)); return; } toast('Appareil retiré'); await loadFactors(); cgo(CUR, true); return; }
    if ((x = t.closest('[data-cval]'))) { var id1 = x.dataset.cval; busyOn(x); await act(function () { return call(sb.rpc('admin_valider', { p_profil: id1 }), 'Compte accepté : il a accès au site'); }); return; }
    if ((x = t.closest('[data-cblk]'))) { var u2 = M.people[x.dataset.cblk]; busyOn(x); await act(function () { return call(sb.rpc('admin_bloquer', { p_profil: u2.id, p_bloquer: u2.statut !== 'bloque' }), u2.statut !== 'bloque' ? 'Compte bloqué' : 'Compte débloqué'); }); return; }
    if ((x = t.closest('[data-cdel]'))) { var id3 = x.dataset.cdel; if (delAsk !== id3) { delAsk = id3; x.textContent = 'Confirmer la suppression'; x.classList.add('cf'); return; } busyOn(x); var ok3 = await call(sb.rpc('admin_supprimer', { p_profil: id3 }), 'Compte supprimé'); if (ok3) closeDrawer(); await A.refresh(); return; }
    if ((x = t.closest('[data-rpw]'))) { busyOn(x); var rp = await call(sb.rpc('admin_reinitialiser_mdp', { p_profil: x.dataset.rpw })); busyOff(x); if (!rp) return; var tmp = rp.data, who = M.people[x.dataset.rpw]; $('#rpwo').innerHTML = '<p class="lb">Mot de passe temporaire</p><div class="newc"><span class="cd" style="font-size:20px">' + esc(tmp) + '</span><button class="btn" type="button" data-copy="' + esc(tmp) + '">Copier</button></div><p class="xnote">À donner à ' + esc(A.nameOf(who)) + ' en main propre ou par message, avec son identifiant <b>' + esc(who.identifiant) + '</b>. Il devra choisir un nouveau mot de passe à sa prochaine connexion. Il ne sera plus affiché ensuite.</p>'; return; }
    if ((x = t.closest('[data-cratt]'))) { var nm = V('cratn'), pid = x.dataset.cratt; busyOn(x); await act(async function () { var r = await call(sb.rpc('admin_rattacher_resultats', { p_profil: pid, p_nom_coureur: nm })); if (r) toast(r.data + ' résultat' + (r.data > 1 ? 's' : '') + ' rattaché' + (r.data > 1 ? 's' : '')); }); return; }
    if ((x = t.closest('[data-ccx]'))) { busyOn(x); await act(function () { return call(sb.from('codes_invitation').update({ statut: 'annule' }).eq('code', x.dataset.ccx), 'Code annulé'); }); return; }
    if ((x = t.closest('#cgb'))) { busyOn(x); var role = ($('input[name="cgr"]:checked') || {}).value || 'coureur', pour = V('cgf'); $('#cgerr').textContent = ''; var g2 = await call(sb.rpc('admin_creer_code', { p_pour: pour, p_role: role }), null, 'cgerr'); busyOff(x); if (!g2) return; lastGen = { c: g2.data, pour: pour, from: 'codes' }; toast('Code ' + g2.data + ' créé'); await A.refresh(); return; }
    if (t.closest('#cnr')) { var L = notifs(); lsSet('notif_lu', L.length ? L[0].w : new Date().toISOString()); cgo('notif', true); return; }
    if (t.closest('#csv')) { await saveSettings(t.closest('#csv')); return; }
    if (t.closest('#cadd')) { EDIT = null; DRAFT = { lat: null, lon: null }; cgo('courses'); var f = $('#can'); if (f) f.focus(); return; }
    if (t.closest('#cfx')) { EDIT = null; DRAFT = null; cgo('courses', true); return; }
    if ((x = t.closest('[data-cedit]'))) { var r5 = M.byId[+x.dataset.cedit]; EDIT = r5.id; DRAFT = { lat: r5.lat, lon: r5.lon }; cgo('courses'); if (MLA && r5.lat != null) MLA.once('load', function () { drawDraft(true); }); return; }
    if ((x = t.closest('[data-cdelc]'))) { if (x.dataset.sure !== '1') { x.dataset.sure = '1'; x.textContent = 'Confirmer : supprimer la course et ses résultats'; x.classList.add('cf'); return; } busyOn(x); var dc = await call(sb.from('courses').delete().eq('id', +x.dataset.cdelc), 'Course supprimée'); if (dc) { EDIT = null; DRAFT = null; } await A.refresh(); return; }
    if (t.closest('#cgsb')) { await geoSearch(); return; }
    if ((x = t.closest('[data-rgo]'))) { RCID = +x.dataset.rgo; NEXTM = null; cgo('results'); var ti = $('#crt'); if (ti) ti.focus(); return; }
    if ((x = t.closest('[data-rval]'))) { busyOn(x); await act(function () { return call(sb.from('resultats').update({ valide: true, saisi_par: S.user.id }).eq('id', +x.dataset.rval), 'Temps validé'); }); return; }
    if ((x = t.closest('[data-rdel]'))) { if (x.dataset.sure !== '1') { x.dataset.sure = '1'; x.textContent = 'Confirmer'; x.classList.add('cf'); return; } busyOn(x); await act(function () { return call(sb.from('resultats').delete().eq('id', +x.dataset.rdel), 'Résultat supprimé'); }); return; }
    if ((x = t.closest('[data-redit]'))) { var cell = $('[data-rtm="' + x.dataset.redit + '"]'); if (!cell || cell.querySelector('input')) return; var cur = cell.textContent; cell.innerHTML = '<form class="rtf" data-rtf="' + x.dataset.redit + '"><input class="in" value="' + esc(cur) + '" aria-label="Nouveau temps"><button class="mini y" type="submit">OK</button></form>'; var inp = cell.querySelector('input'); inp.focus(); inp.select(); return; }
  });
  function busyOn(b) { if (b) { b.disabled = true; b.classList.add('busy'); } }
  function busyOff(b) { if (b) { b.disabled = false; b.classList.remove('busy'); } }
  $('#con').addEventListener('change', async function (e) {
    var t = e.target;
    if (t.dataset.setrole) { var p = M.people[t.dataset.setrole]; await act(function () { return call(sb.rpc('admin_changer_profil', { p_profil: p.id, p_role: t.value }), A.nameOf(p) + ' passe en ' + RL[t.value].n); }); return; }
    if (t.dataset.ctest) { await act(function () { return call(sb.from('profils').update({ compte_test: t.checked }).eq('id', t.dataset.ctest), t.checked ? 'Compte de test : caché des classements' : 'Compte normal'); }); return; }
    if (t.dataset.param) { var v = t.checked; await act(function () { return call(sb.from('parametres').update({ valeur: v }).eq('cle', t.dataset.param), v ? 'Validation manuelle activée' : 'Validation automatique activée'); }); return; }
    if (t.dataset.npref) { var pr = lsGet('notif_pref', {}); pr[t.dataset.npref] = t.checked ? 1 : 0; lsSet('notif_pref', pr); cgo('notif', true); return; }
    if (t.id === 'crc') { RCID = +t.value; NEXTM = null; cgo('results', true); return; }
    if (t.id === 'crm') { var n = $('#crn'); if (n) { n.disabled = !!t.value; if (t.value) n.value = ''; } return; }
  });
  $('#con').addEventListener('input', function (e) { if (e.target.id === 'cotp') e.target.value = e.target.value.replace(/\D/g, '').slice(0, 6); });
  $('#con').addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.id === 'cgs') { e.preventDefault(); geoSearch(); } });
  async function geoSearch() {
    var q = V('cgs'); if (!q) return; var b = $('#cgsb'); busyOn(b);
    try {
      var r = await fetch('https://nominatim.openstreetmap.org/search?format=json&limit=1&accept-language=fr&q=' + encodeURIComponent(q)), j = await r.json();
      if (!j.length) { toast('Lieu introuvable : essaie avec la ville'); return; }
      var lat = +j[0].lat, lon = +j[0].lon; setDraft(lat, lon, true);
      if (!V('cav')) { var nm = (j[0].display_name || '').split(',').map(function (s) { return s.trim(); }); var city = j[0].address ? (j[0].address.city || j[0].address.town || j[0].address.village) : null; if ($('#cav')) $('#cav').value = city || (nm.length > 2 ? nm[nm.length - 4] || nm[0] : nm[0]) || ''; }
    } catch (er) { toast('Recherche impossible pour le moment : clique directement sur la carte'); } finally { busyOff(b); }
  }
  async function saveSettings(btn) {
    var nm = V('csn'); if (!nm) { $('#cserr').textContent = 'Le nom du groupe ne peut pas être vide.'; return; }
    busyOn(btn);
    var ups = [['nom_groupe', nm], ['inscription_sans_code', !$('#cs1').checked], ['validation_manuelle', $('#cs2').checked]], bad = null;
    for (var i = 0; i < ups.length; i++) { var r = await sb.from('parametres').update({ valeur: ups[i][1] }).eq('cle', ups[i][0]); if (r.error) { bad = r.error; break; } }
    busyOff(btn);
    if (bad) { $('#cserr').textContent = A.errTxt(bad); return; }
    toast('Paramètres enregistrés'); await A.refresh();
  }
  $('#con').addEventListener('submit', async function (e) {
    e.preventDefault(); var f = e.target, btn = f.querySelector('[type=submit]');
    if (f.id === 'cform') {
      var fp = V('cfp'), fn = V('cfn'), rr = ($('input[name="cfr"]:checked') || {}).value || 'coureur';
      if (!fp) { $('#cferr').textContent = 'Indique au moins le prénom de la personne.'; return; }
      $('#cferr').textContent = ''; busyOn(btn); var pour = (fp + ' ' + fn).trim(), g = await call(sb.rpc('admin_creer_code', { p_pour: pour, p_role: rr }), null, 'cferr'); busyOff(btn); if (!g) return;
      lastGen = { c: g.data, pour: pour, from: 'create' }; toast('Code créé pour ' + fp + ' : envoie-lui le message'); await A.refresh(); return;
    }
    if (f.id === 'cfc') {
      var nom = V('can'), ville = V('cav'), dt = V('cdt'), km = parseFloat(V('cak').replace(',', '.')), dp = V('cad') === '' ? 0 : parseInt(V('cad'), 10), err = $('#cfcerr');
      if (!nom) { err.textContent = 'Donne un nom à la course.'; return; }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dt)) { err.textContent = 'Choisis la date de la course.'; return; }
      if (!(km > 0 && km < 1000)) { err.textContent = 'Indique la distance en km (ex. 10 ou 21,1).'; return; }
      if (isNaN(dp) || dp < 0) { err.textContent = 'Le D+ est un nombre de mètres (ex. 80).'; return; }
      var row = { nom: nom, ville: ville, date_course: dt, distance_km: km, denivele_m: dp, categorie: V('cct'), description: V('cde'), lat: DRAFT && DRAFT.lat != null ? DRAFT.lat : null, lon: DRAFT && DRAFT.lon != null ? DRAFT.lon : null };
      busyOn(btn);
      var isNew = EDIT === null, r = !isNew ? await call(sb.from('courses').update(row).eq('id', EDIT), 'Course enregistrée') : await call(sb.from('courses').insert(Object.assign({ cree_par: S.user.id }, row)).select('id'), 'Course publiée : tout le groupe la voit déjà');
      busyOff(btn); if (!r) return; EDIT = null; DRAFT = null;
      var today = new Date(), iso = today.getFullYear() + '-' + ('0' + (today.getMonth() + 1)).slice(-2) + '-' + ('0' + today.getDate()).slice(-2);
      if (isNew && dt <= iso && r.data && r.data[0]) { RCID = r.data[0].id; NEXTM = null; CUR = 'results'; await A.refresh(); var ti = $('#crt'); if (ti) ti.focus(); toast('Course publiée : saisis maintenant les temps'); return; }
      await A.refresh(); return;
    }
    if (f.id === 'cr1') {
      var pid = V('crm') || null, p = pid && M.people[pid], nm2 = p ? A.nameOf(p) : V('crn'), s = A.parseTime(V('crt')), e1 = $('#cr1e');
      if (!nm2) { e1.textContent = 'Choisis un coureur ou écris son nom.'; return; }
      if (!s) { e1.textContent = 'Écris le temps comme 44:10 ou 1:38:05.'; return; }
      busyOn(btn); var a = await sb.from('resultats').insert({ course_id: RCID, coureur_id: pid, nom_coureur: nm2, temps: A.ivOf(s), valide: true, source: 'encadrant', saisi_par: S.user.id }); busyOff(btn);
      if (a.error) { e1.textContent = /duplicate|unique/i.test(a.error.message) ? 'Ce coureur a déjà un temps pour cette course.' : A.errTxt(a.error); return; }
      var opts = $$('#crm option').map(function (o) { return o.value; }).filter(Boolean), ix = opts.indexOf(pid || ''); NEXTM = ix >= 0 && opts[ix + 1] ? opts[ix + 1] : (opts.filter(function (v) { return v !== pid; })[0] || null);
      toast(nm2 + ' : ' + fT(s) + ' ✓'); await A.refresh(); var ti = $('#crt'); if (ti) ti.focus(); return;
    }
    if (f.id === 'crb') {
      var lines = V('crx').split(/\n/).map(function (l) { return l.trim(); }).filter(Boolean), eb = $('#crbe'), rows = [], bad = [];
      lines.forEach(function (l) { var m = l.split(/\s*[;\t]\s*/); if (m.length < 2) { var k = l.lastIndexOf(' '); m = k > 0 ? [l.slice(0, k), l.slice(k + 1)] : [l]; } var n = (m[0] || '').trim(), sec = A.parseTime(m[m.length - 1]); if (!n || !sec) bad.push(l); else rows.push({ n: n, s: sec }); });
      if (!rows.length) { eb.textContent = 'Aucune ligne lisible. Exemple : Inès B. ; 44:10'; return; }
      busyOn(btn); var okN = 0, dup = [];
      for (var i = 0; i < rows.length; i++) {
        var key = A.deacc(rows[i].n).toLowerCase(), mm = S.profils.filter(function (pp) { return pp.role === 'coureur' && (A.deacc(A.nameOf(pp)).toLowerCase() === key || pp.identifiant === key); })[0];
        var ins = await sb.from('resultats').insert({ course_id: RCID, coureur_id: mm ? mm.id : null, nom_coureur: mm ? A.nameOf(mm) : rows[i].n, temps: A.ivOf(rows[i].s), valide: true, source: 'import', saisi_par: S.user.id });
        if (ins.error) dup.push(rows[i].n); else okN++;
      }
      busyOff(btn); toast(okN + ' résultat' + (okN > 1 ? 's' : '') + ' importé' + (okN > 1 ? 's' : ''));
      await A.refresh();
      var msg = (bad.length ? 'Lignes ignorées (format) : ' + bad.join(' · ') + '. ' : '') + (dup.length ? 'Déjà présents : ' + dup.join(', ') + '.' : ''); if (msg && $('#crbe')) $('#crbe').textContent = msg;
      return;
    }
    if (f.dataset.rtf) {
      var s2 = A.parseTime(f.querySelector('input').value); if (!s2) { toast('Écris le temps comme 44:10 ou 1:38:05'); return; }
      await act(function () { return call(sb.from('resultats').update({ temps: A.ivOf(s2) }).eq('id', +f.dataset.rtf), 'Temps modifié'); }); return;
    }
  });
  $('#cdr').addEventListener('click', function (e) { if (e.target.closest('#cdx')) closeDrawer(); });
  $('#cdr').addEventListener('submit', async function (e) {
    var f = e.target; if (!f.dataset.madd) return; e.preventDefault();
    var p = M.people[f.dataset.madd], s = A.parseTime(V('cmt')), cid = +V('cmc'), btn = f.querySelector('[type=submit]');
    if (!s) { $('#cme').textContent = 'Écris le temps comme 44:10 ou 1:38:05.'; return; }
    busyOn(btn); var a = await sb.from('resultats').insert({ course_id: cid, coureur_id: p.id, nom_coureur: A.nameOf(p), temps: A.ivOf(s), valide: true, source: 'encadrant', saisi_par: S.user.id }); busyOff(btn);
    if (a.error) { $('#cme').textContent = /duplicate|unique/i.test(a.error.message) ? 'Un temps à ce nom existe déjà pour cette course (sans compte ?) : rattache-le plutôt, plus bas.' : A.errTxt(a.error); return; }
    toast('Temps ajouté pour ' + A.nameOf(p)); await A.refresh();
    var i = $('#cmt'); if (i) i.focus();
  });
  $('#cdr').addEventListener('submit', async function (e) {
    if (e.target.id !== 'cmfa2') return; e.preventDefault();
    var code = V('cotp'), btn = e.target.querySelector('[type=submit]'); if (code.length !== 6) { $('#cmfae').textContent = 'Le code fait 6 chiffres.'; return; }
    busyOn(btn); var v = await sb.auth.mfa.challengeAndVerify({ factorId: e.target.dataset.fid, code: code }); busyOff(btn);
    if (v.error) { $('#cmfae').textContent = 'Code incorrect ou expiré : réessaie avec le code affiché maintenant.'; return; }
    toast('Appareil de secours activé'); closeDrawer(); await loadFactors(); cgo(CUR, true);
  });
  $('#csq').addEventListener('input', function () { CDQ = this.value.trim(); if (CUR !== 'users') cgo('users'); else cgo('users', true); var i = $('#csq'); i.focus(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !$('#con').hidden) { if (!$('#cdr').hidden) closeDrawer(); else $('#con').classList.remove('nav'); } });

  window.ADMIN = { open: openConsole, close: closeConsole, render: render, drawer: openDrawer };
})();
