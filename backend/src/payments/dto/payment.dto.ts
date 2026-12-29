import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  IsArray,
  IsEnum,
  IsInt,
  IsISO8601,
  IsOptional,
  Matches,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { PaymentMethod } from '../../database/types/enums';

const AMOUNT = /^\d{1,13}(\.\d{1,2})?$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

export class AllocationInputDto {
  @IsInt()
  @Min(1)
  invoiceId!: number;

  @Matches(AMOUNT, { message: 'amount : montant à 2 décimales maximum' })
  amount!: string;
}

export class CreatePaymentDto {
  @IsInt()
  @Min(1)
  clientId!: number;

  @Matches(DATE, { message: 'paymentDate : format AAAA-MM-JJ' })
  @IsISO8601({ strict: true })
  paymentDate!: string;

  @Matches(AMOUNT, { message: 'amount : montant à 2 décimales maximum' })
  amount!: string;

  @IsEnum(PaymentMethod)
  method!: PaymentMethod;

  @IsArray()
  @ArrayNotEmpty({ message: 'allocations : au moins une répartition' })
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => AllocationInputDto)
  allocations!: AllocationInputDto[];
}

export class QueryPaymentsDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  clientId?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}
