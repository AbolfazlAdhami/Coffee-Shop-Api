import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PrismaModule } from '../prisma/prisma.module';
import { PaymentsService } from './payments.service';
import { PaymentsResolver } from './payments.resolver';

@Module({
  imports: [AuthModule, PrismaModule],
  providers: [PaymentsService, PaymentsResolver],
})
export class PaymentsModule {}
