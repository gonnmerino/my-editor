import { EntitySchema } from 'typeorm';

export const ApiTokenEntity = new EntitySchema({
  name: 'ApiToken',
  tableName: 'api_tokens',
  columns: {
    id: { type: 'text', primary: true },
    name: { type: 'text' },
    token_hash: { type: 'text', unique: true },
    last_used_at: { type: 'timestamptz', nullable: true },
    created_at: { type: 'timestamptz', default: () => 'now()' },
  },
  relations: {
    user: {
      type: 'many-to-one',
      target: 'User',
      joinColumn: { name: 'user_id' },
      onDelete: 'CASCADE',
      nullable: false,
    },
  },
});
