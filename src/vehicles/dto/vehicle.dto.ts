import { Type } from "class-transformer";
import {
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from "class-validator";
import {
  RecordStatus,
  VehicleCondition,
} from "../../common/enums/domain.enums";

export class VehicleDto {
  @IsString() @IsNotEmpty() categoryId!: string;
  @IsString() @IsNotEmpty() @MaxLength(100) brand!: string;
  @IsString() @IsNotEmpty() @MaxLength(100) model!: string;
  @IsString() @IsNotEmpty() @MaxLength(30) registrationNumber!: string;
  @Type(() => Number) @IsInt() @Min(1900) @Max(2100) manufactureYear!: number;
  @IsOptional() @IsString() @MaxLength(60) color?: string;
  @IsOptional() @IsString() @MaxLength(40) fuelType?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) seats?: number;
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  dailyPrice!: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) mileage?: number;
  @IsOptional() @IsEnum(VehicleCondition) conditionStatus?: VehicleCondition;
  @IsOptional() @IsEnum(RecordStatus) recordStatus?: RecordStatus;
}

export class UpdateVehicleDto {
  @IsOptional() @IsString() @IsNotEmpty() categoryId?: string;
  @IsOptional() @IsString() @IsNotEmpty() @MaxLength(100) brand?: string;
  @IsOptional() @IsString() @IsNotEmpty() @MaxLength(100) model?: string;
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(30)
  registrationNumber?: string;
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1900)
  @Max(2100)
  manufactureYear?: number;
  @IsOptional() @IsString() @MaxLength(60) color?: string;
  @IsOptional() @IsString() @MaxLength(40) fuelType?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) seats?: number;
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  dailyPrice?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) mileage?: number;
  @IsOptional() @IsEnum(VehicleCondition) conditionStatus?: VehicleCondition;
  @IsOptional() @IsEnum(RecordStatus) recordStatus?: RecordStatus;
}
