import { Dependencies, Injectable, NotFoundException } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import { IsNull } from 'typeorm';
import { createHash, randomBytes, randomUUID } from 'crypto';
import { NotesEntity } from '../notes/notes.entity';
import { CollabService } from '../collab/collab.service';
import { ShareLinkEntity } from './share-link.entity';
import { NoteMemberEntity } from './note-member.entity';

@Injectable()
@Dependencies(
  getRepositoryToken(NotesEntity),
  getRepositoryToken(ShareLinkEntity),
  getRepositoryToken(NoteMemberEntity),
  CollabService,
)
export class SharingService {
  constructor(notesRepository, shareLinkRepository, noteMemberRepository, collabService) {
    this.notesRepository = notesRepository;
    this.shareLinkRepository = shareLinkRepository;
    this.noteMemberRepository = noteMemberRepository;
    this.collabService = collabService;
  }

  calcHash(token) {
    return createHash('sha256').update(token).digest('hex');
  }

  async ensureOwner(userId, noteId) {
    const note = await this.notesRepository.findOne({
      where: { id: noteId, user: { id: userId } },
    });
    if (!note) throw new NotFoundException({ error: 'Nota no encontrada' });
    return note;
  }

  async createLink(userId, noteId, role) {
    await this.ensureOwner(userId, noteId);

    await this.shareLinkRepository.update(
      { note: { id: noteId }, role, revoked_at: IsNull() },
      { revoked_at: new Date() },
    );

    const token = randomBytes(32).toString('base64url');
    await this.shareLinkRepository.save({
      id: randomUUID(),
      token_hash: this.calcHash(token),
      role,
      note: { id: noteId },
    });

    return { token, role };
  }

  async revokeLink(userId, noteId) {
    await this.ensureOwner(userId, noteId);

    await this.shareLinkRepository.update(
      { note: { id: noteId }, revoked_at: IsNull() },
      { revoked_at: new Date() },
    );

    return { ok: true };
  }

  async publicNote(token) {
    const link = await this.shareLinkRepository.findOne({
      select: {
        id: true,
        role: true,
        note: { id: true, title: true, content: true },
      },
      where: {
        token_hash: this.calcHash(token),
        revoked_at: IsNull(),
        note: { user: { banned_at: IsNull() } },
      },
      relations: { note: true },
    });
    if (!link || !link.note || link.role !== 'lector')
      throw new NotFoundException({ error: 'Enlace no válido' });

    return { title: link.note.title, content: link.note.content };
  }

  async join(userId, token) {
    const link = await this.shareLinkRepository.findOne({
      where: { token_hash: this.calcHash(token), revoked_at: IsNull() },
      relations: { note: { user: true } },
    });
    if (!link || !link.note || link.note.user.banned_at)
      throw new NotFoundException({ error: 'Enlace no válido' });

    const note = link.note;
    if (note.user.id === userId) return { noteId: note.id };

    const existing = await this.noteMemberRepository.findOne({
      where: { note: { id: note.id }, user: { id: userId } },
    });
    if (!existing) {
      await this.noteMemberRepository.save({
        id: randomUUID(),
        role: link.role,
        note: { id: note.id },
        user: { id: userId },
      });
    }

    return { noteId: note.id };
  }

  async sharedNotes(userId) {
    const members = await this.noteMemberRepository.find({
      select: {
        id: true,
        role: true,
        note: {
          id: true,
          title: true,
          content: true,
          is_pinned: true,
          created_at: true,
          updated_at: true,
          deleted_at: true,
        },
      },
      where: { user: { id: userId }, note: { user: { banned_at: IsNull() } } },
      relations: { note: true },
    });
    return members
      .filter((member) => member.note)
      .map((member) => ({ ...member.note, shared_role: member.role }));
  }

  async listMembers(ownerId, noteId) {
    await this.ensureOwner(ownerId, noteId);

    const members = await this.noteMemberRepository.find({
      where: { note: { id: noteId } },
      relations: { user: true },
    });
    return members.map((member) => ({
      user_id: member.user.id,
      name: member.user.name,
      email: member.user.email,
      role: member.role,
    }));
  }

  async removeMember(ownerId, noteId, memberUserId) {
    await this.ensureOwner(ownerId, noteId);

    const member = await this.noteMemberRepository.findOne({
      where: { note: { id: noteId }, user: { id: memberUserId } },
    });
    if (!member) throw new NotFoundException({ error: 'Miembro no encontrado' });

    await this.noteMemberRepository.delete({ id: member.id });
    this.collabService.disconnectUser(noteId, memberUserId);

    return { ok: true };
  }
}
