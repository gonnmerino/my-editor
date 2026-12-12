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
import { bannedUsers } from '../utils/banned';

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

  closeUserConnections(userId) {
    this.server?.hocuspocus.documents.forEach((document) => {
      document
        .getConnections()
        .filter((connection) => connection.context?.userId === userId)
        .forEach((connection) => connection.close());
    });
  }

  async onModuleInit() {
    const port = Number(this.configService.get('COLLAB_PORT') || 1234);

    this.server = new Server({
      port,
      onAuthenticate: async ({ token, documentName, connectionConfig }) => {
        const payload = await this.jwtService.verifyAsync(token);
        if (bannedUsers.has(payload.sub)) throw new Error('Cuenta suspendida');
        const note = await this.notesRepository.findOne({
          where: { id: documentName, deleted_at: IsNull() },
          relations: { user: true },
        });
        if (!note) throw new Error('Nota no encontrada');
        if (note.user.banned_at) throw new Error('Nota no disponible');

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
        const stateVector = Buffer.from(Y.encodeStateVector(document)).toString('base64');
        const title = document.getText('title').toString();
        await this.notesRepository.update({ id: documentName }, { ydoc_state: state, title });
        document.broadcastStateless(JSON.stringify({ type: 'saved', stateVector }));
      },
    });

    await this.server.listen();
    this.logger.log(`Collab escuchando en el puerto ${port}`);
  }

  async editDocument(noteId, edit) {
    const connection = await this.server.hocuspocus.openDirectConnection(noteId, {
      direct: true,
    });
    try {
      await connection.transact(edit);
    } finally {
      await connection.disconnect();
    }
  }

  replaceNoteMarkdown(noteId, markdown) {
    return this.editDocument(noteId, (document) => {
      replaceFragmentWithMarkdown(document.getXmlFragment('default'), markdown);
    });
  }

  hasLiveDocument(noteId) {
    return Boolean(this.server?.hocuspocus.documents.has(noteId));
  }

  replaceNoteTitle(noteId, title) {
    return this.editDocument(noteId, (document) => {
      const text = document.getText('title');
      text.delete(0, text.length);
      text.insert(0, title);
    });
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
