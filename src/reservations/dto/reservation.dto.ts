import {
  IsDateString,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from "class-validator";

export class ReservationDto {
  @IsString() @IsNotEmpty() clientId!: string;
  @IsString() @IsNotEmpty() vehicleId!: string;
  @IsDateString() startDate!: string;
  @IsDateString() endDate!: string;
  @IsOptional() @IsString() @MaxLength(2000) notes?: string;
}

export class UpdateReservationDto {
  @IsOptional() @IsString() @IsNotEmpty() clientId?: string;
  @IsOptional() @IsString() @IsNotEmpty() vehicleId?: string;
  @IsOptional() @IsDateString() startDate?: string;
  @IsOptional() @IsDateString() endDate?: string;
  @IsOptional() @IsString() @MaxLength(2000) notes?: string;
}
