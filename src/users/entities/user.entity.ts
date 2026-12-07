import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from "typeorm";
import { UserRole } from "../../common/enums/domain.enums";
import { Reservation } from "../../reservations/entities/reservation.entity";
import { Rental } from "../../rentals/entities/rental.entity";
import { Payment } from "../../payments/entities/payment.entity";
import { Expense } from "../../expenses/entities/expense.entity";
import { ActivityLog } from "../../activity-logs/entities/activity-log.entity";

@Entity("users")
@Index("UQ_users_username", ["username"], { unique: true })
export class User {
  @PrimaryGeneratedColumn({ type: "bigint", unsigned: true }) id!: string;
  @Column({ name: "first_name", length: 100 }) firstName!: string;
  @Column({ name: "last_name", length: 100 }) lastName!: string;
  @Column({ length: 50 }) username!: string;
  @Column({ unique: true, length: 190 }) email!: string;
  @Column({ name: "password_hash", select: false, length: 255 })
  passwordHash!: string;
  @Column({
    name: "profile_image_url",
    type: "varchar",
    nullable: true,
    length: 500,
  })
  profileImageUrl!: string | null;
  @Column({ type: "varchar", nullable: true, length: 40 }) phone!:
    | string
    | null;
  @Column({ type: "enum", enum: UserRole, default: UserRole.EMPLOYEE })
  role!: UserRole;
  @Column({ name: "is_active", default: true }) isActive!: boolean;
  @Column({ name: "must_change_password", default: false })
  mustChangePassword!: boolean;
  @Column({ name: "last_login_at", type: "datetime", nullable: true })
  lastLoginAt!: Date | null;
  @OneToMany(() => Reservation, (reservation) => reservation.createdBy)
  reservations!: Reservation[];
  @OneToMany(() => Rental, (rental) => rental.recordedBy) rentals!: Rental[];
  @OneToMany(() => Payment, (payment) => payment.receivedBy)
  payments!: Payment[];
  @OneToMany(() => Expense, (expense) => expense.recordedBy)
  expenses!: Expense[];
  @OneToMany(() => ActivityLog, (log) => log.user) activityLogs!: ActivityLog[];
  @CreateDateColumn({ name: "created_at" }) createdAt!: Date;
  @UpdateDateColumn({ name: "updated_at" }) updatedAt!: Date;
}
