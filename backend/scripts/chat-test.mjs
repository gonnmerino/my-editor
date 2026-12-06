import http from 'http';
import { spawn } from 'child_process';
import { randomUUID } from 'crypto';
import pg from 'pg';
import jwt from 'jsonwebtoken';

process.loadEnvFile('.env');
const SERVER_PORT = 3008;
const FAKE_PORT = 4010;
const LIMIT = 30;
const base = `http://localhost:${SERVER_PORT}/api/v1`;

const results = [];
const check = (name, ok, detail) => {
  results.push(ok);
  console.log(`${ok ? 'OK  ' : 'FAIL'} ${name}${detail ? ' -> ' + detail : ''}`);
};

const requests = [];
const modelCall = (id, name, args) => ({
  candidates: [{ content: { role: 'model', parts: [{ functionCall: { id, name, args }, ...(id === 'c1' ? { thoughtSignature: 'firma-1' } : {}) }] } }],
});
const modelText = (text) => ({ candidates: [{ content: { role: 'model', parts: [{ text }] } }] });
const noteIdFromList = (contents, title) => {
  const response = contents.flatMap((c) => c.parts).find((p) => p.functionResponse?.name === 'list_notes');
  return JSON.parse(response.functionResponse.response.result).find((n) => n.title === title).id;
};

const fake = http.createServer((req, res) => {
  let raw = '';
  req.on('data', (chunk) => (raw += chunk));
  req.on('end', () => {
    const body = JSON.parse(raw);
    requests.push({ headers: req.headers, url: req.url, body });
    const first = body.contents[0].parts[0].text;
    const turn = body.contents.filter((c) => c.role === 'model').length;
    const send = (status, payload) => {
      res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(payload));
    };

    if (first === 'fallar') return send(500, { error: { code: 500, message: 'secreto-interno-del-proveedor', status: 'INTERNAL' } });
    if (first === 'solo texto') return send(200, modelText('No puedo ayudar con eso'));
    if (first === 'hoy compré pan') {
      if (turn === 0) return send(200, modelCall('c1', 'list_notes', {}));
      if (turn === 1) return send(200, modelCall('c2', 'create_note', { title: 'ZZ chat prueba', content: '- hola' }));
      return send(200, modelText('Listo'));
    }
    if (first === 'mates') {
      if (turn === 0) return send(200, modelCall('c1', 'create_event', { title: 'ZZ mates con Ana', date: '2031-03-14', period: 'tarde' }));
      return send(200, modelText('Listo'));
    }
    const id = turn > 0 ? noteIdFromList(body.contents, 'ZZ lista prueba') : null;
    if (first === 'agregar') {
      if (turn === 0) return send(200, modelCall('c1', 'list_notes', {}));
      if (turn === 1) return send(200, modelCall('c2', 'append_text', { note_id: id, text: '- dos' }));
      if (turn === 2) return send(200, modelCall('c3', 'replace_text', { note_id: id, old_text: '- dos', new_text: '- dos\n- tres' }));
      return send(200, modelText('Listo'));
    }
    if (first === 'agregar otra vez') {
      if (turn === 0) return send(200, modelCall('c1', 'list_notes', {}));
      if (turn === 1) return send(200, modelCall('c2', 'append_text', { note_id: id, text: '- cuatro' }));
      return send(200, modelText('Listo'));
    }
    return send(200, modelText('ok'));
  });
});
await new Promise((resolve) => fake.listen(FAKE_PORT, resolve));

const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
await db.connect();
const { rows: [user] } = await db.query(`select id from users where email = 'gonzalo_merino@gmail.com'`);
const access = jwt.sign({ sub: user.id }, process.env.JWT_SECRET, { expiresIn: '10m' });
const headers = { Authorization: `Bearer ${access}`, 'Content-Type': 'application/json' };
const clearUsage = () => db.query(`delete from chat_usage where user_id = $1`, [user.id]);
await clearUsage();

const listId = randomUUID();
await db.query(`insert into notes (id, title, content, user_id) values ($1, 'ZZ lista prueba', '- uno', $2)`, [listId, user.id]);
const listContent = async () => (await db.query('select content from notes where id = $1', [listId])).rows[0].content;
const versionCount = async () => Number((await db.query('select count(*) from note_versions where note_id = $1', [listId])).rows[0].count);

const server = spawn('node', ['index.js'], {
  env: {
    ...process.env,
    PORT: String(SERVER_PORT),
    COLLAB_PORT: '1242',
    GEMINI_API_KEY: 'clave-falsa',
    GEMINI_MODEL: 'modelo-falso',
    GEMINI_BASE_URL: `http://localhost:${FAKE_PORT}`,
    CHAT_DAILY_LIMIT: String(LIMIT),
  },
  stdio: 'ignore',
});

const post = (path, payload, extra = {}) =>
  fetch(`${base}${path}`, { method: 'POST', headers: extra.headers ?? headers, body: JSON.stringify(payload) });
const chat = async (message) => {
  const res = await post('/chat', { message });
  return { status: res.status, body: await res.json() };
};
const undo = async (payload) => {
  const res = await post('/chat/undo', payload);
  return { status: res.status, body: await res.json() };
};

try {
  for (let i = 0; i < 40; i++) {
    try {
      await fetch(`${base}/chat`);
      break;
    } catch {
      await new Promise((r) => setTimeout(r, 500));
    }
  }

  check('sin sesión -> 401', (await fetch(`${base}/chat`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"message":"hola"}' })).status === 401);
  check('mensaje vacío -> 400', (await chat('   ')).status === 400);

  const created = await chat('hoy compré pan');
  check('flujo con herramientas responde ok', created.status === 200 && created.body.ok === true);
  check('hizo 3 llamadas al modelo', requests.length === 3, String(requests.length));

  const r1 = requests[0];
  check('usa la clave en el header', r1.headers['x-goog-api-key'] === 'clave-falsa');
  check('usa el modelo configurado', r1.url === '/v1beta/models/modelo-falso:generateContent', r1.url);
  const system = r1.body.systemInstruction.parts[0].text;
  check('system prompt con restricción y fecha', system.includes('chat de una app de notas') && system.includes('Hoy es'));
  const declarations = r1.body.tools[0].functionDeclarations;
  check('expone las 8 herramientas', declarations.map((d) => d.name).sort().join(',') === 'append_text,create_event,create_note,list_events,list_notes,read_note,replace_text,undo');
  check('list_notes sin parameters', declarations.find((d) => d.name === 'list_notes').parameters === undefined);
  const appendParams = declarations.find((d) => d.name === 'append_text').parameters;
  check('parameters limpios', appendParams.type === 'object' && !('$schema' in appendParams) && !('additionalProperties' in appendParams));
  const r2 = requests[1].body.contents;
  check('conserva thoughtSignature', r2[1].parts[0].thoughtSignature === 'firma-1');
  const fr = r2[2].parts[0].functionResponse;
  check('functionResponse con id y resultado', fr.name === 'list_notes' && fr.id === 'c1' && typeof fr.response.result === 'string');

  check('devuelve batch_id', typeof created.body.batch_id === 'string');
  check('changes: una nota creada con su texto', created.body.changes.length === 1 && created.body.changes[0].created === true && created.body.changes[0].title === 'ZZ chat prueba' && created.body.changes[0].lines.join('|') === 'hola', JSON.stringify(created.body.changes));

  const undoCreated = await undo({ note_id: created.body.changes[0].note_id, batch_id: created.body.batch_id, created: true });
  const { rows: trashed } = await db.query(`select deleted_at from notes where id = $1`, [created.body.changes[0].note_id]);
  check('deshacer nota creada -> a la papelera', undoCreated.status === 200 && trashed[0].deleted_at !== null);
  await db.query(`delete from notes where id = $1`, [created.body.changes[0].note_id]);

  const added = await chat('agregar');
  check('append + replace en la misma nota -> un solo cambio', added.body.changes.length === 1 && added.body.changes[0].note_id === listId && added.body.changes[0].created === false, JSON.stringify(added.body.changes));
  check('líneas agregadas sin repetir la vecina', added.body.changes[0].lines.join('|') === 'dos|tres', added.body.changes[0].lines.join('|'));
  check('contenido actualizado', (await listContent()) === '- uno\n- dos\n- tres', JSON.stringify(await listContent()));

  const undone = await undo({ note_id: listId, batch_id: added.body.batch_id });
  check('deshacer el lote completo vuelve al original', undone.status === 200 && (await listContent()) === '- uno', JSON.stringify(await listContent()));
  check('deshacer borra las versiones del lote', (await versionCount()) === 0);

  const again = await undo({ note_id: listId, batch_id: added.body.batch_id });
  check('deshacer dos veces -> 404', again.status === 404, JSON.stringify(again.body));

  const first = await chat('agregar');
  const second = await chat('agregar otra vez');
  const blocked = await undo({ note_id: listId, batch_id: first.body.batch_id });
  check('no deja deshacer un lote viejo si hay uno posterior -> 409', blocked.status === 409, JSON.stringify(blocked.body));
  const undoSecond = await undo({ note_id: listId, batch_id: second.body.batch_id });
  check('deshacer el lote más reciente', undoSecond.status === 200 && (await listContent()) === '- uno\n- dos\n- tres', JSON.stringify(await listContent()));
  const undoFirst = await undo({ note_id: listId, batch_id: first.body.batch_id });
  check('después sí se puede deshacer el anterior', undoFirst.status === 200 && (await listContent()) === '- uno');

  const third = await chat('agregar');
  await db.query(`update notes set content = content || E'\\n- editado a mano' where id = $1`, [listId]);
  const edited = await undo({ note_id: listId, batch_id: third.body.batch_id });
  check('si el usuario editó después -> 409 y no pisa su edición', edited.status === 409 && (await listContent()).includes('editado a mano'), JSON.stringify(edited.body));

  const other = await post('/chat/undo', { note_id: listId, batch_id: third.body.batch_id }, { headers: { ...headers, Authorization: `Bearer ${jwt.sign({ sub: 'otro-usuario' }, process.env.JWT_SECRET, { expiresIn: '5m' })}` } });
  check('otro usuario no puede deshacer -> 404', other.status === 404);

  const planned = await chat('mates');
  check('evento: un chip de calendario', planned.body.changes.length === 1 && planned.body.changes[0].kind === 'calendar' && planned.body.changes[0].lines[0].includes('ZZ mates con Ana') && planned.body.changes[0].lines[0].includes('tarde'), JSON.stringify(planned.body.changes));
  const { rows: storedEvents } = await db.query(`select date::text as date, period from events where user_id = $1 and title = 'ZZ mates con Ana'`, [user.id]);
  check('evento guardado con fecha y momento', storedEvents.length === 1 && storedEvents[0].date === '2031-03-14' && storedEvents[0].period === 'tarde', JSON.stringify(storedEvents));
  const undoCalendar = await undo({ kind: 'calendar', batch_id: planned.body.batch_id });
  const { rows: goneEvents } = await db.query(`select id from events where user_id = $1 and title = 'ZZ mates con Ana'`, [user.id]);
  check('deshacer calendario borra los eventos del lote', undoCalendar.status === 200 && goneEvents.length === 0);
  check('deshacer calendario dos veces -> 404', (await undo({ kind: 'calendar', batch_id: planned.body.batch_id })).status === 404);

  const nothing = await chat('solo texto');
  check('mensaje sin herramientas -> sin cambios', nothing.status === 200 && nothing.body.changes.length === 0);

  const failure = await chat('fallar');
  check('error del proveedor -> 503 sin filtrar detalles', failure.status === 503 && !JSON.stringify(failure.body).includes('secreto'), JSON.stringify(failure.body));

  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' }).format(new Date());
  await db.query(`update chat_usage set count = $1 where id = $2`, [LIMIT, `${user.id}:${today}`]);
  const limited = await chat('uno más');
  check('límite diario -> 429', limited.status === 429, JSON.stringify(limited.body));
} finally {
  server.kill();
  fake.close();
  await db.query(`delete from events where title like 'ZZ %'`);
  await db.query('delete from notes where id = $1', [listId]);
  await clearUsage();
  await db.end();
}

console.log(results.every(Boolean) ? 'TODO OK' : 'HAY FALLAS');
process.exit(results.every(Boolean) ? 0 : 1);
