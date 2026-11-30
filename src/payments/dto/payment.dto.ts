import { Type } from "class-transformer";
import {
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
} from "class-validator";
import { PaymentMethod } from "../../common/enums/domain.enums";

export class PaymentDto {
  @IsString() @IsNotEmpty() @MaxLength(20) rentalId!: string;
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2, allowInfinity: false, allowNaN: false })
  @Min(0.01)
  amount!: number;
  @IsEnum(PaymentMethod) paymentMethod!: PaymentMethod;
  @IsUUID() idempotencyKey!: string;
  @IsOptional() @IsString() @MaxLength(150) reference?: string;
  @IsOptional() @IsString() @MaxLength(1000) notes?: string;
}

export class RefundDto {
  @IsString() @IsNotEmpty() @MaxLength(500) reason!: string;
  @IsUUID() idempotencyKey!: string;
}
