import { IsEmail, IsNotEmpty, IsOptional, IsString, Matches, MaxLength } from "class-validator";
import { PHONE_NUMBER_REGEX } from "../../common/validators/phone-number";

export class ClientDto {
  @IsString() @MaxLength(100) firstName!: string;
  @IsString() @MaxLength(100) lastName!: string;
  @IsString() @IsOptional() address?: string;
  @IsString() @IsNotEmpty() @Matches(PHONE_NUMBER_REGEX, { message: "Le format du téléphone est invalide." }) @MaxLength(40) phone!: string;
  @IsEmail() @IsOptional() @MaxLength(190) email?: string | null;
  @IsString() @IsOptional() @MaxLength(100) identityNumber?: string;
  @IsString() @IsOptional() @MaxLength(100) licenseNumber?: string;
}

export class UpdateClientDto {
  @IsString() @IsOptional() @MaxLength(100) firstName?: string;
  @IsString() @IsOptional() @MaxLength(100) lastName?: string;
  @IsString() @IsOptional() address?: string;
  @IsString() @IsOptional() @Matches(PHONE_NUMBER_REGEX, { message: "Le format du téléphone est invalide." }) @MaxLength(40) phone?: string;
  @IsEmail() @IsOptional() @MaxLength(190) email?: string | null;
  @IsString() @IsOptional() @MaxLength(100) identityNumber?: string;
  @IsString() @IsOptional() @MaxLength(100) licenseNumber?: string;
}
