import { Dependencies, Injectable } from '@nestjs/common';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { NotesService } from '../notes/notes.service';
import { EventsService } from '../events/events.service';
import { NOTES_INSTRUCTIONS, registerNoteTools } from './mcp.tools';
import { registerEventTools } from './mcp.event-tools';

@Injectable()
@Dependencies(NotesService, EventsService)
export class NotesMcpService {
  constructor(notesService, eventsService) {
    this.notesService = notesService;
    this.eventsService = eventsService;
  }

  createServer(userId, context) {
    const server = new McpServer(
      { name: 'my-editor-notes', version: '1.0.0' },
      { instructions: NOTES_INSTRUCTIONS },
    );
    registerNoteTools(server, userId, this.notesService, context);
    registerEventTools(server, userId, this.eventsService, context);
    return server;
  }
}
