/* Forja — lógica de negocio sin interfaz.
 * Funciona en el navegador (window.Core) y en Node (module.exports) para poder probarla.
 * Nada de este archivo usa IA: el generador local es un sistema de reglas.
 */
(function (root) {
  'use strict';

  // ---------- Catálogos ----------
  const GOALS = {
    fuerza: { label: 'Ganar fuerza', reps: [4, 6], sets: 4, rest: 180, restAcc: 120, rir: 2 },
    hipertrofia: { label: 'Ganar músculo', reps: [8, 12], sets: 3, rest: 120, restAcc: 90, rir: 2 },
    grasa: { label: 'Perder grasa', reps: [8, 12], sets: 3, rest: 90, restAcc: 60, rir: 2 },
    mantenimiento: { label: 'Mantenimiento', reps: [6, 12], sets: 2, rest: 120, restAcc: 90, rir: 3 },
    salud: { label: 'Mejorar condición física', reps: [10, 15], sets: 3, rest: 90, restAcc: 60, rir: 3 },
    resistencia: { label: 'Resistencia muscular', reps: [15, 20], sets: 2, rest: 60, restAcc: 45, rir: 3 },
  };
  const LEVELS = {
    principiante: { label: 'Principiante', extraSets: -1, note: 'menos de 1 año entrenando' },
    intermedio: { label: 'Intermedio', extraSets: 0, note: '1–3 años' },
    avanzado: { label: 'Avanzado', extraSets: 1, note: 'más de 3 años' },
  };
  const EQUIPMENT = {
    barra: 'Barra y discos', mancuernas: 'Mancuernas', maquinas: 'Máquinas',
    poleas: 'Poleas', banco: 'Banco', dominadas: 'Barra de dominadas', kettlebell: 'Kettlebell',
  };
  const INJURIES = { hombro: 'Hombro', rodilla: 'Rodilla', lumbar: 'Zona lumbar', muneca: 'Muñeca', codo: 'Codo' };
  const WEEKDAYS = ['L', 'M', 'X', 'J', 'V', 'S', 'D']; // índice 0 = lunes
  const WEEKDAY_NAMES = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];

  // equip: lista de requisitos (todos necesarios). avoid: lesiones que lo desaconsejan.
  const EXERCISES = {
    sentadilla: { name: 'Sentadilla con barra', pattern: 'squat', equip: ['barra'], avoid: ['rodilla', 'lumbar'], main: true, inc: 2.5 },
    prensa: { name: 'Prensa de piernas', pattern: 'squat', equip: ['maquinas'], avoid: [], main: true, inc: 5 },
    goblet: { name: 'Sentadilla goblet', pattern: 'squat', equip: ['mancuernas'], avoid: [], main: true, inc: 2 },
    sentadilla_pc: { name: 'Sentadilla con peso corporal', pattern: 'squat', equip: [], avoid: [], main: true, inc: 0, bodyweight: true },
    peso_muerto_rumano: { name: 'Peso muerto rumano', pattern: 'hinge', equip: ['barra'], avoid: ['lumbar'], main: true, inc: 2.5 },
    hip_thrust: { name: 'Hip thrust', pattern: 'hinge', equip: ['barra', 'banco'], avoid: [], main: true, inc: 5 },
    rumano_mancuernas: { name: 'Peso muerto rumano con mancuernas', pattern: 'hinge', equip: ['mancuernas'], avoid: ['lumbar'], main: true, inc: 2 },
    curl_femoral: { name: 'Curl femoral en máquina', pattern: 'hinge', equip: ['maquinas'], avoid: [], main: false, inc: 2.5 },
    puente_gluteo: { name: 'Puente de glúteo', pattern: 'hinge', equip: [], avoid: [], main: false, inc: 0, bodyweight: true },
    press_banca: { name: 'Press de banca', pattern: 'hpush', equip: ['barra', 'banco'], avoid: ['hombro'], main: true, inc: 2.5 },
    press_mancuernas: { name: 'Press con mancuernas', pattern: 'hpush', equip: ['mancuernas', 'banco'], avoid: [], main: true, inc: 2 },
    press_maquina: { name: 'Press de pecho en máquina', pattern: 'hpush', equip: ['maquinas'], avoid: [], main: true, inc: 2.5 },
    flexiones: { name: 'Flexiones', pattern: 'hpush', equip: [], avoid: ['muneca'], main: true, inc: 0, bodyweight: true },
    press_militar: { name: 'Press militar', pattern: 'vpush', equip: ['barra'], avoid: ['hombro', 'lumbar'], main: true, inc: 2.5 },
    press_hombro_mancuernas: { name: 'Press de hombro con mancuernas', pattern: 'vpush', equip: ['mancuernas'], avoid: ['hombro'], main: true, inc: 2 },
    elevaciones_laterales: { name: 'Elevaciones laterales', pattern: 'vpush', equip: ['mancuernas'], avoid: [], main: false, inc: 1 },
    remo_barra: { name: 'Remo con barra', pattern: 'hpull', equip: ['barra'], avoid: ['lumbar'], main: true, inc: 2.5 },
    remo_polea: { name: 'Remo sentado en polea', pattern: 'hpull', equip: ['poleas'], avoid: [], main: true, inc: 2.5 },
    remo_mancuerna: { name: 'Remo con mancuerna', pattern: 'hpull', equip: ['mancuernas', 'banco'], avoid: [], main: true, inc: 2 },
    remo_invertido: { name: 'Remo invertido', pattern: 'hpull', equip: ['dominadas'], avoid: [], main: true, inc: 0, bodyweight: true },
    dominadas: { name: 'Dominadas', pattern: 'vpull', equip: ['dominadas'], avoid: ['hombro', 'codo'], main: true, inc: 0, bodyweight: true },
    jalon: { name: 'Jalón al pecho', pattern: 'vpull', equip: ['poleas'], avoid: [], main: true, inc: 2.5 },
    pullover_mancuerna: { name: 'Pullover con mancuerna', pattern: 'vpull', equip: ['mancuernas', 'banco'], avoid: ['hombro'], main: false, inc: 2 },
    zancadas: { name: 'Zancadas con mancuernas', pattern: 'lunge', equip: ['mancuernas'], avoid: ['rodilla'], main: false, inc: 2 },
    bulgara: { name: 'Sentadilla búlgara', pattern: 'lunge', equip: ['banco'], avoid: ['rodilla'], main: false, inc: 2 },
    extension_cuadriceps: { name: 'Extensión de cuádriceps', pattern: 'lunge', equip: ['maquinas'], avoid: ['rodilla'], main: false, inc: 2.5 },
    step_up: { name: 'Subida al banco', pattern: 'lunge', equip: ['banco'], avoid: [], main: false, inc: 2 },
    curl_biceps: { name: 'Curl de bíceps con mancuernas', pattern: 'biceps', equip: ['mancuernas'], avoid: ['codo'], main: false, inc: 1 },
    curl_polea: { name: 'Curl de bíceps en polea', pattern: 'biceps', equip: ['poleas'], avoid: [], main: false, inc: 2.5 },
    triceps_polea: { name: 'Extensión de tríceps en polea', pattern: 'triceps', equip: ['poleas'], avoid: [], main: false, inc: 2.5 },
    fondos_banco: { name: 'Fondos en banco', pattern: 'triceps', equip: ['banco'], avoid: ['hombro', 'muneca'], main: false, inc: 0, bodyweight: true },
    triceps_mancuerna: { name: 'Extensión de tríceps con mancuerna', pattern: 'triceps', equip: ['mancuernas'], avoid: ['codo'], main: false, inc: 1 },
    plancha: { name: 'Plancha', pattern: 'core', equip: [], avoid: [], main: false, inc: 0, bodyweight: true, unit: 's' },
    pallof: { name: 'Press Pallof', pattern: 'core', equip: ['poleas'], avoid: [], main: false, inc: 2.5 },
    dead_bug: { name: 'Dead bug', pattern: 'core', equip: [], avoid: [], main: false, inc: 0, bodyweight: true },
    gemelos: { name: 'Elevación de talones', pattern: 'calves', equip: [], avoid: [], main: false, inc: 2 },

    // --- Catálogo ampliado (fotos: free-exercise-db, dominio público). noGen: no los usa el generador de planes, sí el selector y las alternativas.
    press_inclinado_barra: {name: 'Press inclinado con barra', pattern: 'hpush', equip: ['barra', 'banco'], avoid: ['hombro'], main: true, inc: 2.5, noGen: true},
    press_inclinado_mancuernas: {name: 'Press inclinado con mancuernas', pattern: 'hpush', equip: ['mancuernas', 'banco'], avoid: [], main: true, inc: 2, noGen: true},
    press_declinado_barra: {name: 'Press declinado con barra', pattern: 'hpush', equip: ['barra', 'banco'], avoid: ['hombro'], main: true, inc: 2.5, noGen: true},
    press_inclinado_maquina: {name: 'Press inclinado en máquina', pattern: 'hpush', equip: ['maquinas'], avoid: [], main: true, inc: 2.5, noGen: true},
    press_banca_multipower: {name: 'Press de banca en multipower', pattern: 'hpush', equip: ['maquinas'], avoid: [], main: true, inc: 2.5, noGen: true},
    press_pecho_polea: {name: 'Press de pecho en polea', pattern: 'hpush', equip: ['poleas'], avoid: [], main: false, inc: 2.5, noGen: true},
    aperturas_mancuernas: {name: 'Aperturas con mancuernas', pattern: 'hpush', equip: ['mancuernas', 'banco'], avoid: ['hombro'], main: false, inc: 1, noGen: true},
    aperturas_inclinadas: {name: 'Aperturas inclinadas con mancuernas', pattern: 'hpush', equip: ['mancuernas', 'banco'], avoid: ['hombro'], main: false, inc: 1, noGen: true},
    cruce_poleas: {name: 'Cruce de poleas', pattern: 'hpush', equip: ['poleas'], avoid: [], main: false, inc: 2.5, noGen: true},
    cruce_poleas_bajo: {name: 'Cruce de poleas de abajo arriba', pattern: 'hpush', equip: ['poleas'], avoid: [], main: false, inc: 2.5, noGen: true},
    contractor_pecho: {name: 'Contractor de pecho (pec deck)', pattern: 'hpush', equip: ['maquinas'], avoid: [], main: false, inc: 2.5, noGen: true},
    flexiones_pies_elevados: {name: 'Flexiones con pies elevados', pattern: 'hpush', equip: ['banco'], avoid: ['muneca'], main: false, inc: 0, bodyweight: true, noGen: true},
    flexiones_cerradas: {name: 'Flexiones cerradas', pattern: 'hpush', equip: [], avoid: ['muneca'], main: false, inc: 0, bodyweight: true, noGen: true},
    fondos_paralelas: {name: 'Fondos en paralelas', pattern: 'hpush', equip: ['dominadas'], avoid: ['hombro'], main: true, inc: 0, bodyweight: true, noGen: true},
    peso_muerto: {name: 'Peso muerto', pattern: 'hinge', equip: ['barra'], avoid: ['lumbar'], main: true, inc: 2.5, noGen: true},
    peso_muerto_sumo: {name: 'Peso muerto sumo', pattern: 'hinge', equip: ['barra'], avoid: ['lumbar'], main: true, inc: 2.5, noGen: true},
    remo_t: {name: 'Remo en T', pattern: 'hpull', equip: ['barra'], avoid: ['lumbar'], main: true, inc: 2.5, noGen: true},
    remo_mancuernas_inclinado: {name: 'Remo con mancuernas en banco inclinado', pattern: 'hpull', equip: ['mancuernas', 'banco'], avoid: [], main: true, inc: 2, noGen: true},
    remo_maquina: {name: 'Remo en máquina', pattern: 'hpull', equip: ['maquinas'], avoid: [], main: true, inc: 2.5, noGen: true},
    remo_polea_unilateral: {name: 'Remo unilateral en polea', pattern: 'hpull', equip: ['poleas'], avoid: [], main: false, inc: 2.5, noGen: true},
    dominadas_supinas: {name: 'Dominadas supinas', pattern: 'vpull', equip: ['dominadas'], avoid: ['codo'], main: true, inc: 0, bodyweight: true, noGen: true},
    jalon_cerrado: {name: 'Jalón con agarre estrecho', pattern: 'vpull', equip: ['poleas'], avoid: [], main: true, inc: 2.5, noGen: true},
    jalon_triangulo: {name: 'Jalón con triángulo', pattern: 'vpull', equip: ['poleas'], avoid: [], main: true, inc: 2.5, noGen: true},
    jalon_unilateral: {name: 'Jalón a una mano', pattern: 'vpull', equip: ['poleas'], avoid: [], main: false, inc: 2.5, noGen: true},
    pullover_polea: {name: 'Pullover en polea con brazos rectos', pattern: 'vpull', equip: ['poleas'], avoid: [], main: false, inc: 2.5, noGen: true},
    encogimientos_barra: {name: 'Encogimientos con barra', pattern: 'hpull', equip: ['barra'], avoid: [], main: false, inc: 2.5, noGen: true},
    encogimientos_mancuernas: {name: 'Encogimientos con mancuernas', pattern: 'hpull', equip: ['mancuernas'], avoid: [], main: false, inc: 2, noGen: true},
    hiperextensiones: {name: 'Hiperextensiones', pattern: 'hinge', equip: ['maquinas'], avoid: [], main: false, inc: 0, bodyweight: true, noGen: true},
    buenos_dias: {name: 'Buenos días con barra', pattern: 'hinge', equip: ['barra'], avoid: ['lumbar'], main: false, inc: 2.5, noGen: true},
    press_arnold: {name: 'Press Arnold', pattern: 'vpush', equip: ['mancuernas'], avoid: ['hombro'], main: true, inc: 2, noGen: true},
    press_hombro_maquina: {name: 'Press de hombro en máquina', pattern: 'vpush', equip: ['maquinas'], avoid: [], main: true, inc: 2.5, noGen: true},
    press_militar_sentado: {name: 'Press militar sentado', pattern: 'vpush', equip: ['barra', 'banco'], avoid: ['hombro'], main: true, inc: 2.5, noGen: true},
    elevaciones_frontales: {name: 'Elevaciones frontales', pattern: 'vpush', equip: ['mancuernas'], avoid: [], main: false, inc: 1, noGen: true},
    elevacion_lateral_polea: {name: 'Elevación lateral en polea', pattern: 'vpush', equip: ['poleas'], avoid: [], main: false, inc: 2.5, noGen: true},
    pajaros: {name: 'Pájaros (deltoide posterior)', pattern: 'hpull', equip: ['mancuernas'], avoid: [], main: false, inc: 1, noGen: true},
    face_pull: {name: 'Face pull', pattern: 'hpull', equip: ['poleas'], avoid: [], main: false, inc: 2.5, noGen: true},
    contractor_inverso: {name: 'Contractor inverso (deltoide posterior)', pattern: 'hpull', equip: ['maquinas'], avoid: [], main: false, inc: 2.5, noGen: true},
    remo_menton: {name: 'Remo al mentón', pattern: 'vpush', equip: ['barra'], avoid: ['hombro'], main: false, inc: 2.5, noGen: true},
    curl_barra: {name: 'Curl de bíceps con barra', pattern: 'biceps', equip: ['barra'], avoid: ['codo'], main: false, inc: 2.5, noGen: true},
    curl_martillo: {name: 'Curl martillo', pattern: 'biceps', equip: ['mancuernas'], avoid: [], main: false, inc: 1, noGen: true},
    curl_inclinado: {name: 'Curl inclinado con mancuernas', pattern: 'biceps', equip: ['mancuernas', 'banco'], avoid: [], main: false, inc: 1, noGen: true},
    curl_concentrado: {name: 'Curl concentrado', pattern: 'biceps', equip: ['mancuernas', 'banco'], avoid: [], main: false, inc: 1, noGen: true},
    curl_scott: {name: 'Curl en banco Scott', pattern: 'biceps', equip: ['barra', 'banco'], avoid: ['codo'], main: false, inc: 2.5, noGen: true},
    curl_maquina: {name: 'Curl de bíceps en máquina', pattern: 'biceps', equip: ['maquinas'], avoid: [], main: false, inc: 2.5, noGen: true},
    curl_zottman: {name: 'Curl Zottman', pattern: 'biceps', equip: ['mancuernas'], avoid: [], main: false, inc: 1, noGen: true},
    curl_cuerda: {name: 'Curl martillo en polea con cuerda', pattern: 'biceps', equip: ['poleas'], avoid: [], main: false, inc: 2.5, noGen: true},
    press_frances: {name: 'Press francés', pattern: 'triceps', equip: ['barra', 'banco'], avoid: ['codo'], main: false, inc: 2.5, noGen: true},
    triceps_cuerda: {name: 'Extensión de tríceps con cuerda', pattern: 'triceps', equip: ['poleas'], avoid: [], main: false, inc: 2.5, noGen: true},
    triceps_polea_alta: {name: 'Extensión de tríceps sobre la cabeza en polea', pattern: 'triceps', equip: ['poleas'], avoid: [], main: false, inc: 2.5, noGen: true},
    patada_triceps: {name: 'Patada de tríceps', pattern: 'triceps', equip: ['mancuernas'], avoid: [], main: false, inc: 1, noGen: true},
    press_cerrado: {name: 'Press de banca con agarre cerrado', pattern: 'triceps', equip: ['barra', 'banco'], avoid: ['muneca'], main: false, inc: 2.5, noGen: true},
    fondos_maquina: {name: 'Fondos en máquina', pattern: 'triceps', equip: ['maquinas'], avoid: [], main: false, inc: 2.5, noGen: true},
    triceps_maquina: {name: 'Extensión de tríceps en máquina', pattern: 'triceps', equip: ['maquinas'], avoid: [], main: false, inc: 2.5, noGen: true},
    sentadilla_frontal: {name: 'Sentadilla frontal', pattern: 'squat', equip: ['barra'], avoid: ['rodilla', 'muneca'], main: true, inc: 2.5, noGen: true},
    sentadilla_hack: {name: 'Sentadilla hack', pattern: 'squat', equip: ['maquinas'], avoid: ['rodilla'], main: true, inc: 5, noGen: true},
    sentadilla_multipower: {name: 'Sentadilla en multipower', pattern: 'squat', equip: ['maquinas'], avoid: ['rodilla'], main: true, inc: 2.5, noGen: true},
    sentadilla_mancuernas: {name: 'Sentadilla con mancuernas', pattern: 'squat', equip: ['mancuernas'], avoid: [], main: true, inc: 2, noGen: true},
    sentadilla_sumo: {name: 'Sentadilla sumo con mancuerna', pattern: 'squat', equip: ['mancuernas'], avoid: [], main: false, inc: 2, noGen: true},
    zancadas_barra: {name: 'Zancadas con barra', pattern: 'lunge', equip: ['barra'], avoid: ['rodilla'], main: false, inc: 2.5, noGen: true},
    zancadas_atras: {name: 'Zancadas hacia atrás', pattern: 'lunge', equip: ['mancuernas'], avoid: [], main: false, inc: 2, noGen: true},
    zancadas_caminando: {name: 'Zancadas caminando', pattern: 'lunge', equip: ['barra'], avoid: ['rodilla'], main: false, inc: 2.5, noGen: true},
    curl_femoral_sentado: {name: 'Curl femoral sentado', pattern: 'hinge', equip: ['maquinas'], avoid: [], main: false, inc: 2.5, noGen: true},
    curl_femoral_pie: {name: 'Curl femoral de pie', pattern: 'hinge', equip: ['maquinas'], avoid: [], main: false, inc: 2.5, noGen: true},
    peso_muerto_piernas_rigidas: {name: 'Peso muerto con piernas rígidas', pattern: 'hinge', equip: ['barra'], avoid: ['lumbar'], main: true, inc: 2.5, noGen: true},
    puente_gluteo_barra: {name: 'Puente de glúteo con barra', pattern: 'hinge', equip: ['barra'], avoid: [], main: true, inc: 5, noGen: true},
    puente_gluteo_unilateral: {name: 'Puente de glúteo a una pierna', pattern: 'hinge', equip: [], avoid: [], main: false, inc: 0, bodyweight: true, noGen: true},
    patada_gluteo_polea: {name: 'Patada de glúteo en polea', pattern: 'hinge', equip: ['poleas'], avoid: [], main: false, inc: 2.5, noGen: true},
    pull_through: {name: 'Pull through en polea', pattern: 'hinge', equip: ['poleas'], avoid: [], main: false, inc: 2.5, noGen: true},
    abductores: {name: 'Abductores en máquina', pattern: 'hinge', equip: ['maquinas'], avoid: [], main: false, inc: 2.5, noGen: true},
    aductores: {name: 'Aductores en máquina', pattern: 'lunge', equip: ['maquinas'], avoid: [], main: false, inc: 2.5, noGen: true},
    gemelos_prensa: {name: 'Gemelos en prensa', pattern: 'calves', equip: ['maquinas'], avoid: [], main: false, inc: 5, noGen: true},
    gemelos_sentado: {name: 'Gemelos sentado en máquina', pattern: 'calves', equip: ['maquinas'], avoid: [], main: false, inc: 2.5, noGen: true},
    gemelos_maquina: {name: 'Gemelos de pie en máquina', pattern: 'calves', equip: ['maquinas'], avoid: [], main: false, inc: 2.5, noGen: true},
    crunch: {name: 'Crunch abdominal', pattern: 'core', equip: [], avoid: [], main: false, inc: 0, bodyweight: true, noGen: true},
    crunch_polea: {name: 'Crunch en polea', pattern: 'core', equip: ['poleas'], avoid: [], main: false, inc: 2.5, noGen: true},
    crunch_maquina: {name: 'Crunch en máquina', pattern: 'core', equip: ['maquinas'], avoid: [], main: false, inc: 2.5, noGen: true},
    crunch_inverso: {name: 'Crunch inverso', pattern: 'core', equip: [], avoid: [], main: false, inc: 0, bodyweight: true, noGen: true},
    elevacion_piernas_colgado: {name: 'Elevación de piernas colgado', pattern: 'core', equip: ['dominadas'], avoid: [], main: false, inc: 0, bodyweight: true, noGen: true},
    elevacion_piernas_banco: {name: 'Elevación de piernas en banco', pattern: 'core', equip: ['banco'], avoid: [], main: false, inc: 0, bodyweight: true, noGen: true},
    plancha_lateral: {name: 'Plancha lateral', pattern: 'core', equip: [], avoid: [], main: false, inc: 0, bodyweight: true, unit: 's', noGen: true},
    giros_rusos: {name: 'Giros rusos', pattern: 'core', equip: [], avoid: [], main: false, inc: 0, bodyweight: true, noGen: true},
    lenador_polea: {name: 'Leñador en polea', pattern: 'core', equip: ['poleas'], avoid: [], main: false, inc: 2.5, noGen: true},
    rueda_abdominal: {name: 'Rollout con barra', pattern: 'core', equip: ['barra'], avoid: ['lumbar'], main: false, inc: 0, bodyweight: true, noGen: true},
    abdominales_bicicleta: {name: 'Abdominales bicicleta', pattern: 'core', equip: [], avoid: [], main: false, inc: 0, bodyweight: true, noGen: true},
    escaladores: {name: 'Escaladores', pattern: 'core', equip: [], avoid: ['muneca'], main: false, inc: 0, bodyweight: true, noGen: true},
    swing_kettlebell: {name: 'Swing con kettlebell', pattern: 'hinge', equip: ['kettlebell'], avoid: ['lumbar'], main: false, inc: 4, noGen: true},
  };

  const MEDIA_IDS = new Set(Object.keys(EXERCISES));

  const PATTERN_LABEL = {
    squat: 'sentadilla', hinge: 'bisagra de cadera', hpush: 'empuje horizontal', vpush: 'empuje vertical',
    hpull: 'tirón horizontal', vpull: 'tirón vertical', lunge: 'trabajo unilateral de pierna',
    biceps: 'bíceps', triceps: 'tríceps', core: 'core', calves: 'gemelos', custom: 'ejercicios propios',
  };

  // Plantillas de días por división. Orden = prioridad (los primeros se mantienen si la sesión es corta).
  const DAY_TEMPLATES = {
    fullA: { name: 'Cuerpo completo A', focus: 'Pierna (sentadilla), empuje y tirón', patterns: ['squat', 'hpush', 'hpull', 'hinge', 'vpush', 'core', 'biceps'] },
    fullB: { name: 'Cuerpo completo B', focus: 'Cadera, empuje vertical y tirón vertical', patterns: ['hinge', 'vpush', 'vpull', 'lunge', 'hpush', 'core', 'triceps'] },
    fullC: { name: 'Cuerpo completo C', focus: 'Pierna, empuje y tirón con variantes', patterns: ['squat', 'hpush', 'hpull', 'lunge', 'vpull', 'core', 'calves'] },
    upperA: { name: 'Torso A', focus: 'Empuje y tirón horizontal', patterns: ['hpush', 'hpull', 'vpush', 'vpull', 'triceps', 'biceps', 'core'] },
    lowerA: { name: 'Pierna A', focus: 'Sentadilla y cadena posterior', patterns: ['squat', 'hinge', 'lunge', 'calves', 'core'] },
    upperB: { name: 'Torso B', focus: 'Empuje y tirón vertical', patterns: ['vpush', 'vpull', 'hpush', 'hpull', 'biceps', 'triceps', 'core'] },
    lowerB: { name: 'Pierna B', focus: 'Cadera y trabajo unilateral', patterns: ['hinge', 'squat', 'lunge', 'core', 'calves'] },
    push: { name: 'Empuje', focus: 'Pecho, hombro y tríceps', patterns: ['hpush', 'vpush', 'hpush', 'triceps', 'vpush', 'core'] },
    pull: { name: 'Tirón', focus: 'Espalda y bíceps', patterns: ['vpull', 'hpull', 'hpull', 'biceps', 'vpull', 'core'] },
    legs: { name: 'Pierna', focus: 'Cuádriceps, glúteo e isquios', patterns: ['squat', 'hinge', 'lunge', 'calves', 'core'] },
  };
  const SPLITS = {
    2: { name: 'Cuerpo completo (2 días)', days: ['fullA', 'fullB'], why: 'Con 2 días, entrenar todo el cuerpo en cada sesión permite estimular cada músculo dos veces por semana.' },
    3: { name: 'Cuerpo completo (3 días)', days: ['fullA', 'fullB', 'fullC'], why: 'Tres sesiones de cuerpo completo reparten el volumen y dan a cada músculo 3 estímulos semanales con buena recuperación.' },
    4: { name: 'Torso / Pierna', days: ['upperA', 'lowerA', 'upperB', 'lowerB'], why: 'Con 4 días, alternar torso y pierna permite más series por músculo manteniendo dos estímulos semanales.' },
    5: { name: 'Torso / Pierna + Empuje / Tirón / Pierna', days: ['upperA', 'lowerA', 'push', 'pull', 'legs'], why: 'Cinco días combinan una semana torso-pierna con una de empuje-tirón-pierna para sumar volumen sin repetir el mismo estrés.' },
    6: { name: 'Empuje / Tirón / Pierna ×2', days: ['push', 'pull', 'legs', 'push', 'pull', 'legs'], why: 'Con 6 días, la división empuje-tirón-pierna dos veces por semana reparte mucho volumen en sesiones manejables.' },
  };

  // Ciclo de 4 semanas
  const PHASES = [
    { key: 'base', name: 'Base', setsDelta: 0, rirDelta: 1, loadFactor: 1, why: 'Semana de asentamiento: técnica sólida y cargas cómodas (te quedan unas 3 repeticiones en reserva). Sirve para fijar referencias.' },
    { key: 'acumulacion', name: 'Acumulación', setsDelta: 1, rirDelta: 0, loadFactor: 1, why: 'Se añade una serie en los ejercicios principales. Más volumen de trabajo es el principal motor de progreso si te recuperas bien.' },
    { key: 'intensificacion', name: 'Intensificación', setsDelta: 0, rirDelta: -1, loadFactor: 1, why: 'Mismo volumen, pero más cerca del fallo (1 repetición en reserva). Es la semana para intentar récords.' },
    { key: 'descarga', name: 'Descarga', setsDelta: -1, rirDelta: 1, loadFactor: 0.9, why: 'Se reducen series y cargas un 10 %. La fatiga acumulada baja y el cuerpo consolida lo ganado antes del siguiente ciclo.' },
  ];

  // ---------- Utilidades ----------
  const DAY_MS = 86400000;
  function uid() { return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4); }
  function toDate(d) { return d instanceof Date ? d : new Date(d); }
  function startOfDay(d) { const x = new Date(toDate(d)); x.setHours(0, 0, 0, 0); return x; }
  function weekdayIndex(d) { return (toDate(d).getDay() + 6) % 7; } // lunes = 0
  function startOfWeek(d) { const x = startOfDay(d); x.setDate(x.getDate() - weekdayIndex(x)); return x; }
  function sameDay(a, b) { return startOfDay(a).getTime() === startOfDay(b).getTime(); }
  function dayKey(d) { const x = toDate(d); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); }
  function roundTo(x, step) { if (!step) return Math.round(x * 10) / 10; return Math.round(x / step) * step; }
  function hash(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function fmtKg(x) { if (x == null || isNaN(x)) return '—'; const r = Math.round(x * 10) / 10; return (Number.isInteger(r) ? String(r) : r.toFixed(1).replace('.', ',')); }

  // ---------- Métricas ----------
  /** 1RM estimado (Epley). Solo es fiable hasta ~12 repeticiones; más allá se limita. */
  function e1rm(kg, reps) {
    if (!kg || !reps || kg <= 0 || reps <= 0) return 0;
    if (reps === 1) return kg;
    return kg * (1 + Math.min(reps, 12) / 30);
  }
  function doneSets(ex) { return (ex.sets || []).filter(s => s.done && s.reps > 0); }
  function sessionVolume(session) {
    return session.exercises.reduce((t, ex) => t + doneSets(ex).reduce((a, s) => a + (s.kg || 0) * s.reps, 0), 0);
  }
  function sessionSetCount(session) { return session.exercises.reduce((t, ex) => t + doneSets(ex).length, 0); }

  /** Resumen de un ejercicio en una sesión. */
  function exerciseSummary(ex) {
    const sets = doneSets(ex);
    if (!sets.length) return null;
    let maxKg = 0, maxReps = 0, best = 0, bestSet = null, vol = 0;
    sets.forEach(s => {
      const kg = s.kg || 0;
      maxKg = Math.max(maxKg, kg); maxReps = Math.max(maxReps, s.reps); vol += kg * s.reps;
      const e = e1rm(kg, s.reps);
      if (e > best) { best = e; bestSet = s; }
    });
    return { maxKg, maxReps, e1rm: best, bestSet, volume: vol, sets: sets.length };
  }

  /** Historial de un ejercicio, del más antiguo al más reciente. */
  function exerciseHistory(sessions, exId) {
    const out = [];
    sortSessions(sessions).forEach(s => {
      s.exercises.filter(e => e.exId === exId).forEach(e => {
        const sum = exerciseSummary(e);
        if (sum) out.push(Object.assign({ date: s.date, sessionId: s.id, sets: doneSets(e), note: e.note || '' }, sum, { sets: doneSets(e) }));
      });
    });
    return out;
  }

  /** Orden cronológico estable. Convierte cada fecha una sola vez (antes se creaban dos Date por comparación). */
  function sortSessions(sessions) {
    return sessions.map((s, i) => [new Date(s.date).getTime(), i, s]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(x => x[2]);
  }

  /** Récords personales actuales de un ejercicio. */
  function personalRecords(sessions, exId) {
    const hist = exerciseHistory(sessions, exId);
    const rec = { maxKg: null, maxReps: null, e1rm: null, volume: null };
    hist.forEach(h => {
      h.sets.forEach(s => {
        if (!rec.maxKg || (s.kg || 0) > rec.maxKg.value || ((s.kg || 0) === rec.maxKg.value && s.reps > rec.maxKg.reps)) rec.maxKg = { value: s.kg || 0, reps: s.reps, date: h.date };
        if (!rec.maxReps || s.reps > rec.maxReps.value || (s.reps === rec.maxReps.value && (s.kg || 0) > rec.maxReps.kg)) rec.maxReps = { value: s.reps, kg: s.kg || 0, date: h.date };
      });
      if (h.e1rm && (!rec.e1rm || h.e1rm > rec.e1rm.value)) rec.e1rm = { value: h.e1rm, kg: h.bestSet.kg, reps: h.bestSet.reps, date: h.date };
      if (h.volume && (!rec.volume || h.volume > rec.volume.value)) rec.volume = { value: h.volume, date: h.date };
    });
    return rec;
  }

  /** Récords conseguidos en `session` frente a todas las sesiones anteriores. */
  function detectPRs(sessions, session) {
    const before = sessions.filter(s => s.id !== session.id && new Date(s.date) < new Date(session.date));
    const prs = [];
    session.exercises.forEach(ex => {
      const sum = exerciseSummary(ex);
      if (!sum) return;
      const prevHist = exerciseHistory(before, ex.exId);
      if (!prevHist.length) return; // la primera vez no cuenta como récord: es la referencia
      const prev = personalRecords(before, ex.exId);
      const name = exName(ex.exId);
      const bw = EXERCISES[ex.exId] && EXERCISES[ex.exId].bodyweight && !sum.maxKg;
      if (!bw && sum.maxKg > prev.maxKg.value) prs.push({ exId: ex.exId, name, type: 'maxKg', label: 'Peso máximo', value: sum.maxKg, prev: prev.maxKg.value, text: fmtKg(sum.maxKg) + ' kg' });
      if (sum.maxReps > prev.maxReps.value) prs.push({ exId: ex.exId, name, type: 'maxReps', label: 'Más repeticiones', value: sum.maxReps, prev: prev.maxReps.value, text: sum.maxReps + (EXERCISES[ex.exId] && EXERCISES[ex.exId].unit === 's' ? ' s' : ' reps') });
      if (!bw && sum.e1rm > prev.e1rm.value + 0.05) prs.push({ exId: ex.exId, name, type: 'e1rm', label: '1RM estimado', value: sum.e1rm, prev: prev.e1rm.value, text: fmtKg(sum.e1rm) + ' kg' });
    });
    return prs;
  }

  /** Todos los récords de la historia en orden cronológico (para la línea de tiempo). */
  /**
   * Todos los récords de la historia en orden cronológico inverso (para la línea de tiempo).
   * Una sola pasada con los récords acumulados por ejercicio (antes era cuadrático y ralentizaba la app
   * con historiales largos). Mismo criterio que detectPRs: solo cuentan las sesiones de fecha anterior.
   * El resultado se memoriza mientras no cambien las sesiones.
   */
  let prMemo = { key: null, value: null };
  function prTimeline(sessions) {
    const key = sessions.length + '|' + sessions.map(s => s.id + ':' + s.date + ':' + s.exercises.reduce((t, e) => t + (e.sets || []).map(x => (x.done ? 1 : 0) + ',' + x.kg + ',' + x.reps).join(';'), '')).join('|');
    if (prMemo.key === key) return prMemo.value.slice();
    const sorted = sortSessions(sessions);
    const rec = {}; // exId -> { maxKg, maxReps, e1rm }
    let pending = [], pendingTime = null;
    const commit = () => { pending.forEach(([id, sum]) => { const r = rec[id] || (rec[id] = { maxKg: 0, maxReps: 0, e1rm: 0 }); r.maxKg = Math.max(r.maxKg, sum.maxKg); r.maxReps = Math.max(r.maxReps, sum.maxReps); r.e1rm = Math.max(r.e1rm, sum.e1rm); }); pending = []; };
    const out = [];
    sorted.forEach(s => {
      const t = new Date(s.date).getTime();
      if (t !== pendingTime) { commit(); pendingTime = t; }
      s.exercises.forEach(ex => {
        const sum = exerciseSummary(ex);
        if (!sum) return;
        pending.push([ex.exId, sum]);
        const prev = rec[ex.exId];
        if (!prev) return;
        const name = exName(ex.exId);
        const def = EXERCISES[ex.exId];
        const bw = def && def.bodyweight && !sum.maxKg;
        const base = { date: s.date, sessionId: s.id, exId: ex.exId, name };
        if (!bw && sum.maxKg > prev.maxKg) out.push(Object.assign({}, base, { type: 'maxKg', label: 'Peso máximo', value: sum.maxKg, prev: prev.maxKg, text: fmtKg(sum.maxKg) + ' kg' }));
        if (sum.maxReps > prev.maxReps) out.push(Object.assign({}, base, { type: 'maxReps', label: 'Más repeticiones', value: sum.maxReps, prev: prev.maxReps, text: sum.maxReps + (def && def.unit === 's' ? ' s' : ' reps') }));
        if (!bw && sum.e1rm > prev.e1rm + 0.05) out.push(Object.assign({}, base, { type: 'e1rm', label: '1RM estimado', value: sum.e1rm, prev: prev.e1rm, text: fmtKg(sum.e1rm) + ' kg' }));
      });
    });
    out.reverse();
    prMemo = { key, value: out };
    return out.slice();
  }
  /** Versión directa (lenta) que se usa solo en las pruebas para comprobar que la rápida da lo mismo. */
  function prTimelineSlow(sessions) {
    const sorted = sortSessions(sessions);
    const out = [];
    sorted.forEach((s, i) => {
      detectPRs(sorted.slice(0, i), s).forEach(p => out.push(Object.assign({ date: s.date, sessionId: s.id }, p)));
    });
    return out.reverse();
  }

  function exName(exId) { return (EXERCISES[exId] && EXERCISES[exId].name) || exId; }

  // ---------- Generador de plan (modo demostración, reglas locales) ----------
  function available(exId, profile) {
    const ex = EXERCISES[exId];
    const equip = profile.equipment || [];
    if (!ex.equip.every(e => equip.includes(e))) return false;
    if (ex.avoid.some(i => (profile.injuries || []).includes(i))) return false;
    return true;
  }
  /** Ejercicios del patrón disponibles. El generador de planes usa solo el catálogo base (all = false). */
  function candidates(pattern, profile, all) {
    return Object.keys(EXERCISES).filter(id => EXERCISES[id].pattern === pattern && (all || !EXERCISES[id].noGen) && available(id, profile));
  }
  function alternatives(exId, profile) {
    const p = EXERCISES[exId].pattern;
    return candidates(p, profile, true).filter(id => id !== exId);
  }
  /** Los ejercicios del catálogo tienen dos fotos (posición inicial y final) en img/ex/<id>-0.jpg y -1.jpg. */
  function hasMedia(exId) { return !!(EXERCISES[exId] && !EXERCISES[exId].custom && MEDIA_IDS.has(exId)); }
  function exercisesPerSession(minutes) {
    if (minutes <= 30) return 3; if (minutes <= 45) return 4; if (minutes <= 60) return 5; if (minutes <= 75) return 6; return 7;
  }

  /** Errores de validación del perfil (vacío = válido). */
  function validateProfile(p) {
    const errs = [];
    if (!p) return ['Falta el perfil.'];
    if (!GOALS[p.goal]) errs.push('Elige un objetivo.');
    if (!LEVELS[p.level]) errs.push('Indica tu experiencia.');
    if (!Array.isArray(p.days) || p.days.length < 2) errs.push('Elige al menos 2 días de entrenamiento.');
    if (Array.isArray(p.days) && p.days.length > 6) errs.push('Deja al menos un día de descanso a la semana.');
    if (!(p.minutes >= 20 && p.minutes <= 120)) errs.push('La duración debe estar entre 20 y 120 minutos.');
    return errs;
  }

  function generatePlanLocal(profile) {
    const errs = validateProfile(profile);
    if (errs.length) throw new Error(errs.join(' '));
    const n = profile.days.length;
    const split = SPLITS[n];
    const goal = GOALS[profile.goal];
    const level = LEVELS[profile.level];
    const perSession = exercisesPerSession(profile.minutes);
    const used = {}; // para variar ejercicios entre días
    const notes = [];

    const days = split.days.map((tplKey, di) => {
      const tpl = DAY_TEMPLATES[tplKey];
      const exercises = [];
      const taken = new Set();
      for (const pattern of tpl.patterns) {
        if (exercises.length >= perSession) break;
        const cands = candidates(pattern, profile).filter(id => !taken.has(id));
        if (!cands.length) continue;
        // preferimos el menos usado en otros días para dar variedad
        const wantMain = exercises.length < 2;
        cands.sort((a, b) => (wantMain ? (EXERCISES[b].main - EXERCISES[a].main) : 0) || ((used[a] || 0) - (used[b] || 0)));
        const exId = cands[0];
        taken.add(exId); used[exId] = (used[exId] || 0) + 1;
        const ex = EXERCISES[exId];
        const isMain = ex.main && exercises.length < 2;
        let sets = Math.max(2, goal.sets + level.extraSets + (isMain ? 0 : -1) + (isMain ? 0 : 0));
        if (!isMain) sets = Math.max(2, Math.min(sets, 3));
        const reps = ex.unit === 's' ? [30, 45] : (isMain ? goal.reps.slice() : [Math.max(goal.reps[0], 8), Math.max(goal.reps[1], 12)]);
        exercises.push({
          exId, sets, repsMin: reps[0], repsMax: reps[1], rir: goal.rir,
          rest: isMain ? goal.rest : goal.restAcc, main: isMain,
          reason: reasonFor(exId, isMain, pattern, profile),
        });
      }
      return { id: 'd' + (di + 1), template: tplKey, name: tpl.name, focus: tpl.focus, weekday: profile.days[di], exercises };
    });

    if ((profile.injuries || []).length) {
      notes.push('Se han evitado ejercicios que suelen cargar: ' + profile.injuries.map(i => INJURIES[i].toLowerCase()).join(', ') + '. Si algo molesta, detente y consulta a un profesional sanitario.');
    }
    if (!(profile.equipment || []).length) notes.push('Sin equipamiento marcado: el plan usa solo ejercicios con el peso corporal.');

    return validatePlan({
      version: 1, id: uid(), createdAt: new Date().toISOString(), source: 'demo',
      split: split.name, why: split.why + ' ' + goalWhy(profile.goal), notes,
      days,
    });
  }

  function goalWhy(goal) {
    return {
      fuerza: 'Para fuerza se trabaja en rangos bajos de repeticiones (4–6) con descansos largos, priorizando los ejercicios básicos.',
      hipertrofia: 'Para ganar músculo, el rango de 8–12 repeticiones cerca del fallo y un volumen moderado-alto son lo más eficiente.',
      grasa: 'Para perder grasa conviene mantener cargas exigentes (8–12 repeticiones) para conservar el músculo; la pérdida de grasa la marca sobre todo la alimentación.',
      mantenimiento: 'Para mantener, basta con menos series por músculo (unas 2 por ejercicio) si se conserva la intensidad.',
      salud: 'Para mejorar la condición física, series de 10–15 repeticiones lejos del fallo dan un estímulo completo con poca fatiga.',
      resistencia: 'Para resistencia muscular se usan series largas (15–20) con descansos cortos.',
    }[goal];
  }

  function reasonFor(exId, isMain, pattern, profile) {
    const ex = EXERCISES[exId];
    let r = isMain ? 'Ejercicio principal de ' + PATTERN_LABEL[pattern] + ': aquí se busca progresar en carga.' : 'Accesorio de ' + PATTERN_LABEL[pattern] + ' para completar el volumen.';
    const avoided = candidates(pattern, Object.assign({}, profile, { injuries: [] })).filter(id => EXERCISES[id].avoid.some(i => (profile.injuries || []).includes(i)));
    if (avoided.length && !ex.avoid.length) r += ' Elegido en lugar de ' + exName(avoided[0]).toLowerCase() + ' por tu ' + profile.injuries.map(i => INJURIES[i].toLowerCase()).join('/') + '.';
    return r;
  }

  /** Valida la forma de un plan (venga del modo demo o de un servicio externo). Lanza error si no es válido. */
  function validatePlan(plan) {
    const fail = m => { throw new Error('Plan no válido: ' + m); };
    if (!plan || typeof plan !== 'object') fail('respuesta vacía');
    if (!Array.isArray(plan.days) || !plan.days.length) fail('no tiene días');
    plan.days.forEach((d, i) => {
      if (!d.name) fail('el día ' + (i + 1) + ' no tiene nombre');
      if (!Array.isArray(d.exercises) || !d.exercises.length) fail('el día «' + d.name + '» no tiene ejercicios');
      d.exercises.forEach(e => {
        if (!EXERCISES[e.exId]) fail('ejercicio desconocido «' + e.exId + '»');
        if (!(e.sets >= 1 && e.sets <= 10)) fail('series fuera de rango en ' + e.exId);
        if (!(e.repsMin >= 1 && e.repsMax >= e.repsMin)) fail('repeticiones no válidas en ' + e.exId);
        if (e.rest == null) e.rest = 90;
        if (e.rir == null) e.rir = 2;
      });
      if (!d.id) d.id = 'd' + (i + 1);
    });
    plan.id = plan.id || uid();
    plan.createdAt = plan.createdAt || new Date().toISOString();
    plan.notes = plan.notes || [];
    return plan;
  }

  // ---------- Guía semanal y adaptación ----------
  function cycleWeek(plan, date) {
    const start = startOfWeek(plan.cycleStart || plan.createdAt);
    const weeks = Math.floor((startOfWeek(date) - start) / (7 * DAY_MS));
    return { index: ((weeks % 4) + 4) % 4, absolute: weeks };
  }

  /** Puntuación de recuperación 0–1 a partir del registro semanal (sueño, energía, agujetas; 1–5). */
  function recoveryScore(checkin) {
    if (!checkin) return null;
    const s = (checkin.sleep - 1) / 4, e = (checkin.energy - 1) / 4, d = 1 - (checkin.soreness - 1) / 4;
    return Math.round(((s + e + d) / 3) * 100) / 100;
  }

  function latestCheckin(checkins, date) {
    const wk = startOfWeek(date).getTime();
    const list = (checkins || []).filter(c => startOfWeek(c.date).getTime() === wk);
    return list.length ? list[list.length - 1] : null;
  }

  /** Sugerencia de carga para la próxima vez (doble progresión). */
  function loadSuggestion(sessions, planEx, phase) {
    const ex = EXERCISES[planEx.exId];
    const hist = exerciseHistory(sessions, planEx.exId);
    if (!hist.length) return { kg: null, text: 'Primera vez: elige un peso con el que te sobren 2–3 repeticiones. Será tu referencia.', kind: 'new' };
    const last = hist[hist.length - 1];
    const work = last.sets.filter(s => (s.kg || 0) >= last.maxKg * 0.9);
    const allTop = work.length >= Math.min(planEx.sets, work.length) && work.every(s => s.reps >= planEx.repsMax);
    const missed = work.filter(s => s.reps < planEx.repsMin).length >= Math.ceil(work.length / 2);
    let kg = last.maxKg, kind = 'hold', text;
    if (ex.bodyweight && !last.maxKg) {
      if (allTop) { text = 'Completaste todas las repeticiones: intenta 1–2 más por serie o añade lastre.'; kind = 'up'; }
      else text = 'Repite y busca sumar una repetición en alguna serie.';
      return { kg: null, text, kind };
    }
    if (allTop) { kg = last.maxKg + (ex.inc || 2.5); kind = 'up'; text = 'Llegaste al tope de repeticiones (' + planEx.repsMax + ') en todas las series: sube a ' + fmtKg(kg) + ' kg.'; }
    else if (missed) {
      const prev = hist.length > 1 ? hist[hist.length - 2] : null;
      const twice = prev && prev.maxKg === last.maxKg && prev.sets.filter(s => s.reps < planEx.repsMin).length >= Math.ceil(prev.sets.length / 2);
      if (twice) { kg = roundTo(last.maxKg * 0.95, ex.inc || 1); kind = 'down'; text = 'Dos sesiones por debajo de ' + planEx.repsMin + ' reps: baja a ' + fmtKg(kg) + ' kg y vuelve a construir.'; }
      else text = 'Mantén ' + fmtKg(kg) + ' kg: el objetivo es llegar a ' + planEx.repsMin + '–' + planEx.repsMax + ' reps en todas las series.';
    } else text = 'Mantén ' + fmtKg(kg) + ' kg y suma repeticiones hasta llegar a ' + planEx.repsMax + ' en todas las series.';
    if (phase && phase.loadFactor < 1) { kg = roundTo(kg * phase.loadFactor, ex.inc || 1); text = 'Semana de descarga: usa ' + fmtKg(kg) + ' kg (−10 %) y deja repeticiones en reserva.'; kind = 'deload'; }
    return { kg, text, kind };
  }

  /** Estancamiento: el 1RM estimado no mejora en las últimas 4 exposiciones. */
  function isStalled(sessions, exId) {
    const h = exerciseHistory(sessions, exId);
    if (h.length < 5) return false;
    const bw = EXERCISES[exId] && EXERCISES[exId].bodyweight && h.every(x => !x.maxKg);
    const metric = x => bw ? x.maxReps : x.e1rm;
    const recent = h.slice(-4).map(metric);
    const before = Math.max.apply(null, h.slice(0, -4).map(metric));
    return Math.max.apply(null, recent) <= before;
  }

  /**
   * Guía de la semana: qué hacer, por qué, y ajustes según progreso y recuperación.
   * Devuelve los objetivos concretos (series, reps, RIR, kg) de cada sesión.
   */
  function weeklyGuide(state, date) {
    date = date || new Date();
    const { plan, profile } = state;
    const sessions = state.sessions || [];
    const cw = cycleWeek(plan, date);
    const phase = PHASES[cw.index];
    const checkin = latestCheckin(state.checkins, date);
    const rec = recoveryScore(checkin);
    const adjustments = [];
    let setsDelta = phase.setsDelta, rirDelta = phase.rirDelta, holdLoads = false;

    if (rec != null && rec < 0.4 && phase.key !== 'descarga') {
      setsDelta -= 1; rirDelta += 1; holdLoads = true;
      adjustments.push({ kind: 'recovery', text: 'Has indicado poca recuperación: se quita una serie por ejercicio, se mantienen las cargas y se deja una repetición más en reserva.' });
    } else if (rec != null && rec >= 0.75 && phase.key === 'acumulacion' && profile.level !== 'principiante') {
      adjustments.push({ kind: 'recovery', text: 'Te estás recuperando muy bien: puedes añadir una serie extra al primer ejercicio de cada sesión si te ves con fuerzas.' });
    } else if (rec == null) {
      adjustments.push({ kind: 'checkin', text: 'Indica cómo te recuperas esta semana para ajustar el volumen.' });
    }

    const weekStart = startOfWeek(date);
    const doneThisWeek = sessions.filter(s => startOfWeek(s.date).getTime() === weekStart.getTime());

    const days = plan.days.map(d => {
      const done = doneThisWeek.find(s => s.dayId === d.id && s.planId === plan.id);
      const exercises = d.exercises.map(pe => {
        const sets = Math.max(1, pe.sets + (pe.main ? setsDelta : Math.min(0, setsDelta)));
        const rir = Math.max(0, pe.rir + rirDelta);
        let sug = loadSuggestion(sessions, pe, phase);
        if (holdLoads && sug.kind === 'up') {
          const h = exerciseHistory(sessions, pe.exId);
          sug = { kg: h.length ? h[h.length - 1].maxKg : null, text: 'Recuperación baja: mantén la carga de la última vez.', kind: 'hold' };
        }
        const stalled = isStalled(sessions, pe.exId);
        if (stalled) {
          const alt = alternatives(pe.exId, profile)[0];
          adjustments.push({ kind: 'stall', exId: pe.exId, text: exName(pe.exId) + ': sin mejora en las últimas 4 sesiones.' + (alt ? ' Considera cambiarlo por ' + exName(alt).toLowerCase() + ' durante un ciclo.' : ' Prueba a bajar un 10 % y reconstruir.') });
        }
        return Object.assign({}, pe, { sets, rir, suggestion: sug, stalled });
      });
      return Object.assign({}, d, { exercises, done: done || null });
    });

    // Asignar días de la semana sugeridos
    const nextDay = days.find(d => !d.done) || null;
    return {
      cycleWeek: cw.index + 1, phase, checkin, recovery: rec, adjustments: dedupe(adjustments),
      days, nextDay, completed: doneThisWeek.length, target: plan.days.length,
      why: phase.why,
    };
  }
  function dedupe(list) { const seen = new Set(); return list.filter(a => { const k = a.text; if (seen.has(k)) return false; seen.add(k); return true; }); }

  // ---------- Motivación ----------
  /** Mensaje breve basado en datos reales del usuario. Plantillas, no IA. */
  function motivation(state, day, date) {
    const m = motivationRaw(state, day, date);
    return m.charAt(0).toUpperCase() + m.slice(1);
  }
  function motivationRaw(state, day, date) {
    date = date || new Date();
    const sessions = sortSessions(state.sessions || []);
    const name = (state.profile && state.profile.name) ? state.profile.name.split(' ')[0] : '';
    const hi = name ? name + ', ' : '';
    const seed = hash(dayKey(date) + (day ? day.id : ''));
    const pick = arr => arr[seed % arr.length];
    const last = sessions[sessions.length - 1];
    const guide = state.plan ? weeklyGuide(state, date) : null;

    if (!sessions.length) return pick([
      hi + 'hoy empieza todo. Céntrate en la técnica: los números vendrán después.',
      'Primera sesión. No hace falta que sea perfecta, solo que la hagas.',
    ]);
    const daysSince = Math.floor((startOfDay(date) - startOfDay(last.date)) / DAY_MS);
    if (daysSince >= 10) return pick([
      'Bienvenido de vuelta. Empieza algo más ligero de lo habitual y en dos sesiones estarás donde lo dejaste.',
      hi + 'volver es lo que más cuenta. Hoy, técnica y buenas sensaciones.',
    ]);
    if (guide && guide.phase.key === 'descarga') return pick([
      'Semana de descarga: hoy se entrena para recuperar. Deja reservas y sal con energía.',
      'Hoy toca ir más suave a propósito. Así es como se consolidan las mejoras.',
    ]);
    if (guide && guide.recovery != null && guide.recovery < 0.4) return pick([
      'Has dicho que vas algo cansado. Hoy cuenta hacerlo bien, no hacerlo todo.',
      'Sesión con algo menos de volumen. Escucha al cuerpo y cumple lo esencial.',
    ]);
    // récord reciente en un ejercicio de hoy
    if (day) {
      for (const pe of day.exercises) {
        const h = exerciseHistory(sessions, pe.exId);
        if (h.length >= 2) {
          const lastE = h[h.length - 1], prevBest = Math.max.apply(null, h.slice(0, -1).map(x => x.e1rm));
          if (lastE.e1rm > prevBest) return 'La última vez batiste tu marca en ' + exName(pe.exId).toLowerCase() + '. Hoy, a consolidarla.';
        }
      }
      const up = day.exercises.find(e => e.suggestion && e.suggestion.kind === 'up');
      if (up) return 'Toca subir en ' + exName(up.exId).toLowerCase() + ' (' + fmtKg(up.suggestion.kg) + ' kg). Te lo has ganado en las últimas sesiones.';
    }
    const streak = weekStreak(sessions, state.plan, date);
    if (streak >= 3) return pick([
      streak + ' semanas seguidas cumpliendo el plan. Esa constancia es lo que marca la diferencia.',
      'Llevas ' + streak + ' semanas sin fallar. Sigue igual: una sesión más.',
    ]);
    const goal = state.profile && state.profile.goal;
    return pick({
      fuerza: ['Hoy, cada repetición limpia suma fuerza. Descansa lo necesario entre series.', 'Calienta bien y ve a por series sólidas.'],
      hipertrofia: ['Controla la bajada y acércate al fallo en las últimas series. Ahí está el estímulo.', 'Buena sesión por delante. Calidad en cada repetición.'],
      salud: ['Cada sesión cuenta para tu salud. Hoy, a moverse bien.', 'Sin prisa y con buena técnica. Te vas a sentir mejor al terminar.'],
      resistencia: ['Descansos cortos y ritmo constante. Tú marcas el paso.', 'Hoy es de aguantar con buena técnica hasta la última repetición.'],
    }[goal] || ['Buena sesión por delante. Vamos paso a paso.']);
  }

  /** Semanas consecutivas (terminadas) en las que se cumplieron las sesiones del plan. */
  function weekStreak(sessions, plan, date) {
    if (!plan) return 0;
    const target = plan.days.length;
    let wk = startOfWeek(date); wk.setDate(wk.getDate() - 7);
    let streak = 0;
    for (let i = 0; i < 52; i++) {
      const n = sessions.filter(s => startOfWeek(s.date).getTime() === wk.getTime()).length;
      if (n >= target) streak++; else break;
      wk.setDate(wk.getDate() - 7);
    }
    return streak;
  }

  /** Volumen y sesiones por semana (últimas n semanas, de más antigua a más reciente). */
  function weeklyStats(sessions, n, date) {
    const out = [];
    const cur = startOfWeek(date || new Date());
    for (let i = n - 1; i >= 0; i--) {
      const wk = new Date(cur); wk.setDate(wk.getDate() - i * 7);
      const list = sessions.filter(s => startOfWeek(s.date).getTime() === wk.getTime());
      out.push({ week: wk, sessions: list.length, volume: list.reduce((a, s) => a + sessionVolume(s), 0), sets: list.reduce((a, s) => a + sessionSetCount(s), 0) });
    }
    return out;
  }

  // ---------- Entrenamientos y ejercicios propios ----------
  const LIMITS = { sets: [1, 10], reps: [1, 100], rest: [0, 600] };

  /** Añade al catálogo los ejercicios creados por el usuario. */
  function registerCustomExercises(map) {
    Object.keys(map || {}).forEach(id => {
      EXERCISES[id] = Object.assign({ pattern: 'custom', equip: [], avoid: [], main: false, inc: 2.5, custom: true }, map[id]);
    });
  }

  /** Crea la definición de un ejercicio propio. Lanza un error legible si el nombre no vale. */
  function makeCustomExercise(name) {
    const n = String(name || '').trim().replace(/\s+/g, ' ');
    if (n.length < 2) throw new Error('Escribe un nombre de al menos 2 letras.');
    if (n.length > 60) throw new Error('El nombre es demasiado largo (máximo 60 caracteres).');
    const dup = Object.keys(EXERCISES).find(id => EXERCISES[id].name.toLowerCase() === n.toLowerCase());
    if (dup) { const e = new Error('Ya existe «' + EXERCISES[dup].name + '».'); e.existingId = dup; throw e; }
    return { id: 'u_' + uid(), def: { name: n, pattern: 'custom', equip: [], avoid: [], main: false, inc: 2.5, custom: true } };
  }

  /** Errores de un entrenamiento (vacío = válido). Sirve para rutinas propias y sesiones del plan editadas. */
  function validateWorkout(w) {
    const errs = [];
    if (!w || !String(w.name || '').trim()) errs.push('Ponle un nombre al entrenamiento.');
    if (!w || !Array.isArray(w.exercises) || !w.exercises.length) { errs.push('Añade al menos un ejercicio.'); return errs; }
    w.exercises.forEach((e, i) => {
      const n = (EXERCISES[e.exId] && EXERCISES[e.exId].name) || ('ejercicio ' + (i + 1));
      if (!EXERCISES[e.exId]) errs.push('El ejercicio ' + (i + 1) + ' no existe en el catálogo.');
      if (!(e.sets >= LIMITS.sets[0] && e.sets <= LIMITS.sets[1])) errs.push(n + ': las series deben estar entre 1 y 10.');
      if (!(e.repsMin >= LIMITS.reps[0] && e.repsMax <= LIMITS.reps[1] && e.repsMax >= e.repsMin)) errs.push(n + ': revisa el rango de repeticiones.');
      if (!(e.rest >= LIMITS.rest[0] && e.rest <= LIMITS.rest[1])) errs.push(n + ': el descanso debe estar entre 0 y 10 minutos.');
    });
    return errs;
  }

  /** Ajusta un campo de un ejercicio con un paso, respetando límites y que mín ≤ máx. Devuelve el ejercicio modificado. */
  function stepExercise(e, key, delta) {
    const x = Object.assign({}, e);
    const clamp = (v, [lo, hi]) => Math.max(lo, Math.min(hi, v));
    if (key === 'sets') x.sets = clamp(x.sets + delta, LIMITS.sets);
    else if (key === 'rest') x.rest = clamp(x.rest + delta * 15, LIMITS.rest);
    else if (key === 'repsMin') { x.repsMin = clamp(x.repsMin + delta, LIMITS.reps); if (x.repsMax < x.repsMin) x.repsMax = x.repsMin; }
    else if (key === 'repsMax') { x.repsMax = clamp(x.repsMax + delta, LIMITS.reps); if (x.repsMin > x.repsMax) x.repsMin = x.repsMax; }
    return x;
  }

  /** Convierte una sesión registrada en un entrenamiento reutilizable. */
  function workoutFromSession(session) {
    const exercises = session.exercises.filter(e => doneSets(e).length).map(e => {
      const reps = doneSets(e).map(s => s.reps);
      const lo = Math.min.apply(null, reps), hi = Math.max.apply(null, reps);
      return { exId: e.exId, sets: Math.min(10, doneSets(e).length), repsMin: lo, repsMax: Math.max(hi, lo), rir: 2, rest: 90, main: false };
    });
    return { id: 'w_' + uid(), name: session.title, exercises, createdAt: new Date().toISOString() };
  }

  // ---------- Servicio de planificación ----------
  /**
   * Contrato con un servicio externo de IA (ver API.md).
   * POST {endpoint}  body: { version: 1, task: 'generate_plan' | 'adjust_plan', profile, plan?, summary, request? }
   * respuesta 200:  { plan: Plan }  — se valida con validatePlan antes de usarla.
   */
  function buildPlanRequest(state, task, request) {
    const sessions = sortSessions(state.sessions || []).slice(-24);
    const ids = new Set();
    sessions.forEach(s => s.exercises.forEach(e => ids.add(e.exId)));
    const summary = {
      sessionsLast8Weeks: weeklyStats(state.sessions || [], 8).map(w => ({ week: dayKey(w.week), sessions: w.sessions, sets: w.sets, volumeKg: Math.round(w.volume) })),
      exercises: Array.from(ids).map(id => { const pr = personalRecords(sessions, id); return { exId: id, bestE1rm: pr.e1rm ? Math.round(pr.e1rm.value * 10) / 10 : null, stalled: isStalled(state.sessions || [], id) }; }),
      lastCheckin: (state.checkins || []).slice(-1)[0] || null,
    };
    return { version: 1, task, profile: state.profile, plan: task === 'adjust_plan' ? state.plan : undefined, summary, request: request || undefined, catalog: Object.keys(EXERCISES) };
  }

  const api = {
    GOALS, LEVELS, EQUIPMENT, INJURIES, WEEKDAYS, WEEKDAY_NAMES, EXERCISES, PATTERN_LABEL, SPLITS, PHASES, DAY_TEMPLATES,
    uid, startOfDay, startOfWeek, weekdayIndex, sameDay, dayKey, fmtKg, hash, roundTo,
    e1rm, exerciseSummary, exerciseHistory, personalRecords, detectPRs, prTimeline, prTimelineSlow, hasMedia, sessionVolume, sessionSetCount, sortSessions, exName,
    validateProfile, generatePlanLocal, validatePlan, alternatives, candidates, available,
    cycleWeek, recoveryScore, latestCheckin, loadSuggestion, isStalled, weeklyGuide,
    motivation, weekStreak, weeklyStats, buildPlanRequest,
    registerCustomExercises, makeCustomExercise, validateWorkout, stepExercise, workoutFromSession,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Core = api;
})(typeof window !== 'undefined' ? window : globalThis);
