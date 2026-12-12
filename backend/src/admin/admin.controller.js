import {
  Bind,
  Controller,
  Dependencies,
  Delete,
  Get,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '../auth/auth.guard';
import { AdminGuard } from '../auth/admin.guard';
import { AdminService } from './admin.service';
import { collaborationsQuerySchema, usersQuerySchema } from './admin.schemas';

@Controller('admin')
@UseGuards(AuthGuard, AdminGuard)
@Dependencies(AdminService)
export class AdminController {
  constructor(adminService) {
    this.adminService = adminService;
  }

  @Get('overview')
  overview() {
    return this.adminService.overview();
  }

  @Get('users')
  @Bind(Query({ schema: usersQuerySchema }))
  users(query) {
    return this.adminService.users(query);
  }

  @Get('collaborations')
  @Bind(Query({ schema: collaborationsQuerySchema }))
  collaborations(query) {
    return this.adminService.collaborations(query);
  }

  @Post('users/:id/ban')
  @Bind(Req(), Param('id'))
  ban(req, id) {
    return this.adminService.ban(req.user.id, id);
  }

  @Delete('users/:id/ban')
  @Bind(Param('id'))
  unban(id) {
    return this.adminService.unban(id);
  }
}
