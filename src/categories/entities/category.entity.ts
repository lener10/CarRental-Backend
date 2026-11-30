import {
  Column,
  CreateDateColumn,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from "typeorm";
import { Vehicle } from "../../vehicles/entities/vehicle.entity";

@Entity("categories")
export class Category {
  @PrimaryGeneratedColumn({ type: "bigint", unsigned: true }) id!: string;
  @Column({ unique: true, length: 100 }) name!: string;
  @Column({ type: "text", nullable: true }) description!: string | null;
  @OneToMany(() => Vehicle, (vehicle) => vehicle.category) vehicles!: Vehicle[];
  vehicleCount?: number;
  @CreateDateColumn({ name: "created_at" }) createdAt!: Date;
  @UpdateDateColumn({ name: "updated_at" }) updatedAt!: Date;
}
