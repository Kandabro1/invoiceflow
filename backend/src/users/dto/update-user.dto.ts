import { IsIn, IsOptional, IsString, Length, MaxLength } from 'class-validator';
import { IfSent } from '../../invoices/dto/invoice.dto';

export class UpdateUserDto {
  @IfSent()
  @IsString()
  @MaxLength(255)
  companyName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  legalForm?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  niu?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  rccm?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  vatRegime?: string;

  @IfSent()
  @IsString()
  @Length(3, 3, {
    message: 'defaultCurrency doit faire 3 caractères (ex. XAF)',
  })
  @IsIn(['XAF'], {
    message: 'defaultCurrency non supportée en V1 (XAF seulement)',
  })
  defaultCurrency?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  address?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  city?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  country?: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  phone?: string;
}
