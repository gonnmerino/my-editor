import {
  Dependencies,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { bannedUsers } from '../utils/banned';

const SUSPENDED_MESSAGE = 'Tu cuenta está suspendida';

@Injectable()
@Dependencies(JwtService)
export class AuthGuard {
  constructor(jwtService) {
    this.jwtService = jwtService;
  }
  async canActivate(context) {
    const req = context.switchToHttp().getRequest();
    const header = req.headers.authorization;
    if (!header) throw new UnauthorizedException({ error: 'No hay token' });
    const [bearer, token] = header.split(' ');
    if (bearer.toLowerCase() !== 'bearer' || !token) {
      throw new UnauthorizedException({ error: 'No hay token' });
    }

    try {
      const payload = await this.jwtService.verifyAsync(token)
      req.user = { id: payload.sub };
    } catch {
      throw new UnauthorizedException({ error: 'No hay token' });
    }

    if (bannedUsers.has(req.user.id)) {
      throw new UnauthorizedException({ error: SUSPENDED_MESSAGE });
    }

    return true;
  }
}

