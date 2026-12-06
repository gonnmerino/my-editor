import {
  Bind,
  Body,
  Controller,
  Delete,
  Dependencies,
  Get,
  HttpCode,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '../auth/auth.guard';
import { SharingService } from './sharing.service';
import { createShareSchema } from './sharing.schemas';

@Controller('sharing')
@UseGuards(AuthGuard)
@Dependencies(SharingService)
export class SharingController {
  constructor(sharingService) {
    this.sharingService = sharingService;
  }

  @Post('notes/:id')
  @Bind(Req(), Param('id'), Body({ schema: createShareSchema }))
  async createLink(req, id, body) {
    return this.sharingService.createLink(req.user.id, id, body.role);
  }

  @Delete('notes/:id')
  @Bind(Req(), Param('id'))
  async revokeLink(req, id) {
    return this.sharingService.revokeLink(req.user.id, id);
  }

  @Post('join/:token')
  @HttpCode(200)
  @Bind(Req(), Param('token'))
  async join(req, token) {
    return this.sharingService.join(req.user.id, token);
  }

  @Get('shared')
  @Bind(Req())
  async sharedNotes(req) {
    return this.sharingService.sharedNotes(req.user.id);
  }

  @Get('notes/:id/members')
  @Bind(Req(), Param('id'))
  async listMembers(req, id) {
    return this.sharingService.listMembers(req.user.id, id);
  }

  @Delete('notes/:id/members/:userId')
  @Bind(Req(), Param('id'), Param('userId'))
  async removeMember(req, id, userId) {
    return this.sharingService.removeMember(req.user.id, id, userId);
  }
}
