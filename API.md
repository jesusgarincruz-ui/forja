# Forja: contrato del servicio de planificación

Forja **no incluye IA**. Todo lo que hace la app funciona en local con reglas:

| Función | Implementación actual | Dónde |
|---|---|---|
| Generar y ajustar el plan | Reglas locales (modo demostración) **o** servicio externo | `js/service.js` → `PlanService.generate` |
| Guía semanal (fase, volumen, cargas) | Reglas locales: ciclo de 4 semanas, doble progresión, recuperación | `js/core.js` → `weeklyGuide` |
| Mensaje motivador | Plantillas elegidas según tus datos | `js/core.js` → `motivation` |
| Récords, 1RM estimado, gráficos | Cálculo local (Epley) | `js/core.js` |

Para generar los planes con IA, despliega un servicio HTTP (por ejemplo, una función serverless que llame a un modelo de lenguaje) y pon su URL en **Perfil › Planificación › Servicio de IA**. La app no guarda claves de API: la clave del modelo debe estar en tu servidor.

## Petición

`POST <endpoint>` con `Content-Type: application/json`

```jsonc
{
  "version": 1,
  "task": "generate_plan",          // o "adjust_plan"
  "profile": {
    "name": "Alex",
    "goal": "hipertrofia",          // fuerza | hipertrofia | salud | resistencia
    "level": "intermedio",          // principiante | intermedio | avanzado
    "days": [0, 1, 3, 4],           // 0 = lunes … 6 = domingo (2–6 días)
    "minutes": 60,                  // 20–120
    "equipment": ["barra", "mancuernas", "maquinas", "poleas", "banco", "dominadas"],
    "injuries": ["lumbar"],         // hombro | rodilla | lumbar | muneca | codo
    "injuryNotes": "Molestia lumbar ocasional",
    "bodyweight": 74
  },
  "plan": { /* plan actual, solo en adjust_plan */ },
  "request": { "reason": "Este mes solo puedo entrenar 3 días" },   // opcional
  "summary": {
    "sessionsLast8Weeks": [{ "week": "2026-11-23", "sessions": 4, "sets": 52, "volumeKg": 18450 }],
    "exercises": [{ "exId": "press_banca", "bestE1rm": 84, "stalled": false }],
    "lastCheckin": { "date": "…", "sleep": 4, "energy": 3, "soreness": 2 }   // escala 1–5
  },
  "catalog": ["sentadilla", "prensa", "goblet", "…"]   // exId válidos
}
```

## Respuesta (200)

```jsonc
{
  "plan": {
    "split": "Torso / Pierna",
    "why": "Explicación breve para el usuario",
    "notes": ["Avisos opcionales"],
    "days": [
      {
        "id": "d1",
        "name": "Torso A",
        "focus": "Empuje y tirón horizontal",
        "weekday": 0,
        "exercises": [
          { "exId": "press_banca", "sets": 3, "repsMin": 8, "repsMax": 12, "rir": 2, "rest": 120, "main": true, "reason": "Por qué está aquí" }
        ]
      }
    ]
  }
}
```

### Validación en la app (`Core.validatePlan`)
- Debe haber al menos un día, y cada día al menos un ejercicio.
- `exId` tiene que estar en `catalog` (la app conoce su equipamiento, sus alternativas y su incremento de carga).
- `sets` entre 1 y 10, y `repsMin` ≥ 1 y `repsMax` ≥ `repsMin`.
- Si faltan `rest` o `rir`, se usan 90 s y 2.

### Errores
Un tiempo de espera de 25 s, un fallo de red, una respuesta que no es 2xx, un JSON inválido o un plan que no pasa la validación muestran un mensaje claro, con las opciones **Reintentar** y **Usar el modo demostración**. El plan anterior no se pierde.

## Prueba rápida
En Perfil › Planificación, «Probar conexión» envía un `generate_plan` y confirma si la respuesta es válida.
