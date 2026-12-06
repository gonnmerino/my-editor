import {
  BadRequestException,
  Bind,
  Body,
  Controller,
  Delete,
  Dependencies,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '../auth/auth.guard';
import { EventsService } from './events.service';
import { isIsoDate } from './events.dates';
import { eventSchema } from './events.schemas';

@Controller('events')
@UseGuards(AuthGuard)
@Dependencies(EventsService)
export class EventsController {
  constructor(eventsService) {
    this.eventsService = eventsService;
  }

  @Get()
  @Bind(Req(), Query('from'), Query('to'))
  async eventsBetween(req, from, to) {
    if (!isIsoDate(from) || !isIsoDate(to))
      throw new BadRequestException({ error: 'from y to deben tener formato YYYY-MM-DD' });
    return this.eventsService.eventsBetween(req.user.id, from, to);
  }

  @Post()
  @Bind(Req(), Body({ schema: eventSchema }))
  async createEvent(req, body) {
    const { event } = await this.eventsService.createEvent(req.user.id, body);
    return event;
  }

  @Patch(':id')
  @Bind(Req(), Param('id'), Body({ schema: eventSchema }))
  async updateEvent(req, id, body) {
    return this.eventsService.updateEvent(req.user.id, id, body);
  }

  @Delete(':id')
  @Bind(Req(), Param('id'))
  async removeEvent(req, id) {
    return this.eventsService.removeEvent(req.user.id, id);
  }
}
