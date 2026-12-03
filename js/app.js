/* Forja — interfaz. Renderizado con plantillas + delegación de eventos (sin dependencias). */
(function () {
  'use strict';
  const C = window.Core;
  const KEY = 'forja.state.v1';

  // ---------- Utilidades ----------
  const $ = (s, r) => (r || document).querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = v => { if (v === '' || v == null) return NaN; return parseFloat(String(v).replace(',', '.')); };
  const fmtKg = C.fmtKg;
  const fmtInt = n => Math.round(n).toLocaleString('es-ES');
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const fmtDateLong = d => cap(new Date(d).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' }));
  const fmtDateShort = d => new Date(d).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' }).replace('.', '');
  const fmtDateMed = d => cap(new Date(d).toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' }).replace(/\./g, ''));
  const mmss = s => { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const hhmmss = s => { s = Math.max(0, Math.floor(s)); const h = Math.floor(s / 3600); return h ? h + ':' + String(Math.floor(s / 60) % 60).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0') : mmss(s); };
  const clone = o => JSON.parse(JSON.stringify(o));
  const unitOf = exId => (C.EXERCISES[exId] && C.EXERCISES[exId].unit === 's') ? 's' : 'reps';
  const setTxt = (s, exId) => (s.kg ? fmtKg(s.kg) + ' × ' : '') + s.reps + (unitOf(exId) === 's' ? ' s' : '');

  const I = {
    today: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3c1.5 3 4.5 4.5 4.5 8.5a4.5 4.5 0 0 1-9 0c0-1.7.8-3 1.8-4 .2 1.5 1 2.5 2 2.8C11 8 11 5.5 12 3z"/><path d="M6 20h12"/></svg>',
    plan: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M8 3v4M16 3v4M3.5 10h17M8 14h3M8 17h6"/></svg>',
    progress: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19h16"/><path d="M5 15l4.5-4.5 3.5 3L19 7"/><path d="M15 7h4v4"/></svg>',
    history: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>',
    profile: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8.5" r="3.8"/><path d="M4.5 20c1.2-3.6 4-5.3 7.5-5.3s6.3 1.7 7.5 5.3"/></svg>',
    coach: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12.5a7.5 7.5 0 0 1-11 6.6L4.5 20l1-4A7.5 7.5 0 1 1 20 12.5z"/><path d="M12.5 8.5l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9z"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    trophy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 4h8v5a4 4 0 0 1-8 0V4z"/><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8.5 20h7M10 17h4"/></svg>',
    dumbbell: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6.5 6.5v11M3.5 9v6M17.5 6.5v11M20.5 9v6M6.5 12h11"/></svg>',
    spark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5L18 18M6 18l2.5-2.5M15.5 8.5L18 6"/></svg>',
    cal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M8 3v4M16 3v4M3.5 10h17"/></svg>',
    more: '<svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor"><circle cx="5.5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="18.5" cy="12" r="1.8"/></svg>',
    down: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9.5l6 6 6-6"/></svg>',
    back: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>',
    left: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 6l-6 6 6 6"/></svg>',
    right: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9.5 6l6 6-6 6"/></svg>',
  };

  // ---------- Estado ----------
  function emptyState() {
    return { version: 1, onboarded: false, demo: false, profile: null, plan: null, sessions: [], checkins: [], custom: [], customExercises: {}, sync: { sent: {}, deleted: [] }, settings: { service: 'demo', endpoint: '' }, active: null };
  }
  function load() {
    try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.version === 1) return hydrate(s); } catch (e) { /* datos corruptos: se empieza de cero */ }
    return emptyState();
  }
  /** Completa campos de versiones anteriores y registra los ejercicios propios en el catálogo. */
  function hydrate(s) {
    s.custom = s.custom || []; s.customExercises = s.customExercises || {};
    s.sync = s.sync || { sent: {}, deleted: [] }; s.sync.sent = s.sync.sent || {}; s.sync.deleted = s.sync.deleted || [];
    if (s.profile) normProfile(s.profile);
    C.registerCustomExercises(s.customExercises);
    return s;
  }
  /** Campos del perfil de entrenamiento ampliado (AI Coach); se completan en perfiles antiguos. */
  function normProfile(p) {
    if (!Array.isArray(p.priorityMuscles)) p.priorityMuscles = [];
    if (!Array.isArray(p.preferences)) p.preferences = [];
    if (p.age == null) p.age = '';
    if (p.heightCm == null) p.heightCm = '';
    if (p.shareLimitationsWithAI == null) p.shareLimitationsWithAI = false;
    return p;
  }
  let S = load();
  function saveLocal() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); return true; }
    catch (e) { toast('No se pudo guardar en este dispositivo. Revisa el espacio disponible o el modo privado.', 'error'); return false; }
  }
  function save() { if (saveLocal()) scheduleSync(); }

  // ---------- Cuenta y sincronización (opcional) ----------
  const Cloud = window.Cloud;
  let syncTimer = null, restSaveTimer = null;
  const canSync = () => Cloud && Cloud.signedIn && Cloud.user && !S.demo && S.onboarded;
  function scheduleSync() {
    if (!canSync()) return;
    clearTimeout(syncTimer); syncTimer = setTimeout(() => syncNow(false), 1500);
  }
  /** Sincroniza con la nube. La primera vez en este dispositivo trae y une los datos de la cuenta. */
  async function syncNow(manual) {
    if (!Cloud || !Cloud.signedIn || S.demo) return;
    if (ui.sync && ui.sync.busy) return;
    ui.sync = { busy: true }; if (manual) rerender();
    try {
      if (!Cloud.user) await Cloud.loadUser();
      if (S.sync.userId && S.sync.userId !== Cloud.user.id) {
        const replace = await confirmDialog('Datos de otra cuenta', 'Este dispositivo tiene entrenamientos de otra cuenta. ¿Quieres sustituirlos por los de ' + Cloud.user.email + '?', 'Sustituir', true);
        if (!replace) { await Cloud.signOut(); ui.sync = null; render(); return; }
        S = hydrate(emptyState());
      }
      let added = 0;
      if (!S.sync.pulled) { added = (await Cloud.pullAndMerge(S)).added; S.sync.pulled = true; S.sync.userId = Cloud.user.id; }
      if (S.onboarded) await Cloud.push(S);
      S.sync.lastAt = Date.now(); saveLocal();
      ui.sync = { at: S.sync.lastAt };
      if (added) { hydrate(S); render(); toast(added + (added === 1 ? ' entrenamiento recuperado' : ' entrenamientos recuperados') + ' de tu cuenta', 'success'); }
      else if (manual) toast('Sincronizado', 'success');
    } catch (e) {
      ui.sync = { error: e.message, code: e.code };
      if (manual || e.code === 'session') toast(e.message, 'error');
    }
    rerender();
  }

  const ui = {
    tab: 'hoy', stack: [], workoutOpen: false, sheet: null,
    progSeg: 'resumen', exMetric: 'e1rm', calMonth: C.startOfDay(new Date()),
    onb: { step: 0, draft: defaultDraft(), busy: false, error: null },
    profileDraft: null, adj: null, checkin: null, serviceTest: null, busy: false, ed: null, addTarget: 'workout',
  };
  function defaultDraft() {
    return { name: '', goal: null, level: null, days: [0, 2, 4], minutes: 60, equipment: ['barra', 'mancuernas', 'maquinas', 'poleas', 'banco', 'dominadas'], injuries: [], injuryNotes: '', bodyweight: '', age: '', heightCm: '', priorityMuscles: [], preferences: [], shareLimitationsWithAI: false };
  }
  const guide = () => C.weeklyGuide(S, new Date());

  // ---------- Toast y diálogos ----------
  let toastTimer;
  function toast(msg, kind) {
    const t = $('#toast');
    t.textContent = msg; t.className = 'show ' + (kind || '');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.className = kind || ''; }, kind === 'error' ? 4200 : 2600);
  }
  /** Diálogo de alerta estilo iOS. buttons: [{text, value, style:'cancel'|'default'|'destructive'}] */
  function alertDialog(title, message, buttons) {
    return new Promise(resolve => {
      const root = document.createElement('div');
      root.innerHTML = '<div class="backdrop alert-bd"></div><div class="alert" role="alertdialog" aria-modal="true" aria-labelledby="a-t"><div class="a-body"><div class="a-title" id="a-t">' + esc(title) + '</div>' + (message ? '<div class="a-msg">' + esc(message) + '</div>' : '') + '</div><div class="a-btns">' +
        buttons.map((b, i) => '<button data-i="' + i + '" class="' + (b.style || '') + '">' + esc(b.text) + '</button>').join('') + '</div></div>';
      document.body.appendChild(root);
      const close = v => { root.remove(); resolve(v); };
      root.addEventListener('click', e => { const b = e.target.closest('button[data-i]'); if (b) close(buttons[+b.dataset.i].value); });
      const def = root.querySelector('.default') || root.querySelector('button'); def && def.focus();
    });
  }
  const confirmDialog = (title, msg, okText, destructive) => alertDialog(title, msg, [{ text: 'Cancelar', value: false, style: 'cancel' }, { text: okText, value: true, style: destructive ? 'destructive' : 'default' }]);

  function openSheet(renderFn, opts) { ui.sheet = { render: renderFn, full: opts && opts.full, footer: opts && opts.footer }; renderSheet(true); }
  function closeSheet() {
    if (ui.returnTo) { const r = ui.returnTo; ui.returnTo = null; ui.sheet = { render: r, full: true }; renderSheet(true); return; }
    ui.sheet = null; $('#overlay-root').innerHTML = ''; document.body.style.overflow = '';
  }
  function renderSheet(fresh) {
    const root = $('#overlay-root');
    if (!ui.sheet) { root.innerHTML = ''; document.body.style.overflow = ''; return; }
    const old = root.querySelector('.sheet'); const st = old && !fresh ? old.scrollTop : 0;
    root.innerHTML = '<div class="backdrop" data-a="closeSheet"></div><div class="sheet' + (ui.sheet.full ? ' full' : '') + '" role="dialog" aria-modal="true" style="' + (fresh ? '' : 'animation:none') + '"><div class="grabber"></div>' + ui.sheet.render() + '</div>' + (ui.sheet.footer ? ui.sheet.footer() : '');
    root.querySelector('.sheet').scrollTop = st;
    document.body.style.overflow = 'hidden';
  }

  // ---------- Render principal ----------
  function render(opts) {
    const app = $('#app');
    const y = window.scrollY;
    if (!S.onboarded) { app.innerHTML = renderOnboarding(); }
    else if (S.active && ui.workoutOpen) { app.innerHTML = renderWorkout(); }
    else {
      const top = ui.stack[ui.stack.length - 1];
      let html = top ? PAGES[top.page](top) : TABS[ui.tab]();
      html += renderTabbar();
      if (S.active) html += '<button class="active-pill" data-a="openWorkout"><span>▶︎ ' + esc(S.active.title) + '</span><span class="t" id="pill-clock">' + hhmmss((Date.now() - new Date(S.active.startedAt)) / 1000) + '</span></button>';
      app.innerHTML = html;
    }
    if (opts && opts.top) window.scrollTo(0, 0); else window.scrollTo(0, y);
    if (ui.sheet) renderSheet(false);
  }
  function go(tab) { ui.tab = tab; ui.stack = []; if (tab === 'perfil') ui.profileDraft = clone(S.profile); render({ top: true }); }
  function push(page, params) { ui.stack.push(Object.assign({ page }, params)); render({ top: true }); }
  function back() { ui.stack.pop(); render({ top: true }); }

  function renderTabbar() {
    const tabs = [['hoy', 'Hoy', I.today], ['plan', 'Plan', I.plan], ['coach', 'Coach', I.coach], ['progreso', 'Progreso', I.progress], ['historial', 'Historial', I.history], ['perfil', 'Perfil', I.profile]];
    return '<nav class="tabbar" aria-label="Secciones"><div class="tabbar-inner">' + tabs.map(t =>
      '<button data-a="tab" data-v="' + t[0] + '"' + (ui.tab === t[0] ? ' aria-current="page"' : '') + '>' + t[2] + '<span>' + t[1] + '</span></button>').join('') + '</div></nav>';
  }
  function navbar(title, opts) {
    opts = opts || {};
    return '<div class="sticky-top"><div class="navbar">' +
      '<button class="nav-btn" data-a="' + (opts.backAction || 'back') + '" aria-label="' + (opts.backLabel || 'Atrás') + '">' + (opts.backAction ? '' : I.back) + (opts.backLabel || 'Atrás') + '</button>' +
      '<div class="nav-title">' + esc(title) + '</div>' + (opts.right || '<span style="min-width:72px"></span>') + '</div></div>';
  }
  function empty(icon, title, text, action) {
    return '<div class="empty"><div class="art">' + icon + '</div><h3>' + esc(title) + '</h3><p>' + esc(text) + '</p>' + (action || '') + '</div>';
  }

  // ---------- Campos de perfil compartidos (onboarding, perfil, ajustar plan) ----------
  function fChips(d, k, map, p) {
    return '<div class="chips">' + Object.keys(map).map(v =>
      '<button class="chip" data-a="toggleF" data-d="' + d + '" data-k="' + k + '" data-v="' + v + '" aria-pressed="' + (p[k] || []).includes(v) + '">' + esc(map[v]) + '</button>').join('') + '</div>';
  }
  function draftOf(d) { return d === 'onb' ? ui.onb.draft : d === 'prof' ? ui.profileDraft : d === 'ed' ? ui.ed.draft : ui.adj.draft; }
  function fGoal(d, p) {
    return '<div class="list" role="radiogroup" aria-label="Objetivo">' + Object.keys(C.GOALS).map(k => {
      const g = C.GOALS[k];
      return '<button class="option" role="radio" aria-checked="' + (p.goal === k) + '" data-a="setF" data-d="' + d + '" data-k="goal" data-v="' + k + '"><div><div class="o-title">' + g.label + '</div><div class="o-sub">' + g.reps[0] + '–' + g.reps[1] + ' repeticiones por serie</div></div><span class="check">✓</span></button>';
    }).join('') + '</div>';
  }
  function fLevel(d, p) {
    return '<div class="list" role="radiogroup" aria-label="Experiencia">' + Object.keys(C.LEVELS).map(k => {
      const l = C.LEVELS[k];
      return '<button class="option" role="radio" aria-checked="' + (p.level === k) + '" data-a="setF" data-d="' + d + '" data-k="level" data-v="' + k + '"><div><div class="o-title">' + l.label + '</div><div class="o-sub">' + l.note + '</div></div><span class="check">✓</span></button>';
    }).join('') + '</div>';
  }
  function fDays(d, p) {
    return '<div class="weekday-picker" role="group" aria-label="Días de entrenamiento">' + C.WEEKDAYS.map((w, i) =>
      '<button data-a="toggleF" data-d="' + d + '" data-k="days" data-v="' + i + '" data-num="1" aria-pressed="' + p.days.includes(i) + '" aria-label="' + C.WEEKDAY_NAMES[i] + '">' + w + '</button>').join('') + '</div>' +
      '<p class="group-foot">' + (p.days.length < 2 ? '<span class="down">Elige al menos 2 días.</span>' : p.days.length > 6 ? '<span class="down">Deja al menos un día de descanso.</span>' : p.days.length + ' días por semana · ' + C.SPLITS[p.days.length].name) + '</p>';
  }
  function fMinutes(d, p) {
    return '<div class="segmented" role="group" aria-label="Duración de la sesión">' + [30, 45, 60, 75, 90].map(m =>
      '<button data-a="setF" data-d="' + d + '" data-k="minutes" data-v="' + m + '" data-num="1" aria-pressed="' + (p.minutes === m) + '">' + m + '′</button>').join('') + '</div>' +
      '<p class="group-foot">Unos ' + (p.minutes <= 30 ? 3 : p.minutes <= 45 ? 4 : p.minutes <= 60 ? 5 : p.minutes <= 75 ? 6 : 7) + ' ejercicios por sesión.</p>';
  }
  function fEquipment(d, p) {
    return '<div class="chips" style="margin-bottom:10px"><button class="chip" data-a="equipPreset" data-d="' + d + '" data-v="full">Gimnasio completo</button><button class="chip" data-a="equipPreset" data-d="' + d + '" data-v="home">Casa con mancuernas</button><button class="chip" data-a="equipPreset" data-d="' + d + '" data-v="none">Sin material</button></div>' +
      '<div class="list">' + Object.keys(C.EQUIPMENT).map(k =>
        '<label class="list-item"><span class="title">' + C.EQUIPMENT[k] + '</span><span class="switch"><input type="checkbox" data-a="toggleF" data-d="' + d + '" data-k="equipment" data-v="' + k + '"' + (p.equipment.includes(k) ? ' checked' : '') + '><span></span></span></label>').join('') +
      '</div><p class="group-foot">Los ejercicios con peso corporal están siempre disponibles.</p>';
  }
  function fInjuries(d, p) {
    return '<div class="chips">' + Object.keys(C.INJURIES).map(k =>
      '<button class="chip" data-a="toggleF" data-d="' + d + '" data-k="injuries" data-v="' + k + '" aria-pressed="' + p.injuries.includes(k) + '">' + C.INJURIES[k] + '</button>').join('') + '</div>' +
      '<label class="field-label mt16" for="inj-' + d + '">Notas (opcional)</label><textarea id="inj-' + d + '" class="field" data-bind="' + d + '.injuryNotes" placeholder="Ej.: molestia en el hombro derecho al subir los brazos">' + esc(p.injuryNotes) + '</textarea>' +
      '<p class="group-foot">Se evitan los ejercicios que suelen cargar esas zonas. Esta app no sustituye el consejo de un profesional sanitario.</p>';
  }

  // ---------- Onboarding ----------
  const ONB_STEPS = 5;
  function renderOnboarding() {
    const o = ui.onb, p = o.draft;
    if (o.step === 0) {
      return '<div class="onb"><div class="content">' +
        '<img class="welcome-logo" src="icons/icon.svg" alt="">' +
        '<h1>Entrena con un plan.<br>Progresa con datos.</h1><p class="lead">Forja crea tu plan, te dice qué hacer cada semana y registra tus series en segundos.</p>' +
        feature(I.plan, 'Plan a tu medida', 'Según tu objetivo, experiencia, días, equipamiento y lesiones.') +
        feature(I.dumbbell, 'Registro rápido', 'Marca cada serie con un toque y el descanso empieza solo.') +
        feature(I.trophy, 'Progreso y récords', 'Gráficos claros y tus mejores marcas por ejercicio.') +
        '</div><div class="actions"><button class="btn primary big block" data-a="onbNext">Crear mi plan</button><button class="btn plain block" data-a="loadDemo">Explorar con datos de ejemplo</button></div></div>';
    }
    const pct = Math.round(Math.min(o.step, ONB_STEPS) / ONB_STEPS * 100);
    const head = '<div class="navbar"><button class="nav-btn" data-a="onbBack">' + I.back + 'Atrás</button><span class="xs muted">' + (o.step <= ONB_STEPS ? 'Paso ' + o.step + ' de ' + ONB_STEPS : '') + '</span><span style="min-width:72px"></span></div><div class="progress"><div style="width:' + pct + '%"></div></div>';
    let body = '', can = true, why = '', next = 'Continuar';
    if (o.step === 1) {
      body = '<h1>¿Qué quieres conseguir?</h1><p class="lead">Define las repeticiones y los descansos de tu plan.</p>' + fGoal('onb', p) +
        '<label class="field-label mt24" for="name">¿Cómo te llamas? (opcional)</label><input id="name" class="field" data-bind="onb.name" value="' + esc(p.name) + '" placeholder="Tu nombre" autocomplete="given-name">';
      can = !!p.goal; why = 'Elige un objetivo para continuar.';
    } else if (o.step === 2) {
      body = '<h1>¿Cuánta experiencia tienes?</h1><p class="lead">Ajusta el volumen inicial para que puedas recuperarte.</p>' + fLevel('onb', p);
      can = !!p.level; why = 'Indica tu experiencia para continuar.';
    } else if (o.step === 3) {
      body = '<h1>¿Cuándo puedes entrenar?</h1><p class="lead">Marca los días que tienes disponibles.</p>' + fDays('onb', p) + '<div class="field-label mt24">Duración de cada sesión</div>' + fMinutes('onb', p);
      can = p.days.length >= 2 && p.days.length <= 6; why = '';
    } else if (o.step === 4) {
      body = '<h1>¿Con qué material cuentas?</h1><p class="lead">Solo se incluirán ejercicios que puedas hacer.</p>' + fEquipment('onb', p);
    } else if (o.step === 5) {
      body = '<h1>¿Alguna lesión o limitación?</h1><p class="lead">Márcala para evitar ejercicios que puedan molestarte. Si no tienes ninguna, continúa.</p>' + fInjuries('onb', p);
      next = 'Crear mi plan';
    } else if (o.step === 6) {
      return '<div class="onb">' + head + '<div class="content">' + planGenerating() + '</div></div>';
    } else if (o.step === 7) {
      return '<div class="onb">' + head + '<div class="content"><h1>Tu plan está listo</h1><p class="lead">' + esc(S.plan.split) + ' · ' + S.plan.days.length + ' sesiones por semana</p>' +
        sourceNotice(S.plan) + '<div class="card mt12"><p class="small" style="margin:0">' + esc(S.plan.why) + '</p></div>' + (S.plan.notes || []).map(n => '<div class="notice warn mt8"><span class="ic">!</span><span>' + esc(n) + '</span></div>').join('') +
        S.plan.days.map(d => '<div class="card mt12"><div class="row between"><h3>' + esc(d.name) + '</h3><span class="badge neutral">' + cap(C.WEEKDAY_NAMES[d.weekday] || '') + '</span></div><div class="muted small">' + esc(d.focus) + '</div><div class="mt8 small">' + d.exercises.map(e => esc(C.exName(e.exId)) + ' <span class="muted">' + e.sets + '×' + e.repsMin + '–' + e.repsMax + '</span>').join('<br>') + '</div></div>').join('') +
        '</div><div class="actions"><button class="btn primary big block" data-a="onbFinish">Empezar</button></div></div>';
    }
    return '<div class="onb">' + head + '<div class="content">' + body + '</div><div class="actions">' + (!can && why ? '<p class="xs muted" style="text-align:center;margin:0">' + why + '</p>' : '') + '<button class="btn primary big block" data-a="onbNext"' + (can ? '' : ' disabled') + '>' + next + '</button></div></div>';
  }
  function feature(icon, t, s) { return '<div class="feature"><div class="fi">' + icon + '</div><div><b>' + t + '</b><span>' + s + '</span></div></div>'; }
  function planGenerating() {
    const o = ui.onb;
    if (o.error) return '<h1>No se pudo crear el plan</h1><div class="notice error mt12"><span class="ic">!</span><span>' + esc(o.error) + '</span></div>' +
      '<div class="actions"><button class="btn primary block" data-a="onbGenerate">Reintentar</button>' + (S.settings.service === 'remote' ? '<button class="btn plain block" data-a="onbUseDemo">Usar el modo demostración</button>' : '') + '</div>';
    return '<div style="text-align:center;padding-top:80px"><div class="btn plain" style="background:none;color:var(--accent-ink)"><span class="spinner" style="width:36px;height:36px;border-width:3.5px"></span></div><h1 class="mt16">Creando tu plan…</h1><p class="lead">' +
      (S.settings.service === 'remote' ? 'Consultando el servicio de planificación.' : 'Modo demostración: aplicando reglas de entrenamiento locales.') + '</p></div>';
  }
  function sourceNotice(plan) {
    if (plan.source === 'remote') return '<div class="notice good"><span class="ic">✓</span><span>Plan generado por tu servicio de planificación externo.</span></div>';
    return '<div class="notice info"><span class="ic">i</span><span><b>Modo demostración.</b> Este plan se ha creado con reglas locales, no con IA. Conecta un servicio en Perfil › Planificación para generarlo con IA.</span></div>';
  }

  // ---------- Pestaña: Hoy ----------
  const TABS = {};
  TABS.hoy = function () {
    const g = guide(), now = new Date(), ti = C.weekdayIndex(now);
    const todayDone = S.sessions.filter(s => C.sameDay(s.date, now));
    const next = g.nextDay;
    const scheduledToday = S.profile.days.includes(ti);
    let h = '<div class="screen"><p class="subtitle" style="margin:12px 0 0">' + fmtDateLong(now) + '</p><h1 class="large-title">' + (S.profile.name ? 'Hola, ' + esc(S.profile.name.split(' ')[0]) : 'Hoy') + '</h1>';
    h += '<div class="motivation mt12">' + esc(C.motivation(S, next, now)) + '<span class="who">Mensaje según tu historial y tu plan</span></div>';

    // Tarjeta principal
    h += '<div class="card hero mt16">';
    if (S.active) {
      h += '<span class="badge accent">En curso</span><h3 class="mt8">' + esc(S.active.title) + '</h3><p class="muted small" style="margin:0 0 16px">Tienes un entrenamiento sin terminar.</p><button class="btn primary big block" data-a="openWorkout">Continuar entrenamiento</button>';
    } else if (next) {
      const est = 8 + next.exercises.length * 2 + next.exercises.reduce((t, e) => t + e.sets * (e.rest + 45), 0) / 60;
      h += '<div class="row between"><span class="badge ' + (todayDone.length ? 'good' : 'accent') + '">' + (todayDone.length ? 'Hecho hoy: ' + esc(todayDone[0].title) : scheduledToday ? 'Toca hoy' : 'Siguiente sesión') + '</span><span class="xs muted">Sesión ' + (g.completed + 1) + ' de ' + g.target + '</span></div>' +
        '<h3 class="mt8" style="font-size:26px">' + esc(next.name) + '</h3><p class="muted small" style="margin:2px 0 4px">' + esc(next.focus) + '</p>' +
        '<p class="muted xs" style="margin:0 0 16px">' + next.exercises.length + ' ejercicios · ~' + Math.round(est / 5) * 5 + ' min · ' + g.phase.name + '</p>' +
        (!scheduledToday && !todayDone.length ? '<p class="xs muted" style="margin:-8px 0 14px">Hoy es día de descanso según tu plan, pero puedes entrenar si te viene mejor.</p>' : '') +
        '<button class="btn primary big block" data-a="start" data-v="' + next.id + '">Empezar entrenamiento</button>' +
        '<div class="row mt8" style="gap:8px"><button class="btn plain grow" data-a="pushDay" data-v="' + next.id + '">Ver ejercicios</button><button class="btn plain grow" data-a="chooseWorkout">Otro entrenamiento</button></div>';
    } else {
      h += '<span class="badge good">Semana completada</span><h3 class="mt8">¡Has hecho las ' + g.target + ' sesiones!</h3><p class="muted small">Descansa: la recuperación también construye progreso. Si quieres sumar una sesión extra, elígela aquí.</p><button class="btn secondary block mt8" data-a="chooseWorkout">Elegir entrenamiento</button>';
    }
    h += '</div>';

    // Semana
    h += '<div class="section-h"><h2>Esta semana</h2><button class="link" data-a="tab" data-v="historial">Historial</button></div><div class="card">' + weekStrip(now) +
      '<div class="legend"><span><i class="done"></i>Entrenado</span><span><i class="planned"></i>Previsto</span></div></div>';

    // Estadísticas
    const ws = C.weeklyStats(S.sessions, 2, now);
    const month = S.sessions.filter(s => new Date(s.date).getMonth() === now.getMonth() && new Date(s.date).getFullYear() === now.getFullYear()).length;
    const streak = C.weekStreak(S.sessions, S.plan, now);
    h += '<div class="stats mt12"><div class="stat"><div class="v">' + month + '</div><div class="l">Sesiones este mes</div></div><div class="stat"><div class="v">' + streak + '</div><div class="l">Semanas seguidas cumpliendo</div></div><div class="stat"><div class="v">' + ws[1].sets + '</div><div class="l">Series esta semana</div></div></div>';

    // Último récord
    const prs = C.prTimeline(S.sessions);
    if (prs.length) {
      const p = prs[0];
      h += '<div class="section-h"><h2>Último récord</h2><button class="link" data-a="progSeg" data-v="records">Ver todos</button></div><button class="list list-item tap" style="width:100%" data-a="pushEx" data-v="' + p.exId + '"><span class="trophy">' + I.trophy + '</span><span class="grow"><span class="title ellipsis" style="display:block">' + esc(p.name) + '</span><span class="sub">' + p.label + ': <b>' + esc(p.text) + '</b> · ' + fmtDateShort(p.date) + '</span></span><span class="chev">›</span></button>';
    }
    if (S.demo) h += '<p class="xs muted mt24" style="text-align:center">Estás viendo datos de ejemplo. Puedes borrarlos en Perfil › Datos.</p>';
    return h + '</div>';
  };
  function weekStrip(date) {
    const ws = C.startOfWeek(date), today = new Date();
    return '<div class="week-strip">' + C.WEEKDAYS.map((w, i) => {
      const d = new Date(ws); d.setDate(d.getDate() + i);
      const done = S.sessions.filter(s => C.sameDay(s.date, d));
      const planned = S.profile.days.includes(i);
      const cls = done.length ? 'done' : planned ? 'planned' : '';
      const label = C.WEEKDAY_NAMES[i] + ' ' + d.getDate() + ': ' + (done.length ? 'entrenado (' + done.map(s => s.title).join(', ') + ')' : planned ? 'previsto' : 'descanso');
      const inner = '<span>' + w + '</span><span class="dot ' + cls + (C.sameDay(d, today) ? ' today' : '') + '">' + d.getDate() + '</span>';
      return done.length ? '<button class="d" data-a="pushSession" data-v="' + done[0].id + '" aria-label="' + esc(label) + '">' + inner + '</button>' : '<div class="d" aria-label="' + esc(label) + '">' + inner + '</div>';
    }).join('') + '</div>';
  }

  // ---------- Pestaña: Plan ----------
  TABS.plan = function () {
    const g = guide();
    let h = '<div class="screen"><h1 class="large-title" style="margin-top:12px">Plan</h1><p class="subtitle">' + esc(S.plan.split) + '</p>';
    // Guía semanal
    h += '<div class="card hero"><div class="row between"><span class="badge accent">Semana ' + g.cycleWeek + ' de 4</span><span class="xs muted">' + g.completed + '/' + g.target + ' sesiones hechas</span></div>' +
      '<h3 class="mt8" style="font-size:24px">' + g.phase.name + '</h3>' +
      '<div class="phase-track">' + C.PHASES.map((p, i) => '<div class="' + (i + 1 === g.cycleWeek ? 'on' : i + 1 < g.cycleWeek ? 'past' : '') + '"></div>').join('') + '</div>' +
      '<div class="phase-labels">' + C.PHASES.map((p, i) => '<span class="' + (i + 1 === g.cycleWeek ? 'on' : '') + '">' + p.name + '</span>').join('') + '</div>' +
      '<p class="small" style="margin:14px 0 0"><b>Por qué:</b> ' + esc(g.why) + '</p></div>';

    // Recuperación
    h += '<div class="section-h"><h2>Recuperación</h2></div>' + checkinCard(g);

    // Ajustes
    const adj = g.adjustments.filter(a => a.kind !== 'checkin');
    if (adj.length) h += '<div class="section-h"><h2>Ajustes de esta semana</h2></div>' + adj.map(a => '<div class="notice ' + (a.kind === 'stall' ? 'warn' : 'info') + '"><span class="ic">' + (a.kind === 'stall' ? '!' : 'i') + '</span><span>' + esc(a.text) + '</span></div>').join('');

    // Sesiones
    h += '<div class="section-h"><h2>Sesiones</h2></div><div class="list">' + g.days.map(d =>
      '<button class="list-item" data-a="pushDay" data-v="' + d.id + '"><span class="grow"><span class="title" style="display:block">' + esc(d.name) + '</span><span class="sub">' + cap(C.WEEKDAY_NAMES[d.weekday] || '') + ' · ' + esc(d.focus) + '</span></span>' +
      (d.edited ? '<span class="badge neutral">Editada</span>' : '') + (d.done ? '<span class="badge good">✓ Hecha</span>' : (g.nextDay && g.nextDay.id === d.id ? '<span class="badge accent">Siguiente</span>' : '')) + '<span class="chev">›</span></button>').join('') + '</div>' +
      '<p class="group-foot">Toca una sesión y pulsa «Editar» para cambiar sus ejercicios, series, repeticiones o descansos.</p>';

    // Mis entrenamientos
    h += '<div class="section-h"><h2>Mis entrenamientos</h2>' + (S.custom.length ? '<button class="link" data-a="edNew">+ Crear</button>' : '') + '</div>' + customList();

    // Por qué este plan
    h += '<div class="section-h"><h2>Sobre tu plan</h2></div>' + sourceNotice(S.plan) + '<div class="card mt8"><p class="small" style="margin:0">' + esc(S.plan.why) + '</p>' +
      (S.plan.notes || []).map(n => '<p class="small muted" style="margin:10px 0 0">' + esc(n) + '</p>').join('') +
      '<p class="xs muted" style="margin:12px 0 0">Creado el ' + fmtDateShort(S.plan.createdAt) + ' · Progresión: doble progresión (sube repeticiones hasta el tope del rango y luego sube peso).</p></div>' +
      '<button class="btn secondary block big mt16" data-a="openAdjust">Ajustar plan</button><p class="group-foot" style="text-align:center">¿Cambian tus días, tu tiempo o tienes una molestia nueva? Recalcula el plan sin perder tu historial.</p>';
    return h + '</div>';
  };
  function checkinCard(g) {
    if (g.checkin && !ui.checkin) {
      const sc = Math.round(g.recovery * 100);
      return '<div class="card"><div class="row between"><div><div class="small muted">Recuperación de esta semana</div><div style="font-size:28px;font-weight:700">' + sc + '<span class="small muted"> / 100</span></div></div>' +
        '<span class="badge ' + (sc >= 60 ? 'good' : sc >= 40 ? 'neutral' : 'warn') + '">' + (sc >= 60 ? 'Buena' : sc >= 40 ? 'Normal' : 'Baja') + '</span></div>' +
        '<p class="xs muted" style="margin:6px 0 10px">Sueño ' + g.checkin.sleep + '/5 · Energía ' + g.checkin.energy + '/5 · Agujetas ' + g.checkin.soreness + '/5</p>' +
        '<button class="btn plain sm" data-a="editCheckin">Actualizar</button></div>';
    }
    const c = ui.checkin || (ui.checkin = g.checkin ? { sleep: g.checkin.sleep, energy: g.checkin.energy, soreness: g.checkin.soreness } : { sleep: 0, energy: 0, soreness: 0 });
    const row = (k, label, lo, hi) => '<div class="mt16"><div class="small" style="font-weight:600">' + label + '</div><div class="rating" role="group" aria-label="' + label + '">' + [1, 2, 3, 4, 5].map(n => '<button data-a="rate" data-k="' + k + '" data-v="' + n + '" aria-pressed="' + (c[k] === n) + '">' + n + '</button>').join('') + '</div><div class="rating-ends"><span>' + lo + '</span><span>' + hi + '</span></div></div>';
    const ok = c.sleep && c.energy && c.soreness;
    return '<div class="card"><div class="small muted">¿Cómo te estás recuperando esta semana? Con esto se ajusta el volumen.</div>' +
      row('sleep', 'Sueño', 'Muy malo', 'Muy bueno') + row('energy', 'Energía', 'Muy baja', 'Muy alta') + row('soreness', 'Agujetas o fatiga muscular', 'Ninguna', 'Muchas') +
      '<button class="btn primary block mt16" data-a="saveCheckin"' + (ok ? '' : ' disabled') + '>Guardar</button>' + (ok ? '' : '<p class="xs muted" style="text-align:center;margin:6px 0 0">Responde las tres preguntas para guardar.</p>') + '</div>';
  }

  const PAGES = {};
  function customList() {
    if (!S.custom.length) return '<div class="card"><h3 style="font-size:18px">Crea tu propio entrenamiento</h3><p class="small muted" style="margin:4px 0 14px">Elige los ejercicios, las series, las repeticiones y los descansos. Podrás ajustarlo cuando quieras y registrar tus marcas igual que en el plan.</p><button class="btn primary block" data-a="edNew">Crear entrenamiento</button>' + aiCreateBtn() + '</div>';
    return '<div class="list">' + S.custom.map(w => {
      const last = C.sortSessions(S.sessions).filter(s => s.dayId === 'c:' + w.id).pop();
      return '<div class="list-item cw-row"><button class="grow cw-main" data-a="pushCustom" data-v="' + w.id + '"><span class="title" style="display:block">' + esc(w.name) + '</span><span class="sub">' + w.exercises.length + (w.exercises.length === 1 ? ' ejercicio' : ' ejercicios') + ' · ' + (last ? 'última vez ' + fmtDateShort(last.date) : 'sin hacer todavía') + '</span></button>' +
        '<button class="icon-btn" data-a="customMenu" data-v="' + w.id + '" aria-label="Opciones de ' + esc(w.name) + '">' + I.more + '</button></div>';
    }).join('') + '</div>' + aiCreateBtn();
  }
  /** Acceso directo al chat del coach para que cree un entrenamiento a medida. */
  const aiCreateBtn = () => '<button class="btn secondary block mt8" data-a="aiCreate">✨ Crear con el AI Coach</button>';
  function customMenuSheet(id) {
    const w = S.custom.find(x => x.id === id); if (!w) return '';
    return '<div class="sheet-title" style="margin:6px 0 14px">' + esc(w.name) + '</div><div class="list">' +
      '<button class="list-item" data-a="start" data-c="' + w.id + '"><span class="title">Empezar entrenamiento</span></button>' +
      '<button class="list-item" data-a="customEdit" data-v="' + w.id + '"><span class="title">Editar</span></button>' +
      '<button class="list-item" data-a="customDelete" data-v="' + w.id + '"><span class="title down">Eliminar entrenamiento</span></button></div>' +
      '<button class="btn plain block mt16" data-a="closeSheet">Cancelar</button>';
  }
  /** Borra un entrenamiento propio (con confirmación). El historial de sesiones hechas con él se conserva. */
  async function deleteCustom(id) {
    const w = S.custom.find(x => x.id === id); if (!w) return false;
    if (!(await confirmDialog('¿Eliminar «' + w.name + '»?', 'Se borra la rutina. Las sesiones que ya registraste con ella se mantienen en tu historial.', 'Eliminar', true))) return false;
    S.custom = S.custom.filter(x => x.id !== id); save();
    if (ui.ed && ui.ed.id === id) ui.ed = null;
    ui.stack = ui.stack.filter(x => !(x.page === 'custom' && x.id === id) && !(x.page === 'edit' && !ui.ed));
    render({ top: true }); toast('Entrenamiento eliminado');
    return true;
  }
  /** Ejercicios de una rutina con sus objetivos y la carga sugerida. */
  function exerciseCards(list, opts) {
    return list.map((e, i) => {
      const sug = e.suggestion || C.loadSuggestion(S.sessions, e);
      return '<div class="card"><div class="row between" style="align-items:flex-start"><div class="grow"><div style="font-weight:700;font-size:18px">' + (i + 1) + '. ' + esc(C.exName(e.exId)) + '</div>' +
        '<div class="ex-target"><span class="badge neutral">' + e.sets + ' series</span><span class="badge neutral">' + e.repsMin + (e.repsMax !== e.repsMin ? '–' + e.repsMax : '') + ' ' + unitOf(e.exId) + '</span>' + (opts && opts.rir ? '<span class="badge neutral">' + e.rir + ' en reserva</span>' : '') + '<span class="badge neutral">Descanso ' + mmss(e.rest) + '</span></div></div>' +
        '<button class="icon-btn" data-a="pushEx" data-v="' + e.exId + '" aria-label="Historial de ' + esc(C.exName(e.exId)) + '">' + I.progress + '</button></div>' +
        '<div class="sug ' + sug.kind + '">' + esc(sug.text) + '</div>' + (e.reason ? '<div class="xs muted mt8">' + esc(e.reason) + '</div>' : '') + '</div>';
    }).join('');
  }
  const editBtn = (action, id) => '<button class="nav-btn strong" data-a="' + action + '" data-v="' + id + '">Editar</button>';

  // ---------- Página: entrenamiento propio ----------
  PAGES.custom = function (p) {
    const w = S.custom.find(x => x.id === p.id);
    if (!w) return navbar('Entrenamiento') + '<div class="screen">' + empty(I.dumbbell, 'Entrenamiento no encontrado', 'Puede que lo hayas eliminado.') + '</div>';
    let h = navbar(w.name, { right: editBtn('edCustom', w.id) }) + '<div class="screen"><h1 class="large-title mt12">' + esc(w.name) + '</h1><p class="subtitle">Entrenamiento propio · ' + w.exercises.length + (w.exercises.length === 1 ? ' ejercicio' : ' ejercicios') + '</p>';
    h += exerciseCards(w.exercises);
    h += S.active ? '<button class="btn plain block big mt16" data-a="openWorkout">Continuar entrenamiento en curso</button>' :
      '<button class="btn primary block big mt16" data-a="start" data-c="' + w.id + '">Empezar entrenamiento</button>';
    h += '<button class="btn plain block mt8" data-a="edCustom" data-v="' + w.id + '">Editar ejercicios, series y descansos</button>';
    h += '<button class="btn danger block mt24" data-a="customDelete" data-v="' + w.id + '">Eliminar entrenamiento</button>';
    return h + '</div>';
  };

  // ---------- Editor de entrenamientos (propios y sesiones del plan) ----------
  function openEditor(kind, id) {
    let draft;
    if (kind === 'new') draft = { name: '', exercises: [] };
    else if (kind === 'custom') draft = clone(S.custom.find(x => x.id === id));
    else { const d = S.plan.days.find(x => x.id === id); draft = { name: d.name, focus: d.focus || '', exercises: clone(d.exercises) }; }
    ui.ed = { kind, id, draft, orig: JSON.stringify(draft) };
    push('edit', {});
  }
  const edDirty = () => ui.ed && JSON.stringify(ui.ed.draft) !== ui.ed.orig;
  /** Músculos principales y material de un ejercicio, para los subtítulos del selector y del editor. */
  function exInfo(id) {
    const ex = C.EXERCISES[id] || {}, m = AN.musclesOf(id);
    const prim = Object.keys(m).filter(k => m[k] >= 1);
    const gear = ex.custom ? 'Ejercicio propio' : (ex.equip || []).length ? ex.equip.map(e => C.EQUIPMENT[e]).join(' + ') : 'Peso corporal';
    return { prim, sub: [prim.map(k => AN.MUSCLES[k]).join(', '), gear].filter(Boolean).join(' · ') };
  }
  // Fotos del ejercicio (posición inicial y final). En la versión de un solo archivo vienen incrustadas en FORJA_MEDIA.
  const mediaSrc = (id, n) => (window.FORJA_MEDIA && window.FORJA_MEDIA[id + '-' + n]) || 'img/ex/' + id + '-' + n + '.jpg';
  const avatar = id => C.hasMedia(id)
    ? '<span class="ex-avatar ex-thumb" aria-hidden="true"><img src="' + mediaSrc(id, 0) + '" alt="" loading="lazy" decoding="async"></span>'
    : '<span class="ex-avatar" aria-hidden="true">' + esc(C.exName(id).charAt(0).toUpperCase()) + '</span>';
  /** Miniatura que abre la demostración animada (si el ejercicio tiene fotos). */
  const demoBtn = id => C.hasMedia(id) ? '<button class="demo-btn" data-a="exDemo" data-v="' + id + '" aria-label="Ver cómo se hace ' + esc(C.exName(id)) + '">' + avatar(id) + '<span class="demo-play" aria-hidden="true">▶</span></button>' : avatar(id);
  /** Las dos fotos alternándose: un clip muy corto de la posición inicial a la final. */
  const exAnim = (id, cls) => '<div class="ex-anim' + (cls ? ' ' + cls : '') + '" role="img" aria-label="' + esc(C.exName(id)) + ': posición inicial y final"><img src="' + mediaSrc(id, 0) + '" alt=""><img src="' + mediaSrc(id, 1) + '" alt=""></div>';
  function openDemo(id) {
    let root = document.getElementById('demo-root');
    if (!root) { root = document.createElement('div'); root.id = 'demo-root'; document.body.appendChild(root); }
    const ex = C.EXERCISES[id], info = exInfo(id), ok = C.available(id, S.profile);
    root.innerHTML = '<div class="backdrop demo-bd" data-a="demoClose"></div><div class="demo-card" role="dialog" aria-modal="true" aria-label="' + esc(C.exName(id)) + '">' +
      exAnim(id, 'big') + '<div class="demo-body"><div class="row between" style="align-items:flex-start"><div class="grow"><div class="demo-title">' + esc(C.exName(id)) + '</div><div class="small muted">' + esc(info.sub) + '</div></div>' +
      '<button class="icon-btn" data-a="demoClose" aria-label="Cerrar">✕</button></div>' +
      (ok ? '' : '<div class="small" style="color:var(--warn);margin-top:6px">No encaja con tu material o tus lesiones.</div>') +
      ((ex.avoid || []).length ? '<div class="xs muted mt8">Con molestias en ' + ex.avoid.map(k => C.INJURIES[k].toLowerCase()).join(', ') + ', mejor elige una alternativa o consulta a un profesional.</div>' : '') +
      '<div class="xs muted mt8">Posición inicial y final. Movimiento controlado, sin dolor.</div></div></div>';
    document.body.style.overflow = 'hidden';
  }
  function closeDemo() { const r = document.getElementById('demo-root'); if (r) r.innerHTML = ''; if (!ui.sheet) document.body.style.overflow = ''; }
  function miniStep(i, k, val, label) {
    return '<span class="mini-step" role="group" aria-label="' + label + '"><button data-a="edStep" data-i="' + i + '" data-k="' + k + '" data-d="-1" aria-label="Menos ' + label + '">−</button><span class="v">' + val + '</span>' +
      '<button data-a="edStep" data-i="' + i + '" data-k="' + k + '" data-d="1" aria-label="Más ' + label + '">+</button></span>';
  }
  function edCard(e, i) {
    const name = C.exName(e.exId), secs = unitOf(e.exId) === 's', target = e.repsMin + (e.repsMax !== e.repsMin ? '–' + e.repsMax : '') + (secs ? ' s' : ' reps');
    return '<section class="rt-card" aria-label="' + esc(name) + '"><div class="rt-head">' + demoBtn(e.exId) +
      '<div class="grow"><div class="rt-name">' + esc(name) + '</div><div class="xs muted">' + esc(exInfo(e.exId).sub) + '</div></div>' +
      '<button class="icon-btn" data-a="edExMenu" data-i="' + i + '" aria-label="Opciones de ' + esc(name) + '">' + I.more + '</button></div>' +
      '<div class="rt-opt"><span class="rt-l">Descanso</span>' + miniStep(i, 'rest', mmss(e.rest), 'descanso') + '</div>' +
      '<div class="rt-opt"><span class="rt-l">' + (secs ? 'Segundos' : 'Repeticiones') + '</span><span class="row" style="gap:6px">' + miniStep(i, 'repsMin', e.repsMin, 'mínimo') + '<span class="muted">–</span>' + miniStep(i, 'repsMax', e.repsMax, 'máximo') + '</span></div>' +
      '<div class="rt-sets"><div class="rt-row head"><span>Serie</span><span>Objetivo</span><span></span></div>' +
      Array.from({ length: e.sets }, (_, n) => '<div class="rt-row"><span class="n">' + (n + 1) + '</span><span>' + target + '</span><button class="icon-btn sm" data-a="edSetDel" data-i="' + i + '" aria-label="Quitar serie ' + (n + 1) + '"' + (e.sets <= 1 ? ' disabled' : '') + '>✕</button></div>').join('') +
      '</div><button class="add-set" data-a="edStep" data-i="' + i + '" data-k="sets" data-d="1"' + (e.sets >= 10 ? ' disabled' : '') + '>+ Añadir serie</button></section>';
  }
  PAGES.edit = function () {
    const ed = ui.ed; if (!ed) return navbar('Editar') + '<div class="screen"></div>';
    const d = ed.draft, title = ed.kind === 'new' ? 'Nuevo entrenamiento' : ed.kind === 'plan' ? 'Editar sesión' : 'Editar entrenamiento';
    let h = navbar(title, { backAction: 'edCancel', backLabel: 'Cancelar', right: '<button class="btn primary sm" data-a="edSave">Guardar</button>' }) + '<div class="screen">';
    h += '<input id="ed-name" class="title-input mt12" maxlength="40" data-bind="ed.name" value="' + esc(d.name) + '" placeholder="Título del entrenamiento" aria-label="Título del entrenamiento">';
    if (ed.kind === 'plan') h += '<input id="ed-focus" class="field mt8" maxlength="60" data-bind="ed.focus" value="' + esc(d.focus) + '" placeholder="Enfoque (opcional), p. ej.: empuje y tirón" aria-label="Enfoque">';
    if (!d.exercises.length) h += '<div class="rt-empty"><div class="art">' + I.dumbbell + '</div><p>Empieza añadiendo un ejercicio a tu entrenamiento.</p></div>';
    h += d.exercises.map(edCard).join('');
    h += '<button class="btn primary block big mt16" data-a="edAddEx">+ Añadir ejercicio</button>';
    if (d.exercises.length) h += '<p class="group-foot">Cuando llegues al máximo de repeticiones en todas las series, la app te propondrá subir el peso. Para reordenar o cambiar un ejercicio, toca ⋯.</p>';
    if (ed.kind === 'custom') h += '<button class="btn danger block mt24" data-a="edDelete">Eliminar entrenamiento</button>';
    if (ed.kind === 'plan') h += '<p class="group-foot" style="text-align:center">El cambio se guarda en tu plan. Si más adelante generas un plan nuevo, esta edición se sustituirá.</p>';
    return h + '</div>';
  };
  function edExMenuSheet(i) {
    const n = ui.ed.draft.exercises.length;
    return '<div class="sheet-title" style="margin:6px 0 14px">' + esc(C.exName(ui.ed.draft.exercises[i].exId)) + '</div><div class="list">' +
      '<button class="list-item" data-a="edReplace" data-i="' + i + '"><span class="title">Reemplazar ejercicio</span></button>' +
      '<button class="list-item" data-a="edMenuMove" data-i="' + i + '" data-d="-1"' + (i === 0 ? ' disabled' : '') + '><span class="title">Mover arriba</span></button>' +
      '<button class="list-item" data-a="edMenuMove" data-i="' + i + '" data-d="1"' + (i === n - 1 ? ' disabled' : '') + '><span class="title">Mover abajo</span></button>' +
      '<button class="list-item" data-a="edMenuRemove" data-i="' + i + '"><span class="title down">Quitar ejercicio</span></button></div>' +
      '<button class="btn plain block mt16" data-a="closeSheet">Cancelar</button>';
  }
  function chooseSheet() {
    const g = guide();
    return '<div class="navbar"><span style="min-width:72px"></span><div class="nav-title">Elegir entrenamiento</div><button class="nav-btn strong" data-a="closeSheet">Cerrar</button></div>' +
      '<button class="btn primary block big mt8" data-a="startEmpty">+ Empezar entrenamiento vacío</button>' +
      '<button class="btn secondary block mt8" data-a="edNew">Crear entrenamiento nuevo</button>' + aiCreateBtn() +
      '<div class="group-label">Tu plan</div><div class="list">' + g.days.map(d => '<button class="list-item" data-a="start" data-v="' + d.id + '"><span class="grow"><span class="title" style="display:block">' + esc(d.name) + '</span><span class="sub">' + esc(d.focus || '') + '</span></span>' + (d.done ? '<span class="badge good">✓ Hecha</span>' : '') + '<span class="chev">›</span></button>').join('') + '</div>' +
      '<div class="group-label">Mis entrenamientos</div>' + (S.custom.length ? '<div class="list">' + S.custom.map(w => '<button class="list-item" data-a="start" data-c="' + w.id + '"><span class="grow"><span class="title" style="display:block">' + esc(w.name) + '</span><span class="sub">' + w.exercises.length + ' ejercicios</span></span><span class="chev">›</span></button>').join('') + '</div>' : '<p class="small muted" style="margin:0 16px">Aún no has creado ninguno.</p>');
  }

  // ---------- Página: día del plan ----------
  PAGES.day = function (p) {
    const g = guide(); const d = g.days.find(x => x.id === p.id);
    if (!d) return navbar('Sesión') + '<div class="screen">' + empty(I.plan, 'Sesión no encontrada', 'El plan ha cambiado. Vuelve a la pestaña Plan.') + '</div>';
    let h = navbar(d.name, { right: editBtn('edPlan', d.id) }) + '<div class="screen"><h1 class="large-title mt12">' + esc(d.name) + '</h1><p class="subtitle">' + cap(C.WEEKDAY_NAMES[d.weekday] || '') + (d.focus ? ' · ' + esc(d.focus) : '') + ' · ' + g.phase.name + (d.edited ? ' · editada por ti' : '') + '</p>';
    h += exerciseCards(d.exercises, { rir: true });
    h += '<p class="group-foot">«En reserva»: repeticiones que podrías hacer de más al terminar la serie (RIR). 0 = al fallo.</p>';
    h += S.active ? '<button class="btn plain block big mt16" data-a="openWorkout">Continuar entrenamiento en curso</button>' :
      '<button class="btn primary block big mt16" data-a="start" data-v="' + d.id + '">' + (d.done ? 'Repetir esta sesión' : 'Empezar esta sesión') + '</button>';
    h += '<button class="btn plain block mt8" data-a="edPlan" data-v="' + d.id + '">Editar ejercicios, series y descansos</button>';
    return h + '</div>';
  };

  // ---------- Entrenamiento activo ----------
  function startWorkout(dayId) {
    const g = guide(); const d = g.days.find(x => x.id === dayId);
    if (!d) return toast('No se encontró la sesión.', 'error');
    S.active = {
      id: C.uid(), dayId: d.id, planId: S.plan.id, title: d.name, startedAt: new Date().toISOString(), note: '', rest: null, showMsg: true,
      motivation: C.motivation(S, d), exercises: d.exercises.map(makeActiveEx),
    };
    ui.workoutOpen = true; ui.stack = []; save(); render({ top: true });
  }
  function startCustom(id) {
    const w = S.custom.find(x => x.id === id);
    if (!w) return toast('No se encontró el entrenamiento.', 'error');
    S.active = {
      id: C.uid(), dayId: 'c:' + w.id, planId: null, title: w.name, startedAt: new Date().toISOString(), note: '', rest: null, showMsg: true,
      motivation: C.motivation(S, null), exercises: w.exercises.map(e => makeActiveEx(Object.assign({}, e, { suggestion: C.loadSuggestion(S.sessions, e) }))),
    };
    closeSheet(); ui.workoutOpen = true; ui.stack = []; save(); render({ top: true });
  }
  function makeActiveEx(pe) {
    const hist = C.exerciseHistory(S.sessions, pe.exId); const last = hist[hist.length - 1];
    const prev = last ? last.sets : [];
    const sug = pe.suggestion || C.loadSuggestion(S.sessions, pe);
    const sets = [];
    for (let i = 0; i < pe.sets; i++) {
      const pv = prev[i] || prev[prev.length - 1];
      sets.push({ kg: '', reps: '', done: false, phKg: sug.kg != null ? sug.kg : (pv ? pv.kg || '' : ''), phReps: sug.kind === 'up' || sug.kind === 'deload' || !pv ? pe.repsMin : Math.min(pe.repsMax, pv.reps), prev: pv ? setTxt(pv, pe.exId) : '' });
    }
    return { exId: pe.exId, target: { sets: pe.sets, repsMin: pe.repsMin, repsMax: pe.repsMax, rir: pe.rir, rest: pe.rest || 90 }, sug: sug.text, sets, note: '', showNote: false };
  }
  function renderWorkout() {
    const a = S.active;
    let h = '<div class="screen no-tabbar"><div class="workout-top"><div class="navbar"><button class="icon-btn" data-a="minimize" aria-label="Minimizar">' + I.down + '</button>' +
      '<div class="nav-title"><div>' + esc(a.title) + '</div><div class="clock" id="wk-clock">' + hhmmss((Date.now() - new Date(a.startedAt)) / 1000) + '</div></div>' +
      '<button class="btn primary sm" data-a="finish">Terminar</button></div></div>';
    if (a.showMsg) h += '<div class="motivation mt12"><div class="row" style="align-items:flex-start"><span class="grow">' + esc(a.motivation) + '</span><button class="icon-btn" style="margin:-10px -10px 0 0;color:var(--text-2)" data-a="hideMsg" aria-label="Cerrar mensaje">✕</button></div></div>';
    h += a.exercises.map((ex, ei) => {
      const t = ex.target, u = unitOf(ex.exId);
      return '<section class="ex-card" aria-label="' + esc(C.exName(ex.exId)) + '"><div class="ex-head">' + demoBtn(ex.exId) + '<div class="grow"><div class="ex-name">' + esc(C.exName(ex.exId)) + '</div>' +
        '<div class="ex-meta">' + t.repsMin + '–' + t.repsMax + ' ' + u + ' · ' + t.rir + ' en reserva · descanso ' + mmss(t.rest) + '</div>' + (ex.sug ? '<div class="sug">' + esc(ex.sug) + '</div>' : '') + '</div>' +
        '<button class="icon-btn" data-a="exMenu" data-e="' + ei + '" aria-label="Opciones del ejercicio">' + I.more + '</button></div>' +
        '<div class="set-grid head"><span>Serie</span><span>Anterior</span><span>Kg</span><span>' + (u === 's' ? 'Seg' : 'Reps') + '</span><span class="sr-only">Hecha</span></div>' +
        ex.sets.map((s, si) => '<div class="set-grid set-row' + (s.done ? ' done' : '') + '"><span class="n">' + (si + 1) + '</span><span class="prev">' + (s.prev || '—') + '</span>' +
          '<input inputmode="decimal" enterkeyhint="next" aria-label="Kilos serie ' + (si + 1) + '" data-wk="' + ei + '.' + si + '.kg" value="' + esc(s.kg) + '" placeholder="' + esc(s.phKg === '' ? '—' : fmtKg(s.phKg)) + '">' +
          '<input inputmode="numeric" enterkeyhint="done" aria-label="Repeticiones serie ' + (si + 1) + '" data-wk="' + ei + '.' + si + '.reps" value="' + esc(s.reps) + '" placeholder="' + esc(s.phReps) + '">' +
          '<button class="tick" data-a="tick" data-e="' + ei + '" data-s="' + si + '" aria-pressed="' + s.done + '" aria-label="' + (s.done ? 'Desmarcar' : 'Completar') + ' serie ' + (si + 1) + '">' + I.check + '</button></div>').join('') +
        '<button class="add-set" data-a="addSet" data-e="' + ei + '">+ Añadir serie</button>' +
        (ex.showNote || ex.note ? '<div class="ex-note"><textarea data-wknote="' + ei + '" placeholder="Nota: sensaciones, técnica, ajustes de la máquina…" aria-label="Nota del ejercicio">' + esc(ex.note) + '</textarea></div>' : '') +
        '</section>';
    }).join('');
    if (!a.exercises.length) h += '<div class="rt-empty"><div class="art">' + I.dumbbell + '</div><p>Entrenamiento vacío. Añade los ejercicios que vayas a hacer.</p></div>';
    h += '<button class="btn primary block big mt16" data-a="addExercise">+ Añadir ejercicio</button>' +
      '<label class="field-label mt24" for="wk-note">Notas de la sesión</label><textarea id="wk-note" class="field" data-wknote="session" placeholder="¿Cómo ha ido?">' + esc(a.note) + '</textarea>' +
      '<button class="btn danger block mt24" data-a="discard">Descartar entrenamiento</button>' +
      '<p class="group-foot" style="text-align:center">Si dejas un campo vacío, al marcar ✓ se usa el valor sugerido en gris.</p></div>';
    if (a.rest) h += restBar();
    return h;
  }
  function restBar() {
    const r = S.active.rest, left = (r.endsAt - Date.now()) / 1000;
    return '<div class="rest-bar" role="timer" aria-label="Descanso"><div class="grow"><div class="lbl">Descanso</div><div class="time" id="rest-time">' + mmss(left) + '</div></div>' +
      '<button class="btn plain sm" data-a="restAdj" data-v="-15" aria-label="Restar 15 segundos">−15</button><button class="btn plain sm" data-a="restAdj" data-v="15" aria-label="Sumar 15 segundos">+15</button><button class="btn secondary sm" data-a="restSkip">Saltar</button>' +
      '<div class="prog" id="rest-prog" style="width:' + Math.max(0, Math.min(100, (1 - left / r.total) * 100)) + '%"></div></div>';
  }
  function tickClocks() {
    if (!S.active) return;
    const el = (Date.now() - new Date(S.active.startedAt)) / 1000;
    const c = $('#wk-clock'); if (c) c.textContent = hhmmss(el);
    const p = $('#pill-clock');
    const r = S.active.rest;
    if (r) {
      const left = (r.endsAt - Date.now()) / 1000;
      if (left <= 0) {
        S.active.rest = null; save();
        if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
        toast('Descanso terminado. ¡Siguiente serie!', 'success');
        const bar = $('.rest-bar'); if (bar) bar.remove();
      } else {
        const t = $('#rest-time'); if (t) t.textContent = mmss(left);
        const pr = $('#rest-prog'); if (pr) pr.style.width = Math.max(0, Math.min(100, (1 - left / r.total) * 100)) + '%';
        if (p) p.textContent = 'Descanso ' + mmss(left);
        return;
      }
    }
    if (p) p.textContent = hhmmss(el);
  }
  setInterval(tickClocks, 500);

  function tick(ei, si) {
    const ex = S.active.exercises[ei], s = ex.sets[si];
    if (s.done) { s.done = false; save(); render(); return; }
    const kg = s.kg !== '' ? num(s.kg) : (s.phKg === '' ? 0 : num(s.phKg));
    const reps = s.reps !== '' ? num(s.reps) : num(s.phReps);
    if (!(reps > 0) || !Number.isInteger(reps)) return toast('Indica un número entero de repeticiones.', 'error');
    if (isNaN(kg) || kg < 0 || kg > 1000) return toast('Revisa el peso: debe ser un número entre 0 y 1000 kg.', 'error');
    s.kg = kg; s.reps = reps; s.done = true;
    // propagar el peso a las series pendientes como sugerencia
    ex.sets.forEach((o, i) => { if (i > si && !o.done && o.kg === '') o.phKg = kg; });
    // ¿récord en directo?
    const hist = C.exerciseHistory(S.sessions, ex.exId);
    if (hist.length && kg > 0) {
      const pr = C.personalRecords(S.sessions, ex.exId);
      const doneBefore = ex.sets.filter((o, i) => o.done && i !== si);
      const bestToday = Math.max(0, ...doneBefore.map(o => C.e1rm(o.kg, o.reps)));
      const e = C.e1rm(kg, reps);
      if (pr.e1rm && e > pr.e1rm.value + 0.05 && e > bestToday) toast('🏆 Nuevo récord: 1RM estimado de ' + fmtKg(e) + ' kg', 'success');
      else if (pr.maxKg && kg > pr.maxKg.value && !doneBefore.some(o => o.kg >= kg)) toast('🏆 Nuevo récord de peso: ' + fmtKg(kg) + ' kg', 'success');
    }
    const last = ex.sets.every(o => o.done) && ei === S.active.exercises.length - 1;
    if (!last) S.active.rest = { endsAt: Date.now() + ex.target.rest * 1000, total: ex.target.rest };
    save(); render();
  }

  async function finishWorkout() {
    const a = S.active;
    const done = a.exercises.reduce((t, e) => t + e.sets.filter(s => s.done).length, 0);
    const pending = a.exercises.reduce((t, e) => t + e.sets.filter(s => !s.done).length, 0);
    if (!done) { await alertDialog('No hay series completadas', 'Marca al menos una serie con ✓ para guardar el entrenamiento.', [{ text: 'Entendido', value: true, style: 'default' }]); return; }
    if (pending && !(await confirmDialog('¿Terminar el entrenamiento?', 'Hay ' + pending + (pending === 1 ? ' serie' : ' series') + ' sin marcar. Se guardarán solo las completadas.', 'Terminar'))) return;
    const end = new Date();
    const session = {
      id: a.id, date: a.startedAt, endedAt: end.toISOString(), durationMin: Math.max(1, Math.round((end - new Date(a.startedAt)) / 60000)),
      dayId: a.dayId, planId: a.planId, title: a.title, note: a.note.trim(), feeling: 0,
      exercises: a.exercises.map(e => ({ exId: e.exId, note: e.note.trim(), sets: e.sets.filter(s => s.done).map(s => ({ kg: s.kg, reps: s.reps, done: true })) })).filter(e => e.sets.length),
    };
    S.sessions.push(session);
    const prs = C.detectPRs(S.sessions, session);
    S.active = null; ui.workoutOpen = false; S.demo = S.demo; save();
    ui.tab = 'hoy'; ui.stack = []; render({ top: true });
    openSheet(() => summarySheet(session.id, prs), { full: true });
  }
  function summarySheet(id, prs) {
    const s = S.sessions.find(x => x.id === id); if (!s) return '';
    return '<div style="text-align:center;padding:16px 0 8px"><div class="empty" style="padding:8px"><div class="art" style="background:var(--good-soft);color:var(--good)">' + I.check + '</div></div><h1 style="margin:0;font-size:28px">¡Entrenamiento guardado!</h1><p class="muted">' + esc(s.title) + ' · ' + fmtDateMed(s.date) + '</p></div>' +
      '<div class="stats"><div class="stat"><div class="v">' + s.durationMin + '′</div><div class="l">Duración</div></div><div class="stat"><div class="v">' + C.sessionSetCount(s) + '</div><div class="l">Series</div></div><div class="stat"><div class="v">' + fmtInt(C.sessionVolume(s)) + '</div><div class="l">Kg movidos</div></div></div>' +
      '<div class="section-h"><h2>Récords</h2></div>' + (prs.length ? '<div class="list">' + prs.map(p => '<div class="list-item"><span class="trophy">' + I.trophy + '</span><span class="grow"><span class="title" style="display:block">' + esc(p.name) + '</span><span class="sub">' + p.label + ': <b>' + esc(p.text) + '</b> (antes ' + (p.type === 'maxReps' ? p.prev : fmtKg(p.prev) + ' kg') + ')</span></span></div>').join('') + '</div>' :
        '<div class="card small muted">Hoy no hay récords nuevos. Lo que suma es la constancia: cada sesión cuenta.</div>') +
      '<div class="section-h"><h2>¿Qué tal te has sentido?</h2></div><div class="rating">' + ['Muy mal', 'Mal', 'Normal', 'Bien', 'Genial'].map((l, i) => '<button data-a="feel" data-id="' + s.id + '" data-v="' + (i + 1) + '" aria-pressed="' + (s.feeling === i + 1) + '" aria-label="' + l + '">' + (i + 1) + '</button>').join('') + '</div><div class="rating-ends"><span>Muy mal</span><span>Genial</span></div>' +
      '<button class="btn primary block big mt24" data-a="closeSheet">Hecho</button>';
  }

  // ---------- Pestaña: Progreso ----------
  TABS.progreso = function () {
    let h = '<div class="screen"><h1 class="large-title" style="margin-top:12px">Progreso</h1><div class="segmented mt12" role="group" aria-label="Vista">' +
      [['resumen', 'Resumen'], ['ejercicios', 'Ejercicios'], ['records', 'Récords']].map(s => '<button data-a="progSeg" data-v="' + s[0] + '" aria-pressed="' + (ui.progSeg === s[0]) + '">' + s[1] + '</button>').join('') + '</div>';
    if (!S.sessions.length) return h + empty(I.progress, 'Aún no hay datos', 'Completa tu primer entrenamiento y aquí verás tu evolución, tu volumen semanal y tus récords.', '<button class="btn primary" data-a="tab" data-v="hoy">Ir a Hoy</button>') + '</div>';
    if (ui.progSeg === 'resumen') h += progResumen();
    else if (ui.progSeg === 'ejercicios') h += progEjercicios();
    else h += progRecords();
    return h + '</div>';
  };
  function progResumen() {
    const now = new Date();
    const w = C.weeklyStats(S.sessions, 8, now);
    const last4 = w.slice(-4).reduce((t, x) => t + x.sessions, 0);
    const vNow = w[7].volume, vPrev = w[6].volume, vPrev2 = w[5].volume;
    const diff = vPrev2 ? Math.round((vPrev - vPrev2) / vPrev2 * 100) : null;
    let h = '<div class="stats mt16"><div class="stat"><div class="v">' + last4 + '</div><div class="l">Sesiones (4 sem.)</div></div>' +
      '<div class="stat"><div class="v">' + fmtKg(vPrev / 1000) + ' t</div><div class="l">Volumen semana pasada</div>' + (diff != null ? '<div class="d ' + (diff >= 0 ? 'up' : 'down') + '">' + (diff >= 0 ? '▲ ' : '▼ ') + Math.abs(diff) + ' % vs. la anterior</div>' : '') + '<div class="d muted">Esta semana: ' + fmtKg(vNow / 1000) + ' t (en curso)</div></div>' +
      '<div class="stat"><div class="v">' + C.weekStreak(S.sessions, S.plan, now) + '</div><div class="l">Semanas cumpliendo</div></div></div>';
    h += '<div class="section-h"><h2>Volumen semanal</h2></div><div class="card">' + barChart('vol', w.map(x => ({ label: fmtDateShort(x.week), value: Math.round(x.volume), tip: 'Semana del ' + fmtDateShort(x.week) + ': <b>' + fmtInt(x.volume) + ' kg</b> · ' + x.sessions + ' sesiones · ' + x.sets + ' series' })), v => fmtKg(v / 1000) + ' t') +
      '<p class="xs muted" style="margin:8px 0 0">Kilos × repeticiones de todas las series. Toca una barra para ver el detalle. La semana de descarga baja a propósito.</p></div>';
    // Evolución de los principales
    const mains = [];
    S.plan.days.forEach(d => d.exercises.forEach(e => { if (e.main && !mains.includes(e.exId)) mains.push(e.exId); }));
    const rows = mains.map(id => { const hst = C.exerciseHistory(S.sessions, id); return { id, h: hst }; }).filter(r => r.h.length >= 2 && r.h[0].e1rm);
    if (rows.length) {
      h += '<div class="section-h"><h2>Ejercicios principales</h2></div><div class="list">' + rows.map(r => {
        const first = r.h[0].e1rm, last = Math.max(...r.h.slice(-2).map(x => x.e1rm)); const pct = Math.round((last - first) / first * 100);
        return '<button class="list-item" data-a="pushEx" data-v="' + r.id + '"><span class="grow"><span class="title ellipsis" style="display:block">' + esc(C.exName(r.id)) + '</span><span class="sub">1RM est. ' + fmtKg(last) + ' kg · <span class="' + (pct >= 0 ? 'up' : 'down') + '">' + (pct >= 0 ? '+' : '') + pct + ' %</span> desde ' + fmtDateShort(r.h[0].date) + '</span></span>' + spark(r.h.map(x => x.e1rm)) + '<span class="chev">›</span></button>';
      }).join('') + '</div><p class="group-foot">1RM estimado: el peso que podrías levantar una vez, calculado con la fórmula de Epley a partir de tu mejor serie.</p>';
    }
    return h;
  }
  function progEjercicios() {
    const ids = {};
    C.sortSessions(S.sessions).forEach(s => s.exercises.forEach(e => { ids[e.exId] = s.date; }));
    const list = Object.keys(ids).sort((a, b) => new Date(ids[b]) - new Date(ids[a]));
    return '<div class="list mt16">' + list.map(id => {
      const hst = C.exerciseHistory(S.sessions, id); const pr = C.personalRecords(S.sessions, id);
      const bw = hst.every(x => !x.maxKg);
      return '<button class="list-item" data-a="pushEx" data-v="' + id + '"><span class="grow"><span class="title ellipsis" style="display:block">' + esc(C.exName(id)) + '</span><span class="sub">' + hst.length + ' sesiones · ' + (bw ? 'máx. ' + pr.maxReps.value + ' ' + unitOf(id) : 'mejor 1RM est. ' + fmtKg(pr.e1rm.value) + ' kg') + '</span></span>' + spark(hst.map(x => bw ? x.maxReps : x.e1rm)) + '<span class="chev">›</span></button>';
    }).join('') + '</div>';
  }
  function progRecords() {
    const prs = C.prTimeline(S.sessions);
    if (!prs.length) return empty(I.trophy, 'Sin récords todavía', 'Tu primera sesión de cada ejercicio es la referencia. Cuando la superes, el récord aparecerá aquí.');
    const groups = [];
    prs.forEach(p => { const k = C.dayKey(p.date); let g = groups.find(x => x.k === k); if (!g) groups.push(g = { k, date: p.date, items: [] }); g.items.push(p); });
    return groups.slice(0, 20).map(g => '<div class="group-label">' + fmtDateMed(g.date) + '</div><div class="list">' + g.items.map(p =>
      '<button class="list-item" data-a="pushEx" data-v="' + p.exId + '"><span class="trophy">' + I.trophy + '</span><span class="grow"><span class="title ellipsis" style="display:block">' + esc(p.name) + '</span><span class="sub">' + p.label + ': <b>' + esc(p.text) + '</b> · antes ' + (p.type === 'maxReps' ? p.prev : fmtKg(p.prev) + ' kg') + '</span></span><span class="chev">›</span></button>').join('') + '</div>').join('');
  }

  // ---------- Página: ejercicio ----------
  PAGES.ex = function (p) {
    const id = p.id, name = C.exName(id);
    const hst = C.exerciseHistory(S.sessions, id);
    let h = navbar(name) + '<div class="screen"><h1 class="large-title mt12" style="font-size:30px">' + esc(name) + '</h1>';
    if (C.hasMedia(id)) h += exAnim(id, 'page') + '<p class="small muted" style="margin:6px 4px 0">' + esc(exInfo(id).sub) + '</p>';
    if (!hst.length) return h + empty(I.dumbbell, 'Sin registros', 'Cuando hagas este ejercicio verás aquí su evolución, tus récords y el historial de series.') + '</div>';
    const bw = hst.every(x => !x.maxKg);
    const metrics = bw ? [['reps', 'Reps máx.']] : [['e1rm', '1RM est.'], ['kg', 'Peso máx.'], ['vol', 'Volumen']];
    let m = ui.exMetric; if (!metrics.some(x => x[0] === m)) m = metrics[0][0];
    const val = x => m === 'e1rm' ? x.e1rm : m === 'kg' ? x.maxKg : m === 'vol' ? x.volume : x.maxReps;
    const unit = m === 'reps' ? ' ' + unitOf(id) : ' kg';
    if (metrics.length > 1) h += '<div class="segmented mt8" role="group" aria-label="Métrica">' + metrics.map(x => '<button data-a="exMetric" data-v="' + x[0] + '" aria-pressed="' + (m === x[0]) + '">' + x[1] + '</button>').join('') + '</div>';
    h += '<div class="card mt12">' + lineChart('ex', hst.map(x => ({ date: x.date, value: val(x), tip: fmtDateMed(x.date) + ': <b>' + (m === 'vol' ? fmtInt(val(x)) : fmtKg(val(x))) + unit + '</b> · ' + x.sets.map(s => setTxt(s, id)).join(', ') })), v => m === 'vol' ? fmtInt(v) : fmtKg(v)) + '</div>';
    const pr = C.personalRecords(S.sessions, id);
    h += '<div class="section-h"><h2>Récords personales</h2></div><div class="pr-grid">' +
      (bw ? '' : prTile('Mayor peso', fmtKg(pr.maxKg.value) + ' kg', pr.maxKg.reps + ' reps · ' + fmtDateShort(pr.maxKg.date))) +
      prTile('Más repeticiones', pr.maxReps.value + ' ' + unitOf(id), (pr.maxReps.kg ? 'con ' + fmtKg(pr.maxReps.kg) + ' kg · ' : '') + fmtDateShort(pr.maxReps.date)) +
      (bw ? '' : prTile('1RM estimado', fmtKg(pr.e1rm.value) + ' kg', fmtKg(pr.e1rm.kg) + ' × ' + pr.e1rm.reps + ' · ' + fmtDateShort(pr.e1rm.date))) +
      (bw ? '' : prTile('Mejor volumen', fmtInt(pr.volume.value) + ' kg', 'en una sesión · ' + fmtDateShort(pr.volume.date))) + '</div>';
    const prDates = new Set(C.prTimeline(S.sessions).filter(x => x.exId === id).map(x => x.sessionId));
    h += '<div class="section-h"><h2>Historial</h2><span class="xs muted">' + hst.length + ' sesiones</span></div><div class="list">' + hst.slice().reverse().map(x =>
      '<button class="list-item" data-a="pushSession" data-v="' + x.sessionId + '"><span class="grow"><span class="row" style="gap:8px"><span class="title">' + fmtDateMed(x.date) + '</span>' + (prDates.has(x.sessionId) ? '<span class="badge accent">Récord</span>' : '') + '</span>' +
      '<span class="sets-line" style="display:block">' + x.sets.map(s => setTxt(s, id)).join(' · ') + '</span>' + (bw ? '' : '<span class="sub">1RM est. ' + fmtKg(x.e1rm) + ' kg</span>') + (x.note ? '<span class="sub" style="display:block">«' + esc(x.note) + '»</span>' : '') + '</span><span class="chev">›</span></button>').join('') + '</div>';
    return h + '</div>';
  };
  function prTile(l, v, s) { return '<div class="pr-tile"><div class="l"><span style="color:var(--accent-ink);display:inline-flex;width:16px">' + I.trophy + '</span>' + l + '</div><div class="v">' + v + '</div><div class="s">' + s + '</div></div>'; }

  // ---------- Gráficos SVG ----------
  function niceScale(min, max, ticks) {
    if (min === max) { min = min * 0.9; max = max * 1.1 || 1; }
    const span = max - min, step0 = span / ticks, mag = Math.pow(10, Math.floor(Math.log10(step0)));
    const step = [1, 2, 2.5, 5, 10].map(m => m * mag).find(s => s >= step0) || mag * 10;
    const lo = Math.floor(min / step) * step, hi = Math.ceil(max / step) * step;
    const out = []; for (let v = lo; v <= hi + step / 2; v += step) out.push(v);
    return { lo, hi, ticks: out };
  }
  function lineChart(id, pts, fmt) {
    const W = 340, H = 190, L = 40, R = 10, T = 12, B = 24;
    if (pts.length === 1) return '<p class="small muted" style="margin:0">Solo hay una sesión registrada: <b>' + fmt(pts[0].value) + '</b>. Con la siguiente verás la evolución.</p>';
    const vals = pts.map(p => p.value), sc = niceScale(Math.min(...vals), Math.max(...vals), 3);
    const x = i => L + (W - L - R) * (i / (pts.length - 1)), y = v => T + (H - T - B) * (1 - (v - sc.lo) / (sc.hi - sc.lo));
    const line = pts.map((p, i) => x(i).toFixed(1) + ',' + y(p.value).toFixed(1)).join(' ');
    let s = '<svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Evolución en ' + pts.length + ' sesiones, de ' + fmt(vals[0]) + ' a ' + fmt(vals[vals.length - 1]) + '">';
    sc.ticks.forEach(t => { s += '<line class="grid" x1="' + L + '" x2="' + (W - R) + '" y1="' + y(t) + '" y2="' + y(t) + '"/><text x="' + (L - 6) + '" y="' + (y(t) + 4) + '" text-anchor="end">' + fmt(t) + '</text>'; });
    s += '<polygon class="area" points="' + x(0) + ',' + y(sc.lo) + ' ' + line + ' ' + x(pts.length - 1) + ',' + y(sc.lo) + '"/>';
    s += '<polyline class="line" points="' + line + '"/>';
    const last = pts.length - 1;
    pts.forEach((p, i) => { if (pts.length <= 16 || i === last) s += '<circle class="pt' + (i === last ? ' sel' : '') + '" data-i="' + i + '" cx="' + x(i) + '" cy="' + y(p.value) + '" r="' + (i === last ? 6 : 4) + '"/>'; });
    s += '<text x="' + L + '" y="' + (H - 4) + '">' + fmtDateShort(pts[0].date) + '</text><text x="' + (W - R) + '" y="' + (H - 4) + '" text-anchor="end">' + fmtDateShort(pts[last].date) + '</text>';
    const bw = (W - L - R) / (pts.length - 1);
    pts.forEach((p, i) => { s += '<rect class="hit" data-a="tip" data-c="' + id + '" data-i="' + i + '" x="' + (x(i) - bw / 2) + '" y="0" width="' + bw + '" height="' + H + '"><title>' + p.tip.replace(/<[^>]+>/g, '') + '</title></rect>'; });
    s += '</svg>';
    chartTips[id] = pts.map(p => p.tip);
    return s + '<div class="chart-tip" id="tip-' + id + '">' + pts[last].tip + '</div>';
  }
  function barChart(id, bars, fmt) {
    const W = 340, H = 170, L = 34, R = 4, T = 10, B = 22;
    const sc = niceScale(0, Math.max(1, ...bars.map(b => b.value)), 3);
    const slot = (W - L - R) / bars.length, bwid = Math.min(26, slot - 8);
    const y = v => T + (H - T - B) * (1 - v / sc.hi);
    let s = '<svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Volumen de las últimas ' + bars.length + ' semanas">';
    sc.ticks.forEach(t => { s += '<line class="grid" x1="' + L + '" x2="' + (W - R) + '" y1="' + y(t) + '" y2="' + y(t) + '"/><text x="' + (L - 6) + '" y="' + (y(t) + 4) + '" text-anchor="end">' + fmt(t) + '</text>'; });
    bars.forEach((b, i) => {
      const cx = L + slot * i + slot / 2, top = y(b.value), base = y(0), r = Math.min(4, (base - top) / 2);
      if (b.value > 0) s += '<path class="bar' + (i === bars.length - 1 ? '' : ' dim') + '" d="M' + (cx - bwid / 2) + ',' + base + 'V' + (top + r) + 'Q' + (cx - bwid / 2) + ',' + top + ' ' + (cx - bwid / 2 + r) + ',' + top + 'H' + (cx + bwid / 2 - r) + 'Q' + (cx + bwid / 2) + ',' + top + ' ' + (cx + bwid / 2) + ',' + (top + r) + 'V' + base + 'Z"/>';
      if (i % 2 === bars.length % 2 || i === bars.length - 1) s += '<text x="' + cx + '" y="' + (H - 6) + '" text-anchor="middle">' + (i === bars.length - 1 ? 'Esta' : b.label) + '</text>';
      s += '<rect class="hit" data-a="tip" data-c="' + id + '" data-i="' + i + '" x="' + (L + slot * i) + '" y="0" width="' + slot + '" height="' + H + '"><title>' + b.tip.replace(/<[^>]+>/g, '') + '</title></rect>';
    });
    s += '</svg>';
    chartTips[id] = bars.map(b => b.tip);
    return s + '<div class="chart-tip" id="tip-' + id + '">' + bars[bars.length - 1].tip + '</div>';
  }
  const chartTips = {};
  function spark(vals) {
    if (vals.length < 2) return '';
    const mn = Math.min(...vals), mx = Math.max(...vals), W = 72, H = 28;
    const pts = vals.map((v, i) => (2 + (W - 4) * i / (vals.length - 1)).toFixed(1) + ',' + (mx === mn ? H / 2 : 3 + (H - 6) * (1 - (v - mn) / (mx - mn))).toFixed(1)).join(' ');
    return '<svg class="spark" viewBox="0 0 ' + W + ' ' + H + '" aria-hidden="true"><polyline points="' + pts + '"/></svg>';
  }

  // ---------- Pestaña: AI Coach ----------
  const AN = window.Analysis;
  const COACH_QUESTIONS = ['Créame un entrenamiento para hoy', '¿Estoy progresando?', '¿Qué debería entrenar hoy?', '¿Cómo puedo mejorar mi press banca?', '¿Estoy haciendo suficiente volumen?', '¿Qué cambiarías de mi rutina?', '¿Qué grupos musculares trabajo menos?', '¿Cómo ha evolucionado mi entrenamiento este mes?'];
  const PRIO_LABEL = { alta: ['Prioridad alta', 'warn'], media: ['Prioridad media', 'accent'], baja: ['Prioridad baja', 'neutral'] };
  function coachState() { S.coach = S.coach || {}; S.coach.decisions = S.coach.decisions || {}; return S.coach; }
  const aiConsent = () => !!(S.profile && S.profile.aiConsentAt);
  const signedIn = () => !!(Cloud && Cloud.signedIn);

  TABS.coach = function () {
    const seg = ui.coachSeg || 'analisis';
    let h = '<div class="screen"><h1 class="large-title" style="margin-top:12px">AI Coach</h1><div class="segmented mt12" role="group" aria-label="Sección del coach">' +
      [['analisis', 'Análisis'], ['consejos', 'Consejos'], ['chat', 'Chat']].map(s => '<button data-a="coachSeg" data-v="' + s[0] + '" aria-pressed="' + (seg === s[0]) + '">' + s[1] + '</button>').join('') + '</div>';
    if (seg === 'analisis') h += coachAnalysis();
    else if (seg === 'consejos') h += coachAdvice();
    else h += coachChat();
    return h + '</div>';
  };

  // --- Análisis: todo se calcula en el dispositivo con analysis.js (no usa IA ni conexión)
  function coachAnalysis() {
    if (!S.sessions.length) return empty(I.progress, 'Aún no hay datos que analizar', 'Registra tus entrenamientos y aquí verás tu volumen por grupo muscular, tu regularidad y la evolución de tus cargas.', '<button class="btn primary" data-a="tab" data-v="hoy">Ir a Hoy</button>');
    const a = AN.analyze(S);
    let h = '';
    if (a.quality.notes.length) h += '<div class="notice info mt16"><span class="ic">i</span><span>' + esc(a.quality.notes.join(' ')) + '</span></div>';
    const f = a.frequency, c = a.consistency;
    h += '<div class="stats mt16">' +
      '<div class="stat"><div class="v">' + (f.avgPerWeekLast4 != null ? fmtKg(f.avgPerWeekLast4) : '—') + '</div><div class="l">Sesiones/semana' + (f.plannedPerWeek ? ' (plan: ' + f.plannedPerWeek + ')' : '') + '</div></div>' +
      '<div class="stat"><div class="v">' + (c.adherencePct != null ? c.adherencePct + ' %' : '—') + '</div><div class="l">Sesiones cumplidas</div></div>' +
      '<div class="stat"><div class="v">' + (f.daysSinceLast != null ? f.daysSinceLast : '—') + '</div><div class="l">Días desde el último</div></div></div>';

    // Comparativas
    const cmp = (title, x) => {
      const d = x.delta, pct = d.volumePct;
      return '<div class="card"><div class="small muted">' + title + '</div><div class="cmp-row">' +
        cmpCell('Sesiones', x.last.sessions, d.sessions) + cmpCell('Series', x.last.sets, d.sets) +
        '<div><div class="cmp-v">' + fmtKg(x.last.volumeKg / 1000) + ' t</div><div class="xs muted">Volumen</div>' + (pct != null ? '<div class="xs ' + (pct >= 0 ? 'up' : 'down') + '">' + (pct >= 0 ? '▲ ' : '▼ ') + Math.abs(Math.round(pct)) + ' %</div>' : '<div class="xs muted">sin referencia</div>') + '</div></div></div>';
    };
    h += '<div class="section-h"><h2>Comparativas</h2></div><div class="cmp-grid">' + cmp('Semana pasada vs. la anterior', a.comparisons.lastWeekVsPrevious) + cmp('Últimos 30 días vs. los 30 anteriores', a.comparisons.last30VsPrevious30) + '</div>';

    // Volumen por grupo muscular
    const g = a.muscles.guide, max = Math.max(g.max * 1.25, ...a.muscles.list.map(m => m.setsPerWeek));
    const pctW = v => Math.max(0, Math.min(100, v / max * 100));
    h += '<div class="section-h"><h2>Series por grupo muscular</h2></div><div class="card">' +
      '<p class="xs muted" style="margin:0 0 10px">Series semanales (' + esc(a.muscles.basis) + '). La franja marca el rango orientativo para tu objetivo: ' + g.min + '–' + g.max + ' series. Los secundarios cuentan como media serie.</p>' +
      a.muscles.list.map(m => '<div class="mus-row"><div class="mus-name">' + (m.priority ? '★ ' : '') + esc(m.name) + '</div><div class="mus-track" role="img" aria-label="' + esc(m.name) + ': ' + fmtKg(m.setsPerWeek) + ' series por semana, ' + m.status + '"><span class="mus-band" style="left:' + pctW(g.min) + '%;width:' + (pctW(g.max) - pctW(g.min)) + '%"></span><span class="mus-bar ' + (m.status === 'en rango' ? 'ok' : m.status) + '" style="width:' + pctW(m.setsPerWeek) + '%"></span></div><div class="mus-v">' + fmtKg(m.setsPerWeek) + '<span class="mus-s ' + (m.status === 'en rango' ? 'ok' : m.status) + '">' + m.status + '</span></div></div>').join('') +
      (a.muscles.unclassifiedSets ? '<p class="xs muted" style="margin:10px 0 0">' + fmtKg(a.muscles.unclassifiedSets) + ' series/semana de ejercicios propios sin grupo muscular no se cuentan.</p>' : '') + '</div>';

    // Evolución de cargas por ejercicio
    const exs = a.exercises.filter(e => e.series.length >= 2).slice(0, 8);
    if (exs.length) {
      const sel = exs.find(e => e.exId === ui.anaEx) || exs[0];
      const unit = sel.kind === 'carga' ? ' kg' : sel.kind === 'tiempo' ? ' s' : ' reps';
      h += '<div class="section-h"><h2>Evolución de cargas</h2></div><div class="chips" style="margin-bottom:10px">' + exs.map(e => '<button class="chip" data-a="anaEx" data-v="' + esc(e.exId) + '" aria-pressed="' + (e === sel) + '">' + esc(e.name) + '</button>').join('') + '</div>' +
        '<div class="card">' + lineChart('cex', sel.series.map(p => ({ date: p.date + 'T12:00:00', value: p.value, tip: fmtDateMed(p.date + 'T12:00:00') + ': <b>' + fmtKg(p.value) + unit + '</b>' + (sel.kind === 'carga' ? ' (1RM est.) · máx. ' + fmtKg(p.maxKg) + ' kg × ' + p.maxReps : '') })), v => fmtKg(v)) +
        '<p class="xs muted" style="margin:8px 0 0">' + (sel.kind === 'carga' ? '1RM estimado por sesión.' : sel.kind === 'tiempo' ? 'Mejor tiempo por sesión.' : 'Máximo de repeticiones por sesión.') +
        (sel.changePct != null ? ' Últimos 28 días frente a los 28 anteriores: <b class="' + (sel.changePct >= 0 ? 'up' : 'down') + '">' + (sel.changePct >= 0 ? '+' : '') + fmtKg(sel.changePct) + ' %</b>.' : '') + (sel.stalled ? ' <b>Sin mejora en las últimas 4 sesiones.</b>' : '') + '</p></div>';
    }

    // Evolución mensual
    h += '<div class="section-h"><h2>Evolución mensual</h2></div><div class="card">' + barChart('cmon', a.monthly.map(m => ({ label: cap(new Date(m.month + '-15').toLocaleDateString('es-ES', { month: 'short' }).replace('.', '')), value: m.volumeKg, tip: cap(new Date(m.month + '-15').toLocaleDateString('es-ES', { month: 'long', year: 'numeric' })) + ': <b>' + fmtInt(m.volumeKg) + ' kg</b> · ' + m.sessions + ' sesiones · ' + m.sets + ' series' + (m.current ? ' (en curso)' : '') })), v => fmtKg(v / 1000) + ' t') + '</div>';
    h += '<p class="group-foot">Cálculos hechos en tu dispositivo con tus registros. No usan IA.</p>';
    return h;
  }
  function cmpCell(label, v, d) {
    return '<div><div class="cmp-v">' + v + '</div><div class="xs muted">' + label + '</div><div class="xs ' + (d > 0 ? 'up' : d < 0 ? 'down' : 'muted') + '">' + (d > 0 ? '+' + d : d < 0 ? '−' + Math.abs(d) : '=') + '</div></div>';
  }

  // --- Consejos: reglas deterministas; si hay cuenta y consentimiento, redactadas por la IA
  function currentRecs() {
    const a = AN.analyze(S);
    const local = AN.recommendations(S, a);
    const ai = coachState().ai;
    const fp = AN.fingerprint(S);
    const list = ai && ai.fingerprint === fp && Array.isArray(ai.list) ? ai.list : local;
    return { list, a, fromAI: list !== local && list.some(r => r.source === 'ia'), at: ai && ai.fingerprint === fp ? ai.at : null };
  }
  function coachAdvice() {
    if (!S.sessions.length) return empty(I.spark, 'Sin consejos todavía', 'Cuando registres algunos entrenamientos, el coach analizará tu progreso y te propondrá mejoras concretas.');
    const { list, a, fromAI, at } = currentRecs();
    const dec = coachState().decisions;
    const fresh = r => { const d = dec[r.key]; return !d || (Date.now() - new Date(d.at)) > 30 * 86400000; };
    const visible = list.filter(fresh), hidden = list.filter(r => !fresh(r));
    let h = '<p class="small muted" style="margin:14px 4px 0">Propuestas basadas en tus datos. <b>Nada cambia en tu plan sin tu confirmación.</b></p>';
    if (ui.recNotice) h += '<div class="notice warn mt12"><span class="ic">!</span><span>' + esc(ui.recNotice) + '</span></div>';
    if (!a.quality.enoughForMuscles) h += '<div class="notice info mt12"><span class="ic">i</span><span>Con pocas sesiones los consejos son limitados. ' + esc(a.quality.notes.join(' ')) + '</span></div>';
    if (!visible.length) h += empty(I.check, 'Todo en orden', hidden.length ? 'No hay consejos nuevos. Puedes revisar los que ya aplicaste o descartaste.' : 'Con tus datos actuales no hay nada que cambiar. Sigue registrando tus sesiones.');
    h += visible.map(recCard).join('');
    if (hidden.length) h += '<button class="btn plain block mt12" data-a="toggleHiddenRecs">' + (ui.showHiddenRecs ? 'Ocultar' : 'Ver') + ' aplicados o descartados (' + hidden.length + ')</button>' + (ui.showHiddenRecs ? hidden.map(recCard).join('') : '');
    // Redacción con IA
    if (signedIn()) {
      h += '<button class="btn secondary block mt16" data-a="recsAI"' + (ui.recBusy ? ' disabled' : '') + '>' + (ui.recBusy ? '<span class="spinner"></span> Analizando…' : fromAI ? 'Actualizar con el AI Coach' : 'Personalizar con el AI Coach') + '</button>';
      h += '<p class="group-foot">' + (fromAI ? 'Redactado con IA el ' + fmtDateShort(at) + '. Los datos y las acciones los calcula la app; ' : 'Calculado por la app con reglas. ') + 'Si no hay entrenamientos nuevos, se reutiliza el resultado sin gastar consultas.</p>';
    } else h += '<p class="group-foot">Calculado por la app con reglas, sin conexión. Con una cuenta, el AI Coach puede personalizar las explicaciones.</p>';
    return h;
  }
  function recCard(r) {
    const d = coachState().decisions[r.key];
    const p = PRIO_LABEL[r.priority] || PRIO_LABEL.media;
    const act = r.action || { kind: 'none' };
    let btns = '';
    if (!d) {
      if (['sets', 'swap', 'move_first'].includes(act.kind)) btns += '<button class="btn primary sm" data-a="recApply" data-v="' + esc(r.key) + '">Aplicar cambio</button>';
      else if (act.kind === 'adjust_plan') btns += '<button class="btn primary sm" data-a="openAdjust">' + esc(act.label) + '</button>';
      btns += '<button class="btn plain sm" data-a="recDismiss" data-v="' + esc(r.key) + '">' + (act.kind === 'none' ? 'Entendido' : 'Descartar') + '</button>';
    } else btns = '<span class="badge ' + (d.status === 'aplicada' ? 'good' : 'neutral') + '">' + (d.status === 'aplicada' ? 'Aplicada' : 'Descartada') + ' el ' + fmtDateShort(d.at) + '</span><button class="btn plain sm" data-a="recUndo" data-v="' + esc(r.key) + '">Volver a mostrar</button>';
    return '<div class="card rec mt12"><div class="row" style="gap:6px;flex-wrap:wrap"><span class="badge ' + p[1] + '">' + p[0] + '</span><span class="badge neutral">' + esc(r.typeLabel) + '</span>' + (r.source === 'ia' ? '<span class="badge accent">Redactado con IA</span>' : '') + '</div>' +
      '<h3 class="rec-t">' + esc(r.title) + '</h3><p class="small" style="margin:0">' + esc(r.explanation) + '</p>' +
      '<details class="rec-data"><summary>Datos que lo justifican</summary><ul>' + r.evidence.map(e => '<li><span>' + esc(e.label) + '</span><b>' + esc(e.value) + '</b></li>').join('') + '</ul></details>' +
      (act.kind !== 'none' ? '<p class="small" style="margin:10px 0 0"><b>Acción sugerida:</b> ' + esc(act.label) + '</p>' : '') +
      '<div class="row mt12" style="gap:8px;flex-wrap:wrap">' + btns + '</div><div class="xs muted mt8">Generada el ' + fmtDateShort(r.generatedAt) + '</div></div>';
  }

  // --- Chat
  function coachChat() {
    if (!signedIn()) return empty(I.spark, 'Habla con tu entrenador', 'El chat usa IA desde un servidor seguro, así que necesitas una cuenta. El análisis y los consejos funcionan sin ella.', '<button class="btn primary" data-a="openAuth" data-v="signup">Crear cuenta</button> <button class="btn plain mt8" data-a="openAuth" data-v="signin">Ya tengo cuenta</button>');
    if (!aiConsent()) return consentCard();
    const ch = ui.chat || (ui.chat = { convId: null, messages: [], draft: '', sending: false, error: null });
    let h = '<div class="row mt12" style="gap:8px"><button class="btn plain sm grow" data-a="chatHistory">Conversaciones</button><button class="btn plain sm grow" data-a="chatNew"' + (!ch.messages.length ? ' disabled' : '') + '>Nueva</button><button class="btn plain sm grow" data-a="chatMemory">Memoria</button></div>';
    h += '<div class="chat" id="chat-log" aria-live="polite">';
    if (ch.loading) h += '<div class="small muted mt16" style="text-align:center"><span class="spinner"></span> Cargando conversación…</div>';
    else if (!ch.messages.length) {
      h += '<div class="bubble model"><div class="md">Hola' + (S.profile.name ? ', ' + esc(S.profile.name) : '') + '. Soy tu entrenador. Conozco tu perfil y tus entrenamientos registrados, y te respondo con esos datos. ¿Qué quieres saber?</div></div>' +
        '<div class="chips mt12">' + COACH_QUESTIONS.map(q => '<button class="chip" data-a="chatAsk" data-v="' + esc(q) + '">' + esc(q) + '</button>').join('') + '</div>';
    }
    ch.messages.forEach((m, mi) => {
      h += '<div class="bubble ' + m.role + (m.error ? ' error' : '') + '">' + (m.role === 'model' ? '<div class="md">' + md(m.content) + '</div>' : esc(m.content)) + '</div>';
      if (m.safety) h += '<div class="notice warn"><span class="ic">!</span><span>El AI Coach no diagnostica. Ante dolor o síntomas, deja el ejercicio que te molesta y consulta a un profesional sanitario.</span></div>';
      if (m.workout) h += aiWorkoutCard(m, mi);
      if (m.remembered && m.remembered.length) h += '<div class="xs muted" style="text-align:center">Recordaré: ' + esc(m.remembered.join(' · ')) + '</div>';
    });
    if (ch.sending) h += '<div class="bubble model typing" aria-label="El coach está escribiendo"><span></span><span></span><span></span></div>';
    if (ch.error) h += '<div class="notice error"><span class="ic">!</span><span>' + esc(ch.error) + '</span></div><button class="btn plain block mt8" data-a="chatRetry">Reintentar</button>';
    h += '</div>';
    h += '<div class="composer"><textarea id="chat-input" class="field" rows="2" maxlength="1000" placeholder="Pregunta a tu entrenador…" data-bind="chat.draft"' + (ch.sending ? ' disabled' : '') + '>' + esc(ch.draft) + '</textarea><button class="btn primary" data-a="chatSend" aria-label="Enviar"' + (ch.sending ? ' disabled' : '') + '>Enviar</button></div>';
    h += '<p class="group-foot">' + (ch.usage ? ch.usage.used + ' de ' + ch.usage.limit + ' consultas hoy. ' : '') + 'Respuestas generadas con IA a partir de tus datos: revísalas con criterio. No sustituyen a un profesional sanitario. <button class="link" data-a="revokeConsent">Retirar consentimiento</button></p>';
    return h;
  }
  /** Tarjeta con el entrenamiento creado por el coach: se puede guardar tal cual o revisar antes en el editor. */
  function aiWorkoutCard(m, i) {
    const w = m.workout, sets = w.exercises.reduce((n, e) => n + e.sets, 0);
    const mins = Math.round(w.exercises.reduce((t, e) => t + e.sets * (40 + e.rest), 0) / 60);
    let h = '<div class="card ai-workout"><div class="xs muted">Entrenamiento creado por el coach</div><div class="rt-name" style="margin:2px 0 2px">' + esc(w.name) + '</div>' +
      '<div class="xs muted">' + w.exercises.length + ' ejercicios · ' + sets + ' series · unos ' + mins + ' min</div><div class="aiw-list">';
    h += w.exercises.map(e => '<div class="aiw-row">' + (C.EXERCISES[e.exId] ? demoBtn(e.exId) : '') + '<span class="grow"><span style="display:block;font-weight:600">' + esc(C.EXERCISES[e.exId] ? C.exName(e.exId) : e.exId) + '</span><span class="xs muted">' +
      e.sets + ' × ' + e.repsMin + (e.repsMax !== e.repsMin ? '–' + e.repsMax : '') + (unitOf(e.exId) === 's' ? ' s' : ' reps') + ' · descanso ' + mmss(e.rest) + '</span></span></div>').join('');
    h += '</div>';
    if (m.savedId && S.custom.some(x => x.id === m.savedId)) h += '<div class="row" style="gap:8px"><span class="badge good">✓ Guardado</span><button class="btn plain sm grow" data-a="pushCustom" data-v="' + m.savedId + '">Abrir</button></div>';
    else h += '<div class="row" style="gap:8px"><button class="btn primary sm grow" data-a="aiWorkoutSave" data-i="' + i + '">Guardar</button><button class="btn plain sm grow" data-a="aiWorkoutEdit" data-i="' + i + '">Revisar y editar</button></div>';
    return h + '</div>';
  }
  function consentCard() {
    return '<div class="card mt16"><h3 style="margin:0 0 8px">Antes de empezar</h3>' +
      '<p class="small" style="margin:0 0 8px">Para responderte, el servidor calcula tus estadísticas y envía al modelo de IA (Google Gemini) un <b>resumen</b> de tu entrenamiento: objetivo, nivel, días, rutina, series, cargas y récords.</p>' +
      '<ul class="small" style="margin:0 0 8px;padding-left:20px"><li>No se envían tu nombre, tu correo, tu peso ni tu altura. La edad, solo como franja.</li><li>Tus lesiones o limitaciones solo si lo activas en Perfil.</li><li>En la versión gratuita de Gemini, Google puede usar ese contenido para mejorar sus productos.</li><li>Tus conversaciones se guardan en tu cuenta y puedes borrarlas cuando quieras.</li></ul>' +
      '<p class="xs muted" style="margin:0 0 12px">El AI Coach es un asistente de entrenamiento general, no un profesional sanitario.</p>' +
      '<button class="btn primary block" data-a="giveConsent">Acepto y quiero usar el AI Coach</button><button class="btn plain block mt8" data-a="showPrivacy">Más información</button></div>';
  }
  /** Formato mínimo y seguro para las respuestas: escapa todo y solo interpreta negrita, listas y títulos. */
  function md(text) {
    const lines = esc(text).split(/\n/);
    let h = '', list = null;
    const inline = t => t.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
    const close = () => { if (list) { h += '</' + list + '>'; list = null; } };
    lines.forEach(l => {
      const t = l.trim();
      let m;
      if (!t) { close(); return; }
      if ((m = t.match(/^#{1,4}\s+(.*)/))) { close(); h += '<h4>' + inline(m[1]) + '</h4>'; }
      else if ((m = t.match(/^[-*•]\s+(.*)/))) { if (list !== 'ul') { close(); h += '<ul>'; list = 'ul'; } h += '<li>' + inline(m[1]) + '</li>'; }
      else if ((m = t.match(/^\d+[.)]\s+(.*)/))) { if (list !== 'ol') { close(); h += '<ol>'; list = 'ol'; } h += '<li>' + inline(m[1]) + '</li>'; }
      else { close(); h += '<p>' + inline(t) + '</p>'; }
    });
    close();
    return h;
  }
  function chatScroll() { const c = document.getElementById('chat-input'); if (c) c.scrollIntoView({ block: 'end' }); }
  async function chatSend(text) {
    const ch = ui.chat;
    text = String(text || '').trim();
    if (!text || ch.sending) return;
    if (text.length > 1000) { ch.error = 'La pregunta es demasiado larga (máximo 1000 caracteres).'; render(); return; }
    ch.error = null; ch.lastText = text; ch.draft = '';
    ch.messages.push({ role: 'user', content: text }); ch.sending = true; render(); chatScroll();
    try {
      if (canSync()) await Cloud.push(S).then(() => saveLocal()); // el servidor responde con los datos más recientes
      const r = await Cloud.coach('chat', { message: text, conversationId: ch.convId });
      ch.convId = r.conversationId;
      ch.messages.push({ role: 'model', content: r.answer, safety: r.safety, remembered: r.remembered, workout: r.workout || null });
      ch.usage = { used: r.usedToday, limit: r.dailyLimit };
    } catch (e) {
      ch.messages.pop(); ch.draft = text;
      ch.error = e.status === 403 ? 'Tienes que aceptar el tratamiento de datos para usar el chat.' : e.message;
      if (e.status === 403) { S.profile.aiConsentAt = null; saveLocal(); }
    }
    ch.sending = false; render(); chatScroll();
  }
  function historySheet() {
    const l = ui.chatList;
    let h = '<div class="navbar"><span style="min-width:72px"></span><div class="nav-title">Conversaciones</div><button class="nav-btn strong" data-a="closeSheet">OK</button></div>';
    if (!l) return h + '<p class="small muted mt16" style="text-align:center"><span class="spinner"></span> Cargando…</p>';
    if (l.error) return h + '<div class="notice error mt16"><span class="ic">!</span><span>' + esc(l.error) + '</span></div>';
    if (!l.items.length) return h + empty(I.spark, 'Sin conversaciones', 'Tus conversaciones con el coach aparecerán aquí.');
    return h + '<div class="list mt12">' + l.items.map(c => '<div class="list-item"><button class="grow" style="text-align:left" data-a="chatOpen" data-v="' + esc(c.id) + '"><span class="title ellipsis" style="display:block">' + esc(c.title) + '</span><span class="sub">' + fmtDateMed(c.updated_at) + '</span></button><button class="icon-btn sm danger" data-a="chatDelete" data-v="' + esc(c.id) + '" aria-label="Borrar conversación">✕</button></div>').join('') + '</div>';
  }
  function memorySheet() {
    const m = ui.memory;
    let h = '<div class="navbar"><span style="min-width:72px"></span><div class="nav-title">Memoria del coach</div><button class="nav-btn strong" data-a="closeSheet">OK</button></div>' +
      '<p class="small muted" style="margin:8px 4px 0">El coach recuerda como máximo 12 datos breves que le hayas contado (preferencias, horarios, objetivos). Nunca datos de salud. Puedes borrarlos cuando quieras.</p>';
    if (!m) return h + '<p class="small muted mt16" style="text-align:center"><span class="spinner"></span> Cargando…</p>';
    if (m.error) return h + '<div class="notice error mt16"><span class="ic">!</span><span>' + esc(m.error) + '</span></div>';
    if (!m.items.length) return h + empty(I.spark, 'No recuerda nada todavía', 'Cuando le cuentes algo útil para tus entrenamientos, aparecerá aquí.');
    return h + '<div class="list mt12">' + m.items.map(f => '<div class="list-item"><span class="grow small">' + esc(f.fact) + '</span><button class="icon-btn sm danger" data-a="memDelete" data-v="' + f.id + '" aria-label="Olvidar">✕</button></div>').join('') + '</div>';
  }

  // ---------- Pestaña: Historial ----------
  TABS.historial = function () {
    let h = '<div class="screen"><h1 class="large-title" style="margin-top:12px">Historial</h1>';
    if (!S.sessions.length) return h + empty(I.cal, 'Todavía no hay sesiones', 'Tus entrenamientos aparecerán aquí, ordenados por fecha y en el calendario.', '<button class="btn primary" data-a="tab" data-v="hoy">Empezar a entrenar</button>') + '</div>';
    const m = ui.calMonth, y0 = m.getFullYear(), m0 = m.getMonth();
    const first = new Date(y0, m0, 1), start = C.startOfWeek(first), today = new Date();
    let cal = C.WEEKDAYS.map(w => '<div class="wd">' + w + '</div>').join('');
    for (let i = 0; i < 42; i++) {
      const d = new Date(start); d.setDate(d.getDate() + i);
      if (i >= 35 && d.getMonth() !== m0) break;
      const ss = S.sessions.filter(s => C.sameDay(s.date, d));
      const cls = 'c' + (d.getMonth() !== m0 ? ' out' : '') + (C.sameDay(d, today) ? ' today' : '');
      const inner = '<span class="num">' + d.getDate() + '</span><span class="pip' + (ss.length ? '' : ' none') + '"></span>';
      cal += ss.length ? '<button class="' + cls + '" data-a="pushSession" data-v="' + ss[0].id + '" aria-label="' + d.getDate() + ': ' + esc(ss.map(s => s.title).join(', ')) + '">' + inner + '</button>' : '<div class="' + cls + '">' + inner + '</div>';
    }
    const monthSessions = C.sortSessions(S.sessions).filter(s => new Date(s.date).getMonth() === m0 && new Date(s.date).getFullYear() === y0).reverse();
    h += '<div class="card mt12"><div class="cal-head"><button class="icon-btn" data-a="calMove" data-v="-1" aria-label="Mes anterior">' + I.left + '</button><span class="m">' + cap(m.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' })) + '</span><button class="icon-btn" data-a="calMove" data-v="1" aria-label="Mes siguiente">' + I.right + '</button></div><div class="cal">' + cal + '</div>' +
      '<p class="xs muted" style="text-align:center;margin:8px 0 0">' + monthSessions.length + (monthSessions.length === 1 ? ' sesión' : ' sesiones') + ' este mes</p></div>';

    // Distribución semanal
    h += '<div class="section-h"><h2>Tu semana</h2></div><div class="card">' + weekStrip(new Date()) + '<div class="legend"><span><i class="done"></i>Entrenado</span><span><i class="planned"></i>Previsto</span></div>' + weekdayDist() + '</div>';

    h += '<div class="section-h"><h2>Sesiones</h2></div>';
    h += monthSessions.length ? '<div class="list">' + monthSessions.map(sessionRow.bind(null, prCounts())).join('') + '</div>' : '<div class="card small muted">No hay sesiones en este mes.</div>';
    return h + '</div>';
  };
  function weekdayDist() {
    const since = new Date(); since.setDate(since.getDate() - 56);
    const counts = [0, 0, 0, 0, 0, 0, 0];
    S.sessions.filter(s => new Date(s.date) >= since).forEach(s => counts[C.weekdayIndex(s.date)]++);
    const mx = Math.max(1, ...counts);
    return '<div class="small" style="font-weight:600;margin-top:18px">Días que más entrenas <span class="muted xs" style="font-weight:400">· últimas 8 semanas</span></div>' +
      '<div style="display:grid;grid-template-columns:repeat(7,1fr);gap:6px;align-items:end;height:84px;margin-top:10px" role="img" aria-label="' + esc(counts.map((c, i) => C.WEEKDAY_NAMES[i] + ' ' + c).join(', ')) + '">' +
      counts.map(c => '<div style="display:flex;flex-direction:column;align-items:center;justify-content:flex-end;height:100%;gap:4px"><span class="xs muted">' + (c || '') + '</span><div style="width:60%;height:' + Math.max(2, c / mx * 56) + 'px;border-radius:4px 4px 0 0;background:' + (c ? 'var(--accent)' : 'var(--fill-2)') + '"></div></div>').join('') + '</div>' +
      '<div style="display:grid;grid-template-columns:repeat(7,1fr);gap:6px;text-align:center" class="xs muted">' + C.WEEKDAYS.map(w => '<span>' + w + '</span>').join('') + '</div>';
  }
  function prCounts() { const m = {}; C.prTimeline(S.sessions).forEach(p => { m[p.sessionId] = (m[p.sessionId] || 0) + 1; }); return m; }
  function sessionRow(counts, s) {
    const prs = counts[s.id] || 0;
    return '<button class="list-item" data-a="pushSession" data-v="' + s.id + '"><span class="grow"><span class="row" style="gap:8px"><span class="title ellipsis">' + esc(s.title) + '</span>' + (prs ? '<span class="badge accent">' + prs + (prs === 1 ? ' récord' : ' récords') + '</span>' : '') + '</span>' +
      '<span class="sub">' + fmtDateMed(s.date) + ' · ' + s.durationMin + ' min · ' + C.sessionSetCount(s) + ' series · ' + fmtInt(C.sessionVolume(s)) + ' kg</span></span><span class="chev">›</span></button>';
  }

  // ---------- Página: sesión ----------
  PAGES.session = function (p) {
    const s = S.sessions.find(x => x.id === p.id);
    if (!s) return navbar('Sesión') + '<div class="screen">' + empty(I.cal, 'Sesión no encontrada', 'Puede que se haya eliminado.') + '</div>';
    const prs = C.detectPRs(S.sessions, s);
    let h = navbar(s.title) + '<div class="screen"><h1 class="large-title mt12">' + esc(s.title) + '</h1><p class="subtitle">' + fmtDateLong(s.date) + ' · ' + new Date(s.date).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }) + '</p>';
    h += '<div class="stats"><div class="stat"><div class="v">' + s.durationMin + '′</div><div class="l">Duración</div></div><div class="stat"><div class="v">' + C.sessionSetCount(s) + '</div><div class="l">Series</div></div><div class="stat"><div class="v">' + fmtInt(C.sessionVolume(s)) + '</div><div class="l">Kg movidos</div></div></div>';
    if (prs.length) h += '<div class="section-h"><h2>Récords</h2></div><div class="list">' + prs.map(p => '<div class="list-item"><span class="trophy">' + I.trophy + '</span><span class="grow"><span class="title" style="display:block">' + esc(p.name) + '</span><span class="sub">' + p.label + ': <b>' + esc(p.text) + '</b></span></span></div>').join('') + '</div>';
    h += '<div class="section-h"><h2>Ejercicios</h2></div><div class="list">' + s.exercises.map(e => {
      const sum = C.exerciseSummary(e);
      return '<button class="list-item" data-a="pushEx" data-v="' + e.exId + '"><span class="grow"><span class="title" style="display:block">' + esc(C.exName(e.exId)) + '</span><span class="sets-line" style="display:block">' + e.sets.map(x => setTxt(x, e.exId)).join(' · ') + '</span>' +
        (sum && sum.e1rm ? '<span class="sub">1RM est. ' + fmtKg(sum.e1rm) + ' kg</span>' : '') + (e.note ? '<span class="sub" style="display:block">«' + esc(e.note) + '»</span>' : '') + '</span><span class="chev">›</span></button>';
    }).join('') + '</div>';
    if (s.note) h += '<div class="section-h"><h2>Notas</h2></div><div class="card small">' + esc(s.note) + '</div>';
    if (s.feeling) h += '<p class="small muted mt16">Sensación: ' + ['Muy mal', 'Mal', 'Normal', 'Bien', 'Genial'][s.feeling - 1] + ' (' + s.feeling + '/5)</p>';
    h += '<button class="btn secondary block mt24" data-a="saveAsCustom" data-v="' + s.id + '">Guardar como entrenamiento propio</button>';
    h += '<button class="btn danger block mt12" data-a="deleteSession" data-v="' + s.id + '">Eliminar sesión</button>';
    return h + '</div>';
  };

  // ---------- Pestaña: Perfil ----------
  TABS.perfil = function () {
    const p = ui.profileDraft || (ui.profileDraft = clone(S.profile));
    const dirty = JSON.stringify(p) !== JSON.stringify(S.profile);
    let h = '<div class="screen"><h1 class="large-title" style="margin-top:12px">Perfil</h1>';
    h += accountSection();
    h += '<div class="group-label">Datos</div><div class="list"><label class="list-item"><span class="title" style="width:110px">Nombre</span><input class="field grow" style="padding:0;min-height:0;text-align:right" data-bind="prof.name" value="' + esc(p.name) + '" placeholder="Opcional" autocomplete="given-name"></label>' +
      '<label class="list-item"><span class="title" style="width:110px">Edad</span><input class="field grow" style="padding:0;min-height:0;text-align:right" inputmode="numeric" data-bind="prof.age" value="' + esc(p.age) + '" placeholder="años (opcional)"></label>' +
      '<label class="list-item"><span class="title" style="width:110px">Altura</span><input class="field grow" style="padding:0;min-height:0;text-align:right" inputmode="numeric" data-bind="prof.heightCm" value="' + esc(p.heightCm) + '" placeholder="cm (opcional)"></label>' +
      '<label class="list-item"><span class="title" style="width:110px">Peso corporal</span><input class="field grow" style="padding:0;min-height:0;text-align:right" inputmode="decimal" data-bind="prof.bodyweight" value="' + esc(p.bodyweight) + '" placeholder="kg (opcional)"></label></div>' +
      '<p class="group-foot">Opcionales. La edad solo se usa como franja (p. ej. 30–39) en el AI Coach; el nombre, el peso y la altura nunca se envían al modelo.</p>';
    h += '<div class="group-label">Objetivo</div>' + fGoal('prof', p);
    h += '<div class="group-label">Experiencia</div>' + fLevel('prof', p);
    h += '<div class="group-label">Disponibilidad</div><div class="card">' + fDays('prof', p) + '<div class="field-label mt16">Duración de cada sesión</div>' + fMinutes('prof', p) + '</div>';
    h += '<div class="group-label">Equipamiento</div>' + fEquipment('prof', p);
    h += '<div class="group-label">Grupos musculares prioritarios</div><div class="card">' + fChips('prof', 'priorityMuscles', window.Analysis.MUSCLES, p) + '</div>';
    h += '<div class="group-label">Preferencias de entrenamiento</div><div class="card">' + fChips('prof', 'preferences', window.Analysis.PREFERENCES, p) + '</div>';
    h += '<div class="group-label">Lesiones o limitaciones</div><div class="card">' + fInjuries('prof', p) +
      '<label class="list-item" style="padding:12px 0 0;border:0"><span class="title">Compartir con el AI Coach</span><span class="switch"><input type="checkbox" data-a="toggleBool" data-d="prof" data-k="shareLimitationsWithAI"' + (p.shareLimitationsWithAI ? ' checked' : '') + '><span></span></span></label>' +
      '<p class="xs muted" style="margin:6px 0 0">Son datos de salud: solo se envían al entrenador si activas esta opción. El AI Coach no diagnostica lesiones; ante dolor o síntomas consulta a un profesional sanitario.</p></div>';
    h += '<button class="btn primary block big mt24" data-a="saveProfile"' + (dirty ? '' : ' disabled') + '>' + (dirty ? 'Guardar cambios' : 'Sin cambios') + '</button>';
    if (dirty) h += '<button class="btn plain block mt8" data-a="resetProfile">Descartar cambios</button>';

    // Planificación
    const st = S.settings;
    h += '<div class="group-label">Planificación</div><div class="card"><div class="segmented" role="group" aria-label="Servicio de planificación">' +
      '<button data-a="svc" data-v="demo" aria-pressed="' + (st.service === 'demo') + '">Demostración</button><button data-a="svc" data-v="remote" aria-pressed="' + (st.service === 'remote') + '">Servicio de IA</button></div>';
    if (st.service === 'demo') h += '<p class="small muted" style="margin:12px 0 0">El plan, la guía semanal y los mensajes se generan con reglas locales en tu iPhone. No se usa IA ni conexión.</p>';
    else {
      h += '<label class="field-label mt16" for="ep">URL del servicio (POST, JSON)</label><input id="ep" class="field" style="background:var(--fill)" inputmode="url" autocomplete="off" autocapitalize="off" spellcheck="false" data-bind="settings.endpoint" value="' + esc(st.endpoint) + '" placeholder="https://tu-servidor.com/forja/plan">' +
        '<button class="btn plain block mt12" data-a="testService"' + (ui.serviceTest === 'busy' ? ' disabled' : '') + '>' + (ui.serviceTest === 'busy' ? '<span class="spinner"></span> Probando…' : 'Probar conexión') + '</button>';
      if (ui.serviceTest && ui.serviceTest !== 'busy') h += '<div class="notice ' + (ui.serviceTest.ok ? 'good' : 'error') + ' mt12"><span class="ic">' + (ui.serviceTest.ok ? '✓' : '!') + '</span><span>' + esc(ui.serviceTest.msg) + '</span></div>';
      h += '<p class="xs muted" style="margin:12px 0 0">Forja envía tu perfil y un resumen de tu progreso, y espera un plan en el formato documentado. Si el servicio falla, podrás volver al modo demostración.</p>';
    }
    h += '<button class="btn secondary sm mt12" data-a="showApi">Ver contrato de la API</button></div>';

    // Datos
    h += '<div class="group-label">Datos</div><div class="list"><button class="list-item" data-a="export"><span class="title">' + (window.FORJA_EMBEDDED ? 'Copiar copia de seguridad' : 'Exportar copia (JSON)') + '</span><span class="chev">›</span></button>' +
      '<button class="list-item" data-a="loadDemoConfirm"><span class="title">Cargar datos de ejemplo</span><span class="chev">›</span></button>' +
      '<button class="list-item" data-a="wipe"><span class="title down">Borrar todos los datos</span></button></div>' +
      '<p class="group-foot">' + (Cloud && Cloud.signedIn ? 'Tus datos se guardan en este dispositivo y en tu cuenta. ' : 'Tus datos se guardan solo en este dispositivo. ') + S.sessions.length + ' sesiones registradas.</p>' +
      '<p class="xs muted mt24" style="text-align:center">Forja · prototipo 1.0 · funciona sin conexión</p>';
    return h + '</div>';
  };

  function accountSection() {
    if (!Cloud) return '';
    if (!Cloud.signedIn) {
      return '<div class="group-label">Cuenta</div><div class="card"><div class="row" style="gap:12px;align-items:flex-start"><div class="grow"><div style="font-weight:600">Crea tu cuenta (opcional)</div>' +
        '<p class="small muted" style="margin:4px 0 0">Guarda una copia de tus entrenamientos y activa el AI Coach. Sin cuenta, la app funciona igual en este dispositivo.</p></div></div>' +
        '<button class="btn primary block mt12" data-a="openAuth" data-v="signup">Crear cuenta</button><button class="btn plain block mt8" data-a="openAuth" data-v="signin">Ya tengo cuenta</button>' +
        '<button class="btn secondary sm mt12" data-a="showPrivacy">Cómo se tratan tus datos</button></div>';
    }
    const sy = ui.sync || (S.sync.lastAt ? { at: S.sync.lastAt } : {});
    let status;
    if (S.demo) status = 'Los datos de ejemplo no se sincronizan.';
    else if (sy.busy) status = '<span class="spinner"></span> Sincronizando…';
    else if (sy.error) status = '<span class="down">' + esc(sy.error) + '</span>';
    else if (sy.at) status = 'Sincronizado ' + fmtAgo(sy.at) + '.';
    else status = 'Pendiente de sincronizar.';
    return '<div class="group-label">Cuenta</div><div class="list">' +
      '<div class="list-item"><span class="title">Correo</span><span class="detail" style="max-width:62%;overflow:hidden;text-overflow:ellipsis">' + esc((Cloud.user && Cloud.user.email) || '…') + '</span></div>' +
      '<button class="list-item" data-a="syncNow"' + (sy.busy || S.demo ? ' disabled' : '') + '><span class="title">Sincronizar ahora</span><span class="chev">›</span></button>' +
      '<button class="list-item" data-a="showPrivacy"><span class="title">Cómo se tratan tus datos</span><span class="chev">›</span></button>' +
      '<button class="list-item" data-a="signOut"><span class="title">Cerrar sesión</span></button>' +
      '<button class="list-item" data-a="deleteAccount"><span class="title down">Eliminar cuenta y datos de la nube</span></button></div>' +
      '<p class="group-foot">' + status + '</p>';
  }
  function fmtAgo(t) {
    const m = Math.round((Date.now() - t) / 60000);
    if (m < 1) return 'ahora mismo'; if (m < 60) return 'hace ' + m + ' min';
    const h = Math.round(m / 60); if (h < 24) return 'hace ' + h + ' h';
    return 'el ' + fmtDateShort(new Date(t));
  }
  function authSheet() {
    const a = ui.auth, up = a.mode === 'signup';
    let h = '<div class="navbar"><button class="nav-btn" data-a="closeSheet">Cancelar</button><div class="nav-title">' + (up ? 'Crear cuenta' : 'Entrar') + '</div><span style="min-width:72px"></span></div>';
    if (a.sent) {
      return h + '<div class="empty"><div class="art">✉︎</div><h2>Revisa tu correo</h2><p>Hemos enviado un enlace a <b>' + esc(a.email) + '</b>. Ábrelo en este dispositivo para confirmar la cuenta y vuelve aquí para entrar.</p></div>' +
        '<button class="btn primary block big" data-a="authMode" data-v="signin">Ya lo he confirmado: entrar</button>';
    }
    h += '<label class="field-label mt16" for="au-email">Correo electrónico</label><input id="au-email" class="field" type="email" inputmode="email" autocomplete="email" autocapitalize="off" spellcheck="false" data-bind="auth.email" value="' + esc(a.email) + '">' +
      '<label class="field-label mt16" for="au-pw">Contraseña</label><input id="au-pw" class="field" type="password" autocomplete="' + (up ? 'new-password' : 'current-password') + '" data-bind="auth.password" value="' + esc(a.password) + '"' + (up ? ' placeholder="Mínimo 8 caracteres"' : '') + '>';
    if (up) h += '<label class="list-item" style="padding:16px 0 0;border:0;align-items:flex-start"><span class="switch" style="margin-right:12px"><input type="checkbox" data-a="authAccept"' + (a.accept ? ' checked' : '') + '><span></span></span><span class="small">He leído <button class="link" data-a="showPrivacy">cómo se tratan mis datos</button> y acepto que mis entrenamientos y mi perfil se guarden en mi cuenta.</span></label>';
    if (a.error) h += '<div class="notice error mt16"><span class="ic">!</span><span>' + esc(a.error) + '</span></div>';
    h += '<button class="btn primary block big mt16" data-a="authGo"' + (a.busy ? ' disabled' : '') + '>' + (a.busy ? '<span class="spinner"></span> Un momento…' : up ? 'Crear cuenta' : 'Entrar') + '</button>' +
      '<button class="btn plain block mt8" data-a="authMode" data-v="' + (up ? 'signin' : 'signup') + '">' + (up ? 'Ya tengo cuenta' : 'Crear una cuenta nueva') + '</button>';
    return h;
  }
  function privacySheet() {
    return '<div class="navbar"><span style="min-width:72px"></span><div class="nav-title">Tus datos</div><button class="nav-btn strong" data-a="closeSheet">OK</button></div>' +
      '<div class="card mt12"><h3 style="margin:0 0 6px">Sin cuenta</h3><p class="small" style="margin:0">Todo se guarda solo en este dispositivo. No se envía nada a ningún servidor.</p></div>' +
      '<div class="card mt12"><h3 style="margin:0 0 6px">Con cuenta</h3><p class="small" style="margin:0">Tu correo, tu perfil de entrenamiento, tu plan y tus entrenamientos se guardan en una base de datos alojada en la Unión Europea (' + esc(Cloud ? Cloud.region : 'UE') + '). Cada cuenta solo puede acceder a sus propios datos. Se usan únicamente para que la app funcione: sin publicidad y sin cederlos a terceros.</p></div>' +
      '<div class="card mt12"><h3 style="margin:0 0 6px">AI Coach</h3><p class="small" style="margin:0">Solo cuando tú lo usas, el servidor calcula tus estadísticas y envía al modelo de IA (Google Gemini) un resumen sin nombre, correo, peso ni altura; la edad, solo como franja. Tus lesiones o limitaciones solo se incluyen si lo permites en el perfil. En la versión gratuita de Gemini, Google puede usar ese contenido para mejorar sus productos. Te lo pediremos expresamente antes del primer uso.</p></div>' +
      '<div class="card mt12"><h3 style="margin:0 0 6px">Tus derechos</h3><p class="small" style="margin:0">Puedes exportar tus datos (Perfil › Exportar copia), corregirlos en cualquier momento y eliminar tu cuenta con todos sus datos de la nube desde Perfil › Cuenta.</p></div>' +
      '<p class="xs muted mt16">Forja es un asistente general de entrenamiento, no un servicio sanitario. Ante dolor, lesiones o síntomas, consulta a un profesional.</p>';
  }

  // ---------- Hojas ----------
  function adjustSheet() {
    const a = ui.adj, p = a.draft;
    let h = '<div class="navbar"><button class="nav-btn" data-a="closeSheet">Cancelar</button><div class="nav-title">Ajustar plan</div><span style="min-width:72px"></span></div>' +
      '<p class="small muted" style="margin:8px 4px 0">Cambia lo que sea distinto ahora. Se creará un plan nuevo y empezará un ciclo de 4 semanas. Tu historial y tus récords se mantienen, y las cargas se sugieren a partir de ellos.' + (S.plan.days.some(d => d.edited) ? ' <b>Las sesiones que has editado se sustituirán</b>; tus entrenamientos propios no cambian.' : '') + '</p>' +
      '<div class="group-label">Días disponibles</div><div class="card">' + fDays('adj', p) + '<div class="field-label mt16">Duración</div>' + fMinutes('adj', p) + '</div>' +
      '<div class="group-label">Lesiones o molestias</div><div class="card">' + fInjuries('adj', p) + '</div>' +
      '<div class="group-label">Equipamiento</div>' + fEquipment('adj', p) +
      '<div class="group-label">¿Qué ha cambiado? (opcional)</div><textarea class="field" data-bind="adj.reason" placeholder="Ej.: este mes viajo y solo tengo el gimnasio del hotel">' + esc(a.reason) + '</textarea>' +
      '<p class="group-foot">' + (S.settings.service === 'remote' ? 'Este texto se envía a tu servicio de IA junto con el plan actual.' : 'En modo demostración este texto no se interpreta: el plan se recalcula con las opciones de arriba.') + '</p>';
    if (a.error) h += '<div class="notice error mt16"><span class="ic">!</span><span>' + esc(a.error) + '</span></div>' + (S.settings.service === 'remote' ? '<button class="btn plain block mt8" data-a="adjUseDemo">Usar el modo demostración</button>' : '');
    const errs = C.validateProfile(p);
    h += '<button class="btn primary block big mt16" data-a="runAdjust"' + (a.busy || errs.length ? ' disabled' : '') + '>' + (a.busy ? '<span class="spinner"></span> Generando…' : 'Generar plan ajustado') + '</button>';
    return h;
  }
  function apiSheet() {
    const req = C.buildPlanRequest(S, 'adjust_plan', { reason: 'Solo puedo entrenar 3 días' });
    const reqShort = Object.assign({}, req, { plan: '{ …plan actual… }', catalog: req.catalog.slice(0, 4).concat(['…']), summary: Object.assign({}, req.summary, { sessionsLast8Weeks: req.summary.sessionsLast8Weeks.slice(-2), exercises: req.summary.exercises.slice(0, 2) }) });
    const res = { plan: { split: 'Cuerpo completo (3 días)', why: '…', notes: [], days: [{ id: 'd1', name: 'Cuerpo completo A', focus: '…', weekday: 0, exercises: [{ exId: 'prensa', sets: 3, repsMin: 8, repsMax: 12, rir: 2, rest: 120, main: true, reason: '…' }] }] } };
    return '<div class="navbar"><span style="min-width:72px"></span><div class="nav-title">Contrato de la API</div><button class="nav-btn strong" data-a="closeSheet">OK</button></div>' +
      '<p class="small">Forja no incluye IA propia. Para generar planes con IA, despliega un servicio que reciba esta petición y devuelva un plan. La app valida la respuesta antes de usarla (ejercicios del catálogo, series 1–10, rango de repeticiones válido).</p>' +
      '<div class="group-label">Petición · POST application/json</div><div class="code">' + esc(JSON.stringify(reqShort, null, 2)) + '</div>' +
      '<div class="group-label">Respuesta 200</div><div class="code">' + esc(JSON.stringify(res, null, 2)) + '</div>' +
      '<p class="group-foot">task: «generate_plan» (plan inicial) o «adjust_plan» (incluye el plan actual y el motivo). Errores: cualquier respuesta no 2xx, un JSON inválido o un plan que no supera la validación se muestran al usuario con opción de reintentar o usar el modo demostración. Más detalle en API.md.</p>';
  }
  function exMenuSheet(ei) {
    const ex = S.active.exercises[ei];
    const alts = C.alternatives(ex.exId, S.profile);
    return '<div class="sheet-title" style="margin:6px 0 14px">' + esc(C.exName(ex.exId)) + '</div><div class="list">' +
      '<button class="list-item" data-a="exNote" data-e="' + ei + '"><span class="title">' + (ex.showNote || ex.note ? 'Ocultar nota' : 'Añadir nota') + '</span></button>' +
      '<button class="list-item" data-a="exHistory" data-e="' + ei + '"><span class="title">Ver historial y récords</span></button>' +
      '<button class="list-item" data-a="exReplace" data-e="' + ei + '"><span class="title">Reemplazar ejercicio</span></button>' +
      '<button class="list-item" data-a="removeEx" data-e="' + ei + '"><span class="title down">Quitar de esta sesión</span></button></div>' +
      '<div class="group-label">Cambiar por</div>' + (alts.length ? '<div class="list">' + alts.map(id => '<button class="list-item" data-a="swapEx" data-e="' + ei + '" data-v="' + id + '"><span class="title">' + esc(C.exName(id)) + '</span><span class="chev">›</span></button>').join('') + '</div>' : '<p class="small muted" style="margin:0 16px">No hay alternativas con tu equipamiento y limitaciones.</p>') +
      '<button class="btn plain block mt16" data-a="closeSheet">Cancelar</button>';
  }
  // Selector de ejercicios: buscar, filtrar por músculo y material, y marcar varios a la vez.
  const normTxt = t => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const GEAR_FILTER = Object.assign({ ninguno: 'Peso corporal' }, C.EQUIPMENT, { propio: 'Ejercicios propios' });
  function openPicker(target, mode, index) {
    ui.pick = { target, mode: mode || 'add', index, sel: [], q: '', muscle: '', equip: '', creating: false };
    openSheet(pickerSheet, { full: true, footer: pickFooter }); applyPickFilter();
  }
  function pickTargetIds() {
    const p = ui.pick;
    return p.target === 'editor' ? (ui.ed ? ui.ed.draft.exercises.map(e => e.exId) : []) : (S.active ? S.active.exercises.map(e => e.exId) : []);
  }
  function pickerSheet() {
    const p = ui.pick;
    if (!p) return '';
    if (p.creating) return pickCreateView();
    const replace = p.mode === 'replace', inTarget = new Set(pickTargetIds());
    const ids = Object.keys(C.EXERCISES).sort((a, b) => C.exName(a).localeCompare(C.exName(b), 'es'));
    const recent = [];
    C.sortSessions(S.sessions).reverse().forEach(s => s.exercises.forEach(e => { if (C.EXERCISES[e.exId] && !recent.includes(e.exId) && recent.length < 8) recent.push(e.exId); }));
    const row = id => {
      const ex = C.EXERCISES[id], info = exInfo(id), ok = C.available(id, S.profile);
      const gear = ex.custom ? 'propio' : ex.equip.length ? ex.equip.join(' ') : 'ninguno';
      return '<div class="pick-row' + (p.sel.includes(id) ? ' sel' : '') + '" data-v="' + id + '" data-name="' + esc(normTxt(C.exName(id))) + '" data-m="' + info.prim.join(' ') + '" data-e="' + gear + '">' + demoBtn(id) +
        '<button class="pick-main" data-a="pickToggle" data-v="' + id + '"' + (replace ? '' : ' aria-pressed="' + p.sel.includes(id) + '"') + '><span class="grow"><span class="title">' + esc(C.exName(id)) + '</span><span class="sub">' + esc(info.sub) + (inTarget.has(id) ? ' · <b>ya añadido</b>' : '') + '</span>' +
        (ok ? '' : '<span class="sub warn-t">No encaja con tu material o tus lesiones</span>') + '</span>' +
        (replace ? '<span class="chev">›</span>' : '<span class="pick-check" aria-hidden="true">' + I.check + '</span>') + '</button></div>';
    };
    const opts = (map, val, all) => '<option value="">' + all + '</option>' + Object.keys(map).map(k => '<option value="' + k + '"' + (val === k ? ' selected' : '') + '>' + esc(map[k]) + '</option>').join('');
    return '<div class="pick-head"><div class="navbar"><button class="nav-btn" data-a="closeSheet">Cancelar</button><div class="nav-title">' + (replace ? 'Reemplazar ejercicio' : 'Añadir ejercicios') + '</div><button class="nav-btn strong" data-a="pickCreate">Crear</button></div>' +
      '<input id="ex-search" class="field search" type="search" placeholder="Buscar ejercicio" aria-label="Buscar ejercicio" autocomplete="off" value="' + esc(p.q) + '">' +
      '<div class="pick-filters"><label class="pill-select"><span class="sr-only">Filtrar por músculo</span><select data-pick="muscle" class="' + (p.muscle ? 'on' : '') + '">' + opts(AN.MUSCLES, p.muscle, 'Todos los músculos') + '</select></label>' +
      '<label class="pill-select"><span class="sr-only">Filtrar por material</span><select data-pick="equip" class="' + (p.equip ? 'on' : '') + '">' + opts(GEAR_FILTER, p.equip, 'Todo el material') + '</select></label></div></div>' +
      (recent.length ? '<div class="ex-group" data-group="recent"><div class="group-label">Recientes</div><div class="list">' + recent.map(row).join('') + '</div></div>' : '') +
      '<div class="ex-group" data-group="all"><div class="group-label">Todos los ejercicios</div><div class="list">' + ids.map(row).join('') + '</div></div>' +
      '<div class="pick-empty" hidden><p class="muted small">Ningún ejercicio coincide con la búsqueda.</p><button class="btn secondary" data-a="pickCreate">Crear ejercicio propio</button></div>' +
      (replace ? '' : '<div class="pick-spacer"></div>');
  }
  /** Botón fijo al pie del selector (fuera de la hoja para que no se desplace con la lista). */
  function pickFooter() {
    const p = ui.pick;
    if (!p || p.creating || p.mode === 'replace') return '';
    return '<div class="pick-bar"><button class="btn primary block big" data-a="pickAdd"' + (p.sel.length ? '' : ' disabled') + '>' + pickLabel(p.sel.length) + '</button></div>';
  }
  const pickLabel = n => n ? 'Añadir ' + n + (n === 1 ? ' ejercicio' : ' ejercicios') : 'Marca los ejercicios que quieras';
  function applyPickFilter() {
    const p = ui.pick; if (!p || p.creating) return;
    const q = normTxt(p.q.trim()), any = !!(q || p.muscle || p.equip);
    let shown = 0;
    document.querySelectorAll('.sheet .pick-row').forEach(b => {
      const vis = (!q || b.dataset.name.includes(q)) && (!p.muscle || b.dataset.m.split(' ').includes(p.muscle)) && (!p.equip || b.dataset.e.split(' ').includes(p.equip));
      b.hidden = !vis; if (vis && b.closest('[data-group="all"]')) shown++;
    });
    const rg = document.querySelector('.sheet [data-group="recent"]'); if (rg) rg.hidden = any;
    const al = document.querySelector('.sheet [data-group="all"] .group-label'); if (al) al.textContent = any ? (shown === 1 ? '1 resultado' : shown + ' resultados') : 'Todos los ejercicios';
    const ag = document.querySelector('.sheet [data-group="all"]'); if (ag) ag.hidden = !shown;
    const em = document.querySelector('.sheet .pick-empty'); if (em) em.hidden = shown > 0;
  }
  function updatePickBar() {
    const b = document.querySelector('#overlay-root [data-a="pickAdd"]'); if (!b) return;
    b.disabled = !ui.pick.sel.length; b.textContent = pickLabel(ui.pick.sel.length);
  }
  function pickCreateView() {
    const p = ui.pick;
    return '<div class="navbar"><button class="nav-btn" data-a="pickCreateCancel">' + I.back + 'Volver</button><div class="nav-title">Nuevo ejercicio</div><span style="min-width:72px"></span></div>' +
      '<label class="field-label mt16" for="new-ex-name">Nombre</label><input id="new-ex-name" class="field" maxlength="60" placeholder="Ej.: Remo en máquina Hammer" autocomplete="off" value="' + esc(p.q) + '">' +
      '<label class="field-label mt16" for="new-ex-muscle">Músculo principal</label><select id="new-ex-muscle" class="field"><option value="">Sin especificar</option>' + Object.keys(AN.MUSCLES).map(k => '<option value="' + k + '"' + (p.muscle === k ? ' selected' : '') + '>' + AN.MUSCLES[k] + '</option>').join('') + '</select>' +
      '<p class="group-foot">El músculo sirve para que el análisis del Coach cuente bien tus series semanales.</p>' +
      '<button class="btn primary block big mt24" data-a="pickCreateGo">' + (p.mode === 'replace' ? 'Crear y usar' : 'Crear y marcar') + '</button>';
  }
  function defaultEx(id) {
    const g = C.GOALS[S.profile && S.profile.goal] || C.GOALS.hipertrofia, secs = unitOf(id) === 's';
    return { exId: id, sets: 3, repsMin: secs ? 30 : g.reps[0], repsMax: secs ? 45 : g.reps[1], rir: g.rir, rest: g.restAcc, main: false };
  }
  function addExercisesTo(target, ids) {
    if (target === 'editor' && ui.ed) {
      ids.forEach(id => ui.ed.draft.exercises.push(defaultEx(id))); render();
      setTimeout(() => { const c = document.querySelectorAll('.rt-card'); const el = c[c.length - ids.length]; if (el) el.scrollIntoView({ block: 'start', behavior: 'smooth' }); }, 50);
    } else if (S.active) {
      ids.forEach(id => { const pe = defaultEx(id); pe.suggestion = C.loadSuggestion(S.sessions, pe); S.active.exercises.push(makeActiveEx(pe)); });
      save(); render();
      setTimeout(() => { const c = document.querySelectorAll('.ex-card'); const el = c[c.length - ids.length]; if (el) el.scrollIntoView({ block: 'start', behavior: 'smooth' }); }, 50);
    } else return;
    toast(ids.length === 1 ? 'Añadido: ' + C.exName(ids[0]) : 'Añadidos ' + ids.length + ' ejercicios');
  }
  function pickReplace(id) {
    const p = ui.pick; ui.pick = null; closeSheet();
    if (p.target === 'editor' && ui.ed) {
      const old = ui.ed.draft.exercises[p.index], x = Object.assign({}, old, { exId: id });
      if (unitOf(id) !== unitOf(old.exId)) { const d = defaultEx(id); x.repsMin = d.repsMin; x.repsMax = d.repsMax; }
      ui.ed.draft.exercises[p.index] = x; render(); toast('Cambiado por ' + C.exName(id));
    } else if (S.active) A.swapEx({ dataset: { e: p.index, v: id } });
  }

  // ---------- Acciones ----------
  const A = {
    tab: el => { if (el.dataset.v === 'perfil' || ui.tab !== el.dataset.v) ui.checkin = null; go(el.dataset.v); },
    back, closeSheet: () => closeSheet(),
    pushDay: el => push('day', { id: el.dataset.v }),
    pushEx: el => { closeSheet(); push('ex', { id: el.dataset.v }); },
    pushSession: el => push('session', { id: el.dataset.v }),
    pushCustom: el => push('custom', { id: el.dataset.v }),
    chooseWorkout: () => openSheet(chooseSheet, { full: true }),
    edNew: () => { closeSheet(); openEditor('new'); },
    edCustom: el => openEditor('custom', el.dataset.v),
    edPlan: el => openEditor('plan', el.dataset.v),
    edCancel: async () => {
      if (edDirty() && !(await confirmDialog('¿Descartar los cambios?', 'Lo que has modificado en este entrenamiento no se guardará.', 'Descartar', true))) return;
      ui.ed = null; back();
    },
    // Actualiza solo los números de la tarjeta: los botones no se sustituyen, así los toques rápidos seguidos responden al instante.
    edStep: el => {
      const i = +el.dataset.i, e = ui.ed.draft.exercises[i] = C.stepExercise(ui.ed.draft.exercises[i], el.dataset.k, +el.dataset.d);
      const card = document.querySelectorAll('.rt-card')[i];
      if (!card) return render();
      const val = k => card.querySelector('[data-a="edStep"][data-k="' + k + '"]').parentNode.querySelector('.v');
      val('rest').textContent = mmss(e.rest); val('repsMin').textContent = e.repsMin; val('repsMax').textContent = e.repsMax;
      const fresh = document.createElement('div'); fresh.innerHTML = edCard(e, i);
      card.querySelector('.rt-sets').replaceWith(fresh.querySelector('.rt-sets'));
      card.querySelector('.add-set').disabled = e.sets >= 10;
    },
    edMove: el => {
      const i = +el.dataset.i, j = i + +el.dataset.d, ex = ui.ed.draft.exercises;
      if (j < 0 || j >= ex.length) return;
      [ex[i], ex[j]] = [ex[j], ex[i]]; render();
    },
    edRemove: el => { const ex = ui.ed.draft.exercises.splice(+el.dataset.i, 1)[0]; render(); toast('Quitado: ' + C.exName(ex.exId)); },
    edAddEx: () => openPicker('editor'),
    edExMenu: el => openSheet(() => edExMenuSheet(+el.dataset.i)),
    edReplace: el => { closeSheet(); openPicker('editor', 'replace', +el.dataset.i); },
    edMenuMove: el => { closeSheet(); A.edMove(el); },
    edMenuRemove: el => { closeSheet(); A.edRemove(el); },
    edSetDel: el => A.edStep({ dataset: { i: el.dataset.i, k: 'sets', d: -1 } }),
    exDemo: el => openDemo(el.dataset.v),
    demoClose: () => closeDemo(),
    pickToggle: el => {
      const p = ui.pick, id = el.dataset.v;
      if (p.mode === 'replace') return pickReplace(id);
      const i = p.sel.indexOf(id); if (i >= 0) p.sel.splice(i, 1); else p.sel.push(id);
      document.querySelectorAll('.sheet .pick-row[data-v="' + id + '"]').forEach(r => { r.classList.toggle('sel', i < 0); r.querySelector('.pick-main').setAttribute('aria-pressed', String(i < 0)); });
      updatePickBar();
    },
    pickAdd: () => { const p = ui.pick; if (!p || !p.sel.length) return; ui.pick = null; closeSheet(); addExercisesTo(p.target, p.sel.slice()); },
    pickCreate: () => { const i = $('#ex-search'); if (i) ui.pick.q = i.value.trim(); ui.pick.creating = true; renderSheet(false); setTimeout(() => { const n = $('#new-ex-name'); if (n) n.focus(); }, 50); },
    pickCreateCancel: () => { ui.pick.creating = false; renderSheet(false); applyPickFilter(); },
    pickCreateGo: () => {
      const p = ui.pick, input = $('#new-ex-name'), muscle = $('#new-ex-muscle').value;
      let id;
      try { const r = C.makeCustomExercise(input.value); if (muscle) r.def.muscle = muscle; id = r.id; S.customExercises[id] = r.def; C.registerCustomExercises({ [id]: r.def }); save(); toast('Creado: ' + C.exName(id), 'success'); }
      catch (e) { if (e.existingId) { id = e.existingId; toast(e.message + ' Lo he marcado.'); } else { toast(e.message, 'error'); input.focus(); return; } }
      if (p.mode === 'replace') return pickReplace(id);
      p.creating = false; p.q = ''; if (!p.sel.includes(id)) p.sel.push(id);
      renderSheet(false); applyPickFilter();
    },
    startEmpty: () => {
      if (S.active) { closeSheet(); ui.workoutOpen = true; render({ top: true }); return; }
      S.active = { id: C.uid(), dayId: 'libre', planId: null, title: 'Entrenamiento libre', startedAt: new Date().toISOString(), note: '', rest: null, showMsg: false, motivation: '', exercises: [] };
      closeSheet(); ui.workoutOpen = true; ui.stack = []; save(); render({ top: true }); openPicker('workout');
    },
    edSave: () => {
      const ed = ui.ed, d = ed.draft; d.name = (d.name || '').trim(); if (d.focus != null) d.focus = d.focus.trim();
      const errs = C.validateWorkout(d); if (errs.length) return toast(errs[0], 'error');
      let msg;
      if (ed.kind === 'plan') {
        const day = S.plan.days.find(x => x.id === ed.id);
        Object.assign(day, { name: d.name, focus: d.focus, exercises: d.exercises, edited: true });
        msg = 'Sesión del plan actualizada';
      } else if (ed.kind === 'custom') {
        Object.assign(S.custom.find(x => x.id === ed.id), d, { updatedAt: new Date().toISOString() });
        msg = 'Entrenamiento actualizado';
      } else {
        const w = Object.assign({ id: 'w_' + C.uid(), createdAt: new Date().toISOString() }, d);
        S.custom.push(w); ed.id = w.id; msg = 'Entrenamiento creado';
      }
      save(); const kind = ed.kind, id = ed.id; ui.ed = null; ui.stack.pop();
      if (kind === 'new') ui.stack.push({ page: 'custom', id });
      render({ top: true }); toast(msg, 'success');
    },
    edDelete: () => deleteCustom(ui.ed.id),
    customMenu: el => openSheet(() => customMenuSheet(el.dataset.v)),
    customEdit: el => { closeSheet(); openEditor('custom', el.dataset.v); },
    customDelete: async el => { const id = el.dataset.v; closeSheet(); await deleteCustom(id); },
    aiCreate: () => {
      closeSheet(); ui.tab = 'coach'; ui.coachSeg = 'chat'; ui.stack = [];
      if (!ui.chat) ui.chat = { convId: null, messages: [], draft: '', sending: false, error: null };
      if (!ui.chat.draft) ui.chat.draft = 'Créame un entrenamiento de ' + ((S.profile && S.profile.minutes) || 60) + ' minutos para ';
      render({ top: true });
      const c = document.getElementById('chat-input'); if (c) { c.focus(); c.setSelectionRange(c.value.length, c.value.length); }
    },
    aiWorkoutSave: el => {
      const m = ui.chat && ui.chat.messages[+el.dataset.i]; if (!m || !m.workout) return;
      const bad = m.workout.exercises.filter(e => !C.EXERCISES[e.exId]);
      if (bad.length) return toast('Este entrenamiento usa ejercicios que ya no existen en tu app.', 'error');
      const w = { id: 'w_' + C.uid(), createdAt: new Date().toISOString(), name: m.workout.name, exercises: clone(m.workout.exercises) };
      S.custom.push(w); m.savedId = w.id; save(); render(); toast('Guardado en Mis entrenamientos', 'success');
    },
    aiWorkoutEdit: el => {
      const m = ui.chat && ui.chat.messages[+el.dataset.i]; if (!m || !m.workout) return;
      const draft = { name: m.workout.name, exercises: clone(m.workout.exercises.filter(e => C.EXERCISES[e.exId])) };
      ui.ed = { kind: 'new', id: null, draft, orig: '' }; push('edit', {});
    },
    saveAsCustom: el => {
      const s = S.sessions.find(x => x.id === el.dataset.v), w = C.workoutFromSession(s);
      if (!w.exercises.length) return toast('Esta sesión no tiene series completadas.', 'error');
      S.custom.push(w); save(); ui.stack.push({ page: 'custom', id: w.id }); render({ top: true });
      toast('Guardado en Mis entrenamientos. Puedes ajustarlo con «Editar».', 'success');
    },
    progSeg: el => { ui.progSeg = el.dataset.v; if (ui.tab !== 'progreso' || ui.stack.length) { ui.tab = 'progreso'; ui.stack = []; render({ top: true }); } else render(); },
    exMetric: el => { ui.exMetric = el.dataset.v; render(); },
    calMove: el => { const m = new Date(ui.calMonth); m.setDate(1); m.setMonth(m.getMonth() + +el.dataset.v); ui.calMonth = m; render(); },
    tip: el => {
      const id = el.dataset.c, i = +el.dataset.i, t = $('#tip-' + id); if (t) t.innerHTML = chartTips[id][i];
      const svg = el.closest('svg'); svg.querySelectorAll('.pt').forEach(c => { const on = +c.dataset.i === i; c.classList.toggle('sel', on); c.setAttribute('r', on ? 6 : 4); });
      svg.querySelectorAll('.bar').forEach((b, bi) => b.classList.toggle('dim', bi !== i));
    },

    // Onboarding
    onbNext: () => {
      const o = ui.onb;
      if (o.step === 5) { o.step = 6; A.onbGenerate(); return; }
      o.step++; render({ top: true });
    },
    onbBack: () => { const o = ui.onb; o.error = null; o.step = o.step === 7 ? 5 : o.step === 6 ? 5 : Math.max(0, o.step - 1); render({ top: true }); },
    onbGenerate: async () => {
      const o = ui.onb; o.error = null; o.step = 6; render();
      const p = clone(o.draft); p.name = p.name.trim(); p.bodyweight = num(p.bodyweight) || '';
      p.days.sort((a, b) => a - b);
      try {
        const plan = await window.PlanService.generate(Object.assign({}, S, { profile: p }), 'generate_plan');
        plan.cycleStart = C.startOfWeek(new Date()).toISOString();
        S.profile = p; S.plan = plan; save(); o.step = 7;
      } catch (e) { o.error = e.message; }
      render({ top: true });
    },
    onbUseDemo: () => { S.settings.service = 'demo'; save(); A.onbGenerate(); },
    onbFinish: () => { S.onboarded = true; S.demo = false; save(); ui.tab = 'hoy'; render({ top: true }); toast('¡Plan listo! Empieza cuando quieras.', 'success'); },
    loadDemo: () => { S = hydrate(window.demoState()); save(); ui.tab = 'hoy'; ui.stack = []; render({ top: true }); toast('Datos de ejemplo cargados', 'success'); },
    loadDemoConfirm: async () => {
      if (!(await confirmDialog('¿Cargar datos de ejemplo?', 'Se sustituirán tu perfil, tu plan y tu historial actuales por datos de demostración.', 'Cargar', true))) return;
      A.loadDemo();
    },
    wipe: async () => {
      const cloud = Cloud && Cloud.signedIn;
      if (!(await confirmDialog('¿Borrar los datos de este dispositivo?', 'Se eliminarán tu perfil, tu plan y ' + S.sessions.length + ' sesiones de este dispositivo. No se puede deshacer.' + (cloud ? ' Se cerrará la sesión y tu copia en la nube se mantendrá; para borrarla, elimina tu cuenta.' : ''), 'Borrar todo', true))) return;
      if (cloud) await Cloud.signOut();
      S = hydrate(emptyState()); save(); ui.onb = { step: 0, draft: defaultDraft(), busy: false, error: null }; ui.stack = []; ui.tab = 'hoy'; render({ top: true }); toast('Datos borrados');
    },

    // Campos de perfil
    setF: el => { const d = draftOf(el.dataset.d); d[el.dataset.k] = el.dataset.num ? +el.dataset.v : el.dataset.v; rerender(); },
    toggleF: el => {
      const d = draftOf(el.dataset.d), k = el.dataset.k, v = el.dataset.num ? +el.dataset.v : el.dataset.v;
      d[k] = d[k].includes(v) ? d[k].filter(x => x !== v) : d[k].concat([v]);
      if (k === 'days') d[k].sort((a, b) => a - b);
      rerender();
    },
    // AI Coach
    coachSeg: el => { ui.coachSeg = el.dataset.v; ui.recNotice = null; render({ top: true }); },
    anaEx: el => { ui.anaEx = el.dataset.v; render(); },
    toggleHiddenRecs: () => { ui.showHiddenRecs = !ui.showHiddenRecs; render(); },
    recApply: async el => {
      const r = currentRecs().list.find(x => x.key === el.dataset.v); if (!r) return;
      let res;
      try { res = AN.applyRecommendation(S.plan, r.action); } catch (e) { return toast(e.message, 'error'); }
      if (!(await confirmDialog('¿Aplicar este cambio al plan?', res.changes.join('\n') + '\nPuedes deshacerlo editando el día en la pestaña Plan.', 'Aplicar'))) return;
      S.plan = res.plan; coachState().decisions[r.key] = { status: 'aplicada', at: new Date().toISOString() };
      save(); render(); toast('Plan actualizado', 'success');
    },
    recDismiss: el => { coachState().decisions[el.dataset.v] = { status: 'descartada', at: new Date().toISOString() }; save(); render(); },
    recUndo: el => { delete coachState().decisions[el.dataset.v]; save(); render(); },
    recsAI: async () => {
      if (!aiConsent()) { openSheet(() => '<div class="navbar"><button class="nav-btn" data-a="closeSheet">Cancelar</button><div class="nav-title">AI Coach</div><span style="min-width:72px"></span></div>' + consentCard(), { full: true }); return; }
      ui.recBusy = true; ui.recNotice = null; render();
      try {
        if (canSync()) { await Cloud.push(S); saveLocal(); }
        const fp = AN.fingerprint(S);
        const r = await Cloud.coach('recommendations', { refresh: !!(coachState().ai && coachState().ai.fingerprint === fp) });
        if (r.fingerprint !== fp) ui.recNotice = 'Tus datos aún no están sincronizados del todo. Inténtalo de nuevo en unos segundos.';
        else { coachState().ai = { fingerprint: r.fingerprint, list: r.list, at: new Date().toISOString(), source: r.source }; saveLocal(); }
        if (r.notice) ui.recNotice = r.notice;
        else if (r.source !== 'ia' && !ui.recNotice) ui.recNotice = 'El servicio de IA no está disponible ahora mismo. Te mostramos los consejos calculados por la app.';
      } catch (e) { ui.recNotice = e.message; }
      ui.recBusy = false; render();
    },
    giveConsent: async () => {
      S.profile.aiConsentAt = new Date().toISOString(); ui.profileDraft = null; saveLocal();
      if (ui.sheet) closeSheet();
      render();
      try { if (canSync()) { await Cloud.push(S); saveLocal(); } } catch (e) { toast(e.message, 'error'); }
    },
    revokeConsent: async () => {
      if (!(await confirmDialog('¿Retirar el consentimiento?', 'El AI Coach dejará de enviar tus datos al modelo de IA. Tus conversaciones guardadas se mantienen hasta que las borres. El análisis y los consejos seguirán funcionando en tu dispositivo.', 'Retirar'))) return;
      S.profile.aiConsentAt = null; ui.profileDraft = null; save(); render(); toast('Consentimiento retirado');
    },
    chatAsk: el => chatSend(el.dataset.v),
    chatSend: () => chatSend(ui.chat.draft),
    chatRetry: () => chatSend(ui.chat.draft || ui.chat.lastText),
    chatNew: () => { ui.chat = { convId: null, messages: [], draft: '', sending: false, error: null, usage: ui.chat && ui.chat.usage }; render({ top: true }); },
    chatHistory: async () => {
      ui.chatList = null; openSheet(historySheet, { full: true });
      try { ui.chatList = { items: await Cloud.conversations() }; } catch (e) { ui.chatList = { error: e.message }; }
      if (ui.sheet) renderSheet();
    },
    chatOpen: async el => {
      const id = el.dataset.v; closeSheet();
      ui.chat = { convId: id, messages: [], draft: '', sending: false, error: null, loading: true, usage: ui.chat && ui.chat.usage }; render({ top: true });
      try { ui.chat.messages = (await Cloud.messages(id)).map(m => ({ role: m.role, content: m.content, safety: m.meta && m.meta.safety, workout: (m.meta && m.meta.workout) || null })); }
      catch (e) { ui.chat.error = e.message; }
      ui.chat.loading = false; render(); chatScroll();
    },
    chatDelete: async el => {
      if (!(await confirmDialog('¿Borrar esta conversación?', 'Se eliminará de tu cuenta. No se puede deshacer.', 'Borrar', true))) return;
      try {
        await Cloud.deleteConversation(el.dataset.v);
        ui.chatList.items = ui.chatList.items.filter(c => c.id !== el.dataset.v);
        if (ui.chat && ui.chat.convId === el.dataset.v) A.chatNew();
        renderSheet(); toast('Conversación borrada');
      } catch (e) { toast(e.message, 'error'); }
    },
    chatMemory: async () => {
      ui.memory = null; openSheet(memorySheet, { full: true });
      try { ui.memory = { items: await Cloud.memory() }; } catch (e) { ui.memory = { error: e.message }; }
      if (ui.sheet) renderSheet();
    },
    memDelete: async el => {
      try { await Cloud.deleteMemory(el.dataset.v); ui.memory.items = ui.memory.items.filter(f => String(f.id) !== el.dataset.v); renderSheet(); }
      catch (e) { toast(e.message, 'error'); }
    },

    // Cuenta
    openAuth: el => { ui.auth = { mode: el.dataset.v, email: (ui.auth && ui.auth.email) || '', password: '', accept: false, busy: false, error: null, sent: false }; openSheet(authSheet, { full: true }); },
    authMode: el => { Object.assign(ui.auth, { mode: el.dataset.v, error: null, sent: false, password: '' }); renderSheet(); },
    authAccept: el => { ui.auth.accept = !!el.checked; },
    authGo: async () => {
      const a = ui.auth; a.error = null;
      const email = (a.email || '').trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { a.error = 'Revisa el correo electrónico.'; return renderSheet(); }
      if (a.mode === 'signup' && (a.password || '').length < 8) { a.error = 'La contraseña debe tener al menos 8 caracteres.'; return renderSheet(); }
      if (!a.password) { a.error = 'Escribe tu contraseña.'; return renderSheet(); }
      if (a.mode === 'signup' && !a.accept) { a.error = 'Para crear la cuenta tienes que aceptar el tratamiento de tus datos.'; return renderSheet(); }
      a.busy = true; renderSheet();
      try {
        if (a.mode === 'signup') {
          const r = await Cloud.signUp(email, a.password);
          if (!r.confirmed) { a.busy = false; a.sent = true; a.email = email; a.password = ''; return renderSheet(); }
        } else await Cloud.signIn(email, a.password);
        a.password = ''; closeSheet(); toast('Sesión iniciada', 'success'); render(); syncNow(false);
      } catch (e) { a.busy = false; a.error = e.message; renderSheet(); }
    },
    syncNow: () => syncNow(true),
    showPrivacy: () => { if (ui.sheet && ui.auth && ui.sheet.render === authSheet) { ui.returnTo = authSheet; } openSheet(privacySheet, { full: true }); },
    signOut: async () => {
      if (!(await confirmDialog('¿Cerrar sesión?', 'Tus datos siguen en este dispositivo y en tu cuenta. El AI Coach no estará disponible hasta que vuelvas a entrar.', 'Cerrar sesión'))) return;
      await Cloud.signOut(); ui.sync = null; render(); toast('Sesión cerrada');
    },
    deleteAccount: async () => {
      if (!(await confirmDialog('¿Eliminar tu cuenta?', 'Se borrarán de forma permanente tu cuenta y todos tus datos de la nube (perfil, plan, entrenamientos y uso del AI Coach). Los datos de este dispositivo se mantienen. No se puede deshacer.', 'Eliminar cuenta', true))) return;
      toast('Eliminando cuenta…');
      try { await Cloud.coach('delete_account'); await Cloud.signOut(); S.sync = { sent: {}, deleted: [] }; save(); ui.sync = null; render(); toast('Cuenta y datos de la nube eliminados', 'success'); }
      catch (e) { toast('No se pudo eliminar la cuenta: ' + e.message, 'error'); }
    },
    toggleBool: el => { const d = draftOf(el.dataset.d); d[el.dataset.k] = !!el.checked; rerender(); },
    equipPreset: el => {
      const d = draftOf(el.dataset.d);
      d.equipment = { full: ['barra', 'mancuernas', 'maquinas', 'poleas', 'banco', 'dominadas'], home: ['mancuernas', 'banco'], none: [] }[el.dataset.v];
      rerender();
    },

    // Hoy / plan
    start: async el => {
      closeSheet();
      if (S.active) { const r = await alertDialog('Ya tienes un entrenamiento en curso', '«' + S.active.title + '» sigue abierto.', [{ text: 'Cancelar', value: 0, style: 'cancel' }, { text: 'Continuar', value: 1, style: 'default' }]); if (r) A.openWorkout(); return; }
      if (el.dataset.c) startCustom(el.dataset.c); else startWorkout(el.dataset.v);
    },
    rate: el => { ui.checkin[el.dataset.k] = +el.dataset.v; render(); },
    editCheckin: () => { const c = C.latestCheckin(S.checkins, new Date()); ui.checkin = { sleep: c.sleep, energy: c.energy, soreness: c.soreness }; render(); },
    saveCheckin: () => {
      S.checkins.push(Object.assign({ date: new Date().toISOString() }, ui.checkin)); ui.checkin = null; save(); render();
      const g = guide(); toast(g.recovery < 0.4 ? 'Guardado. Se ha reducido el volumen de esta semana.' : 'Guardado. La guía de esta semana está actualizada.', 'success');
    },
    openAdjust: () => { ui.adj = { draft: clone(S.profile), reason: '', busy: false, error: null }; openSheet(adjustSheet, { full: true }); },
    runAdjust: async () => {
      const a = ui.adj; a.busy = true; a.error = null; renderSheet();
      try {
        const st = Object.assign({}, S, { profile: a.draft });
        const plan = await window.PlanService.generate(st, 'adjust_plan', a.reason.trim() ? { reason: a.reason.trim() } : undefined);
        plan.cycleStart = C.startOfWeek(new Date()).toISOString();
        S.profile = clone(a.draft); S.plan = plan; ui.profileDraft = null; save();
        closeSheet(); ui.stack = []; ui.tab = 'plan'; render({ top: true });
        toast('Plan actualizado: ' + plan.split, 'success');
      } catch (e) { a.busy = false; a.error = e.message; renderSheet(); }
    },
    adjUseDemo: () => { S.settings.service = 'demo'; save(); A.runAdjust(); },

    // Entrenamiento
    openWorkout: () => { ui.workoutOpen = true; render({ top: true }); },
    minimize: () => { ui.workoutOpen = false; render({ top: true }); },
    hideMsg: () => { S.active.showMsg = false; save(); render(); },
    tick: el => tick(+el.dataset.e, +el.dataset.s),
    addSet: el => {
      const ex = S.active.exercises[+el.dataset.e], last = ex.sets[ex.sets.length - 1];
      ex.sets.push({ kg: '', reps: '', done: false, phKg: last ? (last.done ? last.kg : last.phKg) : '', phReps: last ? (last.done ? last.reps : last.phReps) : ex.target.repsMin, prev: '' });
      save(); render();
    },
    restAdj: el => {
      const r = S.active.rest; r.endsAt += +el.dataset.v * 1000; r.total = Math.max(r.total + +el.dataset.v, 1);
      const pg = $('#rest-prog'); if (pg) pg.style.transition = 'none'; // la barra salta al nuevo valor sin animación lenta
      tickClocks(); if (pg) requestAnimationFrame(() => { pg.style.transition = ''; });
      clearTimeout(restSaveTimer); restSaveTimer = setTimeout(save, 400); // guardar una vez al terminar de pulsar
    },
    restSkip: () => { S.active.rest = null; save(); render(); },
    exMenu: el => openSheet(() => exMenuSheet(+el.dataset.e)),
    exNote: el => { const ex = S.active.exercises[+el.dataset.e]; ex.showNote = !(ex.showNote || ex.note); if (!ex.showNote) ex.note = ''; save(); closeSheet(); render(); },
    exHistory: el => { const id = S.active.exercises[+el.dataset.e].exId; closeSheet(); ui.workoutOpen = false; ui.stack = []; push('ex', { id }); },
    removeEx: async el => {
      const ei = +el.dataset.e, ex = S.active.exercises[ei];
      closeSheet();
      if (ex.sets.some(s => s.done) && !(await confirmDialog('¿Quitar ' + C.exName(ex.exId) + '?', 'Se perderán las series que ya has marcado de este ejercicio.', 'Quitar', true))) return;
      S.active.exercises.splice(ei, 1); save(); render(); toast('Ejercicio quitado de esta sesión');
    },
    swapEx: el => {
      const ei = +el.dataset.e, id = el.dataset.v, old = S.active.exercises[ei];
      const pe = Object.assign({}, old.target, { exId: id, sets: old.sets.length });
      pe.suggestion = C.loadSuggestion(S.sessions, pe);
      S.active.exercises[ei] = makeActiveEx(pe);
      closeSheet(); save(); render(); toast('Cambiado por ' + C.exName(id));
    },
    addExercise: () => openPicker('workout'),
    exReplace: el => { closeSheet(); openPicker('workout', 'replace', +el.dataset.e); },
    finish: () => finishWorkout(),
    discard: async () => {
      if (!(await confirmDialog('¿Descartar el entrenamiento?', 'Se perderán todas las series registradas en esta sesión.', 'Descartar', true))) return;
      S.active = null; ui.workoutOpen = false; save(); render({ top: true }); toast('Entrenamiento descartado');
    },
    feel: el => { const s = S.sessions.find(x => x.id === el.dataset.id); s.feeling = +el.dataset.v; save(); renderSheet(); },

    // Historial
    deleteSession: async el => {
      const s = S.sessions.find(x => x.id === el.dataset.v);
      if (!(await confirmDialog('¿Eliminar esta sesión?', s.title + ' del ' + fmtDateShort(s.date) + '. Tus récords y gráficos se recalcularán. No se puede deshacer.', 'Eliminar', true))) return;
      if (S.sync.sent[s.id]) S.sync.deleted.push(s.id);
      S.sessions = S.sessions.filter(x => x.id !== s.id); save(); back(); toast('Sesión eliminada');
    },

    // Perfil
    resetProfile: () => { ui.profileDraft = clone(S.profile); render(); },
    saveProfile: async () => {
      const p = ui.profileDraft; p.name = (p.name || '').trim();
      if (p.bodyweight !== '' && !(num(p.bodyweight) > 20 && num(p.bodyweight) < 400)) return toast('Revisa el peso corporal (entre 20 y 400 kg).', 'error');
      if (p.age !== '' && !(Number.isInteger(num(p.age)) && num(p.age) >= 14 && num(p.age) <= 100)) return toast('Revisa la edad (entre 14 y 100 años).', 'error');
      if (p.heightCm !== '' && !(num(p.heightCm) >= 100 && num(p.heightCm) <= 250)) return toast('Revisa la altura (entre 100 y 250 cm).', 'error');
      p.age = p.age === '' ? '' : num(p.age); p.heightCm = p.heightCm === '' ? '' : num(p.heightCm);
      const errs = C.validateProfile(p); if (errs.length) return toast(errs[0], 'error');
      const keys = ['goal', 'level', 'days', 'minutes', 'equipment', 'injuries'];
      const affects = keys.some(k => JSON.stringify(p[k]) !== JSON.stringify(S.profile[k]));
      let regen = false;
      if (affects) {
        regen = await alertDialog('¿Actualizar también el plan?', 'Estos cambios afectan a tu plan. Puedes crear uno nuevo ahora (tu historial se mantiene) o seguir con el actual.', [{ text: 'Solo guardar', value: false, style: 'cancel' }, { text: 'Actualizar plan', value: true, style: 'default' }]);
      }
      if (regen) {
        toast('Generando plan…');
        try {
          const plan = await window.PlanService.generate(Object.assign({}, S, { profile: p }), 'adjust_plan');
          plan.cycleStart = C.startOfWeek(new Date()).toISOString(); S.plan = plan;
        } catch (e) { S.profile = clone(p); save(); render(); return toast('Perfil guardado, pero no se pudo crear el plan: ' + e.message, 'error'); }
      }
      S.profile = clone(p); save(); render(); toast(regen ? 'Perfil y plan actualizados' : 'Perfil guardado', 'success');
    },
    svc: el => { S.settings.service = el.dataset.v; ui.serviceTest = null; save(); render(); },
    testService: async () => {
      const ep = (S.settings.endpoint || '').trim();
      if (!/^https?:\/\/\S+$/.test(ep)) { ui.serviceTest = { ok: false, msg: 'Escribe una URL válida que empiece por https://' }; render(); return; }
      ui.serviceTest = 'busy'; render();
      try { const plan = await window.PlanService.test(S); ui.serviceTest = { ok: true, msg: 'Conexión correcta. El servicio devolvió un plan válido (' + plan.days.length + ' días).' }; }
      catch (e) { ui.serviceTest = { ok: false, msg: e.message }; }
      render();
    },
    showApi: () => openSheet(apiSheet, { full: true }),
    export: async () => {
      if (window.FORJA_EMBEDDED) { // en el visor de claude.ai las descargas están bloqueadas: se copia al portapapeles
        try { await navigator.clipboard.writeText(JSON.stringify(S)); toast('Copia copiada al portapapeles. Pégala en Notas o en un correo para guardarla.', 'success'); }
        catch (e) { toast('No se pudo copiar en este dispositivo.', 'error'); }
        return;
      }
      const blob = new Blob([JSON.stringify(S, null, 2)], { type: 'application/json' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'forja-copia-' + C.dayKey(new Date()) + '.json';
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      toast('Copia exportada', 'success');
    },
  };
  function rerender() { if (ui.sheet) renderSheet(); else render(); }

  // ---------- Eventos ----------
  document.addEventListener('click', e => {
    const el = e.target.closest('[data-a]');
    if (!el || el.disabled) return;
    if (el.tagName === 'INPUT') return; // los interruptores se gestionan en «change»
    const fn = A[el.dataset.a];
    if (fn) { e.preventDefault(); fn(el, e); }
  });
  document.addEventListener('change', e => {
    const el = e.target;
    if (el.matches('input[type=checkbox][data-a]')) A[el.dataset.a](el, e);
    if (el.dataset.pick && ui.pick) { ui.pick[el.dataset.pick] = el.value; el.classList.toggle('on', !!el.value); applyPickFilter(); }
  });
  document.addEventListener('input', e => {
    const el = e.target;
    if (el.id === 'ex-search') { if (ui.pick) { ui.pick.q = el.value; applyPickFilter(); } return; }
    if (el.dataset.bind) {
      const [d, k] = el.dataset.bind.split('.');
      if (d === 'settings') { S.settings[k] = el.value.trim(); ui.serviceTest = null; save(); return; }
      if (d === 'adj' && k === 'reason') { ui.adj.reason = el.value; return; }
      if (d === 'auth') { ui.auth[k] = el.value; return; }
      if (d === 'chat') { ui.chat[k] = el.value; return; }
      draftOf(d)[k] = el.value;
      if (d === 'prof') { // actualizar el botón de guardar sin re-renderizar
        const b = document.querySelector('[data-a="saveProfile"]');
        if (b) { const dirty = JSON.stringify(ui.profileDraft) !== JSON.stringify(S.profile); b.disabled = !dirty; b.textContent = dirty ? 'Guardar cambios' : 'Sin cambios'; }
      }
    } else if (el.dataset.wk) {
      const [ei, si, k] = el.dataset.wk.split('.');
      S.active.exercises[+ei].sets[+si][k] = el.value.replace(/[^\d.,]/g, ''); save();
    } else if (el.dataset.wknote) {
      if (el.dataset.wknote === 'session') S.active.note = el.value; else S.active.exercises[+el.dataset.wknote].note = el.value;
      save();
    }
  });
  // «Intro» en el campo de repeticiones marca la serie
  document.addEventListener('keydown', e => {
    const el = e.target;
    if (e.key === 'Enter' && el.dataset && el.dataset.wk) {
      const [ei, si, k] = el.dataset.wk.split('.');
      if (k === 'kg') { const r = document.querySelector('[data-wk="' + ei + '.' + si + '.reps"]'); if (r) r.focus(); }
      else { el.blur(); if (!S.active.exercises[+ei].sets[+si].done) tick(+ei, +si); }
      e.preventDefault();
    }
    if (e.key === 'Escape' && document.querySelector('#demo-root .demo-card')) { closeDemo(); return; }
    if (e.key === 'Escape' && ui.sheet) closeSheet();
  });

  // ---------- Arranque ----------
  if (S.onboarded && S.active) ui.workoutOpen = true;
  render({ top: true });
  if (Cloud) {
    const back = Cloud.handleRedirect();
    if (back && back.error) toast('No se pudo confirmar la cuenta: ' + back.error, 'error');
    else if (back) Cloud.loadUser().then(() => { toast('Cuenta confirmada. ¡Bienvenido!', 'success'); render(); syncNow(false); }).catch(e => toast(e.message, 'error'));
    else if (Cloud.signedIn) syncNow(false);
    window.addEventListener('online', () => scheduleSync());
  }
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});

  window.__forja = { get state() { return S; }, ui, render }; // para pruebas
})();
