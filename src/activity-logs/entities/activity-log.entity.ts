import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from "typeorm";
import { User } from "../../users/entities/user.entity";

@Entity("activity_logs")
export class ActivityLog {
  @PrimaryGeneratedColumn({ type: "bigint", unsigned: true }) id!: string;
  @Column({ name: "user_id", type: "bigint", unsigned: true, nullable: true })
  userId!: string | null;
  @ManyToOne(() => User, (user) => user.activityLogs, {
    nullable: true,
    onDelete: "SET NULL",
  })
  @JoinColumn({ name: "user_id" })
  user!: User | null;
  @Column({ length: 100 }) action!: string;
  @Column({ name: "entity_type", length: 100 }) entityType!: string;
  @Column({ name: "entity_id", type: "bigint", unsigned: true, nullable: true })
  entityId!: string | null;
  @Column({ type: "json", nullable: true }) details!: Record<
    string,
    unknown
  > | null;
  @Column({ name: "ip_address", type: "varchar", length: 45, nullable: true }) ipAddress!:
    | string
    | null;
  @CreateDateColumn({ name: "created_at" }) createdAt!: Date;
}
