import { Module } from '@nestjs/common';
import { UsersService } from './users.service';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UsersEntity } from './users.entity';
import { AccountsEntity } from '../accounts/accounts.entity';

@Module({
  imports: [TypeOrmModule.forFeature([UsersEntity, AccountsEntity])],
  providers: [UsersService],
  exports: [UsersService],
})
export class UsersModule {}
