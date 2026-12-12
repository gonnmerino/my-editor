import { z } from 'zod';
import { isIsoDate } from '../events/events.dates';
import { errorResult, guarded, textResult } from './mcp.tools';

const dateSchema = z.string().refine(isIsoDate, 'Fecha inválida, usá el formato YYYY-MM-DD');
const SHORT_DATE = new Intl.DateTimeFormat('es-AR', { day: 'numeric', month: 'short', timeZone: 'UTC' });

const shortDate = (date) => SHORT_DATE.format(new Date(`${date}T12:00:00Z`)).replace('.', '');

export function registerEventTools(server, userId, eventsService, context = {}) {
  const batchId = context.batchId ?? null;
  const notify = context.onChange ?? (() => {});

  server.registerTool(
    'create_event',
    {
      description:
        'Agrega un evento al calendario del usuario. Usala cuando el mensaje mencione algo con fecha o momento (un turno, una salida, un compromiso, un cumpleaños). Calculá la fecha real (YYYY-MM-DD) a partir de la fecha de hoy. Si dijo una hora exacta poné time (HH:MM, 24 h); si solo dijo un momento como "a la tarde" poné period; si no dijo ninguno, dejá ambos vacíos. No la uses para cosas sin fecha.',
      inputSchema: {
        title: z.string().trim().min(1).max(200).describe('Qué es el evento, con las palabras del usuario'),
        date: dateSchema.describe('Fecha en formato YYYY-MM-DD'),
        time: z
          .string()
          .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Hora inválida, usá HH:MM')
          .optional()
          .describe('Hora exacta HH:MM en 24 h, solo si el usuario la dijo'),
        period: z.enum(['mañana', 'tarde', 'noche']).optional().describe('Momento del día, solo si no hay hora exacta'),
      },
    },
    guarded(async ({ title, date, time, period }) => {
      const { event, duplicate } = await eventsService.createEvent(userId, { title, date, time, period }, batchId);
      if (!duplicate) {
        const when = event.time ?? event.period;
        notify({ type: 'event', text: `${shortDate(event.date)}${when ? ` · ${when}` : ''} — ${event.title}` });
      }
      return textResult({ ok: true, duplicate, event });
    }),
  );

  server.registerTool(
    'list_events',
    {
      description:
        'Lista los eventos del calendario del usuario entre dos fechas (inclusive). Usala para ver si un evento ya existe antes de crearlo o para responder qué tiene agendado.',
      inputSchema: {
        from: dateSchema.describe('Desde, YYYY-MM-DD'),
        to: dateSchema.describe('Hasta, YYYY-MM-DD'),
      },
      annotations: { readOnlyHint: true },
    },
    guarded(async ({ from, to }) => {
      if (from > to) return errorResult('from no puede ser posterior a to');
      return textResult(await eventsService.eventsBetween(userId, from, to));
    }),
  );
}
