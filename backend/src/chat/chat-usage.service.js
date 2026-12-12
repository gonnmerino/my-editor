import {
  Dependencies,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { getRepositoryToken } from '@nestjs/typeorm';
import { ChatUsageEntity } from './chat-usage.entity';

const DEFAULT_DAILY_LIMIT = 50;

@Injectable()
@Dependencies(getRepositoryToken(ChatUsageEntity), ConfigService)
export class ChatUsageService {
  constructor(usageRepository, configService) {
    this.usageRepository = usageRepository;
    this.dailyLimit =
      Number(configService.get('CHAT_DAILY_LIMIT')) || DEFAULT_DAILY_LIMIT;
    this.timeZone = configService.get('APP_TIMEZONE') || 'America/Argentina/Buenos_Aires';
  }

  today() {
    return new Intl.DateTimeFormat('en-CA', { timeZone: this.timeZone }).format(
      new Date(),
    );
  }

  async consume(userId) {
    const day = this.today();
    const rows = await this.usageRepository.query(
      `INSERT INTO chat_usage (id, user_id, day, count) VALUES ($1, $2, $3, 1)
       ON CONFLICT (id) DO UPDATE SET count = chat_usage.count + 1
       RETURNING count`,
      [`${userId}:${day}`, userId, day],
    );
    if (rows[0].count > this.dailyLimit) {
      throw new HttpException(
        {
          error: 'Llegaste al límite de mensajes de hoy. Mañana podés seguir.',
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }
}
