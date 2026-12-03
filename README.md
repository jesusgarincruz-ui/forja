# Forja: prototipo de app de gimnasio para iPhone

Es una aplicación web instalable (PWA) diseñada para iPhone. Funciona sin conexión, no tiene dependencias y guarda los datos solo en el dispositivo.

## Estructura de pantallas

| Pestaña | Contenido |
|---|---|
| **Hoy** | Mensaje motivador, siguiente sesión con el botón «Empezar», semana (entrenado/previsto), estadísticas y último récord |
| **Plan** | Guía semanal (fase del ciclo de 4 semanas y por qué), control de recuperación, ajustes automáticos, sesiones con objetivos por ejercicio y «Ajustar plan» |
| **Progreso** | Resumen (volumen semanal y evolución de los principales), Ejercicios (gráfico + récords + historial de cada uno) y Récords (línea de tiempo) |
| **Historial** | Calendario mensual, semana actual, días que más entrenas y lista de sesiones con detalle y borrado |
| **Perfil** | Objetivo, experiencia, días, duración, equipamiento, lesiones, servicio de planificación y datos (exportar, ejemplo, borrar) |

**Flujo principal:** bienvenida → alta en 5 pasos (o datos de ejemplo) → plan → Hoy → Empezar (mensaje) → marcar series ✓ (arranca el descanso y avisa de los récords en directo) → Terminar → resumen con récords y sensación → Historial y Progreso se actualizan → la guía de la semana siguiente ajusta cargas y volumen.

## IA
La app no tiene IA propia. El plan se genera a través de `PlanService` (`js/service.js`):
- **Modo demostración** (por defecto): reglas locales, indicado claramente en la interfaz.
- **Servicio de IA**: un POST JSON a la URL que configures. El contrato está en [API.md](API.md).

## Probar en el ordenador
```powershell
python -m http.server 8765
```
Abre http://localhost:8765 con la vista móvil del navegador.

## Probar en el iPhone
1. Con el ordenador y el iPhone en la misma red Wi‑Fi, arranca el servidor de arriba y abre `http://<IP-del-ordenador>:8765` en Safari.
2. Pulsa Compartir › **Añadir a pantalla de inicio**. Se abre a pantalla completa, con su icono.
3. Para el modo sin conexión completo (service worker), la app debe servirse por HTTPS, por ejemplo desde Netlify o GitHub Pages.

## Pruebas
```powershell
node tests/validar.js
```
35 pruebas de lógica: métricas, récords, generador, validación de planes, guía semanal y adaptación, motivación y servicio.

## Archivos
- `index.html`, `css/app.css`: estructura y estilo iOS (claro/oscuro, zonas seguras, desde 320 px).
- `js/core.js`: lógica pura (plan, guía semanal, doble progresión, 1RM, récords, motivación).
- `js/service.js`: `PlanService` y datos de ejemplo.
- `js/app.js`: interfaz.
- `sw.js`, `manifest.webmanifest`, `icons/`: instalación y uso sin conexión.
