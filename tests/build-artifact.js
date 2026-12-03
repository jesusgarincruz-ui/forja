// Genera artefacto/forja.html: la app en un solo archivo para el visor de claude.ai.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
let css = read('css/app.css').replace(/\r\n/g, '\n');
// Tema explícito de claude.ai (data-theme) además del tema del sistema
const m = css.match(/@media \(prefers-color-scheme: dark\) \{\n  :root \{([\s\S]*?)\n  \}\n\}/);
if (!m) throw new Error('No se encontró el bloque oscuro');
css = css.replace(m[0], '@media (prefers-color-scheme: dark) {\n  :root:not([data-theme="light"]) {' + m[1] + ' color-scheme: dark;\n  }\n}\n:root[data-theme="dark"] {' + m[1] + ' color-scheme: dark; }\n:root[data-theme="light"] { color-scheme: light; }');
// El visor ya reserva el margen superior seguro
css += '\n:root { --sat: 0px; }\n';
const svg = 'data:image/svg+xml;base64,' + Buffer.from(read('icons/icon.svg')).toString('base64');
const js = ['js/core.js', 'js/analysis.js', 'js/service.js', 'js/app.js'].map(read).join('\n').replace('src="icons/icon.svg"', 'src="' + svg + '"').replace(/<\/script/gi, '<\/script');
// Fotos de los ejercicios incrustadas (el visor no puede cargar archivos sueltos)
const media = {};
fs.readdirSync(path.join(root, 'img', 'ex')).filter(f => f.endsWith('.jpg')).forEach(f => { media[f.replace('.jpg', '')] = 'data:image/jpeg;base64,' + fs.readFileSync(path.join(root, 'img', 'ex', f)).toString('base64'); });
const html = `<title>Forja</title>
<meta name="theme-color" content="#00839B">
<style>
${css}
</style>
<div id="app" aria-live="polite"></div>
<div id="overlay-root"></div>
<div id="toast" role="status" aria-live="polite"></div>
<script>window.FORJA_EMBEDDED = true; window.FORJA_MEDIA = ${JSON.stringify(media)};</script>
<script>
${js}
</script>
`;
fs.writeFileSync(path.join(root, 'artefacto', 'forja.html'), html);
console.log('artefacto/forja.html', (html.length / 1024).toFixed(0) + ' KB');
