// Pruebas de la lógica de Forja. Ejecutar: node tests/validar.js
const assert = require('assert');
const C = require('../js/core.js');
const { demoState, PlanService } = require('../js/service.js');

let ok = 0, fail = 0;
function t(name, fn) { try { fn(); ok++; console.log('  ✓ ' + name); } catch (e) { fail++; console.log('  ✗ ' + name + '\n    ' + e.message); } }
const base = { goal: 'hipertrofia', level: 'intermedio', days: [0, 2, 4], minutes: 60, equipment: Object.keys(C.EQUIPMENT), injuries: [] };
const ses = (date, exId, sets) => ({ id: C.uid(), date: new Date(date).toISOString(), title: 'x', exercises: [{ exId, sets: sets.map(([kg, reps]) => ({ kg, reps, done: true })) }] });

console.log('Métricas');
t('1RM Epley', () => { assert.strictEqual(C.e1rm(100, 1), 100); assert.ok(Math.abs(C.e1rm(100, 10) - 133.33) < 0.01); assert.strictEqual(C.e1rm(0, 10), 0); });
t('1RM limita a 12 reps', () => assert.strictEqual(C.e1rm(50, 30), C.e1rm(50, 12)));
t('volumen solo cuenta series hechas', () => {
  const s = { exercises: [{ exId: 'press_banca', sets: [{ kg: 50, reps: 10, done: true }, { kg: 50, reps: 10, done: false }] }] };
  assert.strictEqual(C.sessionVolume(s), 500); assert.strictEqual(C.sessionSetCount(s), 1);
});

console.log('Récords');
t('la primera sesión no es récord', () => { const a = ses('2026-01-01', 'press_banca', [[60, 8]]); assert.strictEqual(C.detectPRs([a], a).length, 0); });
t('detecta peso, reps y 1RM', () => {
  const a = ses('2026-01-01', 'press_banca', [[60, 8]]), b = ses('2026-01-05', 'press_banca', [[62.5, 9]]);
  const types = C.detectPRs([a, b], b).map(p => p.type).sort();
  assert.deepStrictEqual(types, ['e1rm', 'maxKg', 'maxReps']);
});
t('igualar no es récord', () => { const a = ses('2026-01-01', 'press_banca', [[60, 8]]), b = ses('2026-01-05', 'press_banca', [[60, 8]]); assert.strictEqual(C.detectPRs([a, b], b).length, 0); });
t('línea de récords rápida = versión directa, y es rápida con 300 sesiones', () => {
  const base = demoState().sessions, big = [];
  for (let k = 0; k < 12; k++) base.forEach(x => { const c = JSON.parse(JSON.stringify(x)); c.id = x.id + '_' + k; c.date = new Date(new Date(x.date).getTime() - k * 70 * 86400000).toISOString(); big.push(c); });
  // misma fecha que otra sesión y ejercicio repetido en una sesión: casos límite
  big.push(Object.assign(JSON.parse(JSON.stringify(big[0])), { id: 'dup' }));
  assert.deepStrictEqual(C.prTimeline(big), C.prTimelineSlow(big));
  assert.deepStrictEqual(C.prTimeline(base), C.prTimelineSlow(base));
  const t0 = Date.now(); C.prTimeline(big.slice(1)); assert.ok(Date.now() - t0 < 100, 'prTimeline tarda ' + (Date.now() - t0) + ' ms');
  const s1 = C.prTimeline(big); s1.pop(); assert.strictEqual(C.prTimeline(big).length, s1.length + 1); // la caché no se altera desde fuera
});
t('personalRecords guarda fecha y serie', () => {
  const a = ses('2026-01-01', 'press_banca', [[60, 10]]), b = ses('2026-01-05', 'press_banca', [[70, 3]]);
  const r = C.personalRecords([a, b], 'press_banca'); assert.strictEqual(r.maxKg.value, 70); assert.strictEqual(r.maxReps.value, 10); assert.strictEqual(r.e1rm.kg, 60);
});

console.log('Generador de plan (modo demostración)');
for (const n of [2, 3, 4, 5, 6]) t(n + ' días → ' + C.SPLITS[n].name, () => {
  const days = [0, 1, 2, 3, 4, 5].slice(0, n);
  const p = C.generatePlanLocal(Object.assign({}, base, { days }));
  assert.strictEqual(p.days.length, n);
  p.days.forEach((d, i) => { assert.ok(d.exercises.length >= 3); assert.strictEqual(d.weekday, days[i]); assert.ok(C.EXERCISES[d.exercises[0].exId].main, d.name + ' empieza por un accesorio'); });
});
t('catálogo ampliado: cada ejercicio tiene sus 2 fotos y datos válidos', () => {
  const fs = require('fs'), path = require('path'), AN = require('../js/analysis.js');
  const ids = Object.keys(C.EXERCISES); assert.ok(ids.length >= 120, 'solo ' + ids.length);
  ids.forEach(id => {
    const e = C.EXERCISES[id];
    assert.ok(C.PATTERN_LABEL[e.pattern], id + ': patrón');
    e.equip.forEach(q => assert.ok(C.EQUIPMENT[q], id + ': material ' + q));
    e.avoid.forEach(q => assert.ok(C.INJURIES[q], id + ': lesión ' + q));
    Object.keys(AN.musclesOf(id)).forEach(m => assert.ok(AN.MUSCLES[m], id + ': músculo ' + m));
    assert.ok(C.hasMedia(id), id + ': sin fotos');
    [0, 1].forEach(n => assert.ok(fs.statSync(path.join(__dirname, '..', 'img', 'ex', id + '-' + n + '.jpg')).size > 3000, id + ': foto ' + n));
  });
});
t('el generador no cambia: solo usa el catálogo base, las alternativas incluyen el ampliado', () => {
  const prof = { goal: 'hipertrofia', level: 'intermedio', days: [0, 2, 4, 5], minutes: 75, equipment: Object.keys(C.EQUIPMENT), injuries: [] };
  const plan = C.generatePlanLocal(prof);
  plan.days.forEach(d => d.exercises.forEach(e => assert.ok(!C.EXERCISES[e.exId].noGen, 'el plan usa ' + e.exId)));
  assert.ok(C.alternatives('press_banca', prof).includes('press_inclinado_barra'));
  assert.ok(!C.hasMedia('u_inventado'));
});
t('la duración limita los ejercicios', () => {
  const p30 = C.generatePlanLocal(Object.assign({}, base, { minutes: 30 })), p90 = C.generatePlanLocal(Object.assign({}, base, { minutes: 90 }));
  assert.ok(p30.days.every(d => d.exercises.length <= 3)); assert.ok(p90.days.some(d => d.exercises.length > 5));
});
t('respeta lesiones', () => {
  const p = C.generatePlanLocal(Object.assign({}, base, { injuries: ['lumbar', 'rodilla', 'hombro'] }));
  p.days.forEach(d => d.exercises.forEach(e => assert.ok(!C.EXERCISES[e.exId].avoid.some(i => ['lumbar', 'rodilla', 'hombro'].includes(i)), e.exId)));
});
t('respeta equipamiento (sin material → peso corporal)', () => {
  const p = C.generatePlanLocal(Object.assign({}, base, { equipment: [] }));
  p.days.forEach(d => d.exercises.forEach(e => assert.strictEqual(C.EXERCISES[e.exId].equip.length, 0, e.exId)));
});
t('objetivo fuerza usa 4–6 reps en principales', () => {
  const p = C.generatePlanLocal(Object.assign({}, base, { goal: 'fuerza' }));
  const m = p.days[0].exercises.find(e => e.main); assert.deepStrictEqual([m.repsMin, m.repsMax], [4, 6]);
});
t('perfil no válido lanza error claro', () => {
  assert.throws(() => C.generatePlanLocal(Object.assign({}, base, { days: [0] })), /al menos 2 días/);
  assert.throws(() => C.generatePlanLocal(Object.assign({}, base, { days: [0, 1, 2, 3, 4, 5, 6] })), /descanso/);
});
t('validatePlan rechaza ejercicio desconocido y series fuera de rango', () => {
  assert.throws(() => C.validatePlan({ days: [{ name: 'A', exercises: [{ exId: 'inventado', sets: 3, repsMin: 8, repsMax: 10 }] }] }), /desconocido/);
  assert.throws(() => C.validatePlan({ days: [{ name: 'A', exercises: [{ exId: 'prensa', sets: 30, repsMin: 8, repsMax: 10 }] }] }), /series/);
  assert.throws(() => C.validatePlan({}), /no tiene días/);
});

console.log('Guía semanal y adaptación');
const pe = { exId: 'press_banca', sets: 3, repsMin: 8, repsMax: 12 };
t('sube carga al llegar al tope', () => { const s = C.loadSuggestion([ses('2026-01-01', 'press_banca', [[60, 12], [60, 12], [60, 12]])], pe); assert.strictEqual(s.kind, 'up'); assert.strictEqual(s.kg, 62.5); });
t('mantiene si está dentro del rango', () => { const s = C.loadSuggestion([ses('2026-01-01', 'press_banca', [[60, 10], [60, 9], [60, 9]])], pe); assert.strictEqual(s.kind, 'hold'); assert.strictEqual(s.kg, 60); });
t('baja un 5 % tras dos fallos seguidos', () => {
  const h = [ses('2026-01-01', 'press_banca', [[60, 6], [60, 6], [60, 5]]), ses('2026-01-04', 'press_banca', [[60, 6], [60, 5], [60, 5]])];
  const s = C.loadSuggestion(h, pe); assert.strictEqual(s.kind, 'down'); assert.strictEqual(s.kg, 57.5);
});
t('descarga reduce 10 %', () => { const s = C.loadSuggestion([ses('2026-01-01', 'press_banca', [[60, 10]])], pe, C.PHASES[3]); assert.strictEqual(s.kind, 'deload'); assert.strictEqual(s.kg, 55); });
t('ejercicio nuevo no inventa peso', () => assert.strictEqual(C.loadSuggestion([], pe).kg, null));
t('recuperación baja quita una serie y mantiene cargas', () => {
  const st = demoState(); const now = new Date();
  const g0 = C.weeklyGuide(st, now);
  st.checkins.push({ date: now.toISOString(), sleep: 1, energy: 1, soreness: 5 });
  const g1 = C.weeklyGuide(st, now);
  assert.ok(g1.recovery < 0.4);
  assert.ok(g1.adjustments.some(a => a.kind === 'recovery'));
  const m0 = g0.days[0].exercises.find(e => e.main), m1 = g1.days[0].exercises.find(e => e.main);
  assert.strictEqual(m1.sets, Math.max(1, m0.sets - 1)); assert.notStrictEqual(m1.suggestion.kind, 'up');
});
t('ciclo de 4 semanas', () => {
  const plan = { cycleStart: '2026-01-05T00:00:00', days: [] };
  assert.strictEqual(C.cycleWeek(plan, new Date('2026-01-07')).index, 0);
  assert.strictEqual(C.cycleWeek(plan, new Date('2026-01-28')).index, 3);
  assert.strictEqual(C.cycleWeek(plan, new Date('2026-02-02')).index, 0);
});
t('estancamiento tras 4 sesiones sin mejora', () => {
  const h = [ses('2026-01-01', 'press_banca', [[60, 10]])].concat([2, 3, 4, 5].map(d => ses('2026-01-0' + (d * 2), 'press_banca', [[60, 9]])));
  assert.ok(C.isStalled(h, 'press_banca'));
});

console.log('Motivación y datos de ejemplo');
t('mensaje breve y sin exclamaciones exageradas', () => {
  const st = demoState(); const g = C.weeklyGuide(st);
  for (let i = 0; i < 30; i++) { const d = new Date(); d.setDate(d.getDate() + i); const m = C.motivation(st, g.nextDay, d); assert.ok(m.length > 10 && m.length < 160, m); assert.ok(!/!!|¡¡/.test(m)); }
});
t('primer entrenamiento tiene mensaje propio', () => assert.ok(/primera|empieza/i.test(C.motivation({ sessions: [], profile: base }, null))));
t('datos de ejemplo coherentes', () => {
  const st = demoState(); assert.ok(st.sessions.length >= 20); assert.ok(st.sessions.every(s => new Date(s.date) < C.startOfDay(new Date())));
  assert.ok(C.prTimeline(st.sessions).length > 0); assert.strictEqual(C.weeklyGuide(st).cycleWeek, 3);
});
t('petición al servicio incluye perfil, resumen y catálogo', () => {
  const st = demoState(); const r = C.buildPlanRequest(st, 'adjust_plan', { reason: 'x' });
  assert.strictEqual(r.task, 'adjust_plan'); assert.ok(r.plan && r.profile && r.summary.sessionsLast8Weeks.length === 8 && r.catalog.includes('prensa'));
  assert.ok(JSON.stringify(r).length < 60000);
});

console.log('Entrenamientos propios');
t('ejercicio propio: crear, registrar y rechazar duplicados', () => {
  const r = C.makeCustomExercise('  Remo   Hammer ');
  assert.strictEqual(r.def.name, 'Remo Hammer'); assert.ok(r.id.startsWith('u_'));
  C.registerCustomExercises({ [r.id]: r.def });
  assert.strictEqual(C.exName(r.id), 'Remo Hammer'); assert.strictEqual(C.EXERCISES[r.id].pattern, 'custom');
  assert.throws(() => C.makeCustomExercise('remo hammer'), /Ya existe/);
  assert.throws(() => C.makeCustomExercise('Press de banca'), /Ya existe/);
  assert.throws(() => C.makeCustomExercise('x'), /2 letras/);
});
t('validar entrenamiento', () => {
  assert.ok(C.validateWorkout({ name: '', exercises: [] }).length >= 2);
  assert.deepStrictEqual(C.validateWorkout({ name: 'Pierna', exercises: [{ exId: 'prensa', sets: 3, repsMin: 8, repsMax: 12, rest: 90 }] }), []);
  assert.ok(C.validateWorkout({ name: 'X', exercises: [{ exId: 'prensa', sets: 0, repsMin: 8, repsMax: 12, rest: 90 }] })[0].includes('series'));
  assert.ok(C.validateWorkout({ name: 'X', exercises: [{ exId: 'nope', sets: 3, repsMin: 8, repsMax: 12, rest: 90 }] })[0].includes('no existe'));
});
t('pasos del editor respetan límites y mín ≤ máx', () => {
  let e = { exId: 'prensa', sets: 10, repsMin: 8, repsMax: 8, rest: 0 };
  assert.strictEqual(C.stepExercise(e, 'sets', 1).sets, 10);
  assert.strictEqual(C.stepExercise(e, 'rest', -1).rest, 0);
  assert.strictEqual(C.stepExercise(e, 'rest', 1).rest, 15);
  const up = C.stepExercise(e, 'repsMin', 1); assert.deepStrictEqual([up.repsMin, up.repsMax], [9, 9]);
  const dn = C.stepExercise(e, 'repsMax', -1); assert.deepStrictEqual([dn.repsMin, dn.repsMax], [7, 7]);
  assert.strictEqual(e.sets, 10, 'no muta el original');
});
t('guardar una sesión como entrenamiento propio', () => {
  const s = { title: 'Torso A', exercises: [{ exId: 'press_banca', sets: [{ kg: 60, reps: 10, done: true }, { kg: 60, reps: 8, done: true }, { kg: 60, reps: 9, done: false }] }, { exId: 'jalon', sets: [{ kg: 50, reps: 10, done: false }] }] };
  const w = C.workoutFromSession(s);
  assert.strictEqual(w.name, 'Torso A'); assert.strictEqual(w.exercises.length, 1);
  assert.deepStrictEqual([w.exercises[0].sets, w.exercises[0].repsMin, w.exercises[0].repsMax], [2, 8, 10]);
  assert.deepStrictEqual(C.validateWorkout(w), []);
});
t('una sesión del plan editada sigue siendo un plan válido', () => {
  const plan = C.generatePlanLocal(base);
  plan.days[0].exercises.push({ exId: 'curl_polea', sets: 4, repsMin: 10, repsMax: 15, rest: 60, main: false });
  plan.days[0].edited = true;
  assert.doesNotThrow(() => C.validatePlan(plan));
});


console.log('Motor de estadísticas (AI Coach)');
const A = require('../js/analysis.js');
const NOW = new Date('2026-12-03T12:00:00');
const sx = (date, list) => ({ id: C.uid(), date: new Date(date).toISOString(), title: 'x', durationMin: 50, exercises: list.map(([exId, sets]) => ({ exId, sets: sets.map(([kg, reps]) => ({ kg, reps, done: true })) })) });
t('sin datos: lo dice y no inventa tendencias', () => {
  const a = A.analyze({ sessions: [] }, { now: NOW });
  assert.strictEqual(a.quality.sessions, 0); assert.strictEqual(a.quality.enoughForTrends, false); assert.ok(a.quality.notes[0].includes('No hay'));
  assert.strictEqual(a.frequency.daysSinceLast, null); assert.deepStrictEqual(a.exercises, []);
});
t('pocos datos: avisa de que faltan sesiones', () => {
  const a = A.analyze({ sessions: [sx('2026-12-01', [['press_banca', [[60, 8]]]])] }, { now: NOW });
  assert.strictEqual(a.quality.enoughForTrends, false); assert.ok(/datos suficientes/.test(a.quality.notes[0]));
});
t('volumen y series: solo series hechas; ejercicios por tiempo no suman kg ni reps', () => {
  const s = sx('2026-12-01', [['press_banca', [[50, 10], [50, 8]]], ['plancha', [[0, 60]]]]);
  s.exercises[0].sets.push({ kg: 50, reps: 10, done: false });
  const g = A.aggregate([s]);
  assert.strictEqual(g.sets, 3); assert.strictEqual(g.reps, 18); assert.strictEqual(g.volumeKg, 900);
});
t('series por músculo: principal cuenta 1 y secundario 0,5', () => {
  const ses = [sx('2026-11-24', [['press_banca', [[60, 8], [60, 8], [60, 8], [60, 8]]]])];
  const a = A.analyze({ sessions: ses, profile: { goal: 'hipertrofia' } }, { now: NOW });
  const m = id => a.muscles.list.find(x => x.id === id);
  assert.strictEqual(m('pecho').setsPerWeek, 4); assert.strictEqual(m('triceps').setsPerWeek, 2); assert.strictEqual(m('pecho').status, 'bajo');
  assert.ok(a.muscles.leastWorked.includes('espalda'));
});
t('ejercicio propio sin grupo muscular queda sin clasificar', () => {
  C.registerCustomExercises({ u_test: { name: 'Mi ejercicio' } });
  const a = A.analyze({ sessions: [sx('2026-11-25', [['u_test', [[10, 10], [10, 10]]]])] }, { now: NOW });
  assert.strictEqual(a.muscles.unclassifiedSets, 2);
  C.registerCustomExercises({ u_test2: { name: 'Mi remo', muscle: 'espalda' } });
  assert.deepStrictEqual(A.musclesOf('u_test2'), { espalda: 1 });
});
t('progresión: compara la mejor marca de los últimos 28 días con los 28 anteriores', () => {
  const ses = [sx('2026-10-20', [['press_banca', [[60, 8]]]]), sx('2026-11-20', [['press_banca', [[65, 8]]]])];
  const e = A.analyze({ sessions: ses }, { now: NOW }).exercises[0];
  assert.strictEqual(e.kind, 'carga'); assert.strictEqual(e.metric, 'e1rm_kg');
  assert.strictEqual(e.bestPrev28, 76); assert.strictEqual(e.bestLast28, 82.3); assert.ok(e.changePct > 8 && e.changePct < 8.5);
  assert.strictEqual(e.loadChangeKg, 5);
});
t('distingue peso corporal y tiempo', () => {
  const ses = [sx('2026-11-20', [['dominadas', [[0, 6]]], ['plancha', [[0, 45]]]])];
  const ex = A.analyze({ sessions: ses }, { now: NOW }).exercises;
  assert.strictEqual(ex.find(e => e.exId === 'dominadas').kind, 'peso corporal');
  assert.strictEqual(ex.find(e => e.exId === 'plancha').metric, 'segundos');
});
t('adherencia y racha frente a los días previstos', () => {
  const ses = [];
  ['2026-11-03', '2026-11-05', '2026-11-10', '2026-11-12', '2026-11-17', '2026-11-24', '2026-11-26'].forEach(d => ses.push(sx(d, [['sentadilla', [[80, 5]]]])));
  const a = A.analyze({ sessions: ses, profile: { days: [0, 2] } }, { now: NOW });
  assert.strictEqual(a.frequency.plannedPerWeek, 2); assert.strictEqual(a.consistency.adherencePct, 88); assert.strictEqual(a.consistency.streakWeeks, 1);
});
t('comparativas semanales y mensuales', () => {
  const ses = [sx('2026-11-18', [['sentadilla', [[100, 5]]]]), sx('2026-11-25', [['sentadilla', [[100, 5]]], ['sentadilla', [[100, 5]]]])];
  const a = A.analyze({ sessions: ses }, { now: NOW });
  assert.strictEqual(a.comparisons.lastWeekVsPrevious.delta.volumeKg, 500); assert.strictEqual(a.comparisons.lastWeekVsPrevious.delta.volumePct, 100);
  assert.strictEqual(a.weekly.length, 8); assert.strictEqual(a.monthly.length, 6); assert.ok(a.weekly[7].current);
});
t('el contexto para la IA no lleva datos identificativos', () => {
  const st = demoState(NOW);
  st.profile = Object.assign({}, st.profile, { name: 'Alex Pérez', age: 34, heightCm: 187, weightKg: 83.7, injuries: ['hombro'], injuryNotes: 'operado en 2020', shareLimitationsWithAI: false });
  const ctx = A.coachContext(st, A.analyze(st, { now: NOW }));
  const txt = JSON.stringify(ctx);
  assert.ok(!txt.includes('Alex')); assert.ok(!txt.includes('83.7')); assert.ok(!txt.includes('187')); assert.ok(!txt.includes('operado'));
  assert.strictEqual(ctx.perfil.edad, '30–39'); assert.strictEqual(ctx.perfil.limitaciones, 'no compartidas');
  st.profile.shareLimitationsWithAI = true;
  assert.ok(JSON.stringify(A.coachContext(st, A.analyze(st, { now: NOW }))).includes('Hombro'));
  assert.ok(txt.length < 8000);
});
t('la huella solo cambia si cambian los datos', () => {
  const st = demoState(NOW); const f1 = A.fingerprint(st);
  assert.strictEqual(A.fingerprint(JSON.parse(JSON.stringify(st))), f1);
  st.sessions.push(sx('2026-12-03', [['press_banca', [[60, 8]]]])); assert.notStrictEqual(A.fingerprint(st), f1);
});
t('objetivos nuevos generan plan válido', () => {
  ['grasa', 'mantenimiento'].forEach(goal => { const p = C.generatePlanLocal(Object.assign({}, base, { goal })); C.validatePlan(p); });
});


console.log('Recomendaciones');
const planOf = days => ({ id: 'p1', createdAt: '2026-10-01T00:00:00Z', cycleStart: '2026-10-05T00:00:00Z', days });
const pday = (id, name, exs) => ({ id, name, exercises: exs.map(([exId, sets]) => ({ exId, sets, repsMin: 8, repsMax: 12, rir: 2, rest: 90, main: true })) });
t('sin entrenamientos no hay recomendaciones', () => {
  assert.deepStrictEqual(A.recommendations({ sessions: [], plan: planOf([pday('d1', 'A', [['press_banca', 3]])]) }, A.analyze({ sessions: [] }, { now: NOW })), []);
});
t('volumen bajo propone solo +1 serie con su evidencia', () => {
  const plan = planOf([pday('d1', 'Torso', [['press_banca', 3], ['remo_polea', 3]])]);
  const ses = ['2026-11-10', '2026-11-17', '2026-11-24'].map(d => sx(d, [['press_banca', [[60, 8], [60, 8], [60, 8]]], ['remo_polea', [[50, 10], [50, 10], [50, 10]]]]));
  const st = { sessions: ses, plan, profile: { goal: 'hipertrofia', priorityMuscles: ['pecho'] } };
  const recs = A.recommendations(st, A.analyze(st, { now: NOW }), { now: NOW });
  const r = recs.find(x => x.key === 'volumen:pecho');
  assert.ok(r); assert.strictEqual(r.priority, 'alta'); assert.strictEqual(r.action.delta, 1); assert.ok(r.evidence.length >= 2);
  assert.ok(recs.every(x => x.title && x.explanation && x.typeLabel && x.generatedAt && x.action));
  assert.strictEqual(recs[0].priority, 'alta');
});
t('aplicar no toca el plan original y marca el día como editado', () => {
  const plan = planOf([pday('d1', 'Torso', [['remo_polea', 3], ['press_banca', 3]])]);
  const res = A.applyRecommendation(plan, { kind: 'sets', dayId: 'd1', exId: 'press_banca', delta: 1 });
  assert.strictEqual(plan.days[0].exercises[1].sets, 3); assert.strictEqual(res.plan.days[0].exercises[1].sets, 4); assert.ok(res.plan.days[0].edited);
  const mv = A.applyRecommendation(plan, { kind: 'move_first', dayId: 'd1', exId: 'press_banca' });
  assert.strictEqual(mv.plan.days[0].exercises[0].exId, 'press_banca');
  assert.throws(() => A.applyRecommendation(plan, { kind: 'sets', dayId: 'zz', exId: 'press_banca', delta: 1 }), /ya no está/);
  assert.throws(() => A.applyRecommendation(plan, { kind: 'none' }), /no está|no cambia/);
});
t('estancamiento propone una variante del mismo movimiento', () => {
  const plan = planOf([pday('d1', 'Torso', [['press_banca', 3]])]);
  const ses = ['2026-10-06', '2026-10-13', '2026-10-20', '2026-10-27', '2026-11-03', '2026-11-10'].map((d, i) => sx(d, [['press_banca', [[i === 0 ? 80 : 75, 8]]]]));
  const st = { sessions: ses, plan, profile: { goal: 'fuerza', equipment: Object.keys(C.EQUIPMENT), injuries: [] } };
  const r = A.recommendations(st, A.analyze(st, { now: NOW }), { now: NOW }).find(x => x.type === 'progresion');
  assert.ok(r); assert.strictEqual(r.action.kind, 'swap'); assert.strictEqual(C.EXERCISES[r.action.newExId].pattern, 'hpush');
});
t('pausa larga y baja recuperación generan avisos prudentes', () => {
  const st = { sessions: [sx('2026-11-10', [['sentadilla', [[80, 5]]]]), sx('2026-11-12', [['sentadilla', [[80, 5]]]]), sx('2026-11-14', [['sentadilla', [[80, 5]]]])], checkins: [{ date: '2026-12-01', sleep: 1, energy: 2, soreness: 5 }], profile: { days: [0, 2, 4] } };
  const recs = A.recommendations(st, A.analyze(st, { now: NOW }), { now: NOW });
  assert.ok(recs.some(r => r.key === 'consistencia:pausa')); assert.ok(recs.some(r => r.key === 'recuperacion:registro'));
  assert.ok(recs.find(r => r.key === 'recuperacion:registro').explanation.includes('profesional'));
});

(async () => {
  console.log('Servicio');
  const st = demoState();
  try { const p = await PlanService.generate(st, 'generate_plan'); assert.strictEqual(p.source, 'demo'); ok++; console.log('  ✓ modo demo genera plan'); } catch (e) { fail++; console.log('  ✗ modo demo: ' + e.message); }
  try { await PlanService.generate(Object.assign({}, st, { settings: { service: 'remote', endpoint: '' } }), 'generate_plan'); fail++; console.log('  ✗ remoto sin URL debería fallar'); } catch (e) { assert.strictEqual(e.code, 'config'); ok++; console.log('  ✓ remoto sin URL da error de configuración'); }
  global.fetch = async () => ({ ok: true, json: async () => ({ plan: { days: [{ name: 'A', exercises: [{ exId: 'prensa', sets: 3, repsMin: 8, repsMax: 12 }] }] } }) });
  try { const p = await PlanService.generate(Object.assign({}, st, { settings: { service: 'remote', endpoint: 'https://x' } }), 'generate_plan'); assert.strictEqual(p.source, 'remote'); ok++; console.log('  ✓ remoto válido'); } catch (e) { fail++; console.log('  ✗ remoto válido: ' + e.message); }
  global.fetch = async () => ({ ok: true, json: async () => ({ plan: { days: [{ name: 'A', exercises: [{ exId: 'nope', sets: 3, repsMin: 8, repsMax: 12 }] }] } }) });
  try { await PlanService.generate(Object.assign({}, st, { settings: { service: 'remote', endpoint: 'https://x' } }), 'generate_plan'); fail++; console.log('  ✗ remoto inválido debería fallar'); } catch (e) { assert.strictEqual(e.code, 'format'); ok++; console.log('  ✓ remoto con plan inválido se rechaza'); }
  global.fetch = async () => ({ ok: false, status: 500 });
  try { await PlanService.generate(Object.assign({}, st, { settings: { service: 'remote', endpoint: 'https://x' } }), 'generate_plan'); fail++; } catch (e) { assert.strictEqual(e.code, 'http'); ok++; console.log('  ✓ error HTTP se informa'); }
  console.log('\n' + ok + ' correctas, ' + fail + ' fallidas');
  process.exit(fail ? 1 : 0);
})();
