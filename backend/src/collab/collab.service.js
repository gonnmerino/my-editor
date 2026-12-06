import { Dependencies, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { getRepositoryToken } from '@nestjs/typeorm';
import { JwtService } from '@nestjs/jwt';
import { Server } from '@hocuspocus/server';
import * as Y from 'yjs';
import { IsNull } from 'typeorm';
import { NotesEntity } from '../notes/notes.entity';
import { NoteMemberEntity } from '../sharing/note-member.entity';
import { replaceFragmentWithMarkdown } from './markdown-bridge';

@Injectable()
@Dependencies(
  ConfigService,
  JwtService,
  getRepositoryToken(NotesEntity),
  getRepositoryToken(NoteMemberEntity),
)
export class CollabService {
  logger = new Logger(CollabService.name);

  constructor(configService, jwtService, notesRepository, noteMemberRepository) {
    this.configService = configService;
    this.jwtService = jwtService;
    this.notesRepository = notesRepository;
    this.noteMemberRepository = noteMemberRepository;
  }

  async onModuleInit() {
    const port = Number(this.configService.get('COLLAB_PORT') || 1234);

    this.server = new Server({
      port,
      onAuthenticate: async ({ token, documentName, connectionConfig }) => {
        const payload = await this.jwtService.verifyAsync(token);
        const note = await this.notesRepository.findOne({
          where: { id: documentName, deleted_at: IsNull() },
          relations: { user: true },
        });
        if (!note) throw new Error('Nota no encontrada');

        if (note.user.id === payload.sub) return { userId: payload.sub };

        const member = await this.noteMemberRepository.findOne({
          where: { note: { id: documentName }, user: { id: payload.sub } },
        });
        if (!member) throw new Error('Sin acceso a la nota');

        connectionConfig.readOnly = member.role === 'lector';
        return { userId: payload.sub };
      },
      onLoadDocument: async ({ documentName, document }) => {
        const note = await this.notesRepository.findOne({
          where: { id: documentName },
          select: { id: true, title: true, ydoc_state: true },
        });
        if (note?.ydoc_state) Y.applyUpdate(document, new Uint8Array(note.ydoc_state));
        const titleText = document.getText('title');
        if (titleText.length === 0 && note?.title) titleText.insert(0, note.title);
        return document;
      },
      onStoreDocument: async ({ documentName, document }) => {
        const state = Buffer.from(Y.encodeStateAsUpdate(document));
        const title = document.getText('title').toString();
        await this.notesRepository.update({ id: documentName }, { ydoc_state: state, title });
      },
    });

    await this.server.listen();
    this.logger.log(`Collab escuchando en el puerto ${port}`);
  }

  async replaceNoteMarkdown(noteId, markdown) {
    const connection = await this.server.hocuspocus.openDirectConnection(noteId, {
      direct: true,
    });
    try {
      await connection.transact((document) => {
        replaceFragmentWithMarkdown(document.getXmlFragment('default'), markdown);
      });
    } finally {
      await connection.disconnect();
    }
  }

  hasLiveDocument(noteId) {
    return Boolean(this.server?.hocuspocus.documents.has(noteId));
  }

  async replaceNoteTitle(noteId, title) {
    const connection = await this.server.hocuspocus.openDirectConnection(noteId, {
      direct: true,
    });
    try {
      await connection.transact((document) => {
        const text = document.getText('title');
        text.delete(0, text.length);
        text.insert(0, title);
      });
    } finally {
      await connection.disconnect();
    }
  }

  disconnectUser(noteId, userId) {
    const document = this.server?.hocuspocus.documents.get(noteId);
    if (!document) return;
    for (const connection of document.getConnections()) {
      if (connection.context?.userId === userId) connection.close();
    }
  }

  disconnectNote(noteId) {
    const document = this.server?.hocuspocus.documents.get(noteId);
    if (!document) return;
    for (const connection of document.getConnections()) connection.close();
  }

  async onModuleDestroy() {
    await this.server?.destroy();
  }
}
