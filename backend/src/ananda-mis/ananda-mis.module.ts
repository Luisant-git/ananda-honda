import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { AnandaMisService } from './ananda-mis.service';
import { AnandaMisController } from './ananda-mis.controller';

@Module({
  imports: [PrismaModule],
  controllers: [AnandaMisController],
  providers: [AnandaMisService],
  exports: [AnandaMisService],
})
export class AnandaMisModule {}

