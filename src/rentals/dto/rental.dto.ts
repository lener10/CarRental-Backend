import { IsDateString, IsOptional, IsString } from 'class-validator';
export class RentalDto { @IsOptional() @IsString() reservationId?: string; @IsOptional() @IsString() clientId?: string; @IsOptional() @IsString() vehicleId?: string; @IsDateString() startAt: string; @IsDateString() expectedReturnAt: string; @IsOptional() @IsString() notes?: string; }
