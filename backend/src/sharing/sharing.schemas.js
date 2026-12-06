import { z } from 'zod';

export const createShareSchema = z.object({
  role: z.enum(['editor', 'lector']),
});
