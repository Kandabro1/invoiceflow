import {
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { ClientType } from '../../database/types/enums';

export class CreateClientDto {
  @IsEnum(ClientType, { message: 'type doit être PARTICULIER ou ENTREPRISE' })
  type!: ClientType;

  @IsString()
  @IsNotEmpty({ message: 'name est requis' })
  @MaxLength(255)
  name!: string;

  @IsOptional()
  @IsEmail({}, { message: 'email doit être une adresse valide' })
  @MaxLength(255)
  email?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  niu?: string;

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
