/* Forja — servicio de planificación y datos de ejemplo.
 *
 * PlanService es la única puerta entre la app y la generación del plan:
 *   - Modo «demo»: usa Core.generatePlanLocal (reglas locales, sin IA, sin red).
 *   - Modo «remote»: envía un POST JSON al endpoint configurado (tu servicio de IA)
 *     y valida la respuesta con Core.validatePlan. El contrato está en API.md.
 */
(function (root) {
  'use strict';
  const Core = root.Core || require('./core.js');

  const TIMEOUT_MS = 25000;

  async function callRemote(endpoint, body) {
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), TIMEOUT_MS) : null;
    let res;
    try {
      res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: ctrl ? ctrl.signal : undefined,
      });
    } catch (e) {
      const err = new Error(e.name === 'AbortError' ? 'El servicio tardó demasiado en responder.' : 'No se pudo conectar con el servicio. Revisa la URL y tu conexión.');
      err.code = 'network'; throw err;
    } finally { if (timer) clearTimeout(timer); }
    if (!res.ok) {
      const err = new Error('El servicio respondió con un error (' + res.status + ').');
      err.code = 'http'; throw err;
    }
    let data;
    try { data = await res.json(); } catch (e) { const err = new Error('La respuesta del servicio no es JSON válido.'); err.code = 'format'; throw err; }
    try { return Core.validatePlan(data.plan); } catch (e) { e.code = 'format'; throw e; }
  }

  const wait = ms => new Promise(r => setTimeout(r, ms));

  const PlanService = {
    /**
     * @param {object} state  estado completo de la app
     * @param {'generate_plan'|'adjust_plan'} task
     * @param {object} [request] { reason: texto libre del usuario }
     * @returns {Promise<Plan>}
     */
    async generate(state, task, request) {
      const settings = state.settings || {};
      if (settings.service === 'remote') {
        if (!settings.endpoint) { const e = new Error('Configura la URL del servicio en Perfil › Planificación.'); e.code = 'config'; throw e; }
        const body = Core.buildPlanRequest(state, task, request);
        const plan = await callRemote(settings.endpoint, body);
        plan.source = 'remote';
        return plan;
      }
      await wait(700); // simula la latencia para que el estado de carga sea visible
      const plan = Core.generatePlanLocal(state.profile);
      plan.source = 'demo';
      return plan;
    },
    /** Comprueba que el endpoint responde con un plan válido. */
    async test(state) {
      const s = Object.assign({}, state, { settings: Object.assign({}, state.settings, { service: 'remote' }) });
      return this.generate(s, 'generate_plan');
    },
  };

  // ---------- Datos de ejemplo ----------
  function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  const BASE_KG = {
    prensa: 120, goblet: 20, press_banca: 60, press_mancuernas: 22, press_maquina: 50, hip_thrust: 80, curl_femoral: 35,
    jalon: 50, remo_polea: 50, remo_mancuerna: 24, elevaciones_laterales: 8, press_hombro_mancuernas: 16,
    extension_cuadriceps: 40, step_up: 10, curl_biceps: 12, curl_polea: 20, triceps_polea: 22, triceps_mancuerna: 12,
    pallof: 12, gemelos: 40, zancadas: 14, bulgara: 12, pullover_mancuerna: 16,
  };
  const NOTES = ['Buena técnica, la última serie costó.', 'Algo de molestia lumbar, bajé el rango.', 'Me sentí con mucha energía.', 'Descansé menos de lo previsto.', ''];

  function demoState(now) {
    now = now ? new Date(now) : new Date();
    const rnd = mulberry32(42);
    const profile = {
      name: 'Alex', goal: 'hipertrofia', level: 'intermedio', days: [0, 1, 3, 4], minutes: 60,
      equipment: ['barra', 'mancuernas', 'maquinas', 'poleas', 'banco', 'dominadas'],
      injuries: ['lumbar'], injuryNotes: 'Molestia lumbar ocasional al cargar la espalda.', bodyweight: 74,
    };
    const plan = Core.generatePlanLocal(profile);
    plan.source = 'demo';
    const thisWeek = Core.startOfWeek(now);
    const start = new Date(thisWeek); start.setDate(start.getDate() - 6 * 7); // estamos en la semana 3 del 2.º ciclo
    plan.createdAt = start.toISOString(); plan.cycleStart = start.toISOString();

    const prog = {};
    const sessions = [];
    const checkins = [];
    for (let w = 0; w <= 6; w++) {
      const wk = new Date(start); wk.setDate(wk.getDate() + w * 7);
      const phase = Core.PHASES[w % 4];
      if (w < 6) checkins.push({ date: new Date(wk.getTime() + 3600e3 * 9).toISOString(), sleep: 3 + Math.round(rnd()), energy: w === 3 ? 2 : 3 + Math.round(rnd()), soreness: w === 3 ? 4 : 2 + Math.round(rnd()) });
      plan.days.forEach((d, di) => {
        if (w === 2 && di === 3) return; // una sesión perdida, para que se vea realista
        const date = new Date(wk); date.setDate(date.getDate() + profile.days[di]); date.setHours(18, 30 + Math.floor(rnd() * 20), 0, 0);
        if (date >= Core.startOfDay(now)) return;
        const exercises = d.exercises.map(pe => {
          const ex = Core.EXERCISES[pe.exId];
          if (!prog[pe.exId]) prog[pe.exId] = { kg: ex.bodyweight ? 0 : (BASE_KG[pe.exId] || 20), reps: pe.repsMin };
          const p = prog[pe.exId];
          const nSets = Math.max(1, pe.sets + (pe.main ? phase.setsDelta : Math.min(0, phase.setsDelta)));
          const kg = phase.loadFactor < 1 ? Core.roundTo(p.kg * phase.loadFactor, ex.inc || 1) : p.kg;
          const sets = [];
          for (let i = 0; i < nSets; i++) {
            const fatigue = i >= 2 && rnd() < 0.5 ? 1 : 0;
            const reps = Math.max(1, (phase.loadFactor < 1 ? pe.repsMin : p.reps) - fatigue + (rnd() < 0.15 ? 1 : 0));
            sets.push({ kg, reps: ex.unit === 's' ? 30 + w * 3 : reps, done: true });
          }
          if (phase.loadFactor === 1) { // doble progresión
            if (sets.filter(s => s.reps >= pe.repsMax).length >= sets.length - 1) { p.kg += ex.inc || 0; p.reps = pe.repsMin; }
            else p.reps = Math.min(pe.repsMax, p.reps + (rnd() < 0.8 ? 1 : 0));
            if (ex.bodyweight && p.reps >= pe.repsMax) p.reps = pe.repsMax;
          }
          return { exId: pe.exId, sets, note: rnd() < 0.08 ? NOTES[Math.floor(rnd() * 4)] : '' };
        });
        const dur = 48 + Math.floor(rnd() * 20);
        sessions.push({
          id: Core.uid(), date: date.toISOString(), endedAt: new Date(date.getTime() + dur * 60000).toISOString(), durationMin: dur,
          dayId: d.id, planId: plan.id, title: d.name, exercises, note: rnd() < 0.25 ? NOTES[Math.floor(rnd() * NOTES.length)] : '', feeling: 3 + Math.round(rnd() * 2),
        });
      });
    }
    return {
      version: 1, onboarded: true, demo: true, profile, plan, sessions, checkins,
      settings: { service: 'demo', endpoint: '' }, active: null,
    };
  }

  const api = { PlanService, demoState };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else Object.assign(root, api);
})(typeof window !== 'undefined' ? window : globalThis);
