import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module';
import { NotesEntity } from '../notes/notes.entity';
import { NoteMemberEntity } from '../sharing/note-member.entity';
import { CollabService } from './collab.service';

@Module({
  imports: [AuthModule, TypeOrmModule.forFeature([NotesEntity, NoteMemberEntity])],
  providers: [CollabService],
  exports: [CollabService],
})
export class CollabModule {}
