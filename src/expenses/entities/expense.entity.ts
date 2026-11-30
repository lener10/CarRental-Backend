import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from "typeorm";
import { Supplier } from "../../suppliers/entities/supplier.entity";
import { User } from "../../users/entities/user.entity";
import { PaymentMethod } from "../../common/enums/domain.enums";

@Entity("expenses")
export class Expense {
  @PrimaryGeneratedColumn({ type: "bigint", unsigned: true }) id!: string;
  @Column({
    name: "supplier_id",
    type: "bigint",
    unsigned: true,
    nullable: true,
  })
  supplierId!: string | null;
  @ManyToOne(() => Supplier, (supplier) => supplier.expenses, {
    nullable: true,
    onDelete: "RESTRICT",
  })
  @JoinColumn({ name: "supplier_id" })
  supplier!: Supplier | null;
  @Column({ name: "recorded_by", type: "bigint", unsigned: true })
  recordedById!: string;
  @ManyToOne(() => User, (user) => user.expenses, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "recorded_by" })
  recordedBy!: User;
  @Column({ length: 100 }) category!: string;
  @Column({ type: "text", nullable: true }) description!: string | null;
  @Column({ type: "decimal", precision: 12, scale: 2 }) amount!: string;
  @Column({ name: "expense_date", type: "date" }) expenseDate!: string;
  @Column({ name: "payment_method", type: "enum", enum: PaymentMethod })
  paymentMethod!: PaymentMethod;
  @CreateDateColumn({ name: "created_at" }) createdAt!: Date;
  @UpdateDateColumn({ name: "updated_at" }) updatedAt!: Date;
  @DeleteDateColumn({ name: "deleted_at", nullable: true })
  deletedAt!: Date | null;
}
