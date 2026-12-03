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

  const api = { MUSCLES, PATTERN_MUSCLES, WEEKLY_SETS_GUIDE, PREFERENCES, musclesOf, aggregate, analyze, exerciseAnalysis, coachContext, fingerprint };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Analysis = api;
})(typeof window !== 'undefined' ? window : globalThis);
