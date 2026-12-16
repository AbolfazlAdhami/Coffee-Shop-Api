import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PrismaModule } from '../prisma/prisma.module';
import { ReportsService } from './reports.service';
import { ReportsResolver } from './reports.resolver';

@Module({
  imports: [AuthModule, PrismaModule],
  providers: [ReportsService, ReportsResolver],
})
export class ReportsModule {}
