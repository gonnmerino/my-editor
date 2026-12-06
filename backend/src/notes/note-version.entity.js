import { EntitySchema } from 'typeorm';

export const NoteVersionEntity = new EntitySchema({
  name: 'NoteVersion',
  tableName: 'note_versions',
  columns: {
    id: {
      type: 'text',
      primary: true,
    },
    content: {
      type: 'text',
    },
    applied_content: {
      type: 'text',
      nullable: true,
    },
    batch_id: {
      type: 'text',
      nullable: true,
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
  },
});
