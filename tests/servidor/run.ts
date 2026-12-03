import assert from 'node:assert';
import { createRequire } from 'node:module';
import { DB } from './mock-supabase.ts';
const require = createRequire(import.meta.url);
const P = process.argv[2];
const { demoState } = require(P + '/js/service.js');

const env: Record<string, string> = { SUPABASE_URL: 'u', SUPABASE_ANON_KEY: 'anon', SUPABASE_SERVICE_ROLE_KEY: 'service', GEMINI_API_KEY: 'k', AI_DAILY_LIMIT: '6' };
let handler: (r: Request) => Promise<Response>;
(globalThis as any).Deno = { env: { get: (k: string) => env[k] }, serve: (h: any) => { handler = h; } };

// Gemini falso
const calls: any[] = [];
let mode = 'ok';
const realFetch = globalThis.fetch;
(globalThis as any).fetch = async (url: string, init: any) => {
  if (!String(url).includes('generativelanguage')) return realFetch(url, init);
  const body = JSON.parse(init.body); calls.push(body);
  if (mode === 'quota') return new Response('{}', { status: 429 });
  const sys = body.systemInstruction.parts[0].text;
  let text;
  if (sys.startsWith('Redactas')) {
    const recs = JSON.parse(body.contents.at(-1).parts[0].text).recomendaciones;
    text = JSON.stringify(recs.map((r: any, i: number) => ({ key: r.key, titulo: 'Título IA ' + 'abcdefgh'[i], explicacion: mode === 'invent' ? 'Sube 37 kg ya mismo, verás resultados enormes garantizados.' : 'Explicación personalizada basada en tus datos, sin cifras nuevas que no estén en la evidencia.' })));
  } else text = JSON.stringify({ respuesta: '### Conclusión\nVas bien.', recordar: ['Prefiere entrenar por la mañana', 'Tiene dolor de rodilla'] });
  return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text }] }, finishReason: 'STOP' }], usageMetadata: { promptTokenCount: 1500, candidatesTokenCount: 120 } }), { status: 200 });
};

await import('./index.ts');
const call = async (tok: string | null, body: any) => {
  const res = await handler(new Request('https://x/coach', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(tok ? { Authorization: 'Bearer ' + tok } : {}) }, body: JSON.stringify(body) }));
  return { status: res.status, body: await res.json() };
};
let ok = 0;
const t = async (name: string, fn: () => Promise<void>) => { try { await fn(); ok++; console.log('  ✓ ' + name); } catch (e) { console.log('  ✗ ' + name + '\n    ' + (e as Error).message); process.exitCode = 1; } };

// Datos de A (demo) sin consentimiento
const st = demoState(new Date());
st.sessions.forEach((s: any) => DB.workouts.push({ user_id: 'uA', id: s.id, date: s.date, data: s }));
const profA: any = { user_id: 'uA', goal: 'hipertrofia', level: 'intermedio', days: [0, 1, 3, 4], minutes: 60, equipment: st.profile.equipment, preferences: { list: [] }, priority_muscles: ['pecho'], limitations: ['rodilla'], limitation_notes: 'operado del menisco', share_limitations_with_ai: false, age: 34, weight_kg: 83.7, height_cm: 187, ai_consent_at: null };
DB.user_state.push({ user_id: 'uA', plan: st.plan, checkins: st.checkins, custom_exercises: {}, coach: {} });

await t('sin token: 401', async () => { const r = await call(null, { action: 'status' }); assert.strictEqual(r.status, 401); });
await t('token inválido: 401', async () => { const r = await call('tok-X', { action: 'status' }); assert.strictEqual(r.status, 401); });
await t('acción desconocida: 400', async () => { const r = await call('tok-A', { action: 'sql', query: 'select * from auth.users' }); assert.strictEqual(r.status, 400); });
await t('status: IA configurada y consumo 0', async () => { const r = await call('tok-A', { action: 'status' }); assert.strictEqual(r.body.aiConfigured, true); assert.strictEqual(r.body.usedToday, 0); });
await t('chat sin perfil en la nube: 409', async () => { const r = await call('tok-A', { action: 'chat', message: 'hola' }); assert.strictEqual(r.status, 409); });
DB.profiles.push(profA);
await t('chat sin consentimiento: 403 y sin llamar a la IA', async () => { const r = await call('tok-A', { action: 'chat', message: '¿Estoy progresando?' }); assert.strictEqual(r.status, 403); assert.strictEqual(r.body.error, 'consent'); assert.strictEqual(calls.length, 0); });
profA.ai_consent_at = new Date().toISOString();
let conv = '';
await t('chat: responde, guarda conversación, memoria filtrada y consumo', async () => {
  const r = await call('tok-A', { action: 'chat', message: '¿Estoy progresando? Prefiero entrenar por la mañana' });
  assert.strictEqual(r.status, 200, JSON.stringify(r.body)); conv = r.body.conversationId;
  assert.ok(r.body.answer.includes('Conclusión'));
  assert.deepStrictEqual(r.body.remembered, ['Prefiere entrenar por la mañana']); // el dato de salud se descarta
  assert.strictEqual(DB.coach_messages.filter(m => m.conversation_id === conv).length, 2);
  assert.strictEqual(r.body.usedToday, 1);
});
await t('al modelo no le llegan datos identificativos ni de salud no compartidos', async () => {
  const sent = JSON.stringify(calls.at(-1));
  ['a@x', 'Alex', '83.7', '187', 'menisco', 'Rodilla'].forEach(x => assert.ok(!sent.includes(x), 'se envió ' + x));
  assert.ok(sent.includes('30–39')); assert.ok(sent.includes('no compartidas'));
  assert.ok(sent.length < 20000, 'contexto demasiado grande: ' + sent.length);
});
await t('segunda pregunta en la misma conversación lleva el historial', async () => {
  const r = await call('tok-A', { action: 'chat', message: '¿Y el press banca?', conversationId: conv });
  assert.strictEqual(r.status, 200); assert.strictEqual(r.body.conversationId, conv);
  assert.strictEqual(calls.at(-1).contents.length, 3);
});
await t('B no puede continuar ni leer la conversación de A', async () => {
  DB.profiles.push({ user_id: 'uB', goal: 'fuerza', ai_consent_at: new Date().toISOString(), days: [0, 2] });
  const r = await call('tok-B', { action: 'chat', message: 'hola', conversationId: conv });
  assert.strictEqual(r.status, 404);
  const an = await call('tok-B', { action: 'analysis' });
  assert.strictEqual(an.body.analysis.quality.sessions, 0);
});
await t('síntomas: regla de salud en el prompt y aviso en la respuesta', async () => {
  const r = await call('tok-A', { action: 'chat', message: 'Me duele la rodilla al hacer sentadilla' });
  assert.strictEqual(r.body.safety, true); assert.ok(r.body.answer.includes('profesional'));
  assert.ok(calls.at(-1).systemInstruction.parts[0].text.includes('ATENCIÓN'));
});
await t('pregunta demasiado larga: 400 sin gastar consulta', async () => {
  const n = calls.length; const r = await call('tok-A', { action: 'chat', message: 'x'.repeat(1001) });
  assert.strictEqual(r.status, 400); assert.strictEqual(calls.length, n);
});
let firstRecs: any;
await t('recomendaciones: IA reescribe textos, datos y acciones salen de las reglas', async () => {
  const r = await call('tok-A', { action: 'recommendations' });
  assert.strictEqual(r.status, 200); assert.strictEqual(r.body.source, 'ia'); firstRecs = r.body;
  assert.ok(r.body.list.length > 0); assert.ok(r.body.list.every((x: any) => x.title.startsWith('Título IA') && x.evidence.length && x.action));
});
await t('recomendaciones: sin cambios en los datos se reutiliza la caché (no llama a la IA)', async () => {
  const n = calls.length; const r = await call('tok-A', { action: 'recommendations' });
  assert.strictEqual(r.body.cached, true); assert.strictEqual(calls.length, n); assert.strictEqual(r.body.fingerprint, firstRecs.fingerprint);
});
await t('recomendaciones: texto con cifras inventadas se descarta', async () => {
  mode = 'invent'; const r = await call('tok-A', { action: 'recommendations', refresh: true }); mode = 'ok';
  assert.ok(r.body.list.every((x: any) => x.source === 'reglas' && !x.explanation.includes('37 kg')));
});
await t('Gemini sin cuota: chat 429 con mensaje claro; consejos siguen con reglas', async () => {
  mode = 'quota';
  const r = await call('tok-A', { action: 'chat', message: '¿Qué entreno hoy?' });
  assert.strictEqual(r.status, 429); assert.strictEqual(r.body.error, 'ai_quota');
  const rr = await call('tok-A', { action: 'recommendations', refresh: true });
  assert.strictEqual(rr.status, 200); assert.ok(rr.body.notice); assert.strictEqual(rr.body.source, 'reglas');
  mode = 'ok';
});
await t('límite diario por usuario: 429 sin llamar a la IA', async () => {
  const day = new Date().toISOString().slice(0, 10);
  DB.ai_usage.find(x => x.user_id === 'uA' && x.day === day).requests = 6;
  const n = calls.length; const r = await call('tok-A', { action: 'chat', message: 'hola' });
  assert.strictEqual(r.status, 429); assert.strictEqual(r.body.error, 'user_limit'); assert.strictEqual(calls.length, n);
});
await t('sin clave de IA: status lo indica y el chat responde 503', async () => {
  delete env.GEMINI_API_KEY;
  const s = await call('tok-B', { action: 'status' }); assert.strictEqual(s.body.aiConfigured, false);
  const r = await call('tok-B', { action: 'chat', message: 'hola' }); assert.strictEqual(r.status, 503); assert.strictEqual(r.body.error, 'ai_config');
  env.GEMINI_API_KEY = 'k';
});
await t('eliminar cuenta borra todos los datos de A y nada de B', async () => {
  const r = await call('tok-A', { action: 'delete_account' }); assert.strictEqual(r.body.deleted, true);
  Object.keys(DB).forEach(tb => assert.ok(!DB[tb].some(x => x.user_id === 'uA'), 'quedan filas en ' + tb));
  assert.ok(DB.profiles.some(x => x.user_id === 'uB'));
});
console.log(ok + ' pruebas del servidor correctas');
