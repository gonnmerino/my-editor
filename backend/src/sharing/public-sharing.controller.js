import { Bind, Controller, Dependencies, Get, Param } from '@nestjs/common';
import { SharingService } from './sharing.service';

@Controller('public/shares')
@Dependencies(SharingService)
export class PublicSharingController {
  constructor(sharingService) {
    this.sharingService = sharingService;
  }

  @Get(':token')
  @Bind(Param('token'))
  async publicNote(token) {
    return this.sharingService.publicNote(token);
  }
}
