import { Type } from "class-transformer";
import {
  IsDateString,
  IsEnum,
  IsIn,
  IsNumber,
  IsNumberString,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from "class-validator";
import { PaymentMethod } from "../../common/enums/domain.enums";

export const EXPENSE_CATEGORIES = [
  "Entretien",
  "Carburant",
  "Assurance",
  "Réparation",
  "Nettoyage",
  "Administration",
  "Autre",
] as const;

export class ExpenseDto {
  @IsOptional() @IsNumberString() supplierId?: string | null;
  @IsString() @MaxLength(100) @IsIn(EXPENSE_CATEGORIES) category!: string;
  @IsOptional() @IsString() @MaxLength(1000) description?: string;
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  @Max(9999999999.99)
  amount!: number;
  @IsDateString() expenseDate!: string;
  @IsEnum(PaymentMethod) paymentMethod!: PaymentMethod;
}

export class UpdateExpenseDto {
  @IsOptional() @IsNumberString() supplierId?: string | null;
  @IsOptional()
  @IsString()
  @MaxLength(100)
  @IsIn(EXPENSE_CATEGORIES)
  category?: string;
  @IsOptional() @IsString() @MaxLength(1000) description?: string;
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  @Max(9999999999.99)
  amount?: number;
  @IsOptional() @IsDateString() expenseDate?: string;
  @IsOptional() @IsEnum(PaymentMethod) paymentMethod?: PaymentMethod;
}
