import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PrismaModule } from '../prisma/prisma.module';
import { ReservationsService } from './reservations.service';
import { ReservationsResolver } from './reservations.resolver';

@Module({
  imports: [AuthModule, PrismaModule],
  providers: [ReservationsService, ReservationsResolver],
})
export class ReservationsModule {}
