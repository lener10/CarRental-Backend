import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
} from "typeorm";
import { Rental } from "../../rentals/entities/rental.entity";
import { User } from "../../users/entities/user.entity";
import {
  PaymentEntryType,
  PaymentMethod,
} from "../../common/enums/domain.enums";

@Entity("payments")
@Index("UQ_payments_idempotency_key", ["idempotencyKey"], { unique: true })
export class Payment {
  @PrimaryGeneratedColumn({ type: "bigint", unsigned: true }) id!: string;
  @Column({ name: "rental_id", type: "bigint", unsigned: true })
  rentalId!: string;
  @ManyToOne(() => Rental, (rental) => rental.payments, {
    onDelete: "RESTRICT",
  })
  @JoinColumn({ name: "rental_id" })
  rental!: Rental;
  @Column({ type: "decimal", precision: 12, scale: 2 }) amount!: string;
  @Column({ name: "payment_method", type: "enum", enum: PaymentMethod })
  paymentMethod!: PaymentMethod;
  @Column({
    name: "entry_type",
    type: "enum",
    enum: PaymentEntryType,
    default: PaymentEntryType.PAYMENT,
  })
  entryType!: PaymentEntryType;
  @Column({ name: "idempotency_key", type: "char", length: 36, nullable: true })
  idempotencyKey!: string | null;
  @Column({
    name: "reversal_of_id",
    type: "bigint",
    unsigned: true,
    nullable: true,
  })
  reversalOfId!: string | null;
  @ManyToOne(() => Payment, (payment) => payment.refunds, {
    nullable: true,
    onDelete: "RESTRICT",
  })
  @JoinColumn({ name: "reversal_of_id" })
  reversalOf!: Payment | null;
  @OneToMany(() => Payment, (payment) => payment.reversalOf)
  refunds!: Payment[];
  @Column({
    name: "paid_at",
    type: "datetime",
    default: () => "CURRENT_TIMESTAMP",
  })
  paidAt!: Date;
  @Column({ type: "varchar", nullable: true, length: 150 }) reference!:
    | string
    | null;
  @Column({ name: "received_by", type: "bigint", unsigned: true })
  receivedById!: string;
  @ManyToOne(() => User, (user) => user.payments, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "received_by" })
  receivedBy!: User;
  @Column({ type: "text", nullable: true }) notes!: string | null;
  @CreateDateColumn({ name: "created_at" }) createdAt!: Date;
}
