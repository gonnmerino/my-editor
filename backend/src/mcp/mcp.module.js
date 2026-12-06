import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module';
import { NotesModule } from '../notes/notes.module';
import { ApiTokenEntity } from './api-token.entity';
import { ApiTokensService } from './api-tokens.service';
import { ApiTokensController } from './api-tokens.controller';
import { McpController } from './mcp.controller';
import { NotesMcpService } from './notes-mcp.service';
import { EventsModule } from '../events/events.module';

@Module({
  imports: [AuthModule, NotesModule, EventsModule,TypeOrmModule.forFeature([ApiTokenEntity])],
  providers: [ApiTokensService, NotesMcpService],
  controllers: [ApiTokensController, McpController],
  exports: [NotesMcpService],
})
export class McpModule {}
