import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { UsersModule } from '../users/users.module';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';
import { AdminGuard } from '../auth/admin.guard';
import { CollabModule } from '../collab/collab.module';

@Module({
  imports: [AuthModule, UsersModule, CollabModule],
  providers: [AdminGuard, AdminService],
  controllers: [AdminController],
})
export class AdminModule {}
