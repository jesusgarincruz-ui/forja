# AI Coach · arquitectura y puesta en marcha

## Piezas
| Pieza | Dónde | Qué hace |
|---|---|---|
| `js/analysis.js` | app y servidor | Motor de estadísticas determinista: volumen, series por músculo, frecuencia, regularidad, evolución semanal/mensual, progresión por ejercicio, récords. Distingue carga, peso corporal y tiempo. |
| `js/cloud.js` | app | Cuenta (Supabase Auth) y sincronización. Sin cuenta la app funciona igual, sin conexión. |
| `supabase/functions/coach` | servidor | Comprueba el usuario en cada petición, lee sus datos con su propio token (RLS), calcula estadísticas y llama a la IA. |
| `supabase/functions/coach/ai.ts` | servidor | Capa independiente del proveedor: Gemini hoy; cualquier API compatible con OpenAI cambiando secretos. |
| `supabase/migrations` | base de datos | Tablas con RLS por usuario y contador de consumo de IA. |

## Seguridad y datos personales
- La clave de IA solo vive en los secretos del servidor. La app solo contiene la clave publicable de Supabase (pública por diseño).
- RLS: cada usuario solo lee y escribe sus filas. Verificado con dos usuarios de prueba en una transacción revertida.
- El modelo nunca accede a la base de datos ni ejecuta consultas: recibe un resumen calculado (`coachContext`).
- El resumen no incluye nombre, correo, peso ni altura; la edad va como franja; las limitaciones solo si el usuario lo permite.
- Los registros de errores solo guardan acción, código y estado HTTP.
- Supresión: Perfil › Cuenta › Eliminar cuenta borra el usuario y, en cascada, todos sus datos.
- Datos alojados en la UE (París). Capa gratuita de Gemini: Google puede usar el contenido para mejorar sus productos; para uso público, pasar a la capa de pago.

## Costes
- Modelo por defecto: `gemini-3.5-flash-lite` (capa gratuita).
- Límites: 20 consultas/usuario/día (`AI_DAILY_LIMIT`) y 200/día en total (`AI_GLOBAL_DAILY_LIMIT`).
- Las estadísticas se calculan en código; al modelo solo va un resumen de ~1.500 tokens.

## Secretos del servidor (Supabase › Edge Functions › Secrets)
| Secreto | Valor |
|---|---|
| `GEMINI_API_KEY` | tu clave de Google AI Studio (obligatorio) |
| `AI_MODEL` | opcional, por defecto `gemini-3.5-flash-lite` |
| `AI_DAILY_LIMIT`, `AI_GLOBAL_DAILY_LIMIT` | opcionales |
| `AI_PROVIDER=openai-compatible`, `AI_API_KEY`, `AI_BASE_URL` | para cambiar de proveedor |

## Actualizar el motor en el servidor
La función importa `core.js` y `analysis.js` desde el repositorio fijados a un commit. Tras cambiarlos: publicar la app, cambiar el commit en `index.ts` y volver a desplegar.

## Fase 2: chat, análisis y consejos
- **Pestaña Coach › Análisis**: se calcula en el dispositivo (sin IA ni conexión): comparativas, series por grupo muscular frente al rango orientativo, evolución de cargas y evolución mensual.
- **Coach › Consejos**: reglas deterministas (`recommendations` en `analysis.js`) con título, explicación, datos que lo justifican, prioridad, acción y fecha. Tipos: progresión, volumen, equilibrio, frecuencia, organización, recuperación y constancia. Los cambios solo se aplican tras confirmar (`applyRecommendation` trabaja sobre una copia del plan). Con cuenta y consentimiento, la IA reescribe título y explicación; se descarta cualquier texto con cifras que no estén en la evidencia, y el resultado se guarda por huella de datos (sin entrenamientos nuevos no se vuelve a llamar a la IA).
- **Coach › Chat**: pide consentimiento explícito antes del primer uso. Cada pregunta lleva el resumen calculado, la memoria y las 6 últimas intervenciones. Detección de síntomas en código que fuerza la recomendación de consultar a un profesional. Memoria controlada: máximo 12 datos breves, sin datos de salud, visibles y borrables por el usuario. Historial de conversaciones borrable.
- Pruebas del servidor sin red: `node tests/servidor/probar.mjs` (Supabase en memoria con RLS simulado y Gemini falso).
