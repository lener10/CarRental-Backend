import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from "typeorm";

import { Category } from "../../categories/entities/category.entity";
import { Reservation } from "../../reservations/entities/reservation.entity";
import { Rental } from "../../rentals/entities/rental.entity";

import {
  RecordStatus,
  VehicleCondition,
} from "../../common/enums/domain.enums";

@Entity("vehicles")
export class Vehicle {
  @PrimaryGeneratedColumn({ type: "bigint", unsigned: true })
  id!: string;

  @Column({ name: "category_id", type: "bigint", unsigned: true })
  categoryId!: string;

  @ManyToOne(() => Category, (category) => category.vehicles, {
    nullable: false,
    onDelete: "RESTRICT",
  })
  @JoinColumn({ name: "category_id" })
  category!: Category;

  @Column({ type: "varchar", length: 100 })
  brand!: string;

  @Column({ type: "varchar", length: 100 })
  model!: string;

  @Column({
    name: "registration_number",
    type: "varchar",
    unique: true,
    length: 30,
  })
  registrationNumber!: string;

  @Column({ name: "manufacture_year", type: "smallint", unsigned: true })
  manufactureYear!: number;

  @Column({ type: "varchar", length: 60, nullable: true })
  color!: string | null;

  @Column({
    name: "fuel_type",
    type: "varchar",
    length: 40,
    nullable: true,
  })
  fuelType!: string | null;

  @Column({ type: "smallint", unsigned: true, default: 5 })
  seats!: number;

  @Column({ name: "image_url", type: "varchar", length: 500, nullable: true })
  imageUrl!: string | null;

  @Column({ name: "daily_price", type: "decimal", precision: 12, scale: 2 })
  dailyPrice!: string;

  @Column({ type: "int", unsigned: true, default: 0 })
  mileage!: number;

  @Column({
    name: "condition_status",
    type: "enum",
    enum: VehicleCondition,
    default: VehicleCondition.GOOD,
  })
  conditionStatus!: VehicleCondition;

  @Column({
    name: "record_status",
    type: "enum",
    enum: RecordStatus,
    default: RecordStatus.ACTIVE,
  })
  recordStatus!: RecordStatus;

  @OneToMany(() => Reservation, (reservation) => reservation.vehicle)
  reservations!: Reservation[];

  @OneToMany(() => Rental, (rental) => rental.vehicle)
  rentals!: Rental[];

  @CreateDateColumn({ name: "created_at" })
  createdAt!: Date;

  @UpdateDateColumn({ name: "updated_at" })
  updatedAt!: Date;
}
