import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Invoice } from '../database/entities/invoice.entity';
import { PaymentAllocation } from '../database/entities/payment-allocation.entity';
import { Payment } from '../database/entities/payment.entity';
import { DashboardController } from './dashboard.controller';
import { DashboardService } from './dashboard.service';

@Module({
  imports: [TypeOrmModule.forFeature([Invoice, Payment, PaymentAllocation])],
  controllers: [DashboardController],
  providers: [DashboardService],
})
export class DashboardModule {}
