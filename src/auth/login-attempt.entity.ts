import { Column, Entity, Index, PrimaryColumn } from "typeorm";

@Entity("login_attempts")
@Index("IDX_login_attempts_last_attempt_at", ["lastAttemptAt"])
export class LoginAttempt {
  @PrimaryColumn({ name: "attempt_key", type: "char", length: 64 })
  attemptKey!: string;

  @Column({ name: "failure_count", type: "int", unsigned: true, default: 0 })
  failureCount!: number;

  @Column({ name: "locked_until", type: "datetime", nullable: true })
  lockedUntil!: Date | null;

  @Column({ name: "last_attempt_at", type: "datetime" })
  lastAttemptAt!: Date;
}
