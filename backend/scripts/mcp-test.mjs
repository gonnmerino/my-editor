import pg from 'pg';
import jwt from 'jsonwebtoken';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';

process.loadEnvFile('.env');
const base = `http://localhost:${process.env.PORT}/api/v1`;
const results = [];
const check = (name, ok, detail) => {
  results.push(ok);
  console.log(`${ok ? 'OK  ' : 'FAIL'} ${name}${detail ? ' -> ' + detail : ''}`);
};

const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
await db.connect();
const { rows: [user] } = await db.query(`select id from users where email = 'gonzalo_merino@gmail.com'`);
const access = jwt.sign({ sub: user.id }, process.env.JWT_SECRET, { expiresIn: '5m' });
const auth = { Authorization: `Bearer ${access}`, 'Content-Type': 'application/json' };

const created = await (await fetch(`${base}/api-tokens`, { method: 'POST', headers: auth, body: JSON.stringify({ name: 'prueba' }) })).json();
check('crear token', created.token?.startsWith('mcp_'), created.name);

const listed = await (await fetch(`${base}/api-tokens`, { headers: auth })).json();
check('listar tokens sin exponer el token', listed.length >= 1 && !JSON.stringify(listed).includes(created.token));

const connect = async (token) => {
  const client = new Client({ name: 'test', version: '1.0.0' });
  await client.connect(new StreamableHTTPClientTransport(new URL(`${base}/mcp`), { requestInit: { headers: { Authorization: `Bearer ${token}` } } }));
  return client;
};

let rejected = false;
try { await connect('mcp_invalido'); } catch { rejected = true; }
check('token inválido rechazado', rejected);

const client = await connect(created.token);
const tools = await client.listTools();
check(
  'herramientas expuestas',
  tools.tools.map((t) => t.name).sort().join(',') === 'append_text,create_event,create_note,list_events,list_notes,read_note,replace_text,undo',
  tools.tools.map((t) => t.name).join(','),
);

check('instrucciones del servidor', client.getInstructions()?.includes('list_notes'));

const call = async (name, args) => {
  const result = await client.callTool({ name, arguments: args });
  const text = result.content[0].text;
  return { isError: result.isError === true, text, json: result.isError ? null : JSON.parse(text) };
};
const readContent = async (id) => (await call('read_note', { note_id: id })).json.content;

const list = await call('list_notes', {});
check('list_notes devuelve las notas', list.json.length > 0, `${list.json.length} notas`);

const missing = await call('read_note', { note_id: 'no-existe' });
check('nota inexistente -> error controlado', missing.isError, missing.text);

const created1 = await call('create_note', { title: 'ZZ prueba mcp', content: '- uno' });
const noteId = created1.json.id;
check('create_note', !created1.isError && created1.json.title === 'ZZ prueba mcp');
const created2 = await call('create_note', { title: 'ZZ prueba mcp', content: 'otra' });
check('create_note con título repetido agrega número', created2.json.title === 'ZZ prueba mcp 2', created2.json.title);

await call('append_text', { note_id: noteId, text: '- dos' });
check('append_text continúa la lista', (await readContent(noteId)) === '- uno\n- dos', JSON.stringify(await readContent(noteId)));
await call('append_text', { note_id: noteId, text: 'Texto suelto' });
check('append_text de párrafo separa con línea en blanco', (await readContent(noteId)) === '- uno\n- dos\n\nTexto suelto', JSON.stringify(await readContent(noteId)));

const replaced = await call('replace_text', { note_id: noteId, old_text: '- dos', new_text: '- dos\n- tres $& ok' });
check('replace_text inserta', !replaced.isError && (await readContent(noteId)).includes('- dos\n- tres $& ok'), JSON.stringify(await readContent(noteId)));
const noMatch = await call('replace_text', { note_id: noteId, old_text: 'inexistente', new_text: 'x' });
check('replace_text sin coincidencia -> error', noMatch.isError, noMatch.text);
const ambiguous = await call('replace_text', { note_id: noteId, old_text: '- ', new_text: '* ' });
check('replace_text ambiguo -> error', ambiguous.isError, ambiguous.text);

const { rows: [{ count: versions }] } = await db.query('select count(*) from note_versions where note_id = $1', [noteId]);
check('cada escritura guardó snapshot', Number(versions) === 3, versions);

await call('undo', { note_id: noteId });
check('undo 1', (await readContent(noteId)) === '- uno\n- dos\n\nTexto suelto', JSON.stringify(await readContent(noteId)));
await call('undo', { note_id: noteId });
await call('undo', { note_id: noteId });
check('undo 2 y 3 vuelven al original', (await readContent(noteId)) === '- uno');
const noMore = await call('undo', { note_id: noteId });
check('undo sin versiones -> error', noMore.isError, noMore.text);

const ev1 = await call('create_event', { title: 'ZZ mates con Ana', date: '2031-03-14', period: 'tarde' });
check('create_event con momento del día', !ev1.isError && ev1.json.event.period === 'tarde' && ev1.json.event.time === null && ev1.json.duplicate === false, JSON.stringify(ev1.json));
const ev2 = await call('create_event', { title: 'ZZ turno', date: '2031-03-15', time: '10:30' });
check('create_event con hora', !ev2.isError && ev2.json.event.time === '10:30');
const evDup = await call('create_event', { title: 'ZZ mates con Ana', date: '2031-03-14', period: 'tarde' });
check('create_event repetido no duplica', evDup.json.duplicate === true && evDup.json.event.id === ev1.json.event.id);
check('fecha inexistente -> error', (await call('create_event', { title: 'x', date: '2031-02-31' })).isError);
check('hora inválida -> error', (await call('create_event', { title: 'x', date: '2031-03-14', time: '25:99' })).isError);
check('momento inválido -> error', (await call('create_event', { title: 'x', date: '2031-03-14', period: 'madrugada' })).isError);

const inRange = await call('list_events', { from: '2031-03-01', to: '2031-03-31' });
check('list_events devuelve los del rango en orden', inRange.json.length === 2 && inRange.json[0].title === 'ZZ mates con Ana' && inRange.json[1].time === '10:30', JSON.stringify(inRange.json));
check('list_events fuera de rango vacío', (await call('list_events', { from: '2031-04-01', to: '2031-04-30' })).json.length === 0);
check('list_events con rango invertido -> error', (await call('list_events', { from: '2031-04-30', to: '2031-04-01' })).isError);

const restList = await (await fetch(`${base}/events?from=2031-03-01&to=2031-03-31`, { headers: auth })).json();
check('GET /events devuelve los eventos', restList.length === 2);
check('GET /events con fechas inválidas -> 400', (await fetch(`${base}/events?from=hoy&to=mañana`, { headers: auth })).status === 400);
check('GET /events sin sesión -> 401', (await fetch(`${base}/events?from=2031-03-01&to=2031-03-31`)).status === 401);
const restCreate = await fetch(`${base}/events`, { method: 'POST', headers: auth, body: JSON.stringify({ title: 'ZZ manual', date: '2031-03-20', time: '08:15', period: 'tarde' }) });
const restCreated = await restCreate.json();
check('POST /events crea y descarta el momento si hay hora', restCreate.status === 201 && restCreated.time === '08:15' && restCreated.period === null, JSON.stringify(restCreated));
check('POST /events inválido -> 400', (await fetch(`${base}/events`, { method: 'POST', headers: auth, body: JSON.stringify({ title: '', date: '2031-03-20' }) })).status === 400);
check('POST /events fecha imposible -> 400', (await fetch(`${base}/events`, { method: 'POST', headers: auth, body: JSON.stringify({ title: 'x', date: '2031-02-30' }) })).status === 400);
const restPatch = await fetch(`${base}/events/${restCreated.id}`, { method: 'PATCH', headers: auth, body: JSON.stringify({ title: 'ZZ manual editado', date: '2031-03-21', period: 'noche' }) });
const restPatched = await restPatch.json();
check('PATCH /events/:id edita todos los campos', restPatch.status === 200 && restPatched.title === 'ZZ manual editado' && restPatched.date === '2031-03-21' && restPatched.time === null && restPatched.period === 'noche', JSON.stringify(restPatched));
check('PATCH de un evento inexistente -> 404', (await fetch(`${base}/events/no-existe`, { method: 'PATCH', headers: auth, body: JSON.stringify({ title: 'x', date: '2031-03-21' }) })).status === 404);

const restDelete = await fetch(`${base}/events/${ev2.json.event.id}`, { method: 'DELETE', headers: auth });
check('DELETE /events/:id', restDelete.status === 200);
check('DELETE repetido -> 404', (await fetch(`${base}/events/${ev2.json.event.id}`, { method: 'DELETE', headers: auth })).status === 404);
await db.query(`delete from events where title like 'ZZ %'`);

await db.query('delete from notes where id = any($1)', [[noteId, created2.json.id]]);
await client.close();

const del = await fetch(`${base}/api-tokens/${created.id}`, { method: 'DELETE', headers: auth });
check('revocar token', del.status === 200);
let afterRevoke = false;
try { await connect(created.token); } catch { afterRevoke = true; }
check('token revocado ya no entra', afterRevoke);

await db.end();
console.log(results.every(Boolean) ? 'TODO OK' : 'HAY FALLAS');
process.exit(results.every(Boolean) ? 0 : 1);
