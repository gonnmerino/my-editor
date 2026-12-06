import { z } from 'zod';
import { isIsoDate } from './events.dates';

export const EVENT_PERIODS = ['mañana', 'tarde', 'noche'];

export const eventSchema = z.object({
  title: z.string().trim().min(1).max(200),
  date: z.string().refine(isIsoDate, 'Fecha inválida'),
  time: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Hora inválida')
    .nullish(),
  period: z.enum(EVENT_PERIODS).nullish(),
});
