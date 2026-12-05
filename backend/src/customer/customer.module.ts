import { Module } from '@nestjs/common';
import { CustomerService } from './customer.service';
import { CustomerController } from './customer.controller';
import { PrismaModule } from '../prisma/prisma.module';
import { AnandaMisModule } from '../ananda-mis/ananda-mis.module';

@Module({
  imports: [PrismaModule, AnandaMisModule],
  controllers: [CustomerController],
  providers: [CustomerService],
})
export class CustomerModule {}