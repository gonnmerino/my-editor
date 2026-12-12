import { Dependencies, ForbiddenException, Injectable } from '@nestjs/common';
import { UsersService } from '../users/users.service';

@Injectable()
@Dependencies(UsersService)
export class AdminGuard {
  constructor(usersService) {
    this.usersService = usersService;
  }

  async canActivate(context) {
    const req = context.switchToHttp().getRequest();
    const user = await this.usersService.findById(req.user.id);
    if (user?.role !== 'admin') {
      throw new ForbiddenException({ error: 'No tenés permisos' });
    }
    return true;
  }
}
