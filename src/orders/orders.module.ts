import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PrismaModule } from '../prisma/prisma.module';
import { OrdersResolver } from './orders.resolver';
import { OrdersService } from './orders.service';

@Module({
  imports: [AuthModule, PrismaModule],
  providers: [OrdersResolver, OrdersService],
})
export class OrdersModule {}
