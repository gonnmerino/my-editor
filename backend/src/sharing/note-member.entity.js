import { EntitySchema } from 'typeorm';

export const NoteMemberEntity = new EntitySchema({
  name: 'NoteMember',
  tableName: 'note_members',
  columns: {
    id: {
      type: 'text',
      primary: true,
    },
    role: {
      type: 'text',
    },
    created_at: {
      type: 'timestamptz',
      createDate: true,
    },
  },
  relations: {
    note: {
      type: 'many-to-one',
      target: 'Note',
      joinColumn: { name: 'note_id' },
      onDelete: 'CASCADE',
      nullable: false,
    },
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
      name: 'UQ_note_members_note_user',
      columns: ['note', 'user'],
      unique: true,
    },
  ],
});
