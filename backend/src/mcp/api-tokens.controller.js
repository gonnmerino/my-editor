import { Bind, Body, Controller, Delete, Dependencies, Get, Param, Post, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '../auth/auth.guard';
import { ApiTokensService } from './api-tokens.service';
import { createApiTokenSchema } from './mcp.schemas';

@Controller('api-tokens')
@UseGuards(AuthGuard)
@Dependencies(ApiTokensService)
export class ApiTokensController {
  constructor(apiTokensService) {
    this.apiTokensService = apiTokensService;
  }

  @Get()
  @Bind(Req())
  async allTokens(req) {
    return this.apiTokensService.allTokensFromUser(req.user.id);
  }

  @Post()
  @Bind(Req(), Body({ schema: createApiTokenSchema }))
  async createToken(req, body) {
    return this.apiTokensService.createToken(req.user.id, body.name);
  }

  @Delete(':id')
  @Bind(Req(), Param('id'))
  async revokeToken(req, id) {
    return this.apiTokensService.revokeToken(req.user.id, id);
  }
}
