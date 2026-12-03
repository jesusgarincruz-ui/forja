/* Forja — cuenta y sincronización con el servidor (Supabase), sin dependencias.
 * La app funciona igual sin cuenta: los datos viven en el dispositivo. Con cuenta, se copian a la
 * base de datos (cada usuario solo puede leer y escribir sus filas: RLS) y se puede usar el AI Coach.
 * La clave publicable es pública por diseño; la clave de Gemini solo existe en el servidor.
 */
(function (root) {
  'use strict';
  const BASE = 'https://nyuwkujtbyudhpnurhgi.supabase.co';
  const KEY = 'sb_publishable_2x9N4xA5xUer0p3-VxcpmA_Hxdogq-u';
  const AUTH_KEY = 'forja.auth.v1';

  let auth = null;
  try { auth = JSON.parse(localStorage.getItem(AUTH_KEY)); } catch (e) { auth = null; }
  const listeners = [];
  function setAuth(a) {
    auth = a;
    try { if (a) localStorage.setItem(AUTH_KEY, JSON.stringify(a)); else localStorage.removeItem(AUTH_KEY); } catch (e) { /* sin almacenamiento */ }
    listeners.forEach(fn => fn(a));
  }
  function fromToken(t) {
    return { access_token: t.access_token, refresh_token: t.refresh_token, expires_at: Date.now() + (t.expires_in || 3600) * 1000, user: t.user ? { id: t.user.id, email: t.user.email } : (auth && auth.user) };
  }

  // ---------- Errores legibles ----------
  function err(msg, code, status) { const e = new Error(msg); e.code = code; e.status = status; return e; }
  const AUTH_MSG = [
    [/invalid login credentials/i, 'Correo o contraseña incorrectos.'],
    [/already registered|already exists/i, 'Ya existe una cuenta con ese correo. Entra con tu contraseña.'],
    [/email not confirmed/i, 'Confirma tu correo: abre el enlace que te hemos enviado y vuelve a entrar.'],
    [/password should be at least|weak password/i, 'La contraseña debe tener al menos 8 caracteres.'],
    [/unable to validate email|invalid format|email address .* is invalid/i, 'Revisa el correo electrónico.'],
    [/rate limit|too many/i, 'Demasiados intentos. Espera unos minutos y vuelve a probar.'],
  ];
  async function toError(res) {
    let body = {};
    try { body = await res.json(); } catch (e) { /* sin cuerpo */ }
    const raw = body.error_description || body.msg || body.message || body.error || '';
    const known = AUTH_MSG.find(([re]) => re.test(raw));
    if (known) return err(known[1], 'auth', res.status);
    if (res.status === 401) return err('Tu sesión ha caducado. Vuelve a entrar.', 'session', 401);
    if (res.status === 429) return err(body.message || 'Has alcanzado el límite de uso. Inténtalo más tarde.', 'limit', 429);
    if (res.status >= 500) return err('El servidor no responde ahora mismo. Inténtalo en unos minutos.', 'server', res.status);
    return err(body.message || 'No se pudo completar la operación (' + res.status + ').', 'http', res.status);
  }

  async function call(path, opts) {
    opts = opts || {};
    const headers = Object.assign({ apikey: KEY, 'Content-Type': 'application/json' }, opts.headers || {});
    if (opts.auth !== false) {
      const tok = await token();
      headers.Authorization = 'Bearer ' + tok;
    }
    let res;
    try {
      res = await fetch(BASE + path, { method: opts.method || 'GET', headers, body: opts.body ? JSON.stringify(opts.body) : undefined, signal: AbortSignal.timeout ? AbortSignal.timeout(opts.timeout || 20000) : undefined });
    } catch (e) {
      throw err(navigator.onLine === false ? 'Sin conexión. Tus datos siguen guardados en el dispositivo.' : 'No se pudo conectar con el servidor.', 'offline');
    }
    if (!res.ok) throw await toError(res);
    if (res.status === 204) return null;
    const txt = await res.text();
    return txt ? JSON.parse(txt) : null;
  }

  // ---------- Sesión ----------
  async function token() {
    if (!auth) throw err('Inicia sesión para continuar.', 'session');
    if (auth.expires_at - 60000 > Date.now()) return auth.access_token;
    let res;
    try {
      res = await fetch(BASE + '/auth/v1/token?grant_type=refresh_token', { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ refresh_token: auth.refresh_token }) });
    } catch (e) { throw err('Sin conexión. Tus datos siguen guardados en el dispositivo.', 'offline'); }
    if (!res.ok) { if (res.status >= 400 && res.status < 500) setAuth(null); throw err('Tu sesión ha caducado. Vuelve a entrar.', 'session', res.status); }
    setAuth(fromToken(await res.json()));
    return auth.access_token;
  }
  function redirectUrl() { return location.protocol.startsWith('http') ? location.origin + location.pathname : undefined; }

  async function signUp(email, password) {
    const q = redirectUrl() ? '?redirect_to=' + encodeURIComponent(redirectUrl()) : '';
    const r = await call('/auth/v1/signup' + q, { method: 'POST', auth: false, body: { email: email.trim(), password } });
    if (r && r.access_token) { setAuth(fromToken(r)); return { confirmed: true }; }
    // Supabase no revela si el correo ya existía: en ambos casos se pide revisar el correo.
    return { confirmed: false };
  }
  async function signIn(email, password) {
    const r = await call('/auth/v1/token?grant_type=password', { method: 'POST', auth: false, body: { email: email.trim(), password } });
    setAuth(fromToken(r));
    return auth.user;
  }
  async function signOut() {
    try { if (auth) await call('/auth/v1/logout', { method: 'POST' }); } catch (e) { /* se cierra igualmente en el dispositivo */ }
    setAuth(null);
  }
  /** Al volver del enlace de confirmación, Supabase deja los tokens en el fragmento (#) de la URL. */
  function handleRedirect() {
    const h = location.hash || '';
    if (!/access_token=|error_description=/.test(h)) return null;
    const p = new URLSearchParams(h.slice(1));
    history.replaceState(null, '', location.pathname + location.search);
    if (p.get('error_description')) return { error: p.get('error_description').replace(/\+/g, ' ') };
    setAuth({ access_token: p.get('access_token'), refresh_token: p.get('refresh_token'), expires_at: Date.now() + (+p.get('expires_in') || 3600) * 1000, user: null });
    return { type: p.get('type') || 'signin' };
  }
  async function loadUser() {
    const u = await call('/auth/v1/user');
    auth.user = { id: u.id, email: u.email }; setAuth(auth);
    return auth.user;
  }

  // ---------- Conversión entre la app y las tablas ----------
  const numOrNull = v => (v === '' || v == null || isNaN(+v) ? null : +v);
  function profileToRow(p) {
    return {
      age: numOrNull(p.age), height_cm: numOrNull(p.heightCm), weight_kg: numOrNull(p.bodyweight),
      goal: p.goal || null, level: p.level || null, days: p.days || [], minutes: p.minutes || null,
      equipment: p.equipment || [], preferences: { list: p.preferences || [] }, priority_muscles: p.priorityMuscles || [],
      limitations: p.injuries || [], limitation_notes: (p.injuryNotes || '').slice(0, 300) || null,
      share_limitations_with_ai: !!p.shareLimitationsWithAI, ai_consent_at: p.aiConsentAt || null,
      updated_at: new Date().toISOString(),
    };
  }
  function rowToProfile(r, local) {
    return Object.assign({}, local || {}, {
      age: r.age == null ? '' : r.age, heightCm: r.height_cm == null ? '' : +r.height_cm, bodyweight: r.weight_kg == null ? '' : +r.weight_kg,
      goal: r.goal, level: r.level, days: r.days || [], minutes: r.minutes, equipment: r.equipment || [],
      preferences: (r.preferences && r.preferences.list) || [], priorityMuscles: r.priority_muscles || [],
      injuries: r.limitations || [], injuryNotes: r.limitation_notes || '', shareLimitationsWithAI: !!r.share_limitations_with_ai,
      aiConsentAt: r.ai_consent_at || null,
    });
  }
  const hashOf = x => { const s = JSON.stringify(x); let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };
  const stateOf = S => ({ plan: S.plan, custom: S.custom || [], custom_exercises: S.customExercises || {}, checkins: S.checkins || [], coach: S.coach || {} });

  // ---------- Sincronización ----------
  /**
   * Primera sincronización en este dispositivo: une entrenamientos (por id) y decide perfil/plan.
   * Si la nube ya tiene perfil, manda la nube salvo que el dispositivo tenga cambios más recientes.
   */
  async function pullAndMerge(S) {
    const [rows, prof, st] = await Promise.all([
      call('/rest/v1/workouts?select=id,date,data&order=date.asc&limit=5000'),
      call('/rest/v1/profiles?select=*'),
      call('/rest/v1/user_state?select=*'),
    ]);
    const deleted = new Set(S.sync.deleted || []);
    const have = new Set(S.sessions.map(s => s.id));
    let added = 0;
    (rows || []).forEach(r => { if (!have.has(r.id) && !deleted.has(r.id)) { S.sessions.push(r.data); added++; } });
    const localProfileAt = S.sync.profileAt || 0, localStateAt = S.sync.stateAt || 0;
    if (prof && prof[0] && (!S.profile || new Date(prof[0].updated_at).getTime() > localProfileAt)) {
      S.profile = rowToProfile(prof[0], S.profile); S.sync.profileHash = hashOf(S.profile);
    }
    if (st && st[0] && new Date(st[0].updated_at).getTime() > localStateAt && st[0].plan) {
      S.plan = st[0].plan; S.custom = st[0].custom || []; S.customExercises = st[0].custom_exercises || {}; S.checkins = st[0].checkins || []; S.coach = st[0].coach || {};
      S.sync.stateHash = hashOf(stateOf(S));
    }
    if (S.profile && S.plan) S.onboarded = true;
    S.sync.sent = S.sync.sent || {};
    (rows || []).forEach(r => { if (!S.sync.sent[r.id]) S.sync.sent[r.id] = hashOf(r.data); });
    return { added };
  }

  /** Sube solo lo que ha cambiado desde la última vez (por huella). */
  async function push(S) {
    const sent = S.sync.sent || (S.sync.sent = {});
    const pending = S.sessions.filter(s => sent[s.id] !== hashOf(s));
    for (let i = 0; i < pending.length; i += 200) {
      const chunk = pending.slice(i, i + 200);
      await call('/rest/v1/workouts?on_conflict=user_id,id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: chunk.map(s => ({ id: s.id, date: s.date, data: s, updated_at: new Date().toISOString() })) });
      chunk.forEach(s => { sent[s.id] = hashOf(s); });
    }
    const del = (S.sync.deleted || []).slice();
    for (const id of del) {
      await call('/rest/v1/workouts?id=eq.' + encodeURIComponent(id), { method: 'DELETE', headers: { Prefer: 'return=minimal' } });
      S.sync.deleted = S.sync.deleted.filter(x => x !== id); delete sent[id];
    }
    if (S.profile && S.sync.profileHash !== hashOf(S.profile)) {
      await call('/rest/v1/profiles?on_conflict=user_id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: profileToRow(S.profile) });
      S.sync.profileHash = hashOf(S.profile); S.sync.profileAt = Date.now();
    }
    const so = stateOf(S);
    if (S.plan && S.sync.stateHash !== hashOf(so)) {
      await call('/rest/v1/user_state?on_conflict=user_id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: Object.assign({ updated_at: new Date().toISOString() }, so) });
      S.sync.stateHash = hashOf(so); S.sync.stateAt = Date.now();
    }
    return { sessions: pending.length, deleted: del.length };
  }

  // ---------- Datos del AI Coach (lectura y borrado directos; RLS) ----------
  const conversations = () => call('/rest/v1/coach_conversations?select=id,title,updated_at&order=updated_at.desc&limit=50');
  const messages = id => call('/rest/v1/coach_messages?select=id,role,content,meta,created_at&conversation_id=eq.' + encodeURIComponent(id) + '&order=id.asc&limit=200');
  const deleteConversation = id => call('/rest/v1/coach_conversations?id=eq.' + encodeURIComponent(id), { method: 'DELETE', headers: { Prefer: 'return=minimal' } });
  const memory = () => call('/rest/v1/coach_memory?select=id,fact,created_at&order=created_at.asc');
  const deleteMemory = id => call('/rest/v1/coach_memory?id=eq.' + encodeURIComponent(id), { method: 'DELETE', headers: { Prefer: 'return=minimal' } });

  /** Llama a la función del servidor del AI Coach. */
  function coach(action, body) {
    return call('/functions/v1/coach', { method: 'POST', body: Object.assign({ action }, body || {}), timeout: 45000 });
  }

  root.Cloud = {
    get user() { return auth && auth.user; }, get signedIn() { return !!auth; },
    onChange: fn => listeners.push(fn),
    signUp, signIn, signOut, handleRedirect, loadUser, pullAndMerge, push, coach, conversations, messages, deleteConversation, memory, deleteMemory, profileToRow, rowToProfile, hashOf,
    region: 'UE (París)',
  };
})(typeof window !== 'undefined' ? window : globalThis);
