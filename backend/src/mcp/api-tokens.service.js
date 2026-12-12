import { Dependencies, Injectable, NotFoundException } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import { createHash, randomBytes, randomUUID } from 'crypto';
import { ApiTokenEntity } from './api-token.entity';

const hashToken = (token) => createHash('sha256').update(token).digest('hex');

@Injectable()
@Dependencies(getRepositoryToken(ApiTokenEntity))
export class ApiTokensService {
  constructor(tokensRepository) {
    this.tokensRepository = tokensRepository;
  }

  async createToken(userId, name) {
    const token = `mcp_${randomBytes(32).toString('base64url')}`;
    const saved = await this.tokensRepository.save({
      id: randomUUID(),
      name,
      token_hash: hashToken(token),
      user: { id: userId },
    });
    return { id: saved.id, name: saved.name, created_at: saved.created_at, token };
  }

  async allTokensFromUser(userId) {
    return this.tokensRepository.find({
      where: { user: { id: userId } },
      select: { id: true, name: true, last_used_at: true, created_at: true },
      order: { created_at: 'DESC' },
    });
  }

  async revokeToken(userId, tokenId) {
    const result = await this.tokensRepository.delete({ id: tokenId, user: { id: userId } });
    if (result.affected === 0) throw new NotFoundException({ error: 'Token no encontrado' });
    return { delete: true };
  }

  async userIdFromToken(token) {
    const record = await this.tokensRepository.findOne({
      where: { token_hash: hashToken(token) },
      relations: { user: true },
    });
    if (!record || record.user.banned_at) return null;
    await this.tokensRepository.update({ id: record.id }, { last_used_at: new Date() });
    return record.user.id;
  }
}
