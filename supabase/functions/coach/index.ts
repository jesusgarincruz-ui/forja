// Forja · AI Coach — función del servidor (Supabase Edge Function).
// - Comprueba la identidad del usuario en cada petición (JWT de Supabase Auth).
// - Lee los datos con el token del propio usuario: la base de datos (RLS) impide ver datos ajenos.
// - Calcula las estadísticas con el mismo código que la app (core.js + analysis.js).
// - La clave de IA solo existe aquí (secretos del proyecto), nunca en la app.
// - Límite de peticiones por usuario y día, y un tope global para proteger la cuota gratuita.
// - Los registros de errores solo contienen la acción y un código, nunca datos del usuario.
// Mismo código de estadísticas que la app, fijado a una versión concreta (commit) del repositorio.
// Al cambiar core.js o analysis.js: publicar la app, actualizar el commit aquí y volver a desplegar.
import 'https://cdn.jsdelivr.net/gh/jesusgarincruz-ui/forja@44ed4ad9335e678775c6403e0d87e1e6f98c1246/js/core.js';
import 'https://cdn.jsdelivr.net/gh/jesusgarincruz-ui/forja@44ed4ad9335e678775c6403e0d87e1e6f98c1246/js/analysis.js';
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';
import { AIError, getProvider } from './ai.ts';
import { HEALTH_RE, HEALTH_RULE, SYSTEM_CHAT, SYSTEM_RECS, WORKOUT_RE, numbersOk, parseJson } from './prompts.ts';

// deno-lint-ignore no-explicit-any
const G = globalThis as any;
const Core = G.Core, Analysis = G.Analysis;

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY')!;
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const DAILY_LIMIT = Number(Deno.env.get('AI_DAILY_LIMIT') ?? 20);
const GLOBAL_DAILY_LIMIT = Number(Deno.env.get('AI_GLOBAL_DAILY_LIMIT') ?? 200);
const ORIGINS = (Deno.env.get('ALLOWED_ORIGINS') ?? 'https://jesusgarincruz-ui.github.io,http://localhost:8765').split(',');

const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });

function cors(req: Request) {
  const origin = req.headers.get('Origin') ?? '';
  return {
    'Access-Control-Allow-Origin': ORIGINS.includes(origin) ? origin : ORIGINS[0],
    'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Vary': 'Origin',
  };
}
class HttpError extends Error {
  status: number; code: string;
  constructor(status: number, message: string, code = 'error') { super(message); this.status = status; this.code = code; }
}

// ---------- Datos del usuario (siempre con su propio token: RLS) ----------
// deno-lint-ignore no-explicit-any
function rowToProfile(r: any) {
  if (!r) return null;
  return {
    age: r.age ?? '', goal: r.goal, level: r.level, days: r.days ?? [], minutes: r.minutes, equipment: r.equipment ?? [],
    preferences: r.preferences?.list ?? [], priorityMuscles: r.priority_muscles ?? [], injuries: r.limitations ?? [],
    injuryNotes: r.limitation_notes ?? '', shareLimitationsWithAI: !!r.share_limitations_with_ai, aiConsentAt: r.ai_consent_at,
  };
}
async function loadState(db: SupabaseClient) {
  const [w, p, s] = await Promise.all([
    db.from('workouts').select('data').order('date', { ascending: true }).limit(5000),
    db.from('profiles').select('*').maybeSingle(),
    db.from('user_state').select('plan, checkins, custom_exercises, coach').maybeSingle(),
  ]);
  if (w.error || p.error || s.error) throw new HttpError(500, 'No se pudieron leer tus datos.', 'db');
  return {
    sessions: (w.data ?? []).map(r => r.data),
    profile: rowToProfile(p.data),
    plan: s.data?.plan ?? null,
    checkins: s.data?.checkins ?? [],
    customExercises: s.data?.custom_exercises ?? {},
    coach: s.data?.coach ?? {},
  };
}
/** Registra los ejercicios propios solo durante el cálculo y los retira después (el proceso se comparte entre peticiones). */
// deno-lint-ignore no-explicit-any
function withCustom<T>(state: any, fn: () => T): T {
  const ids = Object.keys(state.customExercises || {}).filter(id => !Core.EXERCISES[id]);
  Core.registerCustomExercises(Object.fromEntries(ids.map(id => [id, state.customExercises[id]])));
  try { return fn(); } finally { ids.forEach(id => delete Core.EXERCISES[id]); }
}

// ---------- Límites de uso ----------
async function usageToday(userId: string) {
  const { data } = await admin.from('ai_usage').select('requests, tokens_in, tokens_out').eq('user_id', userId).eq('day', new Date().toISOString().slice(0, 10)).maybeSingle();
  return data ?? { requests: 0, tokens_in: 0, tokens_out: 0 };
}
async function checkLimits(userId: string) {
  const u = await usageToday(userId);
  if (u.requests >= DAILY_LIMIT) throw new HttpError(429, `Has usado tus ${DAILY_LIMIT} consultas de hoy. Mañana podrás seguir.`, 'user_limit');
  const { data: total } = await admin.rpc('ai_usage_today_total');
  if ((total ?? 0) >= GLOBAL_DAILY_LIMIT) throw new HttpError(429, 'El AI Coach ha alcanzado su límite diario. Inténtalo mañana.', 'global_limit');
}
async function recordUsage(userId: string, tin: number, tout: number) {
  await admin.rpc('ai_usage_add', { p_user: userId, p_in: tin, p_out: tout });
}

function requireConsent(state: { profile: { aiConsentAt?: string } | null }) {
  if (!state.profile) throw new HttpError(409, 'Aún no hay datos de tu perfil en la nube. Sincroniza desde Perfil y vuelve a probar.', 'no_profile');
  if (!state.profile.aiConsentAt) throw new HttpError(403, 'Antes de usar el AI Coach tienes que aceptar el tratamiento de tus datos.', 'consent');
}
const MAX_MEMORY = 12;
const clean = (t: unknown, max: number) => String(t ?? '').replace(/\s+/g, ' ').trim().slice(0, max);

// ---------- Entrenamientos creados por la IA ----------
/** Ejercicios que el usuario puede hacer (su material y sus limitaciones), en formato compacto para el modelo. */
// deno-lint-ignore no-explicit-any
function workoutCatalog(state: any) {
  const ids = Object.keys(Core.EXERCISES).filter((id: string) => Core.available(id, state.profile));
  const lines = ids.map((id: string) => {
    const m = Analysis.musclesOf(id), ex = Core.EXERCISES[id];
    const prim = Object.keys(m).filter(k => m[k] >= 1).map(k => Analysis.MUSCLES[k]).join('/');
    return id + ': ' + Core.exName(id) + (prim ? ' · ' + prim : '') + (ex.unit === 's' ? ' · unidad s' : '') + (ex.main ? ' · multiarticular' : '');
  });
  return { ids: new Set<string>(ids), text: lines.join('\n') };
}
const clamp = (v: unknown, lo: number, hi: number, def: number) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : def; };
/**
 * Valida el entrenamiento que propone el modelo: solo ejercicios del catálogo permitido, sin repetir,
 * y series, repeticiones y descansos dentro de rangos prudentes. Si no queda nada válido, no hay entrenamiento.
 */
// deno-lint-ignore no-explicit-any
function sanitizeWorkout(raw: any, allowed: Set<string>, goalKey: string) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.ejercicios)) return null;
  const g = Core.GOALS[goalKey] || Core.GOALS.hipertrofia;
  const seen = new Set<string>();
  // deno-lint-ignore no-explicit-any
  const exercises = raw.ejercicios.filter((e: any) => e && allowed.has(String(e.id)) && !seen.has(String(e.id)) && seen.add(String(e.id))).slice(0, 10).map((e: any) => {
    const secs = Core.EXERCISES[e.id].unit === 's';
    let lo = clamp(e.repsMin, 1, secs ? 180 : 30, secs ? 30 : g.reps[0]), hi = clamp(e.repsMax, 1, secs ? 180 : 30, secs ? 45 : g.reps[1]);
    if (lo > hi) [lo, hi] = [hi, lo];
    return { exId: String(e.id), sets: clamp(e.series, 1, 6, g.sets), repsMin: lo, repsMax: hi, rir: g.rir, rest: Math.round(clamp(e.descansoSeg, 30, 300, g.restAcc) / 15) * 15, main: !!Core.EXERCISES[e.id].main };
  });
  if (!exercises.length) return null;
  return { name: clean(raw.nombre, 40) || 'Entrenamiento del coach', exercises };
}

// ---------- Acciones ----------
// deno-lint-ignore no-explicit-any
type Ctx = { user: { id: string; email?: string }; db: SupabaseClient; body: any };
const ACTIONS: Record<string, (c: Ctx) => Promise<unknown>> = {
  /** Estado del servicio y consumo de hoy (no llama a la IA). */
  async status({ user }) {
    const p = getProvider();
    const u = await usageToday(user.id);
    return { aiConfigured: p.configured, provider: p.name, model: p.model, usedToday: u.requests, dailyLimit: DAILY_LIMIT };
  },
  /** Chat: responde con los datos reales del usuario (resumen calculado), su memoria y las últimas 6 intervenciones. */
  async chat({ user, db, body }) {
    const text = clean(body.message, 1200);
    if (!text) throw new HttpError(400, 'Escribe una pregunta.', 'empty');
    if (String(body.message).length > 1000) throw new HttpError(400, 'La pregunta es demasiado larga (máximo 1000 caracteres).', 'too_long');
    const state = await loadState(db);
    requireConsent(state);
    await checkLimits(user.id);

    // Conversación: debe ser del usuario (la lectura pasa por RLS) o se crea una nueva
    let convId: string | null = body.conversationId ? String(body.conversationId) : null;
    let history: { role: 'user' | 'model'; text: string }[] = [];
    if (convId) {
      const { data: conv } = await db.from('coach_conversations').select('id').eq('id', convId).maybeSingle();
      if (!conv) throw new HttpError(404, 'No se encontró la conversación.', 'conv');
      const { data: msgs } = await db.from('coach_messages').select('role, content').eq('conversation_id', convId).order('id', { ascending: false }).limit(6);
      history = (msgs ?? []).reverse().map(m => ({ role: m.role, text: m.content.slice(0, 1500) }));
    }
    const { data: mem } = await db.from('coach_memory').select('fact').order('created_at', { ascending: true });
    const facts = (mem ?? []).map(m => m.fact);

    const wantsWorkout = WORKOUT_RE.test(text);
    const { ctx, recs, catalog } = withCustom(state, () => {
      const a = Analysis.analyze(state);
      return { catalog: wantsWorkout ? workoutCatalog(state) : null, ctx: Analysis.coachContext(state, a), recs: Analysis.recommendations(state, a).map((r: { title: string; typeLabel: string; priority: string }) => r.typeLabel + ' (' + r.priority + '): ' + r.title) };
    });
    const health = HEALTH_RE.test(text);
    // Fecha de hoy y días de entreno, para que hable de «hoy» o «esta semana» con coherencia
    const now = new Date(), wd = (now.getUTCDay() + 6) % 7; // 0 = lunes, igual que en la app
    const hoy = { fecha: now.toISOString().slice(0, 10), dia: Core.WEEKDAY_NAMES[wd], diasDeEntreno: (state.profile?.days ?? []).map((d: number) => Core.WEEKDAY_NAMES[d]) };
    const prompt = 'HOY: ' + JSON.stringify(hoy) + '\n\nDATOS DEL USUARIO (calculados por la app):\n' + JSON.stringify(ctx) +
      '\n\nRECOMENDACIONES QUE LA APP YA HA DETECTADO:\n' + (recs.length ? recs.join('\n') : 'ninguna') +
      '\n\nLO QUE RECUERDAS DE CONVERSACIONES ANTERIORES:\n' + (facts.length ? facts.map(f => '- ' + f).join('\n') : 'nada') +
      (catalog ? '\n\nCATALOGO (id: nombre · músculos principales). Usa solo estos ids:\n' + catalog.text : '') +
      '\n\nPREGUNTA DEL USUARIO:\n' + text;
    const r = await getProvider().generate({ system: SYSTEM_CHAT + (health ? HEALTH_RULE : ''), messages: [...history, { role: 'user', text: prompt }], json: true, maxOutputTokens: catalog ? 1500 : 900, temperature: 0.3 });
    await recordUsage(user.id, r.tokensIn, r.tokensOut);

    let answer = r.text, remember: string[] = [];
    // deno-lint-ignore no-explicit-any
    let workout: any = null;
    try {
      const j = parseJson(r.text);
      if (typeof j.respuesta === 'string' && j.respuesta.trim()) answer = j.respuesta.trim();
      if (catalog && j.entrenamiento) workout = withCustom(state, () => sanitizeWorkout(j.entrenamiento, catalog.ids, state.profile?.goal));
      if (Array.isArray(j.recordar)) remember = j.recordar.map((f: unknown) => clean(f, 160)).filter((f: string) => f.length >= 8 && !HEALTH_RE.test(f)).slice(0, 2);
    } catch { /* respuesta no JSON: se usa el texto tal cual */ }
    answer = answer.slice(0, 6000);
    if (health && !/profesional/i.test(answer)) answer = 'Si notas dolor o síntomas, para y consulta a un profesional sanitario. ' + answer;

    // Guardado: solo el servidor escribe mensajes y memoria
    if (!convId) {
      const { data: conv, error } = await admin.from('coach_conversations').insert({ user_id: user.id, title: clean(text, 70) }).select('id').single();
      if (error) throw new HttpError(500, 'No se pudo guardar la conversación.', 'db');
      convId = conv.id;
    }
    await admin.from('coach_messages').insert([
      { conversation_id: convId, user_id: user.id, role: 'user', content: text },
      { conversation_id: convId, user_id: user.id, role: 'model', content: answer, meta: { safety: health, model: r.model, ...(workout ? { workout } : {}) } },
    ]);
    await admin.from('coach_conversations').update({ updated_at: new Date().toISOString() }).eq('id', convId).eq('user_id', user.id);
    const newFacts = remember.filter(f => !facts.some(x => x.toLowerCase() === f.toLowerCase()));
    if (newFacts.length) {
      await admin.from('coach_memory').insert(newFacts.map(fact => ({ user_id: user.id, fact })));
      const { data: all } = await admin.from('coach_memory').select('id').eq('user_id', user.id).order('created_at', { ascending: false });
      const extra = (all ?? []).slice(MAX_MEMORY).map(m => m.id);
      if (extra.length) await admin.from('coach_memory').delete().in('id', extra).eq('user_id', user.id);
    }
    const u = await usageToday(user.id);
    return { conversationId: convId, answer, safety: health, remembered: newFacts, workout, usedToday: u.requests, dailyLimit: DAILY_LIMIT };
  },
  /**
   * Recomendaciones: las detectan reglas deterministas (con su evidencia y acción). Si hay consentimiento y clave,
   * la IA solo reescribe título y explicación; se descarta cualquier texto con cifras que no estén en la evidencia.
   * El resultado se guarda por huella de datos: si no hay entrenamientos nuevos, no se vuelve a llamar a la IA.
   */
  async recommendations({ user, db, body }) {
    const state = await loadState(db);
    const fp = Analysis.fingerprint(state);
    const { base, quality } = withCustom(state, () => {
      const a = Analysis.analyze(state);
      return { base: Analysis.recommendations(state, a), quality: a.quality, ctx: Analysis.coachContext(state, a) };
    });
    const out = { list: base, fingerprint: fp, source: 'reglas', quality, cached: false, notice: null as string | null };
    if (!base.length) return out;
    const { data: cached } = await db.from('ai_cache').select('value, created_at').eq('kind', 'recommendations').eq('fingerprint', fp).maybeSingle();
    if (cached && !body.refresh) return { ...out, list: cached.value, source: 'ia', cached: true };
    const provider = getProvider();
    if (!state.profile?.aiConsentAt || !provider.configured) return out;
    try {
      await checkLimits(user.id);
      const input = base.map((r: { key: string; type: string; title: string; explanation: string; evidence: { label: string; value: string }[]; action: { label: string } }) =>
        ({ key: r.key, tipo: r.type, titulo: r.title, explicacion: r.explanation, evidencia: r.evidence, accion: r.action.label }));
      const r = await provider.generate({ system: SYSTEM_RECS, messages: [{ role: 'user', text: JSON.stringify({ objetivo: state.profile?.goal, recomendaciones: input }) }], json: true, maxOutputTokens: 1200, temperature: 0.3 });
      await recordUsage(user.id, r.tokensIn, r.tokensOut);
      const ai = parseJson(r.text);
      const byKey = new Map((Array.isArray(ai) ? ai : []).map((x: { key: string }) => [x.key, x]));
      // deno-lint-ignore no-explicit-any
      const list = base.map((b: any) => {
        // deno-lint-ignore no-explicit-any
        const x: any = byKey.get(b.key);
        if (!x) return b;
        const title = clean(x.titulo, 70), expl = clean(x.explicacion, 600);
        const source = b.title + ' ' + b.explanation + ' ' + b.action.label + ' ' + b.evidence.map((e: { label: string; value: string }) => e.label + ' ' + e.value).join(' ');
        if (title.length < 5 || expl.length < 20 || !numbersOk(title + ' ' + expl, source)) return b;
        return { ...b, title, explanation: expl, source: 'ia' };
      });
      await admin.from('ai_cache').upsert({ user_id: user.id, kind: 'recommendations', fingerprint: fp, value: list, created_at: new Date().toISOString() });
      return { ...out, list, source: 'ia' };
    } catch (e) {
      if (e instanceof HttpError || e instanceof AIError) return { ...out, notice: e.message + ' Te mostramos las recomendaciones calculadas por la app.' };
      throw e;
    }
  },
  /** Estadísticas calculadas en el servidor con los datos guardados (no llama a la IA). */
  async analysis({ db }) {
    const state = await loadState(db);
    return withCustom(state, () => ({ analysis: Analysis.analyze(state), fingerprint: Analysis.fingerprint(state) }));
  },
  /** Comprueba que la clave y el modelo funcionan con una petición mínima (cuenta como consulta). */
  async test_ai({ user }) {
    await checkLimits(user.id);
    const r = await getProvider().generate({ system: 'Responde únicamente con la palabra OK.', messages: [{ role: 'user', text: 'Prueba de conexión' }], maxOutputTokens: 5, temperature: 0 });
    await recordUsage(user.id, r.tokensIn, r.tokensOut);
    return { ok: true, provider: r.provider, model: r.model };
  },
  /** Derecho de supresión: borra la cuenta y, en cascada, todos sus datos. */
  async delete_account({ user }) {
    const { error } = await admin.auth.admin.deleteUser(user.id);
    if (error) throw new HttpError(500, 'No se pudo eliminar la cuenta.', 'delete');
    return { deleted: true };
  },
};

Deno.serve(async (req: Request) => {
  const headers = { ...cors(req), 'Content-Type': 'application/json' };
  if (req.method === 'OPTIONS') return new Response('ok', { headers });
  let action = '?';
  try {
    if (req.method !== 'POST') throw new HttpError(405, 'Método no permitido.');
    const jwt = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
    if (!jwt) throw new HttpError(401, 'Inicia sesión para usar el AI Coach.', 'auth');
    const db = createClient(SUPABASE_URL, ANON_KEY, { global: { headers: { Authorization: 'Bearer ' + jwt } }, auth: { persistSession: false } });
    const { data: { user }, error } = await db.auth.getUser(jwt);
    if (error || !user) throw new HttpError(401, 'Tu sesión ha caducado. Vuelve a entrar.', 'auth');
    const raw = await req.text();
    if (raw.length > 16000) throw new HttpError(413, 'La petición es demasiado grande.', 'size');
    const body = raw ? JSON.parse(raw) : {};
    action = String(body.action ?? '');
    const fn = ACTIONS[action];
    if (!fn) throw new HttpError(400, 'Acción desconocida.', 'action');
    const out = await fn({ user, db, body });
    return new Response(JSON.stringify(out), { headers });
  } catch (e) {
    let status = 500, code = 'error', message = 'Ha ocurrido un error inesperado.';
    if (e instanceof HttpError) { status = e.status; code = e.code; message = e.message; }
    else if (e instanceof AIError) { status = e.kind === 'quota' ? 429 : e.kind === 'config' ? 503 : 502; code = 'ai_' + e.kind; message = e.message; }
    else if (e instanceof SyntaxError) { status = 400; code = 'json'; message = 'Petición no válida.'; }
    console.error(JSON.stringify({ action, code, status })); // sin datos personales
    return new Response(JSON.stringify({ error: code, message }), { status, headers });
  }
});
