import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from "typeorm";
import { User } from "../users/entities/user.entity";

@Entity("password_reset_tokens")
@Index("IDX_password_reset_user_created", ["userId", "createdAt"])
export class PasswordResetToken {
  @PrimaryGeneratedColumn({ type: "bigint", unsigned: true }) id!: string;
  @Column({ name: "user_id", type: "bigint", unsigned: true }) userId!: string;
  @ManyToOne(() => User, { onDelete: "CASCADE" })
  @JoinColumn({ name: "user_id" })
  user!: User;
  @Column({ name: "token_hash", type: "char", length: 64, unique: true })
  tokenHash!: string;
  @Column({ name: "expires_at", type: "datetime" }) expiresAt!: Date;
  @Column({ name: "used_at", type: "datetime", nullable: true })
  usedAt!: Date | null;
  @CreateDateColumn({ name: "created_at" }) createdAt!: Date;
}
