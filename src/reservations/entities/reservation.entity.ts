import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from "typeorm";
import { Client } from "../../clients/entities/client.entity";
import { Vehicle } from "../../vehicles/entities/vehicle.entity";
import { User } from "../../users/entities/user.entity";
import { Rental } from "../../rentals/entities/rental.entity";
import { ReservationStatus } from "../../common/enums/domain.enums";

@Entity("reservations")
export class Reservation {
  @PrimaryGeneratedColumn({ type: "bigint", unsigned: true }) id!: string;
  @Column({ name: "client_id", type: "bigint", unsigned: true })
  clientId!: string;
  @ManyToOne(() => Client, (client) => client.reservations, {
    onDelete: "RESTRICT",
  })
  @JoinColumn({ name: "client_id" })
  client!: Client;
  @Column({ name: "vehicle_id", type: "bigint", unsigned: true })
  vehicleId!: string;
  @ManyToOne(() => Vehicle, (vehicle) => vehicle.reservations, {
    onDelete: "RESTRICT",
  })
  @JoinColumn({ name: "vehicle_id" })
  vehicle!: Vehicle;
  @Column({ name: "created_by", type: "bigint", unsigned: true })
  createdById!: string;
  @ManyToOne(() => User, (user) => user.reservations, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "created_by" })
  createdBy!: User;
  @Column({ name: "start_date", type: "date" }) startDate!: string;
  @Column({ name: "end_date", type: "date" }) endDate!: string;
  @Column({ name: "daily_price", type: "decimal", precision: 12, scale: 2 })
  dailyPrice!: string;
  @Column({ name: "estimated_total", type: "decimal", precision: 12, scale: 2 })
  estimatedTotal!: string;
  @Column({
    type: "enum",
    enum: ReservationStatus,
    default: ReservationStatus.PENDING,
  })
  status!: ReservationStatus;
  @Column({ type: "text", nullable: true }) notes!: string | null;
  @OneToOne(() => Rental, (rental) => rental.reservation)
  rental!: Rental | null;
  @CreateDateColumn({ name: "created_at" }) createdAt!: Date;
  @UpdateDateColumn({ name: "updated_at" }) updatedAt!: Date;
}
