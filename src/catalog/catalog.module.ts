import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { AuthModule } from '../auth/auth.module';
import { CatalogResolver } from './catalog.resolver';
import { CatalogService } from './catalog.service';

@Module({
  imports: [PrismaModule, AuthModule],
  providers: [CatalogResolver, CatalogService],
})
export class CatalogModule {}
