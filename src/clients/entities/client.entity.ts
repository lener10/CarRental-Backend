import {
  Column,
  CreateDateColumn,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from "typeorm";
import { Reservation } from "../../reservations/entities/reservation.entity";
import { Rental } from "../../rentals/entities/rental.entity";

@Entity("clients")
export class Client {
  @PrimaryGeneratedColumn({ type: "bigint", unsigned: true }) id!: string;
  @Column({ name: "first_name", length: 100 }) firstName!: string;
  @Column({ name: "last_name", length: 100 }) lastName!: string;
  @Column({ nullable: true, type: "text" }) address!: string | null;
  @Column({ length: 40, unique: true }) phone!: string;
  @Column({ type: "varchar", nullable: true, length: 190 }) email!:
    | string
    | null;
  @Column({
    name: "identity_number",
    type: "varchar",
    nullable: true,
    length: 100,
    unique: true,
  })
  identityNumber!: string | null;
  @Column({
    name: "license_number",
    type: "varchar",
    nullable: true,
    length: 100,
    unique: true,
  })
  licenseNumber!: string | null;
  @Column({
    name: "registered_at",
    type: "datetime",
    default: () => "CURRENT_TIMESTAMP",
  })
  registeredAt!: Date;
  @OneToMany(() => Reservation, (reservation) => reservation.client)
  reservations!: Reservation[];
  @OneToMany(() => Rental, (rental) => rental.client) rentals!: Rental[];
  @CreateDateColumn({ name: "created_at" }) createdAt!: Date;
  @UpdateDateColumn({ name: "updated_at" }) updatedAt!: Date;
}
