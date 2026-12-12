import { ConflictException, Dependencies, Injectable, NotFoundException } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import { NotesEntity } from './notes.entity';
import { NoteMemberEntity } from '../sharing/note-member.entity';
import { NoteVersionEntity } from './note-version.entity';
import { CollabService } from '../collab/collab.service';
import { randomUUID } from 'crypto';
import { IsNull, Like, Not } from 'typeorm';

const normalizeMarkdown = (value) =>
  (value ?? '').replace(/-{3,}/g, '---').replace(/\s+/g, ' ').trim();

@Injectable()
@Dependencies(
  getRepositoryToken(NotesEntity),
  getRepositoryToken(NoteMemberEntity),
  CollabService,
  getRepositoryToken(NoteVersionEntity),
)
export class NotesService {
  constructor(notesRepository, noteMemberRepository, collabService, versionsRepository) {
    this.notesRepository = notesRepository;
    this.noteMemberRepository = noteMemberRepository;
    this.collabService = collabService;
    this.versionsRepository = versionsRepository;
  }
  async allNotesFromUser(userId) {
    return this.notesRepository.find({
      where: { user: { id: userId } },
      order: { created_at: 'DESC' },
    });
  }

  async noteIdsFromUser(userId) {
    const own = await this.notesRepository.find({
      where: { user: { id: userId } },
      select: { id: true },
    });
    const memberships = await this.noteMemberRepository.find({
      where: { user: { id: userId }, note: { user: { banned_at: IsNull() } } },
      relations: { note: true },
      select: { id: true, note: { id: true } },
    });
    return [...own, ...memberships.map((member) => member.note).filter(Boolean)].map((note) => note.id);
  }

  async createNote(userId, data) {
    const title = await this.nextAvailableTitle(userId, data.title || 'Titulo');
    return this.notesRepository.save({
      id: randomUUID(),
      title,
      content: data.content,
      is_pinned: data.is_pinned,
      user: { id: userId },
    });
  }

  async nextAvailableTitle(userId, baseTitle) {
    const similar = await this.notesRepository.find({
      where: { user: { id: userId }, title: Like(`${baseTitle}%`) },
      select: { title: true },
    });
    const taken = new Set(similar.map((note) => note.title));

    if (!taken.has(baseTitle)) return baseTitle;

    let number = 2;
    while (taken.has(`${baseTitle} ${number}`)) number++;
    return `${baseTitle} ${number}`;
  }

  async updateNote(userId, noteId, data) {
    try {
      await this.notesRepository.update(
        { id: noteId, user: { id: userId } },
        {
          title: data.title,
          content: data.content,
          description: data.description,
          is_pinned: data.is_pinned,
        },
      );
    } catch (error) {
      if (error.code === '23505')
        throw new ConflictException({ error: 'Ya tenés una nota con ese título' });
      throw error;
    }
    const note = await this.notesRepository.findOne({
      where: { id: noteId, user: { id: userId } },
    });
    if (!note) throw new NotFoundException({ error: 'Nota no encontrada' });
    if (data.title !== undefined && !this.collabService.hasLiveDocument(noteId))
      await this.collabService.replaceNoteTitle(noteId, data.title);
    return note;
  }

  async updateContent(userId, noteId, content) {
    const isOwner = await this.notesRepository.count({
      where: { id: noteId, user: { id: userId } },
    });
    const isCollaborator = isOwner
      ? 0
      : await this.noteMemberRepository.count({
          where: {
            note: { id: noteId, user: { banned_at: IsNull() } },
            user: { id: userId },
            role: 'editor',
          },
        });
    if (!isOwner && !isCollaborator)
      throw new NotFoundException({ error: 'Nota no encontrada' });

    await this.notesRepository.update({ id: noteId }, { content });
    if (!this.collabService.hasLiveDocument(noteId))
      await this.collabService.replaceNoteMarkdown(noteId, content);
    return { ok: true };
  }

  async personalNotesFromUser(userId) {
    return this.notesRepository
      .createQueryBuilder('note')
      .where('"note"."user_id" = :userId', { userId })
      .andWhere('"note"."deleted_at" IS NULL')
      .andWhere(
        'NOT EXISTS (SELECT 1 FROM "note_members" m WHERE m."note_id" = "note"."id")',
      )
      .orderBy('"note"."created_at"', 'DESC')
      .getMany();
  }

  async personalNoteFromUser(userId, noteId) {
    return this.notesRepository
      .createQueryBuilder('note')
      .where('"note"."id" = :noteId', { noteId })
      .andWhere('"note"."user_id" = :userId', { userId })
      .andWhere('"note"."deleted_at" IS NULL')
      .andWhere(
        'NOT EXISTS (SELECT 1 FROM "note_members" m WHERE m."note_id" = "note"."id")',
      )
      .getOne();
  }

  async replaceContentWithSnapshot(userId, noteId, content, batchId = null) {
    const note = await this.notesRepository.findOne({
      where: { id: noteId, user: { id: userId } },
    });
    if (!note) throw new NotFoundException({ error: 'Nota no encontrada' });

    const members = await this.noteMemberRepository.count({
      where: { note: { id: noteId } },
    });
    if (members > 0)
      throw new ConflictException({ error: 'La nota tiene colaboradores' });

    await this.versionsRepository.save({
      id: randomUUID(),
      content: note.content,
      applied_content: content,
      batch_id: batchId,
      note: { id: noteId },
    });
    await this.collabService.replaceNoteMarkdown(noteId, content);
    await this.notesRepository.update({ id: noteId }, { content });
    return { ok: true };
  }

  async undoBatch(userId, noteId, batchId) {
    const note = await this.notesRepository.findOne({
      where: { id: noteId, user: { id: userId } },
    });
    if (!note) throw new NotFoundException({ error: 'Nota no encontrada' });

    const members = await this.noteMemberRepository.count({
      where: { note: { id: noteId } },
    });
    if (members > 0)
      throw new ConflictException({ error: 'La nota tiene colaboradores' });

    const versions = await this.versionsRepository.find({
      where: { note: { id: noteId } },
      order: { created_at: 'ASC' },
    });
    const batch = versions.filter((version) => version.batch_id === batchId);
    if (batch.length === 0)
      throw new NotFoundException({ error: 'No hay nada para deshacer en esa nota' });

    const last = versions[versions.length - 1];
    if (last.batch_id !== batchId)
      throw new ConflictException({ error: 'Esa nota tuvo cambios posteriores' });
    if (normalizeMarkdown(note.content) !== normalizeMarkdown(last.applied_content))
      throw new ConflictException({ error: 'Editaste esa nota después del cambio' });

    await this.collabService.replaceNoteMarkdown(noteId, batch[0].content);
    await this.notesRepository.update({ id: noteId }, { content: batch[0].content });
    await this.versionsRepository.delete(batch.map((version) => version.id));
    return { ok: true };
  }

  async restoreLastSnapshot(userId, noteId) {
    const note = await this.notesRepository.findOne({
      where: { id: noteId, user: { id: userId } },
    });
    if (!note) throw new NotFoundException({ error: 'Nota no encontrada' });

    const version = await this.versionsRepository.findOne({
      where: { note: { id: noteId } },
      order: { created_at: 'DESC' },
    });
    if (!version)
      throw new NotFoundException({ error: 'No hay versiones anteriores para restaurar' });

    await this.collabService.replaceNoteMarkdown(noteId, version.content);
    await this.notesRepository.update({ id: noteId }, { content: version.content });
    await this.versionsRepository.delete({ id: version.id });
    return { ok: true };
  }

  async deleteNote(userId, noteId) {
    const result = await this.notesRepository.softDelete({
      id: noteId,
      user: { id: userId },
    });
    if (result.affected === 0)
      throw new NotFoundException({ error: 'Nota no encontrada' });

    this.collabService.disconnectNote(noteId);
    return { delete: true };
  }

  async allNotesInTrash(userId) {
    return this.notesRepository.find({
      where: { user: { id: userId }, deleted_at: Not(IsNull()) },
      withDeleted: true,
      order: { deleted_at: 'DESC' },
    });
  }

  async restoreNote(userId, noteId) {
    const result = await this.notesRepository.restore({
      id: noteId,
      user: { id: userId },
      deleted_at: Not(IsNull()),
    });
    if (result.affected === 0)
      throw new NotFoundException({ error: 'Nota no encontrada' });

    return this.notesRepository.findOne({
      where: { id: noteId, user: { id: userId } },
    });
  }

  async permanentDeleteNote(userId, noteId) {
    const result = await this.notesRepository.delete({
      id: noteId,
      user: { id: userId },
      deleted_at: Not(IsNull()),
    });
    if (result.affected === 0)
      throw new NotFoundException({ error: 'Nota no encontrada' });

    return { delete: true };
  }
}
