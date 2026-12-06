import { EntitySchema } from 'typeorm';

export const ShareLinkEntity = new EntitySchema({
  name: 'ShareLink',
  tableName: 'share_links',
  columns: {
    id: {
      type: 'text',
      primary: true,
    },
    token_hash: {
      type: 'text',
      unique: true,
    },
    role: {
      type: 'text',
    },
    revoked_at: {
      type: 'timestamptz',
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
