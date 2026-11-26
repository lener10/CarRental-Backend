import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, OneToMany, OneToOne, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';
import { Reservation } from '../../reservations/entities/reservation.entity';
import { Client } from '../../clients/entities/client.entity';
import { Vehicle } from '../../vehicles/entities/vehicle.entity';
import { User } from '../../users/entities/user.entity';
import { Payment } from '../../payments/entities/payment.entity';
import { RentalStatus } from '../../common/enums/domain.enums';

@Entity('rentals')
export class Rental {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true }) id: string;
  @Column({ name: 'reservation_id', type: 'bigint', unsigned: true, nullable: true, unique: true }) reservationId: string | null;
  @OneToOne(() => Reservation, (reservation) => reservation.rental, { nullable: true, onDelete: 'RESTRICT' }) @JoinColumn({ name: 'reservation_id' }) reservation: Reservation | null;
  @Column({ name: 'client_id', type: 'bigint', unsigned: true }) clientId: string;
  @ManyToOne(() => Client, (client) => client.rentals, { onDelete: 'RESTRICT' }) @JoinColumn({ name: 'client_id' }) client: Client;
  @Column({ name: 'vehicle_id', type: 'bigint', unsigned: true }) vehicleId: string;
  @ManyToOne(() => Vehicle, (vehicle) => vehicle.rentals, { onDelete: 'RESTRICT' }) @JoinColumn({ name: 'vehicle_id' }) vehicle: Vehicle;
  @Column({ name: 'recorded_by', type: 'bigint', unsigned: true }) recordedById: string;
  @ManyToOne(() => User, (user) => user.rentals, { onDelete: 'RESTRICT' }) @JoinColumn({ name: 'recorded_by' }) recordedBy: User;
  @Column({ name: 'start_at', type: 'datetime' }) startAt: Date;
  @Column({ name: 'expected_return_at', type: 'datetime' }) expectedReturnAt: Date;
  @Column({ name: 'actual_return_at', type: 'datetime', nullable: true }) actualReturnAt: Date | null;
  @Column({ name: 'rental_days', type: 'int', unsigned: true }) rentalDays: number;
  @Column({ name: 'daily_price', type: 'decimal', precision: 12, scale: 2 }) dailyPrice: string;
  @Column({ name: 'total_amount', type: 'decimal', precision: 12, scale: 2 }) totalAmount: string;
  @Column({ type: 'enum', enum: RentalStatus, default: RentalStatus.ONGOING }) status: RentalStatus;
  @Column({ type: 'text', nullable: true }) notes: string | null;
  @OneToMany(() => Payment, (payment) => payment.rental) payments: Payment[];
  @CreateDateColumn({ name: 'created_at' }) createdAt: Date;
  @UpdateDateColumn({ name: 'updated_at' }) updatedAt: Date;
}
