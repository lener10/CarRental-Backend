import {
  IsBoolean,
  IsEmail,
  IsEnum,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from "class-validator";
import { UserRole } from "../../common/enums/domain.enums";
import { PaginationDto } from "../../common/dto/pagination.dto";
import { PHONE_NUMBER_REGEX } from "../../common/validators/phone-number";

export class CreateUserDto {
  @IsString() @IsNotEmpty() @MaxLength(100) firstName!: string;
  @IsString() @IsNotEmpty() @MaxLength(100) lastName!: string;
  @IsString() @Matches(/^[a-zA-Z0-9._-]{3,50}$/) username!: string;
  @IsEmail() @MaxLength(190) email!: string;
  @IsOptional()
  @IsString()
  @Matches(PHONE_NUMBER_REGEX, {
    message: "Le format du téléphone est invalide.",
  })
  @MaxLength(40)
  phone?: string;
  @IsOptional() @IsEnum(UserRole) role?: UserRole;
}

export class UpdateUserDto {
  @IsOptional() @IsString() @IsNotEmpty() @MaxLength(100) firstName?: string;
  @IsOptional() @IsString() @IsNotEmpty() @MaxLength(100) lastName?: string;
  @IsOptional() @IsString() @Matches(/^[a-zA-Z0-9._-]{3,50}$/) username?: string;
  @IsOptional() @IsEmail() @MaxLength(190) email?: string;
  @IsOptional()
  @IsString()
  @Matches(PHONE_NUMBER_REGEX, {
    message: "Le format du téléphone est invalide.",
  })
  @MaxLength(40)
  phone?: string;
  @IsOptional() @IsEnum(UserRole) role?: UserRole;
  @IsOptional() @IsBoolean() isActive?: boolean;
}

export class UsersQueryDto extends PaginationDto {
  @IsOptional() @IsEnum(UserRole) role?: UserRole;
  @IsOptional() @IsIn(["true", "false"]) isActive?: string;
}
