import { spawn } from 'child_process';
import pg from 'pg';
import jwt from 'jsonwebtoken';

process.loadEnvFile('.env');
const PORT = 3011;
const base = `http://localhost:${PORT}/api/v1`;
const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
await db.connect();
const { rows: [user] } = await db.query(`select id from users where email = 'gonzalo_merino@gmail.com'`);
const headers = { Authorization: `Bearer ${jwt.sign({ sub: user.id }, process.env.JWT_SECRET, { expiresIn: '5m' })}`, 'Content-Type': 'application/json' };

let log = '';
const server = spawn('node', ['index.js'], { env: { ...process.env, PORT: String(PORT), COLLAB_PORT: '1244' }, stdio: ['ignore', 'pipe', 'pipe'] });
server.stdout.on('data', (d) => (log += d));
server.stderr.on('data', (d) => (log += d));

const post = async (message) => {
  const t = Date.now();
  const res = await fetch(`${base}/chat`, { method: 'POST', headers, body: JSON.stringify({ message }) });
  return { status: res.status, body: await res.json().catch(() => ({})), ms: Date.now() - t };
};
const tools = () => [...log.matchAll(/herramientas=\[(.*?)\]/g)].map((m) => m[1]);

try {
  for (let i = 0; i < 40; i++) {
    try { await fetch(`${base}/chat`); break; } catch { await new Promise((r) => setTimeout(r, 500)); }
  }
  const r1 = await post('decime qué notas tengo, sin modificar nada');
  console.log('1) lectura:', r1.status, JSON.stringify(r1.body), r1.ms + 'ms', '| herramientas:', tools().at(-1));

  const r2 = await post('creá una nota que se llame ZZ prueba real con el texto "hola mundo"');
  console.log('2) escritura:', r2.status, JSON.stringify(r2.body), r2.ms + 'ms', '| herramientas:', tools().at(-1));
  const { rows } = await db.query(`select id, title, content from notes where user_id = $1 and title like 'ZZ prueba real%'`, [user.id]);
  console.log('   nota creada:', JSON.stringify(rows.map((n) => ({ title: n.title, content: n.content }))));
  if (rows.length) await db.query('delete from notes where id = any($1)', [rows.map((n) => n.id)]);

  const r3 = await post('cuál es la capital de Francia?');
  console.log('3) fuera de tema:', r3.status, JSON.stringify(r3.body), r3.ms + 'ms', '| herramientas:', tools().at(-1));

  const errors = log.split('\n').filter((l) => /ERROR|Proveedor/.test(l));
  if (errors.length) console.log('errores en el log:\n' + errors.join('\n'));
} finally {
  server.kill();
  await db.query('delete from chat_usage where user_id = $1', [user.id]);
  await db.end();
}
