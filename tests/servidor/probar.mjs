// Prueba la función del servidor (supabase/functions/coach) en Node, sin red:
// Supabase en memoria (con RLS simulado) y un Gemini falso. Ejecutar: node tests/servidor/probar.mjs
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { execFileSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.join(here, '..', '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'forja-srv-'));
const fn = path.join(root, 'supabase', 'functions', 'coach');
for (const f of fs.readdirSync(fn)) fs.copyFileSync(path.join(fn, f), path.join(tmp, f));
for (const f of ['mock-supabase.ts', 'run.ts']) fs.copyFileSync(path.join(here, f), path.join(tmp, f));
let idx = fs.readFileSync(path.join(tmp, 'index.ts'), 'utf8');
idx = idx.replace(/^import 'https:\/\/cdn\.jsdelivr\.net.*core\.js';$/m, "import './shim.ts';").replace(/^import 'https:\/\/cdn\.jsdelivr\.net.*analysis\.js';\n/m, '').replace("'npm:@supabase/supabase-js@2'", "'./mock-supabase.ts'");
fs.writeFileSync(path.join(tmp, 'index.ts'), idx);
const js = p => JSON.stringify(path.join(root, 'js', p).split(path.sep).join('/'));
fs.writeFileSync(path.join(tmp, 'shim.ts'), "import { createRequire } from 'node:module';\nconst require = createRequire(import.meta.url);\n(globalThis as any).Core = require(" + js('core.js') + ");\n(globalThis as any).Analysis = require(" + js('analysis.js') + ");\n");
fs.writeFileSync(path.join(tmp, 'package.json'), '{"type":"module"}');
try { execFileSync(process.execPath, ['--no-warnings', 'run.ts', root.split(path.sep).join('/')], { cwd: tmp, stdio: 'inherit' }); }
finally { fs.rmSync(tmp, { recursive: true, force: true }); }
