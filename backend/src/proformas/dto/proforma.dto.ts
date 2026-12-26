import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsEnum,
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { ProformaStatus } from '../../database/types/enums';
import { IfSent, LineInputDto } from '../../invoices/dto/invoice.dto';

const DATE = /^\d{4}-\d{2}-\d{2}$/;

abstract class ProformaFieldsDto {
  @IfSent()
  @Matches(DATE, { message: 'issueDate : format AAAA-MM-JJ' })
  @IsISO8601({ strict: true })
  issueDate?: string;

  @IsOptional()
  @Matches(DATE, { message: 'validUntil : format AAAA-MM-JJ' })
  @IsISO8601({ strict: true })
  validUntil?: string | null;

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

// Pas d'héritage sur clientId : un @ValidateIf hérité rendrait le champ facultatif.
export class CreateProformaDto extends ProformaFieldsDto {
  @IsInt()
  @Min(1)
  clientId!: number;
}

export class UpdateProformaDto extends ProformaFieldsDto {
  @IfSent()
  @IsInt()
  @Min(1)
  clientId?: number;
}

export class QueryProformasDto {
  @IsOptional()
  @IsEnum(ProformaStatus)
  status?: ProformaStatus;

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
