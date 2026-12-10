import {
  IsEmail,
  IsNotEmpty,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

export class RegisterDto {
  @IsEmail({}, { message: 'email doit être une adresse valide' })
  @MaxLength(255)
  email!: string;

  @IsString()
  @MinLength(8, { message: 'password doit contenir au moins 8 caractères' })
  @MaxLength(128)
  password!: string;

  @IsString()
  @IsNotEmpty({ message: 'companyName est requis' })
  @MaxLength(255)
  companyName!: string;
}
