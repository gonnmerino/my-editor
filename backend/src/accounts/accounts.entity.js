import { EntitySchema } from 'typeorm';

export const AccountsEntity = new EntitySchema({
  name: 'Account',
  tableName: 'accounts',
  columns: {
    id: { type: 'text', primary: true },
    provider: { type: 'text' },
    provider_account_id: { type: 'text' },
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
  indices: [
    {
      name: 'UQ_accounts_provider',
      columns: ['provider', 'provider_account_id'],
      unique: true,
    },
  ],
});