/* =======================================================================
   Aperçu avec exemples (adresse du site + « ?apercu »)
   Remplace la vraie base par une base d'exemple EN MÉMOIRE :
   rien n'est lu ni écrit dans Supabase, tout disparaît en rechargeant.
   Les noms et les temps sont ceux de la maquette : ce sont des exemples.
   ======================================================================= */
(function () {
  'use strict';
  if (!/[?&]apercu\b/.test(location.search)) return;
  window.CONFIG.apercu = true;

  var VUES = { coureur: '00000000-0000-4000-8000-000000000002', visiteur: '00000000-0000-4000-8000-000000000012', admin: '00000000-0000-4000-8000-000000000001' };
  var vue = (function () { try { return sessionStorage.getItem('apercu_vue') || 'admin'; } catch (e) { return 'admin'; } })();
  var uid = function (n) { return '00000000-0000-4000-8000-' + ('000000000000' + n).slice(-12); };
  var day = function (off) { var d = new Date(); d.setDate(d.getDate() + off); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); };
  var ago = function (h) { return new Date(Date.now() - h * 36e5).toISOString(); };
  var iv = function (t) { var p = t.split(':').map(Number); while (p.length < 3) p.unshift(0); return p[0] + ':' + ('0' + p[1]).slice(-2) + ':' + ('0' + p[2]).slice(-2); };

  /* ---------- Données d'exemple ---------- */
  var people = [
    [1, 'admincoursesapied', '', '', 'admin'], [2, 'ines.b', 'Inès', 'Bernard', 'coureur'], [3, 'camille.t', 'Camille', 'Thomas', 'coureur'], [4, 'lea.r', 'Léa', 'Roux', 'coureur'],
    [5, 'lucas.m', 'Lucas', 'Moreau', 'coureur'], [6, 'tom.v', 'Tom', 'Vidal', 'coureur'], [7, 'hugo.d', 'Hugo', 'Dubois', 'coureur'], [8, 'emma.p', 'Emma', 'Petit', 'coureur'], [9, 'yanis.k', 'Yanis', 'Klein', 'coureur'], [12, 'nora.s', 'Nora', 'Simon', 'visiteur']
  ];
  var DB = {
    profils: people.map(function (p, i) { return { id: uid(p[0]), identifiant: p[1], prenom: p[2], nom: p[3], role: p[4], statut: 'actif', compte_test: false, mdp_temporaire: false, derniere_connexion: ago(3 + i * 7), cree_le: ago(24 * (40 - i)) }; }),
    parametres: [{ cle: 'nom_groupe', valeur: window.CONFIG.nomGroupe }, { cle: 'validation_manuelle', valeur: true }, { cle: 'inscription_sans_code', valeur: false }],
    codes_invitation: [], courses: [], resultats: [], inscriptions: [], bravos: [], commentaires: [], journal: []
  };
  DB.profils.push({ id: uid(10), identifiant: 'jules.f', prenom: 'Jules', nom: 'Faure', role: 'coureur', statut: 'attente', compte_test: false, mdp_temporaire: false, derniere_connexion: null, cree_le: ago(20) });
  DB.profils.push({ id: uid(11), identifiant: 'test.coureur', prenom: 'Test', nom: 'Coureur', role: 'coureur', statut: 'actif', compte_test: true, mdp_temporaire: false, derniere_connexion: ago(50), cree_le: ago(300) });
  var nm = {}; DB.profils.forEach(function (p) { if (p.prenom) nm[p.prenom + ' ' + p.nom.charAt(0) + '.'] = p.id; });
  var seq = { courses: 0, resultats: 0, commentaires: 0, journal: 0 };
  var C = [
    ['Foulées d\'automne', 'Lyon', -19, 10, 86, '10', 45.7597, 4.8422, 'Route · quais de Saône', [['Inès B.', '44:10'], ['Lucas M.', '44:58'], ['Tom V.', '46:30'], ['Hugo D.', '46:55'], ['Léa R.', '48:20']]],
    ['Course du lac', 'Annecy', -33, 5, 24, '5', 45.8992, 6.1294, 'Tour du lac', [['Lucas M.', '21:14'], ['Inès B.', '22:03'], ['Hugo D.', '22:40'], ['Léa R.', '23:05'], ['Tom V.', '23:41']]],
    ['Semi de Lisbonne', 'Lisbonne', -46, 21.1, 142, 'semi', 38.7223, -9.1393, 'Route · collines du centre', [['Tom V.', '1:38:05'], ['Hugo D.', '1:45:12'], ['Léa R.', '1:49:40'], ['Camille T.', '1:52:10'], ['Inès B.', '1:55:30']]],
    ['Marathon de Bordeaux', 'Bordeaux', -67, 42.2, 95, 'marathon', 44.8378, -0.5792, 'Route · vignobles et quais', [['Camille T.', '3:42:30'], ['Noé G.', '4:05:11'], ['Sarah L.', '4:18:42']]],
    ['Boucle des quais', 'Paris', -74, 10, 38, '10', 48.8566, 2.3522, 'Route · bords de Seine', [['Lucas M.', '45:40'], ['Inès B.', '46:12'], ['Hugo D.', '47:30'], ['Tom V.', '48:05'], ['Camille T.', '49:20']]],
    ['Course du parc', 'Paris', 16, 5, 30, '5', 48.8448, 2.4380, 'Allées du parc', []],
    ['Trail des collines', 'Lyon', 23, 12, 480, 'trail', 45.8240, 4.7200, 'Trail · sentiers', []]
  ];
  C.forEach(function (c) {
    var id = ++seq.courses; DB.courses.push({ id: id, nom: c[0], ville: c[1], date_course: day(c[2]), distance_km: c[3], denivele_m: c[4], categorie: c[5], lat: c[6], lon: c[7], description: c[8], cree_par: uid(1), cree_le: ago(24 * 90) });
    c[9].forEach(function (r) { DB.resultats.push({ id: ++seq.resultats, course_id: id, coureur_id: nm[r[0]] || null, nom_coureur: r[0], temps: iv(r[1]), valide: true, source: nm[r[0]] ? 'encadrant' : 'import', saisi_par: uid(1), cree_le: ago(24 * 10) }); });
  });
  DB.resultats.push({ id: ++seq.resultats, course_id: 1, coureur_id: uid(8), nom_coureur: 'Emma P.', temps: '0:51:05', valide: false, source: 'membre', saisi_par: null, cree_le: ago(5) });
  [[6, [2, 3, 4, 5, 8]], [7, [3, 6, 7]]].forEach(function (x) { x[1].forEach(function (n) { DB.inscriptions.push({ course_id: x[0], profil_id: uid(n) }); }); });
  [2, 3, 5, 6, 7, 9].forEach(function (n) { DB.bravos.push({ course_id: 1, profil_id: uid(n) }); }); [4, 6].forEach(function (n) { DB.bravos.push({ course_id: 2, profil_id: uid(n) }); });
  [[1, 12, 'Énorme Inès, record perso sur 10 km !', 30], [1, 2, 'Merci ! Les quais étaient parfaits ce matin.', 28], [3, 7, 'Les pavés de Lisbonne, je les sens encore 😅', 300]].forEach(function (c) { DB.commentaires.push({ id: ++seq.commentaires, course_id: c[0], profil_id: uid(c[1]), texte: c[2], cree_le: ago(c[3]) }); });
  DB.codes_invitation = [
    { code: 'RUN-7KQ2X9', pour: 'Noé', role: 'coureur', statut: 'libre', utilise_par: null, cree_le: ago(30), expire_le: new Date(Date.now() + 6 * 864e5).toISOString() },
    { code: 'RUN-4F7A2C', pour: 'Jules', role: 'coureur', statut: 'utilise', utilise_par: uid(10), cree_le: ago(48), expire_le: new Date(Date.now() + 5 * 864e5).toISOString() },
    { code: 'RUN-B31D0E', pour: 'Nora', role: 'visiteur', statut: 'utilise', utilise_par: uid(12), cree_le: ago(24 * 35), expire_le: ago(24 * 28) }
  ];
  [['yanis.k', 9, 'Inscription avec le code RUN-9C1E44', 'ok', '', 9], ['ines.b', 2, 'Connexion', 'ok', 'iPhone · Safari', 3], ['admincoursesapied', 1, 'Connexion avec double authentification', 'ok', 'Mac · Safari', 4], ['jules.f', 10, 'Inscription avec le code RUN-4F7A2C', 'attente', '', 20], ['nora.s', 12, 'Tentative d\'accès à l\'administration', 'non', 'Android · Chrome', 26], ['lea.r', 4, 'Connexion', 'ok', 'iPhone · Safari', 30], ['tom.v', 6, 'Connexion', 'ok', 'PC Windows · Edge', 52], ['admincoursesapied', 1, 'Code créé : RUN-7KQ2X9', 'ok', '', 30]].forEach(function (j) { DB.journal.push({ id: ++seq.journal, quand: ago(j[5]), profil_id: uid(j[1]), identifiant: j[0], action: j[2], appareil: j[4], resultat: j[3] }); });
  DB.journal.sort(function (a, b) { return a.quand < b.quand ? 1 : -1; });

  /* ---------- Session simulée ---------- */
  /* vues de contrôle (non proposées dans le bandeau) : écrans de première connexion */
  var SPEC = { 'admin-2fa': [VUES.admin, 'aal1'], 'admin-code': [VUES.admin, 'aal1'], attente: [uid(10), 'aal1'], mdp: [VUES.coureur, 'aal1'], deconnecte: [null] };
  var SESS = SPEC[vue] ? (SPEC[vue][0] ? { uid: SPEC[vue][0], aal: SPEC[vue][1] } : null) : { uid: VUES[vue] || VUES.admin, aal: vue === 'admin' ? 'aal2' : 'aal1' };
  var FACT = vue === 'admin-2fa' ? [] : [{ id: 'f1', friendly_name: 'Téléphone principal', factor_type: 'totp', status: 'verified', created_at: ago(24 * 20) }];
  if (vue === 'mdp') DB.profils.forEach(function (p) { if (p.id === VUES.coureur) p.mdp_temporaire = true; });
  var me = function () { return SESS && DB.profils.filter(function (p) { return p.id === SESS.uid; })[0]; };
  var isAdmin = function () { var m = me(); return m && m.role === 'admin' && SESS.aal === 'aal2'; };
  var isEnc = function () { return isAdmin(); };
  var isRunner = function () { var m = me(); return m && m.statut === 'actif' && m.role === 'coureur'; };
  var err = function (m) { return { data: null, error: { message: m } }; };
  var wait = function (v) { return new Promise(function (r) { setTimeout(function () { r(v); }, 35); }); };
  var clone = function (x) { return JSON.parse(JSON.stringify(x)); };
  var hex = function (n) { var s = ''; while (s.length < n) s += Math.floor(Math.random() * 16).toString(16).toUpperCase(); return s; };
  function log(action, res) { var m = me(); DB.journal.unshift({ id: ++seq.journal, quand: new Date().toISOString(), profil_id: m ? m.id : null, identifiant: m ? m.identifiant : '?', action: action, appareil: 'Aperçu', resultat: res || 'ok' }); }

  /* ---------- Requêtes (sous-ensemble de supabase-js) ---------- */
  function Q(t) { this.t = t; this.f = []; this.op = 'select'; this.sel = false; }
  Q.prototype.select = function () { this.sel = true; return this; };
  Q.prototype.eq = function (k, v) { this.f.push([k, v]); return this; };
  Q.prototype.order = function (k, o) { this.ord = [k, !(o && o.ascending === false)]; return this; };
  Q.prototype.limit = function (n) { this.lim = n; return this; };
  Q.prototype.maybeSingle = function () { this.one = true; return this; };
  Q.prototype.single = function () { this.one = true; return this; };
  Q.prototype.insert = function (v) { this.op = 'insert'; this.v = v; return this; };
  Q.prototype.update = function (v) { this.op = 'update'; this.v = v; return this; };
  Q.prototype['delete'] = function () { this.op = 'delete'; return this; };
  Q.prototype.then = function (a, b) { var self = this; return wait().then(function () { return self.run(); }).then(a, b); };
  Q.prototype.match = function (row) { return this.f.every(function (f) { return String(row[f[0]]) === String(f[1]); }); };
  Q.prototype.run = function () {
    var t = this.t, rows = DB[t], m = me(), self = this;
    if (!rows) return err('Table inconnue');
    if (!m && t !== 'parametres') return err('permission denied for table ' + t);
    var actif = m && m.statut === 'actif';
    if (this.op === 'select') {
      var L = rows.filter(function (r) {
        if (!self.match(r)) return false;
        if (t === 'parametres') return actif || r.cle === 'nom_groupe' || r.cle === 'inscription_sans_code';
        if (t === 'profils') return actif || r.id === m.id;
        if (t === 'codes_invitation' || t === 'journal') return isAdmin();
        if (t === 'resultats') return actif && (r.valide || r.coureur_id === m.id || isEnc());
        return actif;
      });
      if (this.ord) { var k = this.ord[0], asc = this.ord[1]; L = L.slice().sort(function (a, b) { return (a[k] < b[k] ? -1 : a[k] > b[k] ? 1 : 0) * (asc ? 1 : -1); }); }
      if (this.lim) L = L.slice(0, this.lim);
      L = clone(L); return { data: this.one ? (L[0] || null) : L, error: null };
    }
    if (this.op === 'insert') {
      var arr = Array.isArray(this.v) ? this.v : [this.v], out = [];
      for (var i = 0; i < arr.length; i++) {
        var v = Object.assign({}, arr[i]);
        if (t === 'courses') { if (!isAdmin()) return err('new row violates row-level security policy for table "courses"'); if (v.description == null || v.ville == null) return err('null value in column "description" violates not-null constraint'); v.id = ++seq.courses; v.cree_le = new Date().toISOString(); }
        if (t === 'resultats') {
          if (!(isEnc() || (isRunner() && v.coureur_id === m.id && v.valide === false))) return err('new row violates row-level security policy for table "resultats"');
          if (rows.some(function (r) { return r.course_id === v.course_id && r.nom_coureur === v.nom_coureur; })) return err('duplicate key value violates unique constraint');
          v.id = ++seq.resultats; v.cree_le = new Date().toISOString();
        }
        if (t === 'inscriptions' && !(isEnc() || (isRunner() && v.profil_id === m.id))) return err('new row violates row-level security policy for table "inscriptions"');
        if (t === 'inscriptions' || t === 'bravos') { if (rows.some(function (r) { return r.course_id === v.course_id && r.profil_id === v.profil_id; })) return err('duplicate key value violates unique constraint'); }
        if (t === 'commentaires') { v.id = ++seq.commentaires; v.cree_le = new Date().toISOString(); }
        rows.push(v); out.push(clone(v));
      }
      return { data: this.sel ? out : null, error: null };
    }
    if (this.op === 'update') {
      if (t === 'profils' && !isAdmin() && ('role' in this.v || 'statut' in this.v || 'compte_test' in this.v)) return err('Modification non autorisée');
      if (t === 'parametres' && !isAdmin()) return { data: null, error: null };
      rows.forEach(function (r) { if (self.match(r)) Object.assign(r, self.v); });
      return { data: null, error: null };
    }
    if (this.op === 'delete') { DB[t] = rows.filter(function (r) { return !self.match(r); }); return { data: null, error: null }; }
  };

  /* ---------- Fonctions de la base (rpc) ---------- */
  var RPC = {
    noter_connexion: function () { var m = me(); m.derniere_connexion = new Date().toISOString(); log(SESS.aal === 'aal2' ? 'Connexion avec double authentification' : 'Connexion'); },
    signaler_tentative_admin: function () { log('Tentative d\'accès à l\'administration', 'non'); },
    mot_de_passe_change: function () { me().mdp_temporaire = false; log('Mot de passe changé'); },
    activer_avec_code: function (p) { var c = DB.codes_invitation.filter(function (x) { return x.code === String(p.p_code).toUpperCase() && x.statut === 'libre'; })[0]; if (!c) throw new Error('Code invalide, déjà utilisé ou expiré'); var m = me(); c.statut = 'utilise'; c.utilise_par = m.id; m.role = c.role; return 'attente'; },
    admin_creer_code: function (p) { var c = 'RUN-' + hex(6); DB.codes_invitation.unshift({ code: c, pour: p.p_pour || '', role: p.p_role, statut: 'libre', utilise_par: null, cree_le: new Date().toISOString(), expire_le: new Date(Date.now() + 7 * 864e5).toISOString() }); log('Code créé : ' + c); return c; },
    admin_valider: function (p) { pr(p.p_profil).statut = 'actif'; log('Compte accepté : ' + pr(p.p_profil).identifiant); },
    admin_changer_profil: function (p) { pr(p.p_profil).role = p.p_role; log('Profil changé : ' + pr(p.p_profil).identifiant + ' -> ' + p.p_role); },
    admin_bloquer: function (p) { pr(p.p_profil).statut = p.p_bloquer ? 'bloque' : 'actif'; log((p.p_bloquer ? 'Compte bloqué : ' : 'Compte débloqué : ') + pr(p.p_profil).identifiant); },
    admin_reinitialiser_mdp: function (p) { pr(p.p_profil).mdp_temporaire = true; log('Mot de passe réinitialisé : ' + pr(p.p_profil).identifiant); return 'Course-' + hex(8).toLowerCase(); },
    admin_supprimer: function (p) { var id = p.p_profil, x = pr(id); DB.profils = DB.profils.filter(function (q) { return q.id !== id; }); DB.inscriptions = DB.inscriptions.filter(function (q) { return q.profil_id !== id; }); DB.bravos = DB.bravos.filter(function (q) { return q.profil_id !== id; }); DB.commentaires = DB.commentaires.filter(function (q) { return q.profil_id !== id; }); DB.resultats.forEach(function (r) { if (r.coureur_id === id) r.coureur_id = null; }); log('Compte supprimé : ' + x.identifiant); },
    admin_rattacher_resultats: function (p) { var n = 0; DB.resultats.forEach(function (r) { if (!r.coureur_id && r.nom_coureur === p.p_nom_coureur) { r.coureur_id = p.p_profil; n++; } }); log('Résultats rattachés : ' + p.p_nom_coureur + ' (' + n + ')'); return n; }
  };
  function pr(id) { var p = DB.profils.filter(function (x) { return x.id === id; })[0]; if (!p) throw new Error('Compte introuvable'); return p; }
  function rpc(name, params) {
    return wait().then(function () {
      if (!me()) return err('Non connecté');
      if (/^admin_/.test(name) && !isAdmin()) return err('Réservé à l\'administrateur (avec double authentification)');
      try { return { data: RPC[name] ? RPC[name](params || {}) : null, error: null }; } catch (e) { return err(e.message); }
    });
  }

  /* ---------- Connexion simulée ---------- */
  var cbs = [];
  var auth = {
    getSession: function () { return wait({ data: { session: SESS ? { user: { id: SESS.uid } } : null }, error: null }); },
    signInWithPassword: function (o) {
      var id = String(o.email).replace(/@.*/, ''); id = id.indexOf('+') >= 0 ? id.split('+')[1] : id;
      var p = DB.profils.filter(function (x) { return x.identifiant === id; })[0];
      if (!p) return wait(err('Invalid login credentials'));
      if (p.statut === 'bloque') return wait(err('User is banned'));
      SESS = { uid: p.id, aal: 'aal1' }; return wait({ data: { user: { id: p.id }, session: {} }, error: null });
    },
    signUp: function () { return wait(err('Aperçu : la création de compte est désactivée (rien n\'est enregistré).')); },
    signOut: function () { SESS = null; cbs.forEach(function (f) { f('SIGNED_OUT'); }); return wait({ error: null }); },
    updateUser: function () { return wait({ data: {}, error: null }); },
    onAuthStateChange: function (f) { cbs.push(f); return { data: { subscription: { unsubscribe: function () {} } } }; },
    mfa: {
      getAuthenticatorAssuranceLevel: function () { return wait({ data: { currentLevel: SESS ? SESS.aal : 'aal1' }, error: null }); },
      listFactors: function () { return wait({ data: { totp: clone(FACT.filter(function (f) { return f.status === 'verified'; })), all: clone(FACT) }, error: null }); },
      enroll: function (o) { var f = { id: 'f' + (FACT.length + 1), friendly_name: o.friendlyName, factor_type: 'totp', status: 'unverified', created_at: new Date().toISOString() }; FACT.push(f); var qr = 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 21 21"><rect width="21" height="21" fill="#fff"/><path d="M1 1h7v7H1zM13 1h7v7h-7zM1 13h7v7H1z" fill="none" stroke="#000"/><path d="M3 3h3v3H3zM15 3h3v3h-3zM3 15h3v3H3zM10 2h1v2h-1zM10 9h2v1h-2zM14 11h2v2h-2zM11 14h1v4h-1zM17 15h2v1h-2zM15 18h3v1h-3z"/></svg>'); return wait({ data: { id: f.id, totp: { qr_code: qr, secret: 'APERCU-EXEMPLE-SANS-VALEUR' } }, error: null }); },
      challengeAndVerify: function (o) { if (!/^\d{6}$/.test(o.code)) return wait(err('Invalid code')); FACT.forEach(function (f) { if (f.id === o.factorId) f.status = 'verified'; }); SESS.aal = 'aal2'; return wait({ data: {}, error: null }); },
      unenroll: function (o) { FACT = FACT.filter(function (f) { return f.id !== o.factorId; }); return wait({ data: {}, error: null }); }
    }
  };
  window.supabase = { createClient: function () { return { auth: auth, from: function (t) { return new Q(t); }, rpc: rpc }; } };

  /* ---------- Bandeau « Aperçu » ---------- */
  function banner() {
    var b = document.createElement('div'); b.className = 'apb'; b.setAttribute('role', 'region'); b.setAttribute('aria-label', 'Aperçu avec exemples');
    b.innerHTML = '<b>Aperçu avec exemples</b><span>Rien n\'est réel ni enregistré</span><div class="apv" role="group" aria-label="Voir comme">' + [['coureur', 'Coureur · Inès'], ['visiteur', 'Visiteur · Nora'], ['admin', 'Admin']].map(function (v) { return '<button type="button" data-apv="' + v[0] + '" aria-pressed="' + (v[0] === vue) + '">' + v[1] + '</button>'; }).join('') + '</div><button type="button" class="apx" data-apx>Quitter</button>';
    document.body.appendChild(b);
    b.addEventListener('click', function (e) {
      var x = e.target.closest('[data-apv]'); if (x) { try { sessionStorage.setItem('apercu_vue', x.dataset.apv); } catch (er) {} location.reload(); return; }
      if (e.target.closest('[data-apx]')) { try { sessionStorage.removeItem('apercu_vue'); } catch (er) {} location.href = location.pathname; }
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', banner); else banner();
})();
