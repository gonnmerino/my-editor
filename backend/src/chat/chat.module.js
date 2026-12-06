import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module';
import { McpModule } from '../mcp/mcp.module';
import { NotesModule } from '../notes/notes.module';
import { EventsModule } from '../events/events.module';
import { ChatUsageEntity } from './chat-usage.entity';
import { ChatUsageService } from './chat-usage.service';
import { ChatService } from './chat.service';
import { ChatController } from './chat.controller';

@Module({
  imports: [AuthModule, McpModule, NotesModule, EventsModule,TypeOrmModule.forFeature([ChatUsageEntity])],
  providers: [ChatUsageService, ChatService],
  controllers: [ChatController],
})
export class ChatModule {}
