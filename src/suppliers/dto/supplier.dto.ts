import { Transform } from "class-transformer";
import {
  IsEmail,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from "class-validator";

export class SupplierDto {
  @IsString() @Matches(/.*\S.*/) @MaxLength(150) name!: string;
  @IsOptional() @IsString() @MaxLength(100) supplierType?: string;
  @IsOptional() @IsString() @MaxLength(150) contactPerson?: string;
  @IsOptional()
  @IsString()
  @MaxLength(40)
  @Matches(/^\+?[0-9().\s-]{7,40}$/)
  phone?: string;
  @IsOptional()
  @Transform(({ value }) =>
    typeof value === "string" ? value.trim().toLowerCase() : value,
  )
  @IsEmail()
  @MaxLength(190)
  email?: string;
  @IsOptional() @IsString() @MaxLength(1000) address?: string;
  @IsOptional() @IsString() @MaxLength(2000) notes?: string;
}

export class UpdateSupplierDto {
  @IsOptional() @IsString() @Matches(/.*\S.*/) @MaxLength(150) name?: string;
  @IsOptional() @IsString() @MaxLength(100) supplierType?: string;
  @IsOptional() @IsString() @MaxLength(150) contactPerson?: string;
  @IsOptional()
  @IsString()
  @MaxLength(40)
  @Matches(/^\+?[0-9().\s-]{7,40}$/)
  phone?: string;
  @IsOptional()
  @Transform(({ value }) =>
    typeof value === "string" ? value.trim().toLowerCase() : value,
  )
  @IsEmail()
  @MaxLength(190)
  email?: string;
  @IsOptional() @IsString() @MaxLength(1000) address?: string;
  @IsOptional() @IsString() @MaxLength(2000) notes?: string;
}
