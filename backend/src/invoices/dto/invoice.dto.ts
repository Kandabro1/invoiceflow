import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsIn,
  IsInt,
  IsISO8601,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { InvoiceStatus } from '../../database/types/enums';
import type { PaymentStatus } from '../invoice-status.util';

const QUANTITY = /^\d{1,9}(\.\d{1,3})?$/;
const PRICE = /^\d{1,13}(\.\d{1,2})?$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Valide le champ seulement s'il est envoyé (null reste refusé). */
export const IfSent = (): PropertyDecorator =>
  ValidateIf((_object: unknown, value: unknown) => value !== undefined);

export class LineInputDto {
  @IsString()
  @IsNotEmpty({ message: 'description est requise' })
  @MaxLength(1000)
  description!: string;

  @Matches(QUANTITY, { message: 'quantity : nombre à 3 décimales maximum' })
  quantity!: string;

  @Matches(PRICE, { message: 'unitPriceHt : montant à 2 décimales maximum' })
  unitPriceHt!: string;

  @IsInt()
  @Min(1)
  taxRateId!: number;
}

export class UpdateLineDto {
  @IfSent()
  @IsString()
  @IsNotEmpty({ message: 'description est requise' })
  @MaxLength(1000)
  description?: string;

  @IfSent()
  @Matches(QUANTITY, { message: 'quantity : nombre à 3 décimales maximum' })
  quantity?: string;

  @IfSent()
  @Matches(PRICE, { message: 'unitPriceHt : montant à 2 décimales maximum' })
  unitPriceHt?: string;

  @IfSent()
  @IsInt()
  @Min(1)
  taxRateId?: number;
}

export class CreateInvoiceDto {
  @IsInt()
  @Min(1)
  clientId!: number;

  @IfSent()
  @Matches(DATE, { message: 'issueDate : format AAAA-MM-JJ' })
  @IsISO8601({ strict: true })
  issueDate?: string;

  @Matches(DATE, { message: 'dueDate : format AAAA-MM-JJ' })
  @IsISO8601({ strict: true })
  dueDate!: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string | null;

  @IfSent()
  @IsArray()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => LineInputDto)
  lines?: LineInputDto[];
}

export class UpdateInvoiceDto {
  @IfSent()
  @IsInt()
  @Min(1)
  clientId?: number;

  @IfSent()
  @Matches(DATE, { message: 'issueDate : format AAAA-MM-JJ' })
  @IsISO8601({ strict: true })
  issueDate?: string;

  @IfSent()
  @Matches(DATE, { message: 'dueDate : format AAAA-MM-JJ' })
  @IsISO8601({ strict: true })
  dueDate?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string | null;

  @IfSent()
  @IsArray()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => LineInputDto)
  lines?: LineInputDto[];
}

export class QueryInvoicesDto {
  @IsOptional()
  @IsEnum(InvoiceStatus)
  status?: InvoiceStatus;

  @IsOptional()
  @IsIn(['NON_PAYEE', 'PARTIELLEMENT_PAYEE', 'PAYEE'])
  paymentStatus?: PaymentStatus;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    value === 'true' ? true : value === 'false' ? false : value,
  )
  @IsBoolean()
  overdue?: boolean;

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
