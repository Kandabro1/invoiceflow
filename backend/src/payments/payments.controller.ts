import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Query,
} from '@nestjs/common';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthUser } from '../common/decorators/current-user.decorator';
import { CreatePaymentDto, QueryPaymentsDto } from './dto/payment.dto';
import type { PaymentResponse } from './payment.mapper';
import { PaymentsService } from './payments.service';
import type { PaymentPage, PaymentResult } from './payments.service';

@Controller('payments')
export class PaymentsController {
  constructor(private readonly payments: PaymentsService) {}

  @Get()
  async findAll(
    @CurrentUser() user: AuthUser,
    @Query() query: QueryPaymentsDto,
  ): Promise<PaymentPage> {
    return this.payments.lister(user.id, query);
  }

  @Get(':id')
  async findOne(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<PaymentResponse> {
    return this.payments.detail(user.id, id);
  }

  @Post()
  async create(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreatePaymentDto,
  ): Promise<PaymentResult> {
    return this.payments.enregistrerPaiement(user.id, dto);
  }
}
