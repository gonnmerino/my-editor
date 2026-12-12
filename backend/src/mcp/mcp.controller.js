import { Bind, Controller, Delete, Dependencies, Get, Post, Req, Res, UnauthorizedException } from '@nestjs/common';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { ApiTokensService } from './api-tokens.service';
import { NotesMcpService } from './notes-mcp.service';

const methodNotAllowed = (res) =>
  res.status(405).json({
    jsonrpc: '2.0',
    error: { code: -32000, message: 'Method not allowed' },
    id: null,
  });

@Controller('mcp')
@Dependencies(NotesMcpService, ApiTokensService)
export class McpController {
  constructor(notesMcpService, apiTokensService) {
    this.notesMcpService = notesMcpService;
    this.apiTokensService = apiTokensService;
  }

  @Post()
  @Bind(Req(), Res())
  async handle(req, res) {
    const header = req.headers.authorization || '';
    const [bearer, headerToken] = header.split(' ');
    const token = bearer?.toLowerCase() === 'bearer' && headerToken ? headerToken : req.query.token;
    const userId = token ? await this.apiTokensService.userIdFromToken(token) : null;
    if (!userId) throw new UnauthorizedException({ error: 'Token inválido' });

    const server = this.notesMcpService.createServer(userId);
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
    res.on('close', () => {
      transport.close();
      server.close();
    });
    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  }

  @Get()
  @Bind(Res())
  notAllowedGet(res) {
    methodNotAllowed(res);
  }

  @Delete()
  @Bind(Res())
  notAllowedDelete(res) {
    methodNotAllowed(res);
  }
}
