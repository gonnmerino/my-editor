import { z } from 'zod';

const pagination = {
  search: z.string().trim().max(100).default(''),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
};

export const usersQuerySchema = z.object({
  ...pagination,
  status: z.enum(['active', 'banned']).optional(),
});

export const collaborationsQuerySchema = z.object(pagination);
