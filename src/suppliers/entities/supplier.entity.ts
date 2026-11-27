import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from "typeorm";
import { Expense } from "../../expenses/entities/expense.entity";

@Entity("suppliers")
@Index("UQ_suppliers_phone", ["phone"], { unique: true })
@Index("UQ_suppliers_email", ["email"], { unique: true })
export class Supplier {
  @PrimaryGeneratedColumn({ type: "bigint", unsigned: true }) id!: string;
  @Column({ length: 150 }) name!: string;
  @Column({
    name: "supplier_type",
    type: "varchar",
    length: 100,
    nullable: true,
  })
  supplierType!: string | null;
  @Column({
    name: "contact_person",
    type: "varchar",
    length: 150,
    nullable: true,
  })
  contactPerson!: string | null;
  @Column({ type: "varchar", length: 40, nullable: true }) phone!:
    | string
    | null;
  @Column({ type: "varchar", length: 190, nullable: true }) email!:
    | string
    | null;
  @Column({ type: "text", nullable: true }) address!: string | null;
  @Column({ type: "text", nullable: true }) notes!: string | null;
  @OneToMany(() => Expense, (expense) => expense.supplier) expenses!: Expense[];
  @CreateDateColumn({ name: "created_at" }) createdAt!: Date;
  @UpdateDateColumn({ name: "updated_at" }) updatedAt!: Date;
}
