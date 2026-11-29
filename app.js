/* =======================================================================
   Site du groupe de course : application (membres, connexion)
   Données : Supabase. Les droits sont vérifiés par la base (règles RLS).
   ======================================================================= */
(function () {
  'use strict';
  var CFG = window.CONFIG;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var clamp = function (x) { return x < 0 ? 0 : x > 1 ? 1 : x; };
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fP = function (s) { s = Math.round(s); return Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2); };
  var fT = function (s) { s = Math.round(s); var h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return (h ? h + ':' + ('0' + m).slice(-2) : m) + ':' + ('0' + x).slice(-2); };
  var fr = function (x, d) { return Number(x).toFixed(d === undefined ? 1 : d).replace('.', ','); };
  var nf = function (n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' '); };
  var hm = function (sec) { var m = Math.round(sec / 60); return Math.floor(m / 60) + ' h ' + ('0' + m % 60).slice(-2); };
  var kmTxt = function (km) { km = Number(km); return km % 1 ? fr(km, km * 10 % 1 ? 2 : 1) : String(km); };
  var MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
  var dateTxt = function (d, y) { var p = d.split('-'); return (+p[2]) + ' ' + MOIS[+p[1] - 1] + (y ? ' ' + p[0] : ''); };
  var todayISO = function () { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); };
  var daysUntil = function (d) { var a = new Date(d + 'T12:00:00'), b = new Date(todayISO() + 'T12:00:00'); return Math.round((a - b) / 86400000); };
  var sec = function (iv) { if (!iv) return 0; var m = String(iv).match(/(?:(\d+) days? )?(\d+):(\d+):(\d+(?:\.\d+)?)/); if (!m) return 0; return (+(m[1] || 0)) * 86400 + (+m[2]) * 3600 + (+m[3]) * 60 + Math.round(+m[4]); };
  var parseTime = function (txt) { var p = String(txt).trim().replace(/[hH]/g, ':').replace(/['’]/g, ':').replace(/"/g, '').split(/[:\s]+/).filter(Boolean).map(Number); if (!p.length || p.some(isNaN)) return null; while (p.length < 3) p.unshift(0); if (p[1] > 59 || p[2] > 59) return null; var s = p[0] * 3600 + p[1] * 60 + p[2]; return s > 0 ? s : null; };
  var ivOf = function (s) { return Math.floor(s / 3600) + ':' + ('0' + Math.floor(s % 3600 / 60)).slice(-2) + ':' + ('0' + s % 60).slice(-2); };
  var deacc = function (s) { return String(s).normalize('NFD').replace(/[̀-ͯ]/g, ''); };
  var rnd = Math.random;
  var device = function () { var u = navigator.userAgent, os = /iPhone/.test(u) ? 'iPhone' : /iPad/.test(u) ? 'iPad' : /Android/.test(u) ? 'Android' : /Mac/.test(u) ? 'Mac' : /Windows/.test(u) ? 'PC Windows' : 'Ordinateur', br = /Edg\//.test(u) ? 'Edge' : /Firefox\//.test(u) ? 'Firefox' : /Chrome\//.test(u) ? 'Chrome' : /Safari\//.test(u) ? 'Safari' : 'Navigateur'; return os + ' · ' + br; };
  var MC = ['#FF3D81', '#2EE6C8', '#FF9A3D', '#7B4DFF', '#5EE08A', '#FF6A5C', '#5CA8FF', '#E65CFF', '#FFD23D', '#12B5C7'];
  var GR = { '5': ['#FF3D81', '#FF9A3D'], '10': ['#7B4DFF', '#FF3D81'], semi: ['#12B5C7', '#4B5BFF'], marathon: ['#FF9A3D', '#C21E56'], trail: ['#2EE6C8', '#146B5A'], autre: ['#5CA8FF', '#7B4DFF'] };
  var CATL = { '5': '5 km', '10': '10 km', semi: 'Semi-marathon', marathon: 'Marathon', trail: 'Trail', autre: 'Course' };
  var RL = {
    coureur: { n: 'Coureur', s: 'Coureur', c: '#FF3D81', d: 'Court avec le groupe : temps, classements, « J\'y vais »' },
    visiteur: { n: 'Visiteur', s: 'Visiteur', c: '#FF9A3D', d: 'Suit le groupe : voit tout, bravos et commentaires' },
    admin: { n: 'Administrateur', s: 'Admin', c: '#2EE6C8', d: 'Gestion du site' }
  };
  var gv = function (g) { return '--g1:' + g[0] + ';--g2:' + g[1]; };

  /* ---------- Supabase (session gardée seulement si « Rester connecté ») ---------- */
  var keep = function () { try { return localStorage.getItem('rester') !== 'non'; } catch (e) { return true; } };
  var store = {
    getItem: function (k) { try { return localStorage.getItem(k) || sessionStorage.getItem(k); } catch (e) { return null; } },
    setItem: function (k, v) { try { if (keep()) { localStorage.setItem(k, v); sessionStorage.removeItem(k); } else { sessionStorage.setItem(k, v); localStorage.removeItem(k); } } catch (e) {} },
    removeItem: function (k) { try { localStorage.removeItem(k); sessionStorage.removeItem(k); } catch (e) {} }
  };
  var sb = window.supabase.createClient(CFG.url, CFG.key, { auth: { storage: store, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } });
  var emailOf = function (id) { id = String(id).trim().toLowerCase(); return id === CFG.gmail ? CFG.gmail + '@gmail.com' : CFG.gmail + '+' + id + '@gmail.com'; };

  /* ---------- État ---------- */
  var PUB = { codeObl: false };
  var S = { user: null, me: null, aal: 'aal1', profils: [], courses: [], res: [], ins: [], bravos: [], coms: [], params: {}, codes: [], journal: [], factors: [] };
  var M = { R: [], byId: {}, people: {}, members: [], medals: {}, tot: null };

  /* ---------- Petits outils d'interface ---------- */
  function toast(t) { var con = $('#con') && !$('#con').hidden, host = con ? $('#con') : $('#app'), o = host.querySelector(':scope > .toast'); if (o) o.remove(); var d = document.createElement('div'); d.className = 'toast' + (con ? ' ct' : ''); d.textContent = t; d.setAttribute('role', 'status'); host.appendChild(d); setTimeout(function () { if (d.parentNode) d.remove(); }, 3200); }
  function fxHost() { return !$('#act').hidden ? $('#act') : $('#app'); }
  function confetti(from) {
    if (reduce || !from || !from.getBoundingClientRect) return;
    var host = fxHost(), hr = host.getBoundingClientRect(), fr2 = from.getBoundingClientRect(), cols = ['#FF3D81', '#FF9A3D', '#2EE6C8', '#7B4DFF', '#FFD23D', '#fff'];
    for (var n = 0; n < 24; n++) {
      var d = document.createElement('div'); d.className = 'cfq'; d.style.background = cols[n % cols.length]; d.style.left = (fr2.left + fr2.width / 2 - hr.left) + 'px'; d.style.top = (fr2.top + fr2.height / 2 - hr.top) + 'px'; host.appendChild(d);
      var a = rnd() * Math.PI * 2, ds = 60 + rnd() * 100, an = d.animate([{ transform: 'translate(0,0)', opacity: 1 }, { transform: 'translate(' + Math.cos(a) * ds + 'px,' + (Math.sin(a) * ds - 30) + 'px) rotate(' + rnd() * 540 + 'deg)', opacity: 1, offset: 0.6 }, { transform: 'translate(' + Math.cos(a) * ds * 1.1 + 'px,' + (Math.sin(a) * ds + 70) + 'px)', opacity: 0 }], { duration: 1300 + rnd() * 400, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'both' });
      an.onfinish = (function (el) { return function () { el.remove(); }; })(d);
    }
  }
  function medal(k, s) {
    var rib = [['#FF3D81', '#7B4DFF'], ['#2EE6C8', '#4B5BFF'], ['#FF9A3D', '#C21E56']][k - 1];
    return '<svg class="md" viewBox="0 0 40 52" width="' + s + '" height="' + Math.round(s * 1.3) + '" role="img" aria-label="Médaille ' + ['d\'or', 'd\'argent', 'de bronze'][k - 1] + '"><path d="M6 0h10l9 21H15z" fill="' + rib[0] + '"/><path d="M34 0H24l-9 21h10z" fill="' + rib[1] + '"/><path d="M15 21h10l-2 4h-6z" fill="rgba(0,0,0,.25)"/><circle cx="20" cy="35" r="15" fill="url(#md' + k + ')"/><circle cx="20" cy="35" r="11" fill="none" stroke="rgba(255,255,255,.6)" stroke-width="1.2"/><path d="M10 29a12 12 0 0 1 9-7" stroke="rgba(255,255,255,.7)" stroke-width="2" fill="none" stroke-linecap="round"/><text x="20" y="40.5" text-anchor="middle" font-size="14" font-weight="800" fill="rgba(70,35,0,.78)" font-family="Plus Jakarta Sans,system-ui,sans-serif">' + k + '</text></svg>';
  }
  function medRow(md, s) { if (!md) return ''; return md.map(function (c, k) { return c ? '<span class="mr">' + medal(k + 1, s) + '<b>×' + c + '</b></span>' : ''; }).join(''); }
  var ICS = {
    users: 'M9 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM2.5 20c.6-3.6 3.3-5.5 6.5-5.5s5.9 1.9 6.5 5.5M16 4.5a3.3 3.3 0 010 6.3M18.5 14.5c1.7.8 2.7 2.4 3 5', create: 'M10 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM3.5 20c.6-3.6 3.3-5.5 6.5-5.5 1.3 0 2.5.3 3.5.9M19 14v6M16 17h6',
    access: 'M12 3l7 3v5c0 4.5-3 8.4-7 10-4-1.6-7-5.5-7-10V6zM9.5 12l2 2 3.5-4', codes: 'M7 14a4 4 0 110-8 4 4 0 010 8zM10.5 10H21M17 10v4M20 10v3', courses: 'M12 21s-7-6.2-7-11.5A7 7 0 0119 9.5C19 14.8 12 21 12 21zM12 12a2.5 2.5 0 100-5 2.5 2.5 0 000 5z',
    notif: 'M6 16V11a6 6 0 0112 0v5l2 2H4zM10 20a2 2 0 004 0', log: 'M5 4h11l3 3v13H5zM8 10h8M8 14h8M8 18h5', lock: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 017 0v3', check: 'M5 12.5l4.5 4.5L19 7.5', x: 'M6 6l12 12M18 6L6 18',
    upload: 'M12 16V5M7.5 9.5L12 5l4.5 4.5M5 19h14', star: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z', flag: 'M5 21V4M5 5h12l-2.5 4L17 13H5', clock: 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 7v5l3 2', key: 'M7 14a4 4 0 110-8 4 4 0 010 8zM10.5 10H21M17 10v4', down: 'M12 4v11M7.5 10.5L12 15l4.5-4.5M5 19h14', site: 'M3 12h18M12 3c2.8 2.5 2.8 15.5 0 18M12 3c-2.8 2.5-2.8 15.5 0 18M12 3a9 9 0 110 18 9 9 0 010-18z', out: 'M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10',
    dash: 'M4 13h6V4H4zM14 20h6v-9h-6zM4 20h6v-4H4zM14 4v4h6V4z', prof: 'M4 5h16v14H4zM8 10a2 2 0 104 0 2 2 0 00-4 0M7 16c.4-1.6 1.6-2.5 3-2.5s2.6.9 3 2.5M15 9h3M15 12h3', search: 'M11 18a7 7 0 100-14 7 7 0 000 14zM20 20l-4-4', menu: 'M4 7h16M4 12h16M4 17h16', res: 'M8 21h8M12 17v4M7 4h10v5a5 5 0 01-10 0zM17 6h3v1a3 3 0 01-3 3M7 6H4v1a3 3 0 003 3',
    set: 'M12 15a3 3 0 100-6 3 3 0 000 6zM19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z'
  };
  var ico = function (k, c) { return '<svg class="ic ' + (c || '') + '" viewBox="0 0 24 24" aria-hidden="true"><path d="' + ICS[k] + '"/></svg>'; };
  var rbadge = function (r) { return '<span class="rbg ' + r + '">' + RL[r].s + '</span>'; };
  var empty = function (t, s) { return '<div class="empty"><b>' + t + '</b><span>' + (s || '') + '</span></div>'; };
  function busy(btn, on) { if (!btn) return; btn.disabled = on; btn.classList.toggle('busy', on); }
  function errTxt(e) { var m = (e && (e.message || e.error_description || e.msg)) || String(e); if (/JWT|session/i.test(m)) return 'Ta session a expiré : reconnecte-toi.'; if (/Failed to fetch|NetworkError|Load failed/i.test(m)) return 'Pas de connexion internet.'; if (/row-level security|permission denied|violates row/i.test(m)) return 'Action refusée par la base de données : ce compte n\'a pas ce droit. Si tu es admin, recharge la page et reconnecte-toi avec « Accès administrateur ».'; if (/null value in column/i.test(m)) return 'Il manque une information obligatoire.'; return m; }

  function setGroupName(g) {
    if (!g) return;
    $$('.gname').forEach(function (el) { el.textContent = g; });
    $$('.gsplit').forEach(function (el) { var k = g.lastIndexOf(' '); el.innerHTML = k > 0 ? esc(g.slice(0, k + 1)) + '<i>' + esc(g.slice(k + 1)) + '</i>' : '<i>' + esc(g) + '</i>'; });
    document.title = g;
  }
  setGroupName(CFG.nomGroupe);

  /* ---------- Modèle : courses, membres, médailles, totaux ---------- */
  function nameOf(p) { if (!p) return '?'; var n = (p.prenom || '').trim(); if (!n) return p.identifiant; return n + (p.nom ? ' ' + p.nom.trim().charAt(0).toUpperCase() + '.' : ''); }
  function iniOf(n) { return deacc(n).replace(/\./g, '').split(/\s+/).map(function (w) { return w.charAt(0); }).join('').slice(0, 2).toUpperCase() || '?'; }
  function build() {
    M.people = {}; S.profils.forEach(function (p) { M.people[p.id] = p; });
    var today = todayISO();
    M.R = S.courses.map(function (c) {
      var rr = S.res.filter(function (r) { return r.course_id === c.id && r.valide; }).map(function (r) { var p = r.coureur_id && M.people[r.coureur_id]; return { id: r.id, nom: p ? nameOf(p) : r.nom_coureur, pid: r.coureur_id, t: sec(r.temps) }; }).sort(function (a, b) { return a.t - b.t; });
      var ins = S.ins.filter(function (x) { return x.course_id === c.id; });
      var dj = daysUntil(c.date_course);
      return { id: c.id, c: c, n: c.nom, ville: c.ville || '', d: c.date_course, f: dateTxt(c.date_course), km: Number(c.distance_km), dp: c.denivele_m || 0, cat: c.categorie || 'autre', lat: c.lat, lon: c.lon, desc: c.description || '', res: rr, ins: ins, dj: dj, done: c.date_course < today || (c.date_course === today && rr.length > 0), bravos: S.bravos.filter(function (b) { return b.course_id === c.id; }), coms: S.coms.filter(function (x) { return x.course_id === c.id; }) };
    }).sort(function (a, b) { return a.d < b.d ? 1 : a.d > b.d ? -1 : 0; });
    M.byId = {}; M.R.forEach(function (r) { M.byId[r.id] = r; });
    M.medals = {}; M.R.forEach(function (r) { r.res.slice(0, 3).forEach(function (x, k) { (M.medals[x.nom] = M.medals[x.nom] || [0, 0, 0])[k]++; }); });
    M.members = S.profils.filter(function (p) { return p.role === 'coureur' && p.statut === 'actif' && !p.compte_test; }).map(function (p, i) {
      var mine = []; M.R.forEach(function (r) { r.res.forEach(function (x, q) { if (x.pid === p.id) mine.push({ r: r, q: q, t: x.t }); }); });
      return { p: p, n: nameOf(p), ini: iniOf(nameOf(p)), col: MC[i % MC.length], races: mine, c: mine.length, km: mine.reduce(function (a, x) { return a + x.r.km; }, 0), dp: mine.reduce(function (a, x) { return a + x.r.dp; }, 0), t: mine.reduce(function (a, x) { return a + x.t; }, 0) };
    });
    var t = { km: 0, dp: 0, t: 0, dep: 0, courses: 0 };
    M.R.forEach(function (r) { if (!r.done) return; t.courses++; r.res.forEach(function (x) { t.km += r.km; t.dp += r.dp; t.t += x.t; t.dep++; }); });
    M.tot = t;
  }
  function colOf(name) { for (var i = 0; i < M.members.length; i++) if (M.members[i].n === name) return M.members[i].col; return MC[name.length % MC.length]; }
  function best(cat) { var b = null; M.R.forEach(function (r) { if (r.cat === cat && r.res.length && (!b || r.res[0].t < b.t)) b = { t: r.res[0].t, r: r, n: r.res[0].nom }; }); return b; }
  function pbOf(pid, cat) { var b = null; M.R.forEach(function (r) { if (r.cat !== cat) return; r.res.forEach(function (x) { if (x.pid === pid && (!b || x.t < b.t)) b = { t: x.t, r: r }; }); }); return b; }
  /* anciens noms de profils (avant la mise à jour de la base) */
  var normRole = function (p) { if (p && (p.role === 'pro1' || p.role === 'pro2')) p.role = 'coureur'; return p; };
  var isRunner = function () { return S.me && S.me.role === 'coureur'; };

  /* ---------- Chargement des données ---------- */
  async function q(p) { var r = await p; if (r.error) throw r.error; return r.data; }
  async function loadAll() {
    var a = await Promise.all([
      q(sb.from('profils').select('id, identifiant, prenom, nom, role, statut, compte_test, mdp_temporaire, derniere_connexion, cree_le')),
      q(sb.from('courses').select('*').order('date_course', { ascending: false })),
      q(sb.from('resultats').select('*')),
      q(sb.from('inscriptions').select('*')),
      q(sb.from('bravos').select('*')),
      q(sb.from('commentaires').select('*').order('cree_le', { ascending: true })),
      q(sb.from('parametres').select('*'))
    ]);
    S.profils = a[0].map(normRole); S.courses = a[1]; S.res = a[2]; S.ins = a[3]; S.bravos = a[4]; S.coms = a[5];
    S.params = {}; a[6].forEach(function (x) { S.params[x.cle] = x.valeur; });
    S.me = S.profils.filter(function (p) { return p.id === S.user.id; })[0] || S.me;
    if (S.me && S.me.role === 'admin' && S.aal === 'aal2') {
      var b = await Promise.all([q(sb.from('codes_invitation').select('*').order('cree_le', { ascending: false })), q(sb.from('journal').select('*').order('quand', { ascending: false }).limit(300))]);
      S.codes = b[0]; S.journal = b[1];
    }
    build();
    setGroupName(S.params.nom_groupe || CFG.nomGroupe);
  }
  async function refresh() { if (VIEW) return; try { await loadAll(); renderAll(); } catch (e) { toast(errTxt(e)); } }
  function renderAll() {
    Object.keys(B).forEach(function (k) { if ($('#v-' + k).classList.contains('on')) B[k](); });
    if (!$('#act').hidden && ACT) renderAct();
    if (window.ADMIN && !$('#con').hidden) window.ADMIN.render();
  }

  /* =====================================================================
     CONNEXION
     ===================================================================== */
  var CHK = function () { return '<label class="chk"><input type="checkbox" id="keep"' + (keep() ? ' checked' : '') + '> Rester connecté</label>'; };
  var IDIN = function (id, ph) { return '<input class="in" id="' + id + '" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="' + (ph || 'ex. ines.b') + '">'; };
  var AF = {
    login: function () { return '<form class="af" data-form="login" novalidate><label class="lb" for="le">Identifiant</label>' + IDIN('le') + '<label class="lb" for="lp">Mot de passe</label><input class="in" id="lp" type="password" autocomplete="current-password" placeholder="Ton mot de passe">' + CHK() + '<p class="err" id="aerr" role="alert"></p><button class="cta" type="submit">Se connecter</button><p class="hint">Pas encore de compte ? <button type="button" class="lk" data-at="signup">Créer un compte</button> · <button type="button" class="lk" data-at="forgot">Mot de passe oublié ?</button></p><button type="button" class="adml" data-at="admin">' + ico('access') + 'Accès administrateur</button></form>'; },
    signup: function () { return '<form class="af" data-form="signup" novalidate><h2>Créer ton compte</h2><p class="sub">Choisis un identifiant et un mot de passe' + (PUB.codeObl ? ', puis entre le code d\'invitation donné par l\'administrateur.' : '. Si l\'administrateur t\'a donné un code d\'invitation, entre-le ici.') + '</p><div class="two"><div><label class="lb" for="sp">Prénom</label><input class="in" id="sp" autocomplete="given-name" placeholder="Prénom"></div><div><label class="lb" for="sn">Nom</label><input class="in" id="sn" autocomplete="family-name" placeholder="Nom"></div></div><label class="lb" for="se">Identifiant</label>' + IDIN('se', 'ex. ines.b (3 à 30 caractères)') + '<label class="lb" for="sw">Mot de passe</label><input class="in" id="sw" type="password" autocomplete="new-password" placeholder="8 caractères, lettres et chiffres"><label class="lb" for="sc">' + (PUB.codeObl ? 'Code d\'invitation (obligatoire)' : 'Code d\'invitation (si tu en as un)') + '</label><input class="in code" id="sc" maxlength="10" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="RUN-XXXXXX"><label class="chk"><input type="checkbox" id="rgpd"> J\'accepte que mes résultats de course soient visibles par les membres du groupe.</label><p class="err" id="aerr" role="alert"></p><button class="cta" type="submit">Créer mon compte</button></form>'; },
    code: function () { return '<form class="af" data-form="code" novalidate><h2>Code d\'accès</h2><p class="sub">Connecte-toi, puis entre le code donné par l\'administrateur. Un code ne sert qu\'une fois.</p><label class="lb" for="ce">Identifiant</label>' + IDIN('ce') + '<label class="lb" for="cw">Mot de passe</label><input class="in" id="cw" type="password" autocomplete="current-password" placeholder="Ton mot de passe"><label class="lb" for="cc">Code</label><input class="in code" id="cc" maxlength="10" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="RUN-XXXXXX"><p class="err" id="aerr" role="alert"></p><button class="cta" type="submit">Activer</button></form>'; },
    forgot: function () { return '<div class="af"><div class="admh">' + ico('lock') + '<div><h2>Mot de passe oublié</h2><p class="sub">Le site n\'envoie pas d\'e-mail : demande à l\'administrateur de remettre ton mot de passe à zéro. Il te donne un mot de passe temporaire, que tu changes à ta prochaine connexion.</p></div></div><button type="button" class="cta" data-at="login">Retour à la connexion</button><p class="hint">Administrateur : réinitialise ton mot de passe depuis Supabase (Authentication, Users).</p></div>'; },
    admin: function () { return '<form class="af adm" data-form="admin" novalidate><div class="admh">' + ico('access') + '<div><h2>Connexion administrateur</h2><p class="sub">Réservé à l\'administrateur. Le serveur vérifie ton rôle, puis te demande ton code de sécurité.</p></div></div><label class="lb" for="xe">Identifiant administrateur</label>' + IDIN('xe', 'identifiant admin') + '<label class="lb" for="xp">Mot de passe</label><input class="in" id="xp" type="password" autocomplete="current-password" placeholder="Ton mot de passe"><p class="err" id="aerr" role="alert"></p><button class="cta tl" type="submit">Continuer</button><p class="hint"><button type="button" class="lk" data-at="login">← Retour à la connexion</button></p></form>'; }
  };
  function authTab(t) {
    $$('#aseg button').forEach(function (b) { b.setAttribute('aria-selected', String(b.dataset.at === t)); });
    $('#aseg').hidden = !(t === 'login' || t === 'signup' || t === 'code');
    $('#abody').innerHTML = AF[t](); $('#abody').scrollTop = 0;
    $('#auth').classList.toggle('isadm', t === 'admin');
  }
  function showAuth(html, adm) { $('#auth').hidden = false; $('#aseg').hidden = true; $('#abody').innerHTML = html; $('#abody').scrollTop = 0; $('#auth').classList.toggle('isadm', !!adm); }
  function fail(msg, id) { var e = $('#aerr'); if (e) e.textContent = msg; if (id) { var el = $('#' + id); if (el) { el.classList.remove('bad'); void el.offsetWidth; el.classList.add('bad'); el.focus(); } } }
  var V = function (id) { var el = $('#' + id); return el ? el.value.trim() : ''; };
  var ID_RE = /^[a-z0-9._-]{3,30}$/;
  function loginErr(e) { var m = (e && e.message) || ''; if (/banned/i.test(m)) return 'Ton compte est bloqué. Contacte l\'administrateur.'; if (/not confirmed/i.test(m)) return 'Ton compte est bien créé, mais il n\'est pas encore activé côté serveur. Préviens l\'administrateur, puis reconnecte-toi.'; if (/Invalid login/i.test(m)) return 'Identifiant ou mot de passe incorrect.'; return errTxt(e); }

  $('#aseg').addEventListener('click', function (e) { var b = e.target.closest('[data-at]'); if (b) authTab(b.dataset.at); });
  $('#abody').addEventListener('click', function (e) {
    var a = e.target.closest('[data-at]'); if (a) { authTab(a.dataset.at); return; }
    if (e.target.closest('[data-out]')) { signOut(); return; }
  });
  $('#abody').addEventListener('input', function (e) {
    var t = e.target; t.classList.remove('bad');
    if (t.id === 'cc' || t.id === 'sc' || t.id === 'pc') { var v = t.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); if (v.indexOf('RUN') === 0) v = v.slice(3); t.value = v ? 'RUN-' + v.slice(0, 6) : ''; }
    if (t.id === 'otp') t.value = t.value.replace(/\D/g, '').slice(0, 6);
  });
  $('#abody').addEventListener('submit', async function (e) {
    e.preventDefault(); var f = e.target.dataset.form, btn = e.target.querySelector('[type=submit]');
    var k = $('#keep'); if (k) { try { localStorage.setItem('rester', k.checked ? 'oui' : 'non'); } catch (er) {} }
    try {
      busy(btn, true);
      if (f === 'login' || f === 'admin' || f === 'code') {
        var id = V(f === 'login' ? 'le' : f === 'admin' ? 'xe' : 'ce').toLowerCase(), pw = $('#' + (f === 'login' ? 'lp' : f === 'admin' ? 'xp' : 'cw')).value;
        if (!id || !pw) return fail('Remplis ton identifiant et ton mot de passe.', !id ? (f === 'login' ? 'le' : f === 'admin' ? 'xe' : 'ce') : null);
        if (f === 'code' && !/^RUN-[0-9A-F]{6}$/.test(V('cc'))) return fail('Le code ressemble à RUN-A1B2C3.', 'cc');
        var r = await sb.auth.signInWithPassword({ email: emailOf(id), password: pw });
        if (r.error) return fail(loginErr(r.error));
        S.user = r.data.user;
        if (f === 'code') { var c = await sb.rpc('activer_avec_code', { p_code: V('cc') }); if (c.error) { fail(errTxt(c.error), 'cc'); return; } }
        await route({ adminEntry: f === 'admin', fresh: true });
      } else if (f === 'signup') {
        var sp = V('sp'), sn = V('sn'), se = V('se').toLowerCase(), sw = $('#sw').value, sc = V('sc');
        if (!sp) return fail('Indique ton prénom.', 'sp');
        if (!ID_RE.test(se)) return fail('Identifiant : 3 à 30 caractères, minuscules, chiffres, point ou tiret, sans espace.', 'se');
        if (se === CFG.gmail) return fail('Cet identifiant est réservé.', 'se');
        if (sw.length < 8 || !/[a-zA-Z]/.test(sw) || !/\d/.test(sw)) return fail('Mot de passe : au moins 8 caractères, avec des lettres et des chiffres.', 'sw');
        if (PUB.codeObl && !sc) return fail('Le code d\'invitation est obligatoire : demande-le à l\'administrateur.', 'sc');
        if (sc && !/^RUN-[0-9A-F]{6}$/.test(sc)) return fail('Le code ressemble à RUN-A1B2C3.', 'sc');
        if (!$('#rgpd').checked) return fail('Coche la case pour accepter que tes résultats soient visibles par le groupe.');
        var s2 = await sb.auth.signUp({ email: emailOf(se), password: sw, options: { data: { identifiant: se, prenom: sp, nom: sn, code: sc } } });
        if (s2.error) { var m = s2.error.message || ''; if (/already|registered|exists/i.test(m)) return fail('Cet identifiant est déjà pris.', 'se'); if (/Database error/i.test(m)) return fail(sc ? 'Code d\'invitation invalide, déjà utilisé ou expiré.' : 'Inscription refusée : un code d\'invitation est peut-être obligatoire.', sc ? 'sc' : null); if (/weak|password/i.test(m)) return fail('Mot de passe trop faible : au moins 8 caractères, lettres et chiffres.', 'sw'); return fail(errTxt(s2.error)); }
        if (!s2.data.session) { var l2 = await sb.auth.signInWithPassword({ email: emailOf(se), password: sw }); if (l2.error) return fail(loginErr(l2.error)); S.user = l2.data.user; } else S.user = s2.data.user;
        await route({ fresh: true, welcome: true });
      } else if (f === 'pending') {
        var c2 = await sb.rpc('activer_avec_code', { p_code: V('pc') }); if (c2.error) return fail(errTxt(c2.error), 'pc');
        await route({});
      } else if (f === 'newpw') {
        var a1 = $('#np1').value, a2 = $('#np2').value;
        if (a1.length < 8 || !/[a-zA-Z]/.test(a1) || !/\d/.test(a1)) return fail('Au moins 8 caractères, avec des lettres et des chiffres.', 'np1');
        if (a1 !== a2) return fail('Les deux mots de passe ne sont pas identiques.', 'np2');
        var u = await sb.auth.updateUser({ password: a1 }); if (u.error) return fail(errTxt(u.error));
        await sb.rpc('mot_de_passe_change'); toast('Nouveau mot de passe enregistré'); await route({});
      } else if (f === 'mfa' || f === 'enroll') {
        var code = V('otp'); if (code.length !== 6) return fail('Le code fait 6 chiffres.', 'otp');
        var fids = e.target.dataset.fid.split(','), v = null;
        for (var fi = 0; fi < fids.length; fi++) { v = await sb.auth.mfa.challengeAndVerify({ factorId: fids[fi], code: code }); if (!v.error) break; }
        if (!v || v.error) return fail('Code incorrect ou expiré : réessaie avec le code affiché maintenant.', 'otp');
        await route({ fresh: true });
      }
    } catch (er) { fail(errTxt(er)); } finally { busy(btn, false); }
  });

  /* Où envoyer l'utilisateur connecté */
  async function route(o) {
    o = o || {};
    var s = await sb.auth.getSession(); if (!s.data.session) { S.user = null; $('#auth').hidden = false; authTab('login'); return; }
    S.user = s.data.session.user;
    var pr = await sb.from('profils').select('*').eq('id', S.user.id).maybeSingle();
    if (pr.error || !pr.data) { showAuth('<div class="af">' + empty('Profil introuvable', 'Ton compte existe mais son profil n\'a pas été créé. Préviens l\'administrateur.') + '<button class="cta" type="button" data-out>Se déconnecter</button></div>'); return; }
    S.me = normRole(pr.data);
    var al = await sb.auth.mfa.getAuthenticatorAssuranceLevel(); S.aal = (al.data && al.data.currentLevel) || 'aal1';
    if (o.adminEntry && S.me.role !== 'admin') { await sb.rpc('signaler_tentative_admin', { p_appareil: device() }); await sb.auth.signOut(); authTab('admin'); fail('Ce compte n\'a pas les droits d\'administration. La tentative a été enregistrée et l\'administrateur est prévenu.', 'xe'); return; }
    if (S.me.statut === 'bloque') { showAuth('<div class="af">' + empty('Compte bloqué', 'Ton compte a été bloqué par l\'administrateur. Contacte-le si c\'est une erreur.') + '<button class="cta" type="button" data-out>Se déconnecter</button></div>'); return; }
    if (S.me.statut === 'attente') { pendingScreen(o.welcome); return; }
    if (S.me.mdp_temporaire) { showAuth('<form class="af" data-form="newpw" novalidate><div class="admh">' + ico('key') + '<div><h2>Choisis ton mot de passe</h2><p class="sub">Tu utilises un mot de passe temporaire donné par l\'administrateur. Choisis-en un nouveau, que toi seul connais.</p></div></div><label class="lb" for="np1">Nouveau mot de passe</label><input class="in" id="np1" type="password" autocomplete="new-password" placeholder="8 caractères, lettres et chiffres"><label class="lb" for="np2">Confirme-le</label><input class="in" id="np2" type="password" autocomplete="new-password"><p class="err" id="aerr" role="alert"></p><button class="cta" type="submit">Enregistrer</button></form>'); return; }
    if (S.me.role === 'admin' && S.aal !== 'aal2') { await mfaScreen(); return; }
    $('#auth').hidden = true; $('#auth').classList.remove('isadm');
    if (o.fresh) sb.rpc('noter_connexion', { p_appareil: device() }).then(function () {}, function () {});
    try { await loadAll(); } catch (e) { toast(errTxt(e)); }
    enterUI();
    if (S.me.role === 'admin' && window.ADMIN) { if (o.fresh || o.adminEntry) window.ADMIN.open('dash'); }
    else if (o.fresh) toast('Salut ' + (S.me.prenom || S.me.identifiant) + ' !');
  }
  function pendingScreen(welcome) {
    showAuth('<form class="af" data-form="pending" novalidate><div class="done" style="--g1:#FF9A3D;--g2:#FF3D81"><div class="ic"><svg viewBox="0 0 24 24"><path d="M7 3h10M7 21h10M8 3c0 5 8 5 8 9s-8 4-8 9M16 3c0 5-8 5-8 9s8 4 8 9"/></svg></div><h2>' + (welcome ? 'Compte créé, ' : 'Bonjour ') + esc(S.me.prenom || S.me.identifiant) + ' !</h2><p>Ton compte attend la validation de l\'administrateur. Dès qu\'il t\'accepte, tu accèdes au site.</p></div><label class="lb" for="pc">Tu as un code d\'invitation ?</label><input class="in code" id="pc" maxlength="10" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="RUN-XXXXXX"><p class="err" id="aerr" role="alert"></p><button class="cta" type="submit">Utiliser le code</button><p class="hint"><button type="button" class="lk" data-recheck>J\'ai été accepté, réessayer</button> · <button type="button" class="lk" data-out>Se déconnecter</button></p></form>');
  }
  $('#abody').addEventListener('click', function (e) { if (e.target.closest('[data-recheck]')) route({}); });
  async function mfaScreen() {
    var lf = await sb.auth.mfa.listFactors(); var ok = (lf.data && lf.data.totp) || [];
    if (ok.length) {
      showAuth('<form class="af adm" data-form="mfa" data-fid="' + ok.map(function (x) { return x.id; }).join(',') + '" novalidate><div class="admh">' + ico('lock') + '<div><h2>Vérification en deux étapes</h2><p class="sub">Ouvre ton application d\'authentification et saisis le code à 6 chiffres affiché pour « ' + esc(document.title) + ' ».</p></div></div><label class="lb" for="otp">Code à 6 chiffres</label><input class="in code otp" id="otp" inputmode="numeric" maxlength="6" autocomplete="one-time-code" placeholder="000000"><p class="err" id="aerr" role="alert"></p><button class="cta tl" type="submit">Vérifier et entrer</button>' + (ok.length > 1 ? '<p class="hint">Tu as ' + ok.length + ' appareils enregistrés : le code de n\'importe lequel fonctionne.</p>' : '') + '<p class="hint"><button type="button" class="lk" data-out>Se déconnecter</button></p></form>', true);
      setTimeout(function () { var i = $('#otp'); if (i) i.focus(); }, 50);
      return;
    }
    // première connexion admin : enregistrer l'application d'authentification
    var all = (lf.data && lf.data.all) || [];
    for (var i = 0; i < all.length; i++) if (all[i].status !== 'verified') await sb.auth.mfa.unenroll({ factorId: all[i].id });
    var en = await sb.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'Téléphone principal', issuer: document.title });
    if (en.error) { showAuth('<div class="af">' + empty('Double authentification indisponible', errTxt(en.error)) + '<button class="cta" type="button" data-out>Se déconnecter</button></div>', true); return; }
    showAuth('<form class="af adm" data-form="enroll" data-fid="' + en.data.id + '" novalidate><div class="admh">' + ico('lock') + '<div><h2>Active ta double authentification</h2><p class="sub">Première connexion administrateur. Scanne ce QR code avec ton application d\'authentification (Google Authenticator, Microsoft Authenticator, Mots de passe d\'Apple…).</p></div></div><div class="qr"><img alt="QR code de double authentification" src="' + en.data.totp.qr_code + '"></div><p class="hint">Pas de scan possible ? Saisis cette clé dans l\'application :<br><code class="sec">' + esc(en.data.totp.secret) + '</code></p><label class="lb" for="otp">Code à 6 chiffres affiché par l\'application</label><input class="in code otp" id="otp" inputmode="numeric" maxlength="6" autocomplete="one-time-code" placeholder="000000"><p class="err" id="aerr" role="alert"></p><button class="cta tl" type="submit">Activer et entrer</button><p class="hint"><button type="button" class="lk" data-out>Se déconnecter</button></p></form>', true);
  }
  async function signOut(msg) {
    try { await sb.auth.signOut(); } catch (e) {}
    S.user = null; S.me = null; S.aal = 'aal1'; closeAct(); closeSheet(); if (window.ADMIN) window.ADMIN.close();
    $('#admb').hidden = true; $('#rbd').hidden = true; $('#auth').hidden = false; authTab('login'); if (msg) toast(msg);
  }

  /* =====================================================================
     SITE DES MEMBRES
     ===================================================================== */
  var IC = {
    home: '<svg viewBox="0 0 24 24"><path d="M4 11l8-7 8 7v9H4zM10 20v-6h4v6"/></svg>', courses: '<svg viewBox="0 0 24 24"><path d="M5 21V4M5 5h13l-2.5 4 2.5 4H5"/></svg>',
    membres: '<svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.2"/><path d="M3.5 19c.6-3.3 3-4.8 5.5-4.8s4.9 1.5 5.5 4.8M16 6.2a3 3 0 010 5.6M18 14.6c1.6.7 2.5 2.1 2.8 4.4"/></svg>', records: '<svg viewBox="0 0 24 24"><circle cx="12" cy="15" r="5.5"/><path d="M8 3h3l1.5 6.5M16 3h-3l-1 4"/></svg>',
    stats: '<svg viewBox="0 0 24 24"><path d="M4 20V10M10 20V4M16 20v-8M22 20H2"/></svg>', carte: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.6 2.6 2.6 14.4 0 17M12 3.5c-2.6 2.6-2.6 14.4 0 17"/></svg>',
    galerie: '<svg viewBox="0 0 24 24"><rect x="3.5" y="6" width="17" height="13" rx="3"/><circle cx="12" cy="12.5" r="3.2"/><path d="M8.5 6l1.2-2h4.6l1.2 2"/></svg>'
  };
  var TABS = [['home', 'Accueil'], ['courses', 'Courses'], ['membres', 'Membres'], ['records', 'Médailles'], ['stats', 'Stats'], ['carte', 'Carte'], ['galerie', 'Galerie']];
  $('#tabs').innerHTML = TABS.map(function (t, i) { return '<button type="button" data-v="' + t[0] + '"' + (i === 0 ? ' class="on"' : '') + ' aria-label="' + t[1] + '">' + IC[t[0]] + '<span>' + t[1] + '</span></button>'; }).join('');
  $('#tabs').addEventListener('click', function (e) { var b = e.target.closest('[data-v]'); if (b) show(b.dataset.v); });
  var B = {};
  function show(v) { $$('.tabs button').forEach(function (b) { b.classList.toggle('on', b.dataset.v === v); }); $$('.v').forEach(function (s) { s.classList.toggle('on', s.id === 'v-' + v); }); if (B[v]) B[v](); var el = $('#v-' + v); if (el) el.scrollTop = 0; }
  function enterUI() {
    var r = S.me.role, rb = $('#rbd'); rb.className = 'rbg ' + r; rb.textContent = RL[r].s; rb.hidden = false;
    $('#avb').textContent = iniOf(nameOf(S.me)); $('#avb').style.background = 'linear-gradient(135deg,' + RL[r].c + ',' + (r === 'admin' ? '#4B5BFF' : '#FF9A3D') + ')';
    $('#admb').hidden = !(r === 'admin' && S.aal === 'aal2');
    show('home');
  }

  /* Accueil */
  function feedCard(r, k) {
    var w = r.res[0], nb = r.bravos.length;
    return '<button class="feed" type="button" data-act="' + r.id + '" style="animation-delay:' + (0.15 + k * 0.06).toFixed(2) + 's"><div class="fd1"><span class="a" style="' + gv(GR[r.cat]) + '">' + kmTxt(r.km) + '</span><div><b>' + esc(r.n) + '</b><small>' + esc(r.ville) + ' · ' + dateTxt(r.d, true) + ' · ' + r.res.length + ' coureur' + (r.res.length > 1 ? 's' : '') + '</small></div><span class="fdt">' + CATL[r.cat] + '</span></div>' +
      '<div class="fd2"><div><small>Distance</small><b>' + kmTxt(r.km) + ' km</b></div><div><small>D+ total</small><b>' + nf(r.dp) + ' m</b></div><div><small>Temps du 1er</small><b>' + (w ? fT(w.t) : '—') + '</b></div><div><small>Allure</small><b>' + (w ? fP(w.t / r.km) : '—') + '</b></div></div>' +
      (r.res.length ? '<div class="fd3">' + r.res.slice(0, 3).map(function (x, q) { return '<div>' + medal(q + 1, 20) + '<span><b>' + esc(x.nom) + '</b><small>' + fT(x.t) + '</small></span></div>'; }).join('') + '</div>' : '<p class="xnote" style="margin:8px 0">Résultats pas encore saisis.</p>') +
      '<div class="fd4"><span>♥ ' + nb + ' bravo' + (nb > 1 ? 's' : '') + '</span><span>' + r.coms.length + ' commentaire' + (r.coms.length > 1 ? 's' : '') + '</span></div></button>';
  }
  function nextRace() { var up = M.R.filter(function (r) { return !r.done && r.dj >= 0; }); return up.length ? up[up.length - 1] : null; }
  function amIn(r) { return r.ins.some(function (x) { return x.profil_id === S.user.id; }); }
  B.home = function () {
    var t = M.tot, ev = t.dp / 8849, up = nextRace(), done = M.R.filter(function (r) { return r.done; }), golds = 0; Object.keys(M.medals).forEach(function (n) { golds += M.medals[n][0]; });
    var h = (S.me.role !== 'admin' ? '<button class="mestrip" type="button" data-me style="--rc:' + RL[S.me.role].c + '"><span class="a">' + iniOf(nameOf(S.me)) + '</span><div><b>Mon espace</b><small>' + RL[S.me.role].n + (isRunner() ? ' · mes temps, mes infos' : ' · mes infos') + '</small></div><em>Ouvrir ›</em></button>' : '<button class="mestrip" type="button" data-adm style="--rc:#2EE6C8"><span class="a">AD</span><div><b>Console administrateur</b><small>Comptes, codes, courses, résultats</small></div><em>Ouvrir ›</em></button>') +
      '<div class="hero"><p class="k">Le groupe · toutes les courses</p><div class="h4"><div><small>Distance</small><b>' + nf(t.km) + '<u>km</u></b></div><div><small>D+ total</small><b>' + nf(t.dp) + '<u>m</u></b></div><div><small>Temps de course</small><b>' + Math.round(t.t / 3600) + '<u>h</u></b></div><div><small>Courses</small><b>' + t.courses + '</b></div></div>' +
      '<div class="evr"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 20l7-12 4 6 3-4 6 10z"/></svg><div><b>' + fr(ev, 2) + ' × l\'Everest</b><small>en dénivelé positif cumulé (8 849 m)</small></div><i><b style="width:' + Math.min(100, Math.round((ev % 1) * 100)) + '%"></b></i></div></div>';
    if (up) h += '<button class="fc up" type="button" data-act="' + up.id + '"><div class="upt"><div><p class="k" style="color:var(--mut)">Prochaine course</p><div class="n">' + esc(up.n) + '</div><p>' + esc(up.ville) + ' · ' + up.f + ' · ' + kmTxt(up.km) + ' km · D+ ' + nf(up.dp) + ' m</p></div><div class="cd"><b>' + (up.dj ? 'J-' + up.dj : 'Auj.') + '</b><small>' + (up.dj ? 'jours' : '') + '</small></div></div><div class="upb"><small>' + up.ins.length + ' inscrit' + (up.ins.length > 1 ? 's' : '') + '</small>' + (isRunner() ? '<span class="btn' + (amIn(up) ? ' on' : '') + '" role="button" tabindex="0" data-go="' + up.id + '">' + (amIn(up) ? 'Tu y vas ✓' : 'J\'y vais') + '</span>' : '') + '</div></button>';
    if (golds) h += '<div class="medb"><div>' + medal(1, 30) + '<span><b>' + golds + ' médaille' + (golds > 1 ? 's' : '') + ' d\'or</b><small>distribuées sur les podiums</small></span></div><button class="btn s" type="button" data-v2="records">Le tableau</button></div>';
    h += '<p class="feedh">Fil d\'activité</p>' + (done.length ? done.slice(0, 6).map(feedCard).join('') + (done.length > 6 ? '<button class="more" type="button" data-v2="courses">Voir toutes les courses</button>' : '') : empty('Aucune course pour l\'instant', 'L\'administrateur ajoute bientôt l\'historique du groupe.'));
    $('#v-home').innerHTML = h;
  };
  /* Courses */
  var cfil = 'all';
  B.courses = function () {
    var L = M.R.filter(function (r) { return cfil === 'all' || (cfil === 'up' ? !r.done : r.done); });
    $('#v-courses').innerHTML = '<h2 class="t">Les courses</h2><div class="seg">' + [['all', 'Toutes'], ['up', 'À venir'], ['done', 'Terminées']].map(function (s) { return '<button type="button" data-f="' + s[0] + '" aria-pressed="' + (s[0] === cfil) + '">' + s[1] + '</button>'; }).join('') + '</div>' +
      (L.length ? L.map(function (r, k) { return '<button class="cc" type="button" data-act="' + r.id + '" style="' + gv(GR[r.cat]) + ';animation-delay:' + Math.min(k, 8) * 50 + 'ms"><span class="tg">' + (r.done ? 'Terminée' : r.dj ? 'Dans ' + r.dj + ' jour' + (r.dj > 1 ? 's' : '') : 'Aujourd\'hui') + '</span><b>' + esc(r.n) + '</b><small>' + esc(r.ville) + ' · ' + dateTxt(r.d, true) + ' · ' + (r.done ? r.res.length + ' coureurs' : r.ins.length + ' inscrits') + '</small><span class="ccs"><span>' + kmTxt(r.km) + ' km</span><span>D+ ' + nf(r.dp) + ' m</span>' + (r.done && r.res[0] ? '<span class="w1">' + medal(1, 14) + esc(r.res[0].nom) + ' · ' + fT(r.res[0].t) + '</span>' : '') + '</span><span class="nb">' + kmTxt(r.km) + '</span></button>'; }).join('') : empty('Aucune course ici', cfil === 'up' ? 'Pas de course à venir pour le moment.' : 'Les courses apparaîtront ici.'));
  };
  /* Membres */
  B.membres = function () {
    var C = 2 * Math.PI * 39, mx = Math.max.apply(null, M.members.map(function (m) { return m.km; }).concat([1]));
    $('#v-membres').innerHTML = '<h2 class="t">Les membres</h2><p class="asub">' + M.members.length + ' membre' + (M.members.length > 1 ? 's' : '') + ' · touche un coureur pour voir son profil.</p>' + (M.members.length ? '<div class="mg">' + M.members.map(function (m, i) { return '<button class="mm" type="button" data-prof="' + m.p.id + '" style="animation-delay:' + Math.min(i, 10) * 40 + 'ms"><div class="o"><svg viewBox="0 0 84 84"><circle cx="42" cy="42" r="39" stroke="rgba(255,255,255,.12)"/><circle cx="42" cy="42" r="39" stroke="' + m.col + '" stroke-dasharray="' + C.toFixed(1) + '" stroke-dashoffset="' + (C * (1 - m.km / mx)).toFixed(1) + '"/></svg><div class="i" style="--c:' + m.col + '">' + m.ini + '</div></div><b>' + esc(m.n) + '</b><small>' + nf(m.km) + ' km · D+ ' + nf(m.dp) + ' m</small><span class="mds">' + (medRow(M.medals[m.n], 15) || '<em>Pas encore de podium</em>') + '</span></button>'; }).join('') + '</div>' : empty('Pas encore de membres', 'Les membres apparaîtront ici une fois acceptés.'));
  };
  /* Médailles et records */
  B.records = function () {
    var tab = Object.keys(M.medals).map(function (n) { return [n, M.medals[n]]; }).sort(function (a, b) { return b[1][0] - a[1][0] || b[1][1] - a[1][1] || b[1][2] - a[1][2]; });
    var lb = function (key, unit, title) { var L = M.members.slice().sort(function (a, b) { return b[key] - a[key]; }).filter(function (m) { return m[key] > 0; }).slice(0, 5); if (!L.length) return ''; var mx = L[0][key]; return '<div class="cx"><div class="ch"><b>' + title + '</b></div>' + L.map(function (m, k) { return '<button class="lbr" type="button" data-prof="' + m.p.id + '"><span class="pos">' + (k < 3 ? medal(k + 1, 22) : '<b>' + (k + 1) + '</b>') + '</span><div><strong>' + esc(m.n) + '</strong><i><b style="width:' + Math.round(m[key] / mx * 100) + '%;--c:' + m.col + '"></b></i></div><em>' + nf(m[key]) + ' ' + unit + '</em></button>'; }).join('') + '</div>'; };
    var cats = ['5', '10', 'semi', 'marathon', 'trail'], gg = [['#FF3D81', '#FF9A3D'], ['#7B4DFF', '#FF3D81'], ['#12B5C7', '#4B5BFF'], ['#FF9A3D', '#C21E56'], ['#2EE6C8', '#146B5A']];
    var recs = cats.map(function (k, i) { var b = best(k); if (!b) return ''; var j = b.r.res[0]; return '<button class="rcd" type="button" data-act="' + b.r.id + '" style="' + gv(gg[i]) + '"><span class="rmd">' + medal(1, 34) + '</span><div class="k">Record · ' + CATL[k] + '</div><div class="tm">' + fT(b.t) + '</div><small>' + esc(b.n) + ' · ' + esc(b.r.n) + ' · ' + fP(b.t / b.r.km) + ' /km</small></button>'; }).join('');
    $('#v-records').innerHTML = '<h2 class="t">Médailles et records</h2>' + (tab.length ? '<div class="cx podc"><div class="ch"><b>Tableau des médailles</b><small>' + M.R.filter(function (r) { return r.done && r.res.length; }).length + ' courses</small></div><div class="mth"><span></span><span>' + medal(1, 18) + '</span><span>' + medal(2, 18) + '</span><span>' + medal(3, 18) + '</span><span>Total</span></div>' + tab.map(function (x, k) { var m = M.members.filter(function (y) { return y.n === x[0]; })[0]; return '<button class="mtr" type="button"' + (m ? ' data-prof="' + m.p.id + '"' : '') + ' style="--d:' + Math.min(k, 12) * 0.04 + 's"><span class="nm"><b>' + (k + 1) + '</b><i style="--c:' + colOf(x[0]) + '">' + iniOf(x[0]) + '</i>' + esc(x[0]) + '</span><span>' + x[1][0] + '</span><span>' + x[1][1] + '</span><span>' + x[1][2] + '</span><span class="tt">' + (x[1][0] + x[1][1] + x[1][2]) + '</span></button>'; }).join('') + '</div>' : empty('Pas encore de médailles', 'Les podiums apparaîtront dès les premiers résultats.')) +
      (recs ? '<p class="feedh">Records du groupe</p>' + recs : '') + lb('dp', 'm', 'Rois du D+') + lb('km', 'km', 'Plus gros kilométrage');
  };
  /* Statistiques */
  var smet = 'km';
  B.stats = function () {
    var t = M.tot, ev = t.dp / 8849, now = new Date(), months = [];
    for (var i = 9; i >= 0; i--) { var d = new Date(now.getFullYear(), now.getMonth() - i, 1); months.push({ y: d.getFullYear(), m: d.getMonth(), km: 0, dp: 0 }); }
    var days = {}; M.R.forEach(function (r) { if (!r.done) return; var y = +r.d.slice(0, 4), m = +r.d.slice(5, 7) - 1; months.forEach(function (o) { if (o.y === y && o.m === m) { o.km += r.km * r.res.length; o.dp += r.dp * r.res.length; } }); days[r.d] = (days[r.d] || 0) + r.res.length; });
    var ser = months.map(function (o) { return smet === 'km' ? o.km : o.dp; }), mx = Math.max.apply(null, ser.concat([1]));
    var pk = function (x, w, fill) { return '<g transform="translate(' + x + ',0)"><path d="M0 96 L' + w / 2 + ' 8 L' + w + ' 96Z" fill="rgba(255,255,255,.07)"/><clipPath id="ck' + x + '"><rect x="0" y="' + (96 - 88 * fill).toFixed(1) + '" width="' + w + '" height="100"/></clipPath><path class="evf" clip-path="url(#ck' + x + ')" d="M0 96 L' + w / 2 + ' 8 L' + w + ' 96Z" fill="url(#evg)"/><text x="' + w / 2 + '" y="114" text-anchor="middle" class="evt">' + (fill >= 1 ? 'Everest ✓' : Math.round(fill * 100) + ' %') + '</text></g>'; };
    var full = Math.floor(ev), peaks = ''; for (var q = 0; q < Math.min(full, 6); q++) peaks += pk(10 + q * 100, 110, 1); peaks += pk(10 + Math.min(full, 6) * 100, 110, ev - full);
    var cal = '', start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 7 * 14 + 1); start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
    for (var w = 0; w < 14; w++) for (var dd = 0; dd < 7; dd++) { var day = new Date(start.getFullYear(), start.getMonth(), start.getDate() + w * 7 + dd), iso = day.getFullYear() + '-' + ('0' + (day.getMonth() + 1)).slice(-2) + '-' + ('0' + day.getDate()).slice(-2), n = days[iso] || 0, lv = n ? 5 : 0; cal += '<i class="l' + lv + '" title="' + (n ? n + ' coureur(s) en course le ' + dateTxt(iso, true) : '') + '" style="grid-column:' + (w + 1) + ';grid-row:' + (dd + 1) + '"></i>'; }
    var dist = {}; M.R.forEach(function (r) { if (r.done) dist[r.cat] = (dist[r.cat] || 0) + 1; }); var dk = Object.keys(dist), dn = dk.reduce(function (a, k) { return a + dist[k]; }, 0), C = 2 * Math.PI * 34, acc = 0;
    var donut = dk.map(function (k) { var L = dist[k] / dn * C, s = '<circle cx="45" cy="45" r="34" fill="none" stroke="' + GR[k][0] + '" stroke-width="13" stroke-dasharray="' + Math.max(0, L - 2).toFixed(1) + ' ' + (C - L + 2).toFixed(1) + '" stroke-dashoffset="' + (-acc).toFixed(1) + '"/>'; acc += L; return s; }).join('');
    var pods = 0; Object.keys(M.medals).forEach(function (n) { pods += M.medals[n][0] + M.medals[n][1] + M.medals[n][2]; });
    var maxKm = Math.max.apply(null, M.R.filter(function (r) { return r.done; }).map(function (r) { return r.km; }).concat([0])), maxDp = Math.max.apply(null, M.R.filter(function (r) { return r.done; }).map(function (r) { return r.dp; }).concat([0]));
    $('#v-stats').innerHTML = '<h2 class="t">Statistiques</h2>' + (!t.dep ? empty('Pas encore de statistiques', 'Elles se calculent dès que des résultats sont saisis.') :
      '<div class="kpi k4"><div><small>Distance</small><b>' + nf(t.km) + ' km</b></div><div><small>D+ total</small><b>' + nf(t.dp) + ' m</b></div><div><small>Temps de course</small><b>' + hm(t.t) + '</b></div><div><small>Départs</small><b>' + t.dep + '</b></div></div>' +
      '<div class="cx evc"><div class="ch"><b>Le D+ du groupe</b><small>Everest : 8 849 m</small></div><div class="evn"><b>' + nf(t.dp) + ' m</b><span>soit <strong>' + fr(ev, 2) + ' fois</strong> l\'Everest</span></div><svg viewBox="0 0 ' + (20 + (Math.min(full, 6) + 1) * 100 + 10) + ' 120" class="evs" aria-hidden="true"><defs><linearGradient id="evg" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#7B4DFF"/><stop offset="1" stop-color="#FF3D81"/></linearGradient></defs>' + peaks + '</svg></div>' +
      '<div class="cx"><div class="ch"><b>Par mois</b><span class="seg sm">' + [['km', 'Distance'], ['dp', 'D+']].map(function (s) { return '<button type="button" data-sm="' + s[0] + '" aria-pressed="' + (s[0] === smet) + '">' + s[1] + '</button>'; }).join('') + '</span></div><div class="bars bv">' + months.map(function (o, i) { var v = ser[i]; return '<div><em>' + (v ? nf(v) : '') + '</em><i style="--h:' + Math.max(2, Math.round(v / mx * 120)) + 'px;--d:' + i * 50 + 'ms"></i><span>' + MOIS[o.m].replace('.', '') + '</span></div>'; }).join('') + '</div><p class="bnote">En ' + (smet === 'km' ? 'km' : 'm de D+') + ', tous les coureurs du groupe additionnés.</p></div>' +
      '<div class="cx"><div class="ch"><b>Calendrier des courses</b><small>14 dernières semaines</small></div><div class="cal">' + cal + '</div><div class="cl"><span>Pas de course</span><i></i><span>Jour de course</span><i class="l5"></i></div></div>' +
      (dn ? '<div class="cx"><div class="ch"><b>Les distances courues</b><small>' + dn + ' courses</small></div><div class="dnt"><svg viewBox="0 0 90 90">' + donut + '<text x="45" y="49" text-anchor="middle">' + dn + '</text></svg><div>' + dk.map(function (k) { return '<p><i style="background:' + GR[k][0] + '"></i>' + CATL[k] + '<b>' + dist[k] + '</b></p>'; }).join('') + '</div></div></div>' : '') +
      '<div class="kpi k4"><div><small>Allure moyenne</small><b>' + (t.km ? fP(t.t / t.km) : '—') + ' /km</b></div><div><small>Plus longue course</small><b>' + kmTxt(maxKm) + ' km</b></div><div><small>Plus gros D+ (1 course)</small><b>' + nf(maxDp) + ' m</b></div><div><small>Podiums</small><b>' + pods + '</b></div></div>');
  };
  /* Carte : globe 3D + carte détaillée (OpenFreeMap) */
  var CMODE = 'globe', gsel = null, MLM = null;
  B.carte = function () {
    var withPos = M.R.filter(function (r) { return r.lat != null && r.lon != null; });
    if (!withPos.length) { $('#v-carte').innerHTML = '<h2 class="t">Carte des courses</h2>' + empty('Aucune course placée sur la carte', 'L\'administrateur place chaque course sur la carte quand il l\'ajoute.'); GM = null; MLM = null; return; }
    if (!$('#glm')) {
      $('#v-carte').innerHTML = '<h2 class="t">Carte des courses</h2><div class="seg" id="cmode"><button type="button" data-cm="globe" aria-pressed="true">Globe 3D</button><button type="button" data-cm="map" aria-pressed="false">Carte détaillée</button></div><div class="gmap"><canvas id="glm" aria-label="Globe des courses"></canvas><div class="glc on" id="glmc"></div></div><div class="mlm" id="mlm" hidden></div><div class="gch" id="gch"></div><div class="fc mc" id="mcard"></div>';
    }
    $('#gch').innerHTML = withPos.map(function (r) { return '<button type="button" data-gm="' + r.id + '" aria-pressed="false"><i style="background:' + (r.done ? '#2EE6C8' : '#FF9A3D') + '"></i>' + esc(r.ville || r.n) + '<small>' + kmTxt(r.km) + ' km</small></button>'; }).join('');
    setCMode(CMODE); mapPick(gsel && M.byId[gsel] && M.byId[gsel].lat != null ? gsel : withPos[0].id, true);
  };
  function mapPick(id, first) {
    var r = M.byId[id]; if (!r) return; gsel = id;
    $$('#gch button').forEach(function (b) { b.setAttribute('aria-pressed', String(+b.dataset.gm === id)); });
    $('#mcard').innerHTML = '<p class="k" style="color:var(--mut)">' + (r.done ? 'Terminée' : 'Dans ' + r.dj + ' jours') + ' · ' + esc(r.ville) + ' · ' + dateTxt(r.d, true) + '</p><div class="n" style="font-size:22px">' + esc(r.n) + '</div><p>' + kmTxt(r.km) + ' km · D+ ' + nf(r.dp) + ' m' + (r.done && r.res[0] ? ' · ' + medal(1, 13) + ' ' + esc(r.res[0].nom) + ' ' + fT(r.res[0].t) : ' · ' + r.ins.length + ' inscrits') + '</p><button class="btn" type="button" data-act="' + r.id + '">' + (r.done ? 'Voir le récap' : 'Voir la fiche') + '</button>';
    $('#glmc').innerHTML = '<b>' + esc(r.ville || r.n) + '</b><small>' + fr(Math.abs(r.lat), 2) + '° ' + (r.lat >= 0 ? 'N' : 'S') + ' · ' + fr(Math.abs(r.lon), 2) + '° ' + (r.lon >= 0 ? 'E' : 'O') + '</small>';
    if (CMODE === 'globe') { var g = globeMap(); if (g) g.go(r, first); }
    else if (MLM) MLM.flyTo({ center: [r.lon, r.lat], zoom: 11, speed: 1.2 });
  }
  function setCMode(m) {
    CMODE = m; $$('#cmode button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.cm === m)); });
    $('#v-carte .gmap').hidden = m !== 'globe'; $('#mlm').hidden = m !== 'map';
    if (m === 'map') { if (!MLM) MLM = mkMap($('#mlm'), function (r) { return popHTML(r); }, false); else MLM.resize(); }
  }
  function popHTML(r) { return '<div class="mpop"><small>' + (r.done ? 'Terminée' : 'Dans ' + r.dj + ' jours') + ' · ' + dateTxt(r.d, true) + '</small><b>' + esc(r.n) + '</b><span>' + esc(r.ville) + ' · ' + kmTxt(r.km) + ' km · D+ ' + nf(r.dp) + ' m</span>' + (r.done && r.res[0] ? '<span>' + medal(1, 13) + ' ' + esc(r.res[0].nom) + ' · ' + fT(r.res[0].t) + '</span>' : '') + '<button type="button" class="btn" data-act="' + r.id + '">' + (r.done ? 'Voir le récap' : 'Voir la fiche') + '</button></div>'; }
  function mkMap(el, popup, admin) {
    if (typeof maplibregl === 'undefined' || !el) { if (el) el.innerHTML = '<p class="xnote" style="padding:16px">La carte ne peut pas s\'afficher sur cet appareil.</p>'; return null; }
    var map; try { map = new maplibregl.Map({ container: el, style: CFG.mapStyle, center: [2.4, 46.6], zoom: 4.6, attributionControl: false, dragRotate: false, pitchWithRotate: false }); } catch (e) { el.innerHTML = '<p class="xnote" style="padding:16px">La carte ne peut pas s\'afficher sur cet appareil.</p>'; return null; }
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
    map.addControl(new maplibregl.AttributionControl({ compact: true }), 'bottom-right');
    map.touchZoomRotate.disableRotation();
    map._mk = {};
    var pts = M.R.filter(function (r) { return r.lat != null && r.lon != null; });
    pts.forEach(function (r) {
      var d = document.createElement('div'); d.className = 'mpin ' + (r.done ? 'd' : 'u'); d.innerHTML = '<span></span><b>' + kmTxt(r.km) + '</b>';
      map._mk[r.id] = new maplibregl.Marker({ element: d, anchor: 'bottom' }).setLngLat([r.lon, r.lat]).setPopup(new maplibregl.Popup({ offset: 30, closeButton: false, maxWidth: '250px' }).setHTML(popup(r))).addTo(map);
    });
    map.on('load', function () { if (pts.length > 1) { var b = new maplibregl.LngLatBounds(); pts.forEach(function (r) { b.extend([r.lon, r.lat]); }); map.fitBounds(b, { padding: 50, maxZoom: 11, duration: 0 }); } else if (pts.length) map.jumpTo({ center: [pts[0].lon, pts[0].lat], zoom: 11 }); });
    return map;
  }
  window.APPMAP = { mk: mkMap };
  B.galerie = function () {
    $('#v-galerie').innerHTML = '<h2 class="t">Galerie photos</h2>' + empty('Les albums arrivent bientôt', 'Les photos de chaque course seront ajoutées ici par l\'administrateur et les encadrants.');
  };

  /* ---------- Clics généraux ---------- */
  document.addEventListener('click', async function (e) {
    var t = e.target, x;
    if ((x = t.closest('[data-go]'))) { e.stopPropagation(); e.preventDefault(); await toggleGo(+x.dataset.go, x); return; }
    if ((x = t.closest('[data-act]'))) { openAct(+x.dataset.act, x.dataset.arn); return; }
    if ((x = t.closest('[data-prof]'))) { openProf(x.dataset.prof); return; }
    if ((x = t.closest('[data-v2]'))) { closeAct(); show(x.dataset.v2); return; }
    if (t.closest('[data-me]')) { openMe(); return; }
    if (t.closest('[data-adm]')) { if (window.ADMIN) window.ADMIN.open(); return; }
    if ((x = t.closest('[data-f]'))) { cfil = x.dataset.f; B.courses(); return; }
    if ((x = t.closest('[data-sm]'))) { smet = x.dataset.sm; var y = $('#v-stats').scrollTop; B.stats(); $('#v-stats').scrollTop = y; return; }
    if ((x = t.closest('[data-gm]'))) { mapPick(+x.dataset.gm); return; }
    if ((x = t.closest('[data-cm]'))) { setCMode(x.dataset.cm); if (x.dataset.cm === 'globe' && gsel) mapPick(gsel, true); return; }
  });
  document.addEventListener('keydown', function (e) { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('[data-go]')) { e.preventDefault(); e.target.click(); } if (e.key === 'Escape') { if (!$('#sheet').hidden) closeSheet(); else if (!$('#act').hidden) closeAct(); } });
  async function toggleGo(id, el) {
    var r = M.byId[id]; if (!r) return; var on = amIn(r);
    var res = on ? await sb.from('inscriptions').delete().eq('course_id', id).eq('profil_id', S.user.id) : await sb.from('inscriptions').insert({ course_id: id, profil_id: S.user.id });
    if (res.error) { toast(errTxt(res.error)); return; }
    if (!on) confetti(el); toast(on ? 'Inscription retirée' : 'Inscrit à ' + r.n); await refresh();
  }

  /* =====================================================================
     DÉTAIL : récap, fiche à venir, profil, mon espace, ajout de temps, outils Pro 2
     ===================================================================== */
  var ACT = null;

  /* =====================================================================
     VUE D'UN MEMBRE (pour l'admin) : le site exactement comme il le voit,
     en lecture seule. Rien n'est envoyé à la base pendant cette vue.
     ===================================================================== */
  var VIEW = null;
  function viewAs(pid) {
    if (VIEW || !(S.me && S.me.role === 'admin' && S.aal === 'aal2')) return;
    var p = S.profils.filter(function (x) { return x.id === pid; })[0]; if (!p || p.statut !== 'actif') return;
    VIEW = { me: S.me, user: S.user, aal: S.aal, res: S.res };
    S.me = Object.assign({}, p); S.user = { id: p.id }; S.aal = 'aal1';
    S.res = VIEW.res.filter(function (r) { return r.valide || r.coureur_id === p.id; });   /* ce que la base lui montre */
    build(); if (window.ADMIN) window.ADMIN.close(); closeAct(); closeSheet(); enterUI();
    var b = document.createElement('div'); b.className = 'apb vab'; b.id = 'vab'; b.setAttribute('role', 'region'); b.setAttribute('aria-label', 'Vue d\'un membre');
    b.innerHTML = '<b>Vue de ' + esc(nameOf(p)) + '</b><span>' + RL[p.role].n + ' · lecture seule</span><button type="button" class="apx" id="vabx">Revenir à la console</button>';
    document.body.appendChild(b); $('#vabx').addEventListener('click', stopView);
    toast('Tu vois le site exactement comme ' + nameOf(p));
  }
  function stopView() {
    if (!VIEW) return; var pid = S.user.id;
    S.me = VIEW.me; S.user = VIEW.user; S.aal = VIEW.aal; S.res = VIEW.res; VIEW = null;
    var b = $('#vab'); if (b) b.remove();
    closeAct(); closeSheet(); build(); enterUI();
    if (window.ADMIN) Promise.resolve(window.ADMIN.open('users')).then(function () { if (window.ADMIN.drawer) window.ADMIN.drawer(pid); });
  }
  var WRITES = '[data-go],[data-bravo],[data-delcom],[data-val],[data-delres],[data-export]';
  var roMsg = function () { toast('Vue de ' + nameOf(S.me) + ' : lecture seule, rien n\'est enregistré.'); };
  document.addEventListener('click', function (e) {
    if (!VIEW) return;
    if (e.target.closest('#slog')) { e.preventDefault(); e.stopImmediatePropagation(); stopView(); return; }
    if (e.target.closest(WRITES)) { e.preventDefault(); e.stopImmediatePropagation(); roMsg(); }
  }, true);
  document.addEventListener('submit', function (e) { if (!VIEW) return; e.preventDefault(); e.stopImmediatePropagation(); roMsg(); }, true);
  function setHead(title, tag, globe) { $('#att').textContent = title; $('#atg').textContent = tag; $('#glw').hidden = !globe; $('#act').hidden = false; $('#acs').scrollTop = 0; }
  function openAct(id, arn) {
    var r = M.byId[id]; if (!r) return; var mine = -1; r.res.forEach(function (x, k) { if (x.pid === S.user.id) mine = k; });
    ACT = { kind: r.done ? 'race' : 'up', id: id, j: arn !== undefined ? +arn : (mine >= 0 ? mine : 0) };
    var globe = r.lat != null && r.lon != null;
    setHead(r.n, r.done ? 'Récap' : 'À venir', globe); renderAct();
    if (globe) { var g = globeAct(); if (g) g.go(r, true); else $('#glw').hidden = true; }
  }
  function openProf(pid) { ACT = { kind: 'prof', pid: pid }; var m = M.members.filter(function (x) { return x.p.id === pid; })[0]; setHead(m ? m.n : 'Profil', 'Profil', false); renderAct(); }
  function openMe() { ACT = { kind: 'me' }; setHead('Mon espace', RL[S.me.role].s, false); renderAct(); }
  function openAdd(cid) { ACT = { kind: 'add', cid: cid || null }; setHead('Ajouter mon temps', 'Temps', false); renderAct(); }
  function openP2(tab) { ACT = { kind: 'p2', tab: tab || 'val' }; setHead('Outils Pro 2', 'Pro 2', false); renderAct(); }
  function closeAct() { $('#act').hidden = true; ACT = null; }
  function renderAct() { if (!ACT) return; ({ race: rRace, up: rUp, prof: rProf, me: rMe, add: rAdd, p2: rP2 })[ACT.kind](); }

  function podium(r) {
    var ord = [1, 0, 2], hh = [64, 92, 46];
    return '<div class="pod">' + ord.map(function (o, v) { var x = r.res[o]; if (!x) return '<div></div>'; return '<div class="pc' + (o + 1) + '" style="--d:' + (0.2 + v * 0.15).toFixed(2) + 's"><span class="pmd">' + medal(o + 1, o ? 34 : 44) + '</span><i style="--c:' + colOf(x.nom) + '">' + iniOf(x.nom) + '</i><b>' + esc(x.nom) + '</b><em>' + fT(x.t) + '</em><span class="bx" style="height:' + hh[v] + 'px">' + (o + 1) + '</span></div>'; }).join('') + '</div>';
  }
  function comBlock(r) {
    var mine = r.bravos.some(function (b) { return b.profil_id === S.user.id; });
    return '<div class="cx kd"><div class="kdr"><b>♥ ' + r.bravos.length + ' bravo' + (r.bravos.length > 1 ? 's' : '') + '</b><button class="btn' + (mine ? ' on' : '') + '" type="button" data-bravo="' + r.id + '">' + (mine ? 'Bravo envoyé ✓' : 'Bravo') + '</button></div>' +
      r.coms.map(function (c) { var p = M.people[c.profil_id], n = p ? nameOf(p) : '?'; return '<div class="cm"><span class="a" style="--c:' + colOf(n) + '">' + iniOf(n) + '</span><p><b>' + esc(n) + '</b>' + esc(c.texte) + '</p>' + (c.profil_id === S.user.id || (S.me.role === 'admin' && S.aal === 'aal2') ? '<button type="button" class="lk dl" data-delcom="' + c.id + '" aria-label="Supprimer le commentaire">✕</button>' : '') + '</div>'; }).join('') +
      '<form class="cmf" data-com="' + r.id + '"><input class="in" maxlength="500" placeholder="Ajouter un commentaire…" aria-label="Commentaire"><button class="btn" type="submit">Envoyer</button></form></div>';
  }
  function rRace() {
    var r = M.byId[ACT.id]; if (!r) { closeAct(); return; }
    if (!r.res.length) { $('#acb').innerHTML = '<div class="ah"><p class="k">Terminée · ' + esc(r.ville) + ' · ' + dateTxt(r.d, true) + '</p><h2>' + esc(r.n) + '</h2></div>' + empty('Résultats pas encore saisis', isRunner() ? 'Ajoute ton temps : il sera visible après validation.' : 'Les temps apparaîtront ici dès qu\'ils seront saisis.') + (isRunner() ? '<button class="cta" type="button" data-add="' + r.id + '">Ajouter mon temps</button>' : '') + comBlock(r); return; }
    var j = Math.min(ACT.j, r.res.length - 1), x = r.res[j], lead = r.res[0].t, bg = best(r.cat), isRec = bg && bg.r === r && r.cat !== 'autre', pb = x.pid ? pbOf(x.pid, r.cat) : null, isPb = pb && pb.r === r && r.cat !== 'autre';
    var badges = (j < 3 ? '<span class="bd b' + (j + 1) + '">' + medal(j + 1, 16) + ['Médaille d\'or', 'Médaille d\'argent', 'Médaille de bronze'][j] + '</span>' : '<span class="bd">' + (j + 1) + 'e sur ' + r.res.length + '</span>') + (j === 0 && isRec ? '<span class="bd rec">🏆 Record du groupe</span>' : '') + (isPb ? '<span class="bd pbb">★ Record perso</span>' : '');
    var hasMine = r.res.some(function (y) { return y.pid === S.user.id; }) || S.res.some(function (y) { return y.course_id === r.id && y.coureur_id === S.user.id; });
    $('#acb').innerHTML = '<div class="ah"><p class="k">Terminée · ' + esc(r.ville) + ' · ' + dateTxt(r.d, true) + '</p><h2>' + esc(r.n) + '</h2><p class="ter">' + CATL[r.cat] + (r.desc ? ' · ' + esc(r.desc) : '') + ' · ' + r.res.length + ' coureur' + (r.res.length > 1 ? 's' : '') + ' du groupe</p></div>' +
      '<div class="cx podw"><div class="ch"><b>Le podium</b><small>' + CATL[r.cat] + '</small></div>' + podium(r) + '</div>' +
      '<p class="feedh">Les stats de…</p><div class="rch" role="group" aria-label="Choisir un coureur">' + r.res.map(function (y, k) { return '<button type="button" data-rn="' + k + '" aria-pressed="' + (k === j) + '">' + (k < 3 ? medal(k + 1, 13) : '') + '<span>' + esc(y.nom) + '</span><em>' + fT(y.t) + '</em></button>'; }).join('') + '</div>' +
      '<div class="bdg">' + badges + '</div>' +
      '<div class="hs"><div><small>Distance</small><b>' + kmTxt(r.km) + '<u>km</u></b></div><div><small>Allure moy.</small><b>' + fP(x.t / r.km) + '<u>/km</u></b></div><div><small>Temps</small><b>' + fT(x.t) + '</b></div></div>' +
      '<div class="sg">' + [['D+ total', nf(r.dp) + ' m', '↗'], ['Vitesse moy.', fr(r.km / (x.t / 3600)) + ' km/h', '»'], ['Écart au 1er', j ? '+' + fT(x.t - lead) : 'Vainqueur', '⏱'], ['Classement', (j + 1) + ' / ' + r.res.length, '★']].map(function (y, k) { return '<div style="--d:' + (0.05 + k * 0.04).toFixed(2) + 's"><i>' + y[2] + '</i><small>' + y[0] + '</small><b>' + y[1] + '</b></div>'; }).join('') + '</div>' +
      '<div class="gdp"><span>D+ cumulé de tout le groupe sur cette course</span><b>' + nf(r.dp * r.res.length) + ' m</b></div>' +
      '<div class="cx gpxs">' + ico('upload') + '<div><b>Tracé, profil d\'altitude, temps au km</b><small>Disponibles quand le fichier GPX de la course sera ajouté (prochaine étape).</small></div></div>' +
      '<div class="cx"><div class="ch"><b>Classement du groupe</b><small>' + r.res.length + ' arrivées</small></div>' + r.res.map(function (y, k) { return '<button class="rk' + (k === j ? ' me' : '') + '" type="button" data-rn="' + k + '"><span class="pos">' + (k < 3 ? medal(k + 1, 24) : '<b>' + (k + 1) + '</b>') + '</span><span class="a" style="--c:' + colOf(y.nom) + '">' + iniOf(y.nom) + '</span><div><strong>' + esc(y.nom) + '</strong><small>' + fP(y.t / r.km) + ' /km' + (k === 0 && isRec ? ' · <span class="pr">Record du groupe</span>' : '') + '</small></div><em>' + fT(y.t) + '<small>' + (k ? '+' + fT(y.t - lead) : 'Vainqueur') + '</small></em></button>'; }).join('') + '</div>' +
      (!hasMine && isRunner() ? '<button class="more" type="button" data-add="' + r.id + '">J\'ai couru cette course : ajouter mon temps</button>' : '') +
      comBlock(r);
  }
  function rUp() {
    var r = M.byId[ACT.id], on = amIn(r);
    $('#acb').innerHTML = '<div class="ah"><p class="k">À venir · ' + esc(r.ville) + ' · ' + dateTxt(r.d, true) + '</p><h2>' + esc(r.n) + '</h2><p class="ter">' + CATL[r.cat] + (r.desc ? ' · ' + esc(r.desc) : '') + '</p></div>' +
      '<div class="cdw"><div><b>' + r.dj + '</b><small>jour' + (r.dj > 1 ? 's' : '') + '</small></div><div><b>' + kmTxt(r.km) + '</b><small>km</small></div><div><b>' + nf(r.dp) + '</b><small>m de D+</small></div><div><b>' + r.ins.length + '</b><small>inscrit' + (r.ins.length > 1 ? 's' : '') + '</small></div></div>' +
      (isRunner() ? '<button class="btn gob' + (on ? ' on' : '') + '" type="button" data-go="' + r.id + '">' + (on ? 'Tu y vas ✓ (toucher pour annuler)' : 'J\'y vais') + '</button>' : '') +
      '<div class="cx"><div class="ch"><b>Qui y va ?</b><small>' + r.ins.length + ' inscrit' + (r.ins.length > 1 ? 's' : '') + '</small></div>' + (r.ins.length ? '<div class="wg">' + r.ins.map(function (x) { var p = M.people[x.profil_id], n = p ? nameOf(p) : '?'; return '<span><i style="--c:' + colOf(n) + '">' + iniOf(n) + '</i>' + esc(n.split(' ')[0]) + '</span>'; }).join('') + '</div>' : '<p class="xnote" style="margin:0">Personne pour l\'instant.</p>') + '</div>' + comBlock(r);
  }
  function rProf() {
    var m = M.members.filter(function (x) { return x.p.id === ACT.pid; })[0]; if (!m) { $('#acb').innerHTML = empty('Profil introuvable', ''); return; }
    var md = M.medals[m.n] || [0, 0, 0], now = new Date(), mk = [];
    for (var i = 9; i >= 0; i--) { var d = new Date(now.getFullYear(), now.getMonth() - i, 1); mk.push({ y: d.getFullYear(), m: d.getMonth(), v: 0 }); }
    m.races.forEach(function (x) { var y = +x.r.d.slice(0, 4), mo = +x.r.d.slice(5, 7) - 1; mk.forEach(function (o) { if (o.y === y && o.m === mo) o.v += x.r.km; }); });
    var mx = Math.max.apply(null, mk.map(function (o) { return o.v; }).concat([1]));
    $('#acb').innerHTML = '<div class="pf"><div class="pfa" style="--c:' + m.col + '">' + m.ini + '</div><h2>' + esc(m.n) + '</h2><p>' + rbadge(m.p.role) + ' ' + m.c + ' course' + (m.c > 1 ? 's' : '') + ' avec le groupe</p></div>' +
      '<div class="cab">' + [0, 1, 2].map(function (q2) { return '<div class="' + (md[q2] ? '' : 'off') + '" style="--d:' + (0.15 + q2 * 0.12).toFixed(2) + 's">' + medal(q2 + 1, 40) + '<b>' + md[q2] + '</b><small>' + ['Or', 'Argent', 'Bronze'][q2] + '</small></div>'; }).join('') + '</div>' +
      '<div class="hs"><div><small>Distance</small><b>' + nf(m.km) + '<u>km</u></b></div><div><small>D+ total</small><b>' + nf(m.dp) + '<u>m</u></b></div><div><small>Temps</small><b>' + (m.t >= 3600 ? Math.round(m.t / 3600) + '<u>h</u>' : Math.round(m.t / 60) + '<u>min</u>') + '</b></div></div>' +
      '<div class="sg">' + [['Allure moyenne', m.km ? fP(m.t / m.km) + ' /km' : '—', '»'], ['Courses', m.c, '⚑'], ['D+ moyen / course', m.c ? nf(m.dp / m.c) + ' m' : '—', '↗'], ['Podiums', md[0] + md[1] + md[2], '★']].map(function (y, q2) { return '<div style="--d:' + (0.05 + q2 * 0.04).toFixed(2) + 's"><i>' + y[2] + '</i><small>' + y[0] + '</small><b>' + y[1] + '</b></div>'; }).join('') + '</div>' +
      '<div class="cx"><div class="ch"><b>Records personnels</b></div><div class="pbs">' + ['5', '10', 'semi', 'marathon'].map(function (c) { var b = pbOf(m.p.id, c); return '<div class="' + (b ? '' : 'off') + '"><small>' + CATL[c] + '</small><b>' + (b ? fT(b.t) : '—') + '</b><span>' + (b ? esc(b.r.n) : 'Pas encore couru') + '</span></div>'; }).join('') + '</div></div>' +
      '<div class="cx"><div class="ch"><b>Kilomètres par mois</b></div><div class="bars bv sm2">' + mk.map(function (o, q2) { return '<div><i style="--h:' + Math.max(2, Math.round(o.v / mx * 90)) + 'px;--d:' + q2 * 50 + 'ms;background:linear-gradient(' + m.col + ',#2a1a4a)"></i><span>' + MOIS[o.m].charAt(0).toUpperCase() + '</span></div>'; }).join('') + '</div></div>' +
      '<div class="cx"><div class="ch"><b>Ses courses</b><small>' + m.c + '</small></div>' + (m.races.length ? m.races.map(function (x) { var r = x.r; return '<button class="rk" type="button" data-act="' + r.id + '" data-arn="' + x.q + '"><span class="pos">' + (x.q < 3 ? medal(x.q + 1, 24) : '<b>' + (x.q + 1) + 'e</b>') + '</span><span class="a" style="' + gv(GR[r.cat]) + ';background:linear-gradient(135deg,var(--g1),var(--g2))">' + kmTxt(r.km) + '</span><div><strong>' + esc(r.n) + '</strong><small>' + esc(r.ville) + ' · ' + dateTxt(r.d, true) + ' · D+ ' + nf(r.dp) + ' m</small></div><em>' + fT(x.t) + '<small>' + fP(x.t / r.km) + ' /km</small></em></button>'; }).join('') : '<p class="xnote" style="margin:4px 2px">Pas encore de résultat.</p>') + '</div>';
  }
  function rMe() {
    var me = S.me, r = me.role, m = M.members.filter(function (x) { return x.p.id === me.id; })[0] || { km: 0, dp: 0, c: 0, races: [], n: nameOf(me) }, md = M.medals[nameOf(me)] || [0, 0, 0];
    var myRes = S.res.filter(function (x) { return x.coureur_id === me.id; }), pend = myRes.filter(function (x) { return !x.valide; }), nx = nextRace();
    var tile = function (ic, t, s, attr, cls) { return '<button class="mf ' + (cls || '') + '" type="button" ' + (attr || '') + '>' + ico(ic) + '<b>' + t + '</b><small>' + s + '</small></button>'; };
    $('#acb').innerHTML = '<div class="meh" style="--rc:' + RL[r].c + '"><div class="mea">' + iniOf(nameOf(me)) + '</div><div><h2>' + esc(nameOf(me)) + '</h2><p>' + rbadge(r) + ' ' + RL[r].n + ' · identifiant <b>' + esc(me.identifiant) + '</b></p></div></div>' +
      (isRunner() ? '<nav class="mnav" aria-label="Sections"><button type="button" data-mj="mdb">Tableau de bord</button><button type="button" data-mj="mfx">Fonctionnalités</button><button type="button" data-mj="mif">Mes infos</button><button type="button" data-mj="msc">Sécurité</button></nav>' +
      '<section id="mdb"><p class="feedh">Mon tableau de bord</p><div class="kpi k4"><div><small>Mes courses</small><b>' + m.c + '</b></div><div><small>Distance</small><b>' + nf(m.km) + ' km</b></div><div><small>D+ total</small><b>' + nf(m.dp) + ' m</b></div><div><small>Podiums</small><b>' + (md[0] + md[1] + md[2]) + '</b></div></div>' +
      (nx ? '<button class="fc up" type="button" data-act="' + nx.id + '"><div class="upt"><div><p class="k" style="color:var(--mut)">' + (amIn(nx) ? 'Ta prochaine course' : 'Prochaine course du groupe') + '</p><div class="n" style="font-size:20px">' + esc(nx.n) + '</div><p>' + esc(nx.ville) + ' · ' + nx.f + ' · ' + kmTxt(nx.km) + ' km</p></div><div class="cd"><b>' + (nx.dj ? 'J-' + nx.dj : 'Auj.') + '</b></div></div></button>' : '') +
      '<div class="cab sm">' + [0, 1, 2].map(function (q2) { return '<div class="' + (md[q2] ? '' : 'off') + '">' + medal(q2 + 1, 28) + '<b>' + md[q2] + '</b></div>'; }).join('') + '</div>' +
      (pend.length ? '<div class="lockc">' + ico('clock') + '<div><b>' + pend.length + ' temps en attente de validation</b><small>' + pend.map(function (x) { var c = S.courses.filter(function (y) { return y.id === x.course_id; })[0]; return esc(c ? c.nom : '?') + ' (' + fT(sec(x.temps)) + ')'; }).join(', ') + '</small></div></div>' : '') + '</section>' +
      '<section id="mfx"><p class="feedh">Mes fonctionnalités</p><div class="mfg">' + tile('clock', 'Ajouter mon temps', 'Après une course', 'data-add=""') + tile('flag', 'Mes inscriptions', M.R.filter(function (x) { return !x.done && amIn(x); }).length + ' course(s) à venir', 'data-v2="courses"') + tile('star', 'Mes records', 'Records perso', m.p ? 'data-prof="' + me.id + '"' : 'data-v2="records"') + tile('key', 'Mot de passe', 'Le changer', 'data-mj="msc"') + '</div>' +
      '<div class="lockc">' + ico('check') + '<div><b>Tes temps sont vérifiés</b><small>Un temps que tu ajoutes est visible par le groupe après validation par l\'administrateur.</small></div></div></section>' : '<div class="lockc vis">' + ico('site') + '<div><b>Profil Visiteur</b><small>Tu suis le groupe : tu vois les courses, les résultats, les médailles et la carte, et tu peux envoyer des bravos et des commentaires. Pour courir avec le groupe (temps, « J\'y vais »), demande le profil Coureur à l\'administrateur.</small></div></div>') +
      '<section id="mif"><p class="feedh">Mes informations</p><form class="cx inf" data-meinfo><div class="two"><div><label class="lb" for="mp">Prénom</label><input class="in" id="mp" value="' + esc(me.prenom) + '" maxlength="40"></div><div><label class="lb" for="mn">Nom</label><input class="in" id="mn" value="' + esc(me.nom) + '" maxlength="40"></div></div><div class="ir"><small>Identifiant</small><b>' + esc(me.identifiant) + '</b></div><div class="ir col"><small>Profil</small><p>' + rbadge(r) + ' ' + RL[r].n + '</p><span class="lk2">' + ico('lock') + 'Seul l\'administrateur peut changer ton profil</span></div><button class="btn" type="submit">Enregistrer</button></form></section>' +
      '<section id="msc"><p class="feedh">Sécurité et données</p><form class="cx inf" data-mepw><label class="lb" for="mw1">Nouveau mot de passe</label><input class="in" id="mw1" type="password" autocomplete="new-password" placeholder="8 caractères, lettres et chiffres"><label class="lb" for="mw2">Confirme-le</label><input class="in" id="mw2" type="password" autocomplete="new-password"><button class="btn" type="submit">Changer mon mot de passe</button></form>' +
      '<div class="dg"><button type="button" class="more" data-export>Télécharger mes données</button><button type="button" class="more dng2" data-delme>Supprimer mon compte</button></div></section>';
  }
  function rAdd() {
    var mine = {}; S.res.forEach(function (x) { if (x.coureur_id === S.user.id) mine[x.course_id] = 1; });
    var opts = M.R.filter(function (r) { return (r.done || r.dj <= 0) && !mine[r.id]; });
    $('#acb').innerHTML = '<div class="ah"><h2>Ajouter mon temps</h2><p class="ter">Ton temps sera visible après validation par un encadrant ou l\'administrateur.</p></div>' + (opts.length ?
      '<form class="cx inf" data-addtime><label class="lb" for="at-c">Course</label><select class="in" id="at-c">' + opts.map(function (r) { return '<option value="' + r.id + '"' + (ACT.cid === r.id ? ' selected' : '') + '>' + esc(r.n) + ' · ' + dateTxt(r.d, true) + ' · ' + kmTxt(r.km) + ' km</option>'; }).join('') + '</select><label class="lb" for="at-t">Mon temps</label><input class="in" id="at-t" inputmode="numeric" placeholder="ex. 44:10 ou 1:38:05" autocomplete="off"><p class="err" id="at-e" role="alert"></p><button class="cta" type="submit">Envoyer mon temps</button></form>' : empty('Aucune course à compléter', 'Tu as déjà un temps pour chaque course passée.'));
  }
  function rP2() {
    var tab = ACT.tab, pend = S.res.filter(function (x) { return !x.valide; });
    var h = '<div class="seg">' + [['val', 'À valider (' + pend.length + ')'], ['saisie', 'Saisir'], ['ins', 'Inscriptions']].map(function (s) { return '<button type="button" data-p2="' + s[0] + '" aria-pressed="' + (s[0] === tab) + '">' + s[1] + '</button>'; }).join('') + '</div>';
    if (tab === 'val') h += pend.length ? pend.map(function (x) { var c = S.courses.filter(function (y) { return y.id === x.course_id; })[0], p = M.people[x.coureur_id]; return '<div class="ar"><div><b>' + esc(p ? nameOf(p) : x.nom_coureur) + ' · ' + fT(sec(x.temps)) + '</b><small>' + esc(c ? c.nom + ' · ' + dateTxt(c.date_course, true) : '?') + '</small></div><button class="mini y" type="button" data-val="' + x.id + '">Valider</button><button class="mini n" type="button" data-delres="' + x.id + '">Refuser</button></div>'; }).join('') : empty('Rien à valider', 'Les temps envoyés par les membres apparaîtront ici.');
    if (tab === 'saisie') { var opts = M.R.filter(function (r) { return r.done || r.dj <= 0; }); h += opts.length ? '<form class="cx inf" data-p2save><label class="lb" for="ps-c">Course</label><select class="in" id="ps-c">' + opts.map(function (r) { return '<option value="' + r.id + '">' + esc(r.n) + ' · ' + dateTxt(r.d, true) + '</option>'; }).join('') + '</select><label class="lb" for="ps-m">Coureur</label><select class="in" id="ps-m"><option value="">— Autre (nom libre) —</option>' + M.members.map(function (m) { return '<option value="' + m.p.id + '">' + esc(m.n) + '</option>'; }).join('') + '</select><label class="lb" for="ps-n">Nom (si pas de compte)</label><input class="in" id="ps-n" placeholder="ex. Léa R." maxlength="40"><label class="lb" for="ps-t">Temps</label><input class="in" id="ps-t" placeholder="ex. 44:10 ou 1:38:05" autocomplete="off"><p class="err" id="ps-e" role="alert"></p><button class="cta" type="submit">Enregistrer (validé)</button></form>' : empty('Aucune course passée', ''); }
    if (tab === 'ins') { var up = M.R.filter(function (r) { return !r.done; }); h += up.length ? up.map(function (r) { return '<div class="cx"><div class="ch"><b>' + esc(r.n) + '</b><small>' + dateTxt(r.d, true) + ' · ' + r.ins.length + ' inscrit(s)</small></div>' + (r.ins.length ? '<div class="wg">' + r.ins.map(function (x) { var p = M.people[x.profil_id], n = p ? nameOf(p) : '?'; return '<span><i style="--c:' + colOf(n) + '">' + iniOf(n) + '</i>' + esc(n.split(' ')[0]) + '</span>'; }).join('') + '</div>' : '<p class="xnote" style="margin:0">Personne pour l\'instant.</p>') + '</div>'; }).join('') : empty('Aucune course à venir', ''); }
    $('#acb').innerHTML = h;
  }
  $('#axb').addEventListener('click', closeAct);
  $('#acb').addEventListener('click', async function (e) {
    var t = e.target, x;
    if ((x = t.closest('[data-rn]')) && ACT && ACT.kind === 'race') { e.stopPropagation(); ACT.j = +x.dataset.rn; var y = $('#acs').scrollTop; renderAct(); $('#acs').scrollTop = y; return; }
    if ((x = t.closest('[data-mj]'))) { var s = $('#' + x.dataset.mj); if (s) $('#acs').scrollTo({ top: s.offsetTop - 120, behavior: reduce ? 'auto' : 'smooth' }); return; }
    if ((x = t.closest('[data-add]'))) { e.stopPropagation(); openAdd(x.dataset.add ? +x.dataset.add : null); return; }
    if ((x = t.closest('[data-p2]'))) { e.stopPropagation(); openP2(x.dataset.p2); return; }
    if ((x = t.closest('[data-bravo]'))) { var cid = +x.dataset.bravo, r = M.byId[cid], mine = r.bravos.some(function (b) { return b.profil_id === S.user.id; }); var rq = mine ? await sb.from('bravos').delete().eq('course_id', cid).eq('profil_id', S.user.id) : await sb.from('bravos').insert({ course_id: cid, profil_id: S.user.id }); if (rq.error) toast(errTxt(rq.error)); else { if (!mine) confetti(x); await keepScroll(refresh); } return; }
    if ((x = t.closest('[data-delcom]'))) { var d = await sb.from('commentaires').delete().eq('id', +x.dataset.delcom); if (d.error) toast(errTxt(d.error)); else await keepScroll(refresh); return; }
    if ((x = t.closest('[data-val]'))) { var v = await sb.from('resultats').update({ valide: true, source: 'encadrant', saisi_par: S.user.id }).eq('id', +x.dataset.val); if (v.error) toast(errTxt(v.error)); else { toast('Temps validé'); await keepScroll(refresh); } return; }
    if ((x = t.closest('[data-delres]'))) { if (x.dataset.sure !== '1') { x.dataset.sure = '1'; x.textContent = 'Confirmer'; x.classList.add('cf'); return; } var dl = await sb.from('resultats').delete().eq('id', +x.dataset.delres); if (dl.error) toast(errTxt(dl.error)); else { toast('Temps refusé'); await keepScroll(refresh); } return; }
    if (t.closest('[data-export]')) { exportMe(); return; }
    if ((x = t.closest('[data-delme]'))) { toast('Pour supprimer ton compte, demande à l\'administrateur : il le fait en un clic.'); return; }
  });
  async function keepScroll(fn) { var y = $('#acs').scrollTop; await fn(); $('#acs').scrollTop = y; }
  $('#acb').addEventListener('submit', async function (e) {
    e.preventDefault(); var f = e.target, btn = f.querySelector('[type=submit]');
    try {
      busy(btn, true);
      if (f.dataset.com) { var inp = f.querySelector('input'), tx = inp.value.trim(); if (!tx) return; var c = await sb.from('commentaires').insert({ course_id: +f.dataset.com, profil_id: S.user.id, texte: tx }); if (c.error) return toast(errTxt(c.error)); inp.value = ''; await keepScroll(refresh); return; }
      if (f.hasAttribute('data-addtime')) { var cid = +$('#at-c').value, s = parseTime($('#at-t').value); if (!s) { $('#at-e').textContent = 'Écris ton temps comme 44:10 ou 1:38:05.'; return; } var a = await sb.from('resultats').insert({ course_id: cid, coureur_id: S.user.id, nom_coureur: nameOf(S.me), temps: ivOf(s), valide: false, source: 'membre' }); if (a.error) { $('#at-e').textContent = /duplicate|unique/i.test(a.error.message) ? 'Un temps existe déjà à ton nom pour cette course.' : errTxt(a.error); return; } toast('Temps envoyé : en attente de validation'); await refresh(); openMe(); return; }
      if (f.hasAttribute('data-p2save')) { var cid2 = +$('#ps-c').value, pid = $('#ps-m').value || null, nm = pid ? nameOf(M.people[pid]) : $('#ps-n').value.trim(), s2 = parseTime($('#ps-t').value); if (!nm) { $('#ps-e').textContent = 'Choisis un coureur ou écris son nom.'; return; } if (!s2) { $('#ps-e').textContent = 'Écris le temps comme 44:10 ou 1:38:05.'; return; } var b = await sb.from('resultats').insert({ course_id: cid2, coureur_id: pid, nom_coureur: nm, temps: ivOf(s2), valide: true, source: 'encadrant', saisi_par: S.user.id }); if (b.error) { $('#ps-e').textContent = /duplicate|unique/i.test(b.error.message) ? 'Ce coureur a déjà un temps pour cette course.' : errTxt(b.error); return; } toast('Résultat enregistré'); f.reset(); await keepScroll(refresh); return; }
      if (f.hasAttribute('data-meinfo')) { var u = await sb.from('profils').update({ prenom: V('mp'), nom: V('mn') }).eq('id', S.user.id); if (u.error) return toast(errTxt(u.error)); toast('Informations enregistrées'); await keepScroll(refresh); return; }
      if (f.hasAttribute('data-mepw')) { var p1 = $('#mw1').value, p2 = $('#mw2').value; if (p1.length < 8 || !/[a-zA-Z]/.test(p1) || !/\d/.test(p1)) return toast('Au moins 8 caractères, avec des lettres et des chiffres.'); if (p1 !== p2) return toast('Les deux mots de passe ne sont pas identiques.'); var w = await sb.auth.updateUser({ password: p1 }); if (w.error) return toast(errTxt(w.error)); await sb.rpc('mot_de_passe_change'); f.reset(); toast('Mot de passe changé'); return; }
    } catch (er) { toast(errTxt(er)); } finally { busy(btn, false); }
  });
  function exportMe() {
    var data = { profil: S.me, resultats: S.res.filter(function (x) { return x.coureur_id === S.user.id; }), inscriptions: S.ins.filter(function (x) { return x.profil_id === S.user.id; }), commentaires: S.coms.filter(function (x) { return x.profil_id === S.user.id; }), bravos: S.bravos.filter(function (x) { return x.profil_id === S.user.id; }) };
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })); a.download = 'mes-donnees-' + S.me.identifiant + '.json'; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  /* ---------- Feuille « Mon compte » ---------- */
  function openSheet() { if (!S.me) return; $('#sha').textContent = iniOf(nameOf(S.me)); $('#shn').textContent = nameOf(S.me); $('#shr').innerHTML = rbadge(S.me.role) + ' ' + RL[S.me.role].n; $('#sadm').hidden = !(S.me.role === 'admin' && S.aal === 'aal2'); $('#sme').hidden = S.me.role === 'admin'; $('#sprf').hidden = !M.members.some(function (m) { return m.p.id === S.me.id; }); $('#sdel').hidden = S.me.role === 'admin'; $('#sheet').hidden = false; }
  function closeSheet() { $('#sheet').hidden = true; }
  $('#avb').addEventListener('click', openSheet); $('#sbk').addEventListener('click', closeSheet);
  $('#sme').addEventListener('click', function () { closeSheet(); openMe(); });
  $('#sprf').addEventListener('click', function () { closeSheet(); openProf(S.me.id); });
  $('#sdel').addEventListener('click', function () { closeSheet(); toast('Pour supprimer ton compte, demande à l\'administrateur : il le fait en un clic.'); });
  $('#sadm').addEventListener('click', function () { closeSheet(); if (window.ADMIN) window.ADMIN.open(); });
  $('#admb').addEventListener('click', function () { if (window.ADMIN) window.ADMIN.open(); });
  $('#slog').addEventListener('click', function () { signOut('Tu es déconnecté'); });

  /* =====================================================================
     GLOBE 3D (récap + onglet Carte)
     ===================================================================== */
  function makeGlobe(cv, opt) {
    if (typeof THREE === 'undefined' || !window.LAND) return null;
    var rd; try { rd = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true }); } catch (er) { return null; }
    rd.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    var sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(32, 1, 0.1, 50); cam.position.set(0, 0, opt.z0);
    var grp = new THREE.Group(); grp.rotation.order = 'XYZ'; sc.add(grp);
    var v3 = function (la, lo, r) { la *= Math.PI / 180; lo *= Math.PI / 180; return new THREE.Vector3(Math.cos(la) * Math.sin(lo) * r, Math.sin(la) * r, Math.cos(la) * Math.cos(lo) * r); };
    grp.add(new THREE.Mesh(new THREE.SphereGeometry(0.995, 64, 48), new THREE.MeshBasicMaterial({ color: 0x150d2e })));
    sc.add(new THREE.Mesh(new THREE.SphereGeometry(1.16, 64, 48), new THREE.ShaderMaterial({ side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'varying vec3 vN; void main(){ vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }', fragmentShader: 'varying vec3 vN; void main(){ float i = pow(max(0.0, 0.62 - dot(vN, vec3(0.0,0.0,1.0))), 2.2); gl_FragColor = vec4(mix(vec3(1.0,0.24,0.5), vec3(0.48,0.3,1.0), 0.5) * i * 1.7, i * 0.85); }' })));
    var L = window.LAND, pos = new Float32Array(L.length / 2 * 3), cols = new Float32Array(L.length / 2 * 3);
    for (var k = 0; k < L.length; k += 2) { var p = v3(L[k] / 10, L[k + 1] / 10, 1.004), n = k / 2 * 3; pos[n] = p.x; pos[n + 1] = p.y; pos[n + 2] = p.z; var tn = 0.55 + 0.45 * Math.abs(Math.sin(L[k] * 0.13 + L[k + 1] * 0.07)); cols[n] = 0.62 * tn + 0.25; cols[n + 1] = 0.58 * tn + 0.22; cols[n + 2] = 0.95 * tn + 0.05; }
    var pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); pg.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    grp.add(new THREE.Points(pg, new THREE.PointsMaterial({ size: opt.dot, vertexColors: true, sizeAttenuation: true })));
    var pinG = new THREE.Group(); grp.add(pinG);
    var beam = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.22, 8), new THREE.MeshBasicMaterial({ color: 0xFF3D81 })); grp.add(beam);
    var halo = new THREE.Mesh(new THREE.RingGeometry(0.03, 0.042, 40), new THREE.MeshBasicMaterial({ color: 0xFF3D81, transparent: true, side: THREE.DoubleSide })); grp.add(halo);
    var G = { from: [0, 0], to: [0, 0], cur: [40, 0], t0: -99, first: true };
    function size() { var w = cv.clientWidth || 360, h = cv.clientHeight || 300; rd.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
    G.go = function (r, first) {
      size(); while (pinG.children.length) pinG.remove(pinG.children[0]);
      M.R.forEach(function (x) { if (x.lat == null || x.lon == null || x === r) return; var m = new THREE.Mesh(new THREE.SphereGeometry(opt.pin, 12, 8), new THREE.MeshBasicMaterial({ color: x.done ? 0x2EE6C8 : 0xFF9A3D })); m.position.copy(v3(x.lat, x.lon, 1.01)); pinG.add(m); });
      G.from = first ? [r.lat - 28, r.lon + 80] : G.cur.slice(); G.to = [r.lat, r.lon]; G.t0 = performance.now() / 1000; G.first = first;
      var nn = v3(r.lat, r.lon, 1).normalize(); beam.position.copy(nn.clone().multiplyScalar(1.11)); beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), nn); halo.position.copy(nn.clone().multiplyScalar(1.012)); halo.lookAt(nn.clone().multiplyScalar(3));
      if (opt.lab) $(opt.lab).classList.remove('on');
    };
    window.addEventListener('resize', size);
    (function loop() {
      requestAnimationFrame(loop); if (!opt.active()) return;
      var now = performance.now() / 1000, t = now - G.t0, dur = G.first ? 2.6 : 1.4, u = clamp(t / dur), e = reduce ? 1 : (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
      var la = G.from[0] + (G.to[0] - G.from[0]) * e, lo = G.from[1] + (G.to[1] - G.from[1]) * e, idle = Math.max(0, t - dur); if (!reduce) { lo += Math.sin(idle * 0.35) * 4; la += Math.sin(idle * 0.27) * 1.5; } G.cur = [la, lo];
      grp.rotation.y = -lo * Math.PI / 180; grp.rotation.x = la * Math.PI / 180; cam.position.z = G.first ? opt.z0 - (opt.z0 - opt.z1) * e : opt.z1;
      var pl = 0.5 + 0.5 * Math.sin(now * 3.2); halo.scale.setScalar(1 + pl * 0.9); halo.material.opacity = 0.9 - pl * 0.6; beam.scale.y = clamp((t - dur + 0.6) / 0.6) + 0.001;
      if (opt.lab) $(opt.lab).classList.toggle('on', t > dur - 0.3);
      rd.render(sc, cam);
    })();
    return G;
  }
  var GA = null, GM = null, GMcv = null;
  function globeAct() { if (!GA) GA = makeGlobe($('#glb'), { z0: 6.4, z1: 3.85, dot: 0.021, pin: 0.012, lab: '#glc', active: function () { return ACT && (ACT.kind === 'race' || ACT.kind === 'up') && !$('#glw').hidden; } }); if (GA && ACT) { var r = M.byId[ACT.id]; $('#glc').innerHTML = '<b>' + esc(r.ville || r.n) + '</b><small>' + fr(Math.abs(r.lat), 2) + '° ' + (r.lat >= 0 ? 'N' : 'S') + ' · ' + fr(Math.abs(r.lon), 2) + '° ' + (r.lon >= 0 ? 'E' : 'O') + '</small>'; } return GA; }
  function globeMap() { var cv = $('#glm'); if (!cv) return null; if (!GM || GMcv !== cv) { GMcv = cv; GM = makeGlobe(cv, { z0: 5.6, z1: 4.3, dot: 0.026, pin: 0.016, active: function () { return !ACT && $('#v-carte').classList.contains('on') && CMODE === 'globe' && $('#glm') === GMcv; } }); } return GM; }

  /* ---------- Démarrage ---------- */
  window.APP = { viewAs: viewAs, sb: sb, S: S, M: M, $: $, $$: $$, esc: esc, fT: fT, fP: fP, fr: fr, nf: nf, kmTxt: kmTxt, dateTxt: dateTxt, sec: sec, parseTime: parseTime, ivOf: ivOf, toast: toast, medal: medal, ico: ico, rbadge: rbadge, empty: empty, busy: busy, errTxt: errTxt, nameOf: nameOf, iniOf: iniOf, colOf: colOf, RL: RL, GR: GR, CATL: CATL, MC: MC, refresh: refresh, loadAll: loadAll, build: build, signOut: signOut, show: show, closeAct: closeAct, device: device, mkMap: mkMap, deacc: deacc, V: V };
  sb.from('parametres').select('cle, valeur').then(function (r) {
    (r.data || []).forEach(function (x) { if (x.cle === 'inscription_sans_code') PUB.codeObl = x.valeur === false; if (x.cle === 'nom_groupe' && x.valeur) setGroupName(x.valeur); });
    if (!$('#auth').hidden && $('#abody [data-form="signup"]')) authTab('signup');
  });
  route({}).catch(function (e) { $('#auth').hidden = false; authTab('login'); toast(errTxt(e)); });
  sb.auth.onAuthStateChange(function (ev, session) {
    if (ev === 'SIGNED_OUT' && S.user) { if (VIEW) { var vb = $('#vab'); if (vb) vb.remove(); VIEW = null; } S.user = null; if (window.ADMIN) window.ADMIN.close(); closeAct(); $('#auth').hidden = false; authTab('login'); return; }
    /* un autre compte s'est connecté dans un autre onglet du même navigateur : on recharge pour ne jamais agir avec le mauvais compte */
    var realId = VIEW ? VIEW.user.id : (S.user && S.user.id);
    if (realId && session && session.user && session.user.id !== realId) { location.reload(); }
  });
})();
