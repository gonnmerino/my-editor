import pg from 'pg';
import { randomUUID } from 'crypto';

process.loadEnvFile('.env');

const USER_EMAIL = 'gonzalo_merino@gmail.com';

const notes = [
  {
    title: 'Lista del súper',
    content: '- Pan\n- Leche\n- Huevos\n- Manzanas\n- Yerba',
    is_pinned: true,
  },
  {
    title: 'Tareas de hoy',
    content: '- [ ] Llamar al seguro\n- [ ] Pagar la luz\n- [x] Mandar el informe\n- [ ] Comprar regalo de cumpleaños',
    is_pinned: false,
  },
  {
    title: 'Gastos diciembre',
    content:
      '- 2026-12-01 — Alquiler — 180000\n- 2026-12-02 — Supermercado — 42000\n- 2026-12-03 — Nafta — 25000\n- 2026-12-04 — Farmacia — 8500\n\nTotal hasta hoy: 255500',
    is_pinned: false,
  },
  {
    title: 'Presupuesto mensual',
    content:
      '| Categoría | Presupuesto | Gastado |\n| --- | --- | --- |\n| Alquiler | 180000 | 180000 |\n| Supermercado | 90000 | 42000 |\n| Transporte | 40000 | 25000 |\n| Salud | 30000 | 8500 |\n\nRevisar el gasto en supermercado a mitad de mes.',
    is_pinned: false,
  },
  {
    title: 'Turno dentista',
    content: 'Turno con el dentista el **jueves 10 de diciembre a las 17:30**.\nLlevar la credencial del seguro.',
    is_pinned: false,
  },
  {
    title: 'Ideas para el finde',
    content:
      '## Opciones\n\n- Ir al cine a ver algo nuevo\n- Caminar por el parque y tomar un café\n- Cocinar pastas con Ana\n\nLo más tranquilo sería el parque el sábado a la mañana.',
    is_pinned: false,
  },
  {
    title: 'Receta: pastas caseras',
    content:
      '## Ingredientes\n\n- 300 g de harina\n- 3 huevos\n- Pizca de sal\n\n## Pasos\n\n1. Mezclar la harina con la sal.\n2. Agregar los huevos de a poco y amasar **10 minutos**.\n3. Dejar reposar 30 minutos antes de estirar.',
    is_pinned: false,
  },
  {
    title: 'Pensamientos del día',
    content:
      'Hoy fue un día tranquilo. Terminé lo que tenía pendiente en la oficina y salí temprano.\n\nQuiero retomar el proyecto de la app de notas, sobre todo la parte de la IA, que me entusiasma bastante.\n\n==Recordar hablar con Marta== sobre la reunión del lunes.',
    is_pinned: false,
  },
];

const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();

const { rows: users } = await client.query('SELECT id FROM users WHERE email = $1', [USER_EMAIL]);
if (users.length === 0) {
  console.log(`No existe un usuario con el email ${USER_EMAIL}`);
  await client.end();
  process.exit(1);
}
const userId = users[0].id;

let inserted = 0;
for (const note of notes) {
  const { rows: existing } = await client.query(
    'SELECT id FROM notes WHERE user_id = $1 AND title = $2 AND deleted_at IS NULL',
    [userId, note.title],
  );
  if (existing.length > 0) continue;

  await client.query(
    'INSERT INTO notes (id, title, content, is_pinned, user_id) VALUES ($1, $2, $3, $4, $5)',
    [randomUUID(), note.title, note.content, note.is_pinned, userId],
  );
  inserted++;
}

await client.end();
console.log(`Notas insertadas: ${inserted} de ${notes.length}`);
