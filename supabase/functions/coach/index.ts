// Forja · AI Coach — función del servidor (Supabase Edge Function).
// - Comprueba la identidad del usuario en cada petición (JWT de Supabase Auth).
// - Lee los datos con el token del propio usuario: la base de datos (RLS) impide ver datos ajenos.
// - Calcula las estadísticas con el mismo código que la app (core.js + analysis.js).
// - La clave de IA solo existe aquí (secretos del proyecto), nunca en la app.
// - Límite de peticiones por usuario y día, y un tope global para proteger la cuota gratuita.
// - Los registros de errores solo contienen la acción y un código, nunca datos del usuario.
// Mismo código de estadísticas que la app, fijado a una versión concreta (commit) del repositorio.
// Al cambiar core.js o analysis.js: publicar la app, actualizar el commit aquí y volver a desplegar.
import 'https://cdn.jsdelivr.net/gh/jesusgarincruz-ui/forja@b9bdf37912385bcd15b5a396ed517770f31caae9/js/core.js';
import 'https://cdn.jsdelivr.net/gh/jesusgarincruz-ui/forja@b9bdf37912385bcd15b5a396ed517770f31caae9/js/analysis.js';
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';
import { AIError, getProvider } from './ai.ts';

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
class HttpError extends Error { constructor(public status: number, message: string, public code = 'error') { super(message); } }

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
    db.from('user_state').select('plan, checkins, custom_exercises').maybeSingle(),
  ]);
  if (w.error || p.error || s.error) throw new HttpError(500, 'No se pudieron leer tus datos.', 'db');
  return {
    sessions: (w.data ?? []).map(r => r.data),
    profile: rowToProfile(p.data),
    plan: s.data?.plan ?? null,
    checkins: s.data?.checkins ?? [],
    customExercises: s.data?.custom_exercises ?? {},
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
