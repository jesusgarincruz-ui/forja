/* Forja — motor de estadísticas del AI Coach.
 * Cálculos deterministas sobre los entrenamientos registrados. El modelo de IA nunca calcula
 * estadísticas: recibe el resultado de este archivo (coachContext) y solo lo interpreta.
 * Funciona en el navegador (window.Analysis), en Node (module.exports) y en el servidor (Deno).
 */
(function (root) {
  'use strict';
  const C = (typeof module !== 'undefined' && module.exports) ? require('./core.js') : root.Core;
  const DAY = 86400000;

  // ---------- Grupos musculares ----------
  const MUSCLES = {
    pecho: 'Pecho', espalda: 'Espalda', hombros: 'Hombros', biceps: 'Bíceps', triceps: 'Tríceps',
    cuadriceps: 'Cuádriceps', gluteos: 'Glúteos e isquios', gemelos: 'Gemelos', core: 'Core',
  };
  // 1 = músculo principal (serie completa), 0.5 = secundario (media serie).
  const PATTERN_MUSCLES = {
    squat: { cuadriceps: 1, gluteos: 0.5 }, hinge: { gluteos: 1 }, lunge: { cuadriceps: 1, gluteos: 0.5 },
    hpush: { pecho: 1, triceps: 0.5, hombros: 0.5 }, vpush: { hombros: 1, triceps: 0.5 },
    hpull: { espalda: 1, biceps: 0.5 }, vpull: { espalda: 1, biceps: 0.5 },
    biceps: { biceps: 1 }, triceps: { triceps: 1 }, core: { core: 1 }, calves: { gemelos: 1 },
  };
  const EXERCISE_MUSCLES = {
    elevaciones_laterales: { hombros: 1 }, extension_cuadriceps: { cuadriceps: 1 }, curl_femoral: { gluteos: 1 },
    pullover_mancuerna: { espalda: 1, pecho: 0.5 }, fondos_banco: { triceps: 1, pecho: 0.5 },
    aperturas_mancuernas: {pecho:  1, hombros:  0.5}, aperturas_inclinadas: {pecho:  1, hombros:  0.5}, cruce_poleas: {pecho:  1}, cruce_poleas_bajo: {pecho:  1, hombros:  0.5}, contractor_pecho: {pecho:  1}, flexiones_cerradas: {triceps:  1, pecho:  0.5}, fondos_paralelas: {triceps:  1, pecho:  0.5, hombros:  0.5}, peso_muerto: {gluteos:  1, espalda:  0.5, cuadriceps:  0.5}, peso_muerto_sumo: {gluteos:  1, cuadriceps:  0.5, espalda:  0.5}, dominadas_supinas: {espalda:  1, biceps:  0.5}, pullover_polea: {espalda:  1}, encogimientos_barra: {espalda:  1}, encogimientos_mancuernas: {espalda:  1}, hiperextensiones: {gluteos:  1, espalda:  0.5}, elevaciones_frontales: {hombros:  1}, elevacion_lateral_polea: {hombros:  1}, pajaros: {hombros:  1}, face_pull: {hombros:  1, espalda:  0.5}, contractor_inverso: {hombros:  1}, remo_menton: {hombros:  1, espalda:  0.5}, press_cerrado: {triceps:  1, pecho:  0.5}, fondos_maquina: {triceps:  1, pecho:  0.5}, sentadilla_sumo: {cuadriceps:  1, gluteos:  1}, curl_femoral_sentado: {gluteos:  1}, curl_femoral_pie: {gluteos:  1}, patada_gluteo_polea: {gluteos:  1}, abductores: {gluteos:  1}, aductores: {},
  };
  // Series semanales por grupo muscular: rangos generales orientativos según el objetivo, no una prescripción individual.
  const WEEKLY_SETS_GUIDE = {
    hipertrofia: [10, 20], fuerza: [6, 15], grasa: [8, 16], mantenimiento: [4, 10], salud: [6, 12], resistencia: [6, 15],
  };

  /** Músculos que trabaja un ejercicio. Los ejercicios propios usan el grupo que eligió el usuario (o ninguno). */
  function musclesOf(exId) {
    const ex = C.EXERCISES[exId];
    if (!ex) return {};
    if (EXERCISE_MUSCLES[exId]) return EXERCISE_MUSCLES[exId];
    if (ex.muscle && MUSCLES[ex.muscle]) return { [ex.muscle]: 1 };
    return PATTERN_MUSCLES[ex.pattern] || {};
  }

  // ---------- Utilidades ----------
  const addDays = (d, n) => new Date(new Date(d).getTime() + n * DAY);
  const r1 = x => Math.round(x * 10) / 10;
  const pct = (a, b) => (b > 0 ? Math.round(((a - b) / b) * 1000) / 10 : null);
  const doneSets = ex => (ex.sets || []).filter(s => s.done && s.reps > 0);
  const isTime = exId => C.EXERCISES[exId] && C.EXERCISES[exId].unit === 's';

  /** Totales de una lista de sesiones. Los ejercicios por tiempo no suman repeticiones ni volumen. */
  function aggregate(list) {
    let sets = 0, reps = 0, volume = 0, minutes = 0;
    list.forEach(s => {
      minutes += s.durationMin || 0;
      s.exercises.forEach(e => doneSets(e).forEach(st => {
        sets++;
        if (isTime(e.exId)) return;
        reps += st.reps; volume += (st.kg || 0) * st.reps;
      }));
    });
    return { sessions: list.length, sets, reps, volumeKg: Math.round(volume), minutes };
  }
  function delta(cur, prev) {
    return { sessions: cur.sessions - prev.sessions, sets: cur.sets - prev.sets, volumeKg: cur.volumeKg - prev.volumeKg, volumePct: pct(cur.volumeKg, prev.volumeKg) };
  }

  /** Tipo de registro de un ejercicio: con carga, peso corporal (sin kg) o por tiempo (segundos). */
  function kindOf(exId, hist) {
    if (isTime(exId)) return 'tiempo';
    const anyKg = hist.some(h => h.maxKg > 0);
    return anyKg ? 'carga' : 'peso corporal';
  }

  // ---------- Análisis de un ejercicio ----------
  function exerciseAnalysis(all, exId, now) {
    const hist = C.exerciseHistory(all, exId);
    if (!hist.length) return null;
    const kind = kindOf(exId, hist);
    const ex = C.EXERCISES[exId] || {};
    const last = hist[hist.length - 1], first = hist[0];
    const t28 = addDays(now, -28), t56 = addDays(now, -56);
    const recent = hist.filter(h => new Date(h.date) >= t28);
    const prev = hist.filter(h => new Date(h.date) >= t56 && new Date(h.date) < t28);
    const metric = h => (kind === 'carga' ? h.e1rm : h.maxReps); // reps o segundos si no hay carga
    const best = arr => (arr.length ? Math.max.apply(null, arr.map(metric)) : null);
    const avgReps = h => r1(h.sets.reduce((a, s) => a + s.reps, 0) / h.sets.length);
    const out = {
      exId, name: C.exName(exId), kind, custom: !!ex.custom, sessions: hist.length,
      firstDate: C.dayKey(first.date), lastDate: C.dayKey(last.date),
      daysSinceLast: Math.floor((C.startOfDay(now) - C.startOfDay(last.date)) / DAY),
      last: { maxKg: kind === 'carga' ? last.maxKg : null, maxReps: last.maxReps, avgReps: avgReps(last), sets: last.sets.length },
      first: { maxKg: kind === 'carga' ? first.maxKg : null, maxReps: first.maxReps, avgReps: avgReps(first) },
      // Mejor marca del periodo: 1RM estimado (Epley, hasta 12 reps) si hay carga; repeticiones o segundos si no.
      metric: kind === 'carga' ? 'e1rm_kg' : (kind === 'tiempo' ? 'segundos' : 'repeticiones'),
      bestLast28: best(recent) != null ? r1(best(recent)) : null,
      bestPrev28: best(prev) != null ? r1(best(prev)) : null,
      changePct: null, stalled: C.isStalled(all, exId),
      loadChangeKg: kind === 'carga' && hist.length > 1 ? r1(last.maxKg - first.maxKg) : null,
      repsChange: hist.length > 1 ? r1(avgReps(last) - avgReps(first)) : null,
      series: hist.slice(-12).map(h => ({ date: C.dayKey(h.date), value: r1(metric(h)), maxKg: h.maxKg || 0, maxReps: h.maxReps })),
    };
    if (out.bestLast28 != null && out.bestPrev28 != null) out.changePct = pct(out.bestLast28, out.bestPrev28);
    const pr = C.personalRecords(all, exId);
    out.records = {
      maxKg: kind === 'carga' && pr.maxKg ? { value: pr.maxKg.value, reps: pr.maxKg.reps, date: C.dayKey(pr.maxKg.date) } : null,
      maxReps: pr.maxReps ? { value: pr.maxReps.value, kg: pr.maxReps.kg, date: C.dayKey(pr.maxReps.date) } : null,
      e1rm: kind === 'carga' && pr.e1rm ? { value: r1(pr.e1rm.value), date: C.dayKey(pr.e1rm.date) } : null,
    };
    return out;
  }

  // ---------- Análisis completo ----------
  /**
   * Estadísticas de entrenamiento del usuario.
   * @param state { sessions, plan?, profile?, checkins? }
   * @param opts  { now? }
   */
  function analyze(state, opts) {
    const now = new Date((opts && opts.now) || Date.now());
    const all = C.sortSessions((state.sessions || []).filter(s => new Date(s.date) <= now));
    const profile = state.profile || {};
    const goal = WEEKLY_SETS_GUIDE[profile.goal] ? profile.goal : 'hipertrofia';
    const thisWeek = C.startOfWeek(now);
    const inRange = (from, to) => all.filter(s => { const d = new Date(s.date); return d >= from && d < to; });
    const planned = state.plan && state.plan.days ? state.plan.days.length : ((profile.days || []).length || null);

    // Semanas (8, la última es la actual y está en curso) y meses (6, el último en curso)
    const weekly = [];
    for (let i = 7; i >= 0; i--) {
      const from = addDays(thisWeek, -7 * i);
      weekly.push(Object.assign({ weekStart: C.dayKey(from), current: i === 0 }, aggregate(inRange(from, addDays(from, 7)))));
    }
    const monthly = [];
    for (let i = 5; i >= 0; i--) {
      const from = new Date(now.getFullYear(), now.getMonth() - i, 1), to = new Date(now.getFullYear(), now.getMonth() - i + 1, 1);
      monthly.push(Object.assign({ month: from.getFullYear() + '-' + String(from.getMonth() + 1).padStart(2, '0'), current: i === 0 }, aggregate(inRange(from, to))));
    }
    const complete = weekly.filter(w => !w.current);
    const last4 = complete.slice(-4);

    // Calidad de los datos: qué conclusiones se pueden sacar
    const firstDate = all.length ? new Date(all[0].date) : null;
    const weeksWithData = new Set(all.map(s => C.startOfWeek(s.date).getTime())).size;
    const quality = {
      sessions: all.length, weeksWithData, firstDate: firstDate ? C.dayKey(firstDate) : null,
      lastDate: all.length ? C.dayKey(all[all.length - 1].date) : null,
      enoughForTrends: all.length >= 6 && weeksWithData >= 3,
      enoughForMuscles: all.length >= 3,
      notes: [],
    };
    if (!all.length) quality.notes.push('No hay entrenamientos registrados.');
    else if (!quality.enoughForTrends) quality.notes.push('Hay ' + all.length + (all.length === 1 ? ' entrenamiento' : ' entrenamientos') + ' en ' + weeksWithData + (weeksWithData === 1 ? ' semana' : ' semanas') + ': todavía no hay datos suficientes para hablar de tendencias (hacen falta al menos 6 sesiones en 3 semanas).');

    // Frecuencia y regularidad
    const lastSession = all.length ? all[all.length - 1] : null;
    let longestGap = 0;
    for (let i = 1; i < all.length; i++) {
      if (new Date(all[i].date) < addDays(now, -90)) continue;
      longestGap = Math.max(longestGap, Math.round((C.startOfDay(all[i].date) - C.startOfDay(all[i - 1].date)) / DAY));
    }
    // Semanas completas desde la primera sesión (máx. 4): evita penalizar a quien acaba de empezar.
    const completeSinceFirst = firstDate ? Math.round((thisWeek - C.startOfWeek(firstDate)) / (7 * DAY)) : 0;
    const weeksCounted = Math.min(4, completeSinceFirst);
    const frequency = {
      plannedPerWeek: planned,
      avgPerWeekLast4: weeksCounted ? r1(last4.slice(-weeksCounted).reduce((a, w) => a + w.sessions, 0) / weeksCounted) : null,
      sessionsLast7d: inRange(addDays(now, -7), addDays(now, 1)).length,
      sessionsLast30d: inRange(addDays(now, -30), addDays(now, 1)).length,
      daysSinceLast: lastSession ? Math.floor((C.startOfDay(now) - C.startOfDay(lastSession.date)) / DAY) : null,
      longestGapDays90d: longestGap || null,
    };
    let adherence = null;
    if (planned && weeksCounted) {
      const ws = last4.slice(-weeksCounted);
      adherence = Math.round((ws.reduce((a, w) => a + Math.min(w.sessions, planned), 0) / (planned * ws.length)) * 100);
    }
    let streak = 0;
    if (planned) for (let i = complete.length - 1; i >= 0 && complete[i].sessions >= planned; i--) streak++;
    const consistency = {
      adherencePct: adherence, // % de sesiones previstas hechas en las últimas semanas completas (máx. 4)
      activeWeeksOf8: complete.filter(w => w.sessions > 0).length + (weekly[7].sessions > 0 ? 1 : 0),
      streakWeeks: streak, thisWeekDone: weekly[7].sessions,
    };

    // Series por grupo muscular (media semanal de las últimas semanas completas, máx. 4)
    const mFrom = addDays(thisWeek, -7 * Math.max(1, weeksCounted || 1));
    const mList = weeksCounted ? inRange(mFrom, thisWeek) : inRange(thisWeek, addDays(thisWeek, 7));
    const mWeeks = weeksCounted || 1;
    const muscleSets = {}; Object.keys(MUSCLES).forEach(m => { muscleSets[m] = 0; });
    let unclassified = 0;
    const mSessions = {}; Object.keys(MUSCLES).forEach(m => { mSessions[m] = new Set(); });
    mList.forEach(s => s.exercises.forEach(e => {
      const n = doneSets(e).length; if (!n) return;
      const mm = musclesOf(e.exId);
      if (!Object.keys(mm).length) { unclassified += n; return; }
      Object.keys(mm).forEach(m => { muscleSets[m] += n * mm[m]; if (mm[m] >= 1) mSessions[m].add(s.id); });
    }));
    const guide = WEEKLY_SETS_GUIDE[goal];
    const priority = profile.priorityMuscles || [];
    const muscles = Object.keys(MUSCLES).map(m => {
      const perWeek = r1(muscleSets[m] / mWeeks);
      return {
        id: m, name: MUSCLES[m], setsPerWeek: perWeek, sessionsPerWeek: r1(mSessions[m].size / mWeeks),
        status: perWeek < guide[0] ? 'bajo' : perWeek > guide[1] ? 'alto' : 'en rango', priority: priority.includes(m),
      };
    });
    const muscleInfo = {
      basis: weeksCounted ? 'media de las últimas ' + mWeeks + (mWeeks === 1 ? ' semana completa' : ' semanas completas') : 'semana en curso',
      guide: { goal, min: guide[0], max: guide[1] }, unclassifiedSets: r1(unclassified / mWeeks),
      list: muscles,
      leastWorked: muscles.filter(m => m.setsPerWeek < guide[0]).sort((a, b) => a.setsPerWeek - b.setsPerWeek).map(m => m.id),
    };

    // Ejercicios: los trabajados en los últimos 90 días
    const ids = [];
    all.filter(s => new Date(s.date) >= addDays(now, -90)).forEach(s => s.exercises.forEach(e => { if (!ids.includes(e.exId) && doneSets(e).length) ids.push(e.exId); }));
    const exercises = ids.map(id => exerciseAnalysis(all, id, now)).filter(Boolean).sort((a, b) => b.sessions - a.sessions);

    // Récords recientes
    const prs = C.prTimeline(all).filter(p => new Date(p.date) >= addDays(now, -30)).slice(0, 12)
      .map(p => ({ date: C.dayKey(p.date), exId: p.exId, name: p.name, type: p.type, label: p.label, text: p.text }));

    // Recuperación (registro semanal 1–5)
    const ck = (state.checkins || []).slice(-1)[0] || null;
    const recovery = ck ? { date: C.dayKey(ck.date), sleep: ck.sleep, energy: ck.energy, soreness: ck.soreness, score: C.recoveryScore(ck) } : null;

    const lastWeek = complete[complete.length - 1], prevWeek = complete[complete.length - 2];
    const last30 = aggregate(inRange(addDays(now, -30), addDays(now, 1))), prev30 = aggregate(inRange(addDays(now, -60), addDays(now, -30)));
    return {
      version: 1, generatedAt: now.toISOString(), quality,
      totals: aggregate(all), weekly, monthly,
      comparisons: {
        lastWeekVsPrevious: { last: lastWeek, previous: prevWeek, delta: delta(lastWeek, prevWeek) },
        last30VsPrevious30: { last: last30, previous: prev30, delta: delta(last30, prev30) },
      },
      frequency, consistency, muscles: muscleInfo, exercises, prs, recovery,
      stalled: exercises.filter(e => e.stalled).map(e => e.exId),
    };
  }

  // ---------- Contexto mínimo para el modelo ----------
  function ageRange(age) { if (!age) return null; const lo = Math.floor(age / 10) * 10; return lo + '–' + (lo + 9); }

  /**
   * Resumen compacto y sin datos identificativos que se envía al modelo.
   * No incluye nombre, correo, peso, altura ni historial completo. Las limitaciones físicas
   * solo se incluyen si el usuario lo ha permitido expresamente.
   */
  function coachContext(state, a, opts) {
    const p = state.profile || {};
    const maxEx = (opts && opts.maxExercises) || 10;
    const goal = C.GOALS[p.goal];
    const routine = state.plan && state.plan.days ? state.plan.days.map(d => ({
      name: d.name, focus: d.focus || undefined,
      exercises: d.exercises.map(e => C.exName(e.exId) + ' ' + e.sets + '×' + e.repsMin + '–' + e.repsMax),
    })) : null;
    const prefs = p.preferences || [];
    return {
      perfil: {
        objetivo: goal ? goal.label : null, nivel: p.level ? C.LEVELS[p.level].label : null,
        diasPorSemana: (p.days || []).length || null, minutosPorSesion: p.minutes || null,
        edad: p.age ? ageRange(p.age) : null,
        prioridades: (p.priorityMuscles || []).map(m => MUSCLES[m]).filter(Boolean),
        preferencias: (Array.isArray(prefs) ? prefs : Object.keys(prefs).filter(k => prefs[k])).map(k => PREFERENCES[k] || k),
        limitaciones: p.shareLimitationsWithAI ? (p.injuries || []).map(i => C.INJURIES[i]).concat(p.injuryNotes ? [String(p.injuryNotes).slice(0, 200)] : []) : 'no compartidas',
      },
      rutinaActual: routine,
      datos: a.quality,
      frecuencia: a.frequency, regularidad: a.consistency,
      semanas: a.weekly.map(w => ({ semana: w.weekStart, enCurso: w.current || undefined, sesiones: w.sessions, series: w.sets, volumenKg: w.volumeKg })),
      meses: a.monthly.filter(m => m.sessions).map(m => ({ mes: m.month, enCurso: m.current || undefined, sesiones: m.sessions, series: m.sets, volumenKg: m.volumeKg })),
      comparativas: { ultimaSemanaVsAnterior: a.comparisons.lastWeekVsPrevious.delta, ultimos30DiasVsAnteriores: a.comparisons.last30VsPrevious30.delta },
      musculos: {
        base: a.muscles.basis, rangoOrientativo: a.muscles.guide.min + '–' + a.muscles.guide.max + ' series/semana',
        seriesPorSemana: a.muscles.list.map(m => m.name + ': ' + m.setsPerWeek + ' (' + m.status + (m.priority ? ', prioritario' : '') + ')'),
        sinClasificar: a.muscles.unclassifiedSets || undefined,
      },
      ejercicios: a.exercises.slice(0, maxEx).map(e => ({
        nombre: e.name, tipo: e.kind, sesiones: e.sessions, ultimaVez: e.lastDate,
        ultima: e.kind === 'carga' ? e.last.maxKg + ' kg × ' + e.last.maxReps : e.last.maxReps + (e.kind === 'tiempo' ? ' s' : ' reps'),
        metrica: e.metric, mejor28d: e.bestLast28, mejor28dPrevios: e.bestPrev28, cambioPct: e.changePct,
        estancado: e.stalled || undefined,
      })),
      records30d: a.prs.map(p => p.date + ' ' + p.name + ': ' + p.label + ' ' + p.text),
      recuperacion: a.recovery,
    };
  }

  // ---------- Recomendaciones (reglas deterministas) ----------
  // Cada recomendación sale de datos calculados y lleva su evidencia. Nunca se aplican solas:
  // la app enseña el cambio y pide confirmación. Los aumentos son prudentes (+1 serie como máximo).
  const REC_TYPES = {
    progresion: 'Progresión de cargas', volumen: 'Ajuste de volumen', equilibrio: 'Equilibrio muscular',
    frecuencia: 'Frecuencia', organizacion: 'Organización semanal', recuperacion: 'Recuperación', consistencia: 'Constancia',
  };
  const PRIO = { alta: 0, media: 1, baja: 2 };

  function planExercises(plan) {
    const out = [];
    ((plan && plan.days) || []).forEach(d => d.exercises.forEach((e, i) => out.push({ day: d, ex: e, index: i })));
    return out;
  }
  /** Ejercicio del plan donde añadir o quitar una serie para un grupo muscular (principal en ese músculo). */
  function exerciseFor(plan, muscle, dir) {
    const list = planExercises(plan).filter(x => (musclesOf(x.ex.exId)[muscle] || 0) >= 1 && (dir > 0 ? x.ex.sets < 5 : x.ex.sets > 2));
    list.sort((a, b) => dir > 0 ? a.ex.sets - b.ex.sets : b.ex.sets - a.ex.sets);
    return list[0] || null;
  }
  /** La semana fue de descarga planificada (su bajada de volumen es intencionada). */
  function wasDeload(plan, weekStart) {
    if (!plan || !weekStart) return false;
    const ph = C.PHASES[C.cycleWeek(plan, new Date(weekStart + 'T12:00:00')).index];
    return !!(ph && ph.loadFactor < 1);
  }
  const kgTxt = v => (v == null ? '—' : String(Math.round(v * 10) / 10).replace('.', ','));

  function recommendations(state, a, opts) {
    const now = (opts && opts.now) ? new Date(opts.now) : new Date();
    const plan = state.plan, profile = state.profile || {};
    const out = [];
    const add = r => out.push(Object.assign({ generatedAt: now.toISOString(), source: 'reglas' }, r, { typeLabel: REC_TYPES[r.type] }));
    if (!a.quality.sessions) return out;

    // 1. Progresión de cargas: ejercicios estancados del plan
    a.exercises.filter(e => e.stalled).forEach(e => {
      const inPlan = planExercises(plan).find(x => x.ex.exId === e.exId);
      if (!inPlan) return;
      const used = new Set(planExercises(plan).map(x => x.ex.exId));
      const alt = C.EXERCISES[e.exId] && !C.EXERCISES[e.exId].custom ? C.alternatives(e.exId, Object.assign({ equipment: Object.keys(C.EQUIPMENT), injuries: [] }, profile)).find(id => !used.has(id)) : null;
      add({
        key: 'progresion:' + e.exId, type: 'progresion', priority: inPlan.ex.main ? 'alta' : 'media',
        title: 'Desbloquea ' + e.name.toLowerCase(),
        explanation: 'Tu mejor marca en este ejercicio no mejora en las últimas 4 sesiones. Cambiar a una variante del mismo movimiento durante un bloque suele reactivar el progreso sin perder lo ganado.' + (alt ? '' : ' Otra opción es una semana más ligera (−10 %) y volver a subir poco a poco.'),
        evidence: [
          { label: 'Sesiones registradas', value: String(e.sessions) },
          { label: e.kind === 'carga' ? '1RM estimado (últimos 28 días)' : 'Mejor marca (últimos 28 días)', value: kgTxt(e.bestLast28) + (e.kind === 'carga' ? ' kg' : '') },
          { label: 'Mejor marca anterior', value: kgTxt(e.bestPrev28) + (e.kind === 'carga' ? ' kg' : '') },
        ],
        action: alt ? { kind: 'swap', dayId: inPlan.day.id, exId: e.exId, newExId: alt, label: 'Cambiar por ' + C.exName(alt).toLowerCase() } : { kind: 'none', label: 'Haz una semana de descarga' },
      });
    });

    // 2. Volumen por grupo muscular (solo con datos suficientes)
    if (a.quality.enoughForMuscles && plan) {
      const g = a.muscles.guide;
      const low = a.muscles.list.filter(m => m.status === 'bajo' && m.id !== 'core' && m.id !== 'gemelos')
        .sort((x, y) => (y.priority - x.priority) || (x.setsPerWeek - y.setsPerWeek));
      low.slice(0, 2).forEach(m => {
        const target = exerciseFor(plan, m.id, +1);
        if (!target) return;
        add({
          key: 'volumen:' + m.id, type: 'volumen', priority: m.priority ? 'alta' : 'media',
          title: 'Más trabajo para ' + m.name.toLowerCase(),
          explanation: 'Estás haciendo ' + kgTxt(m.setsPerWeek) + ' series semanales de ' + m.name.toLowerCase() + ', por debajo del rango orientativo para tu objetivo (' + g.min + '–' + g.max + '). Añadir una serie es un aumento prudente: valora cómo te sienta antes de sumar más.' + (m.priority ? ' Lo marcaste como grupo prioritario.' : ''),
          evidence: [{ label: 'Series/semana de ' + m.name.toLowerCase(), value: kgTxt(m.setsPerWeek) }, { label: 'Rango orientativo', value: g.min + '–' + g.max }, { label: 'Base del cálculo', value: a.muscles.basis }],
          action: { kind: 'sets', dayId: target.day.id, exId: target.ex.exId, delta: +1, label: '+1 serie de ' + C.exName(target.ex.exId).toLowerCase() + ' (' + target.day.name + ')' },
        });
      });
      a.muscles.list.filter(m => m.status === 'alto').slice(0, 1).forEach(m => {
        const target = exerciseFor(plan, m.id, -1);
        if (!target) return;
        add({
          key: 'volumen-alto:' + m.id, type: 'volumen', priority: 'baja',
          title: 'Quizá sobra volumen en ' + m.name.toLowerCase(),
          explanation: 'Haces ' + kgTxt(m.setsPerWeek) + ' series semanales, por encima del rango orientativo (' + g.min + '–' + g.max + '). Más series no siempre dan más resultado y sí más fatiga.',
          evidence: [{ label: 'Series/semana', value: kgTxt(m.setsPerWeek) }, { label: 'Rango orientativo', value: g.min + '–' + g.max }],
          action: { kind: 'sets', dayId: target.day.id, exId: target.ex.exId, delta: -1, label: '−1 serie de ' + C.exName(target.ex.exId).toLowerCase() + ' (' + target.day.name + ')' },
        });
      });

      // 3. Equilibrio entre empuje y tirón
      const ms = id => (a.muscles.list.find(m => m.id === id) || {}).setsPerWeek || 0;
      const push = ms('pecho') + ms('hombros'), pull = ms('espalda');
      if (push + pull >= 6 && (push > pull * 1.6 || pull > push * 1.6)) {
        const weak = push > pull ? 'espalda' : 'pecho';
        const target = exerciseFor(plan, weak, +1);
        if (target && !out.some(r => r.key === 'volumen:' + weak)) add({
          key: 'equilibrio:empuje-tiron', type: 'equilibrio', priority: 'media',
          title: push > pull ? 'Equilibra empuje y tirón' : 'Equilibra tirón y empuje',
          explanation: 'Haces bastante más trabajo de ' + (push > pull ? 'empuje (pecho y hombros) que de tirón (espalda)' : 'tirón (espalda) que de empuje (pecho y hombros)') + '. Un reparto más parejo ayuda a la postura y a la salud del hombro.',
          evidence: [{ label: 'Empuje (series/semana)', value: kgTxt(push) }, { label: 'Tirón (series/semana)', value: kgTxt(pull) }],
          action: { kind: 'sets', dayId: target.day.id, exId: target.ex.exId, delta: +1, label: '+1 serie de ' + C.exName(target.ex.exId).toLowerCase() + ' (' + target.day.name + ')' },
        });
      }
    }

    // 4. Frecuencia frente a lo previsto
    const f = a.frequency;
    if (f.plannedPerWeek && f.avgPerWeekLast4 != null && f.avgPerWeekLast4 < f.plannedPerWeek - 0.75) {
      add({
        key: 'frecuencia:plan', type: 'frecuencia', priority: 'media',
        title: 'Ajusta los días a tu semana real',
        explanation: 'Tu plan prevé ' + f.plannedPerWeek + ' sesiones por semana y estás haciendo ' + kgTxt(f.avgPerWeekLast4) + ' de media. Un plan con menos días que sí puedas cumplir reparte mejor el trabajo que uno que se queda a medias.',
        evidence: [{ label: 'Sesiones previstas/semana', value: String(f.plannedPerWeek) }, { label: 'Media real (últimas semanas)', value: kgTxt(f.avgPerWeekLast4) }],
        action: { kind: 'adjust_plan', label: 'Revisar días del plan' },
      });
    }

    // 5. Organización: el grupo prioritario se trabaja al final de la sesión
    if (plan && (profile.priorityMuscles || []).length) {
      for (const m of profile.priorityMuscles) {
        const late = planExercises(plan).find(x => (musclesOf(x.ex.exId)[m] || 0) >= 1 && x.index >= 2);
        const early = planExercises(plan).some(x => (musclesOf(x.ex.exId)[m] || 0) >= 1 && x.index < 2);
        if (late && !early) {
          add({
            key: 'organizacion:' + m, type: 'organizacion', priority: 'baja',
            title: 'Empieza por ' + MUSCLES[m].toLowerCase(),
            explanation: MUSCLES[m] + ' es tu prioridad, pero lo entrenas al final de la sesión, cuando ya estás más cansado. Ponerlo primero permite trabajarlo con más calidad.',
            evidence: [{ label: 'Posición actual', value: (late.index + 1) + 'º ejercicio de «' + late.day.name + '»' }],
            action: { kind: 'move_first', dayId: late.day.id, exId: late.ex.exId, label: 'Mover ' + C.exName(late.ex.exId).toLowerCase() + ' al principio' },
          });
          break;
        }
      }
    }

    // 6. Recuperación
    const lw = a.comparisons.lastWeekVsPrevious;
    if (a.recovery && a.recovery.score != null && a.recovery.score < 0.45) {
      add({
        key: 'recuperacion:registro', type: 'recuperacion', priority: 'alta',
        title: 'Prioriza recuperarte esta semana',
        explanation: 'Tu último registro indica poco descanso o mucha fatiga. Mantén los pesos, deja 1–2 repeticiones más en reserva y cuida el sueño. Si notas dolor que no desaparece, consulta a un profesional.',
        evidence: [{ label: 'Sueño (1–5)', value: String(a.recovery.sleep) }, { label: 'Energía (1–5)', value: String(a.recovery.energy) }, { label: 'Agujetas (1–5)', value: String(a.recovery.soreness) }],
        action: { kind: 'none', label: 'Sin cambios en el plan' },
      });
    } else if (lw.previous && lw.previous.volumeKg > 0 && lw.delta.volumePct != null && lw.delta.volumePct > 30 && !wasDeload(plan, lw.previous.weekStart)) {
      add({
        key: 'recuperacion:salto-volumen', type: 'recuperacion', priority: 'media',
        title: 'Cuidado con el salto de volumen',
        explanation: 'La semana pasada moviste un ' + Math.round(lw.delta.volumePct) + ' % más de volumen que la anterior. Subidas tan grandes acumulan fatiga: esta semana mejor consolidar que seguir subiendo.',
        evidence: [{ label: 'Volumen semana pasada', value: lw.last.volumeKg + ' kg' }, { label: 'Semana anterior', value: lw.previous.volumeKg + ' kg' }],
        action: { kind: 'none', label: 'Sin cambios en el plan' },
      });
    }

    // 7. Constancia
    const c = a.consistency;
    if (f.daysSinceLast != null && f.daysSinceLast >= 8) {
      add({
        key: 'consistencia:pausa', type: 'consistencia', priority: 'alta',
        title: 'Vuelve con una sesión sencilla',
        explanation: 'Llevas ' + f.daysSinceLast + ' días sin entrenar. Para retomar, haz la próxima sesión con un 10 % menos de peso: lo importante ahora es recuperar el hábito.',
        evidence: [{ label: 'Días desde el último entrenamiento', value: String(f.daysSinceLast) }],
        action: { kind: 'none', label: 'Sin cambios en el plan' },
      });
    } else if (c.adherencePct != null && c.adherencePct < 70) {
      add({
        key: 'consistencia:adherencia', type: 'consistencia', priority: 'media',
        title: 'Haz el plan más fácil de cumplir',
        explanation: 'Has completado el ' + c.adherencePct + ' % de las sesiones previstas. Fijar días y hora concretos, o acortar las sesiones, suele ayudar más que entrenar más fuerte.',
        evidence: [{ label: 'Sesiones cumplidas', value: c.adherencePct + ' %' }],
        action: { kind: 'adjust_plan', label: 'Revisar días y duración' },
      });
    }

    return out.sort((x, y) => PRIO[x.priority] - PRIO[y.priority]);
  }

  /**
   * Aplica la acción de una recomendación a una copia del plan. No modifica el original.
   * Devuelve { plan, changes: [texto] } o lanza un error si el plan ya no encaja.
   */
  function applyRecommendation(plan, action) {
    const p = JSON.parse(JSON.stringify(plan));
    const day = p.days.find(d => d.id === action.dayId);
    if (!day) throw new Error('Ese día ya no está en tu plan.');
    const i = day.exercises.findIndex(e => e.exId === action.exId);
    if (i < 0) throw new Error('Ese ejercicio ya no está en «' + day.name + '».');
    const e = day.exercises[i];
    const changes = [];
    if (action.kind === 'sets') {
      const to = Math.max(1, Math.min(10, e.sets + action.delta));
      if (to === e.sets) throw new Error('Las series ya están en el límite.');
      changes.push(day.name + ': ' + C.exName(e.exId) + ' pasa de ' + e.sets + ' a ' + to + ' series.');
      e.sets = to;
    } else if (action.kind === 'swap') {
      if (!C.EXERCISES[action.newExId]) throw new Error('Ejercicio desconocido.');
      changes.push(day.name + ': ' + C.exName(e.exId) + ' → ' + C.exName(action.newExId) + ' (mismas series y repeticiones).');
      e.exId = action.newExId;
    } else if (action.kind === 'move_first') {
      if (i === 0) throw new Error('Ya es el primer ejercicio.');
      day.exercises.splice(i, 1); day.exercises.unshift(e);
      changes.push(day.name + ': ' + C.exName(e.exId) + ' pasa a ser el primer ejercicio.');
    } else throw new Error('Esta recomendación no cambia el plan.');
    day.edited = true;
    return { plan: p, changes };
  }

  const PREFERENCES = {
    maquinas: 'Máquinas', libre: 'Peso libre', cortas: 'Sesiones cortas',
    compuestos: 'Ejercicios compuestos', casa: 'Entreno en casa', cardio: 'Incluir cardio',
  };

  /** Huella de los datos: cambia solo si cambian los entrenamientos, el perfil o el plan (sirve para la caché). */
  function fingerprint(state) {
    const s = (state.sessions || []).map(x => x.id + ':' + x.exercises.reduce((t, e) => t + doneSets(e).length, 0)).sort().join(',');
    const p = state.profile ? [state.profile.goal, state.profile.level, (state.profile.days || []).join(''), (state.profile.priorityMuscles || []).join('')].join('|') : '';
    return C.hash(s + '#' + p + '#' + (state.plan ? state.plan.id + (state.plan.days || []).map(d => d.edited ? 'e' : '').join('') : '')).toString(36);
  }

  const api = { MUSCLES, PATTERN_MUSCLES, WEEKLY_SETS_GUIDE, PREFERENCES, REC_TYPES, recommendations, applyRecommendation, musclesOf, aggregate, analyze, exerciseAnalysis, coachContext, fingerprint };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Analysis = api;
})(typeof window !== 'undefined' ? window : globalThis);
