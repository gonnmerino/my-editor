import { EntitySchema } from 'typeorm';

export const ChatUsageEntity = new EntitySchema({
  name: 'ChatUsage',
  tableName: 'chat_usage',
  columns: {
    id: { type: 'text', primary: true },
    day: { type: 'date' },
    count: { type: 'int', default: 0 },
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
