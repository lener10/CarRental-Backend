import {
  BadRequestException,
  ConflictException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  ServiceUnavailableException,
  UnauthorizedException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { JwtService } from "@nestjs/jwt";
import { InjectDataSource, InjectRepository } from "@nestjs/typeorm";
import * as bcrypt from "bcrypt";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import { basename, join } from "node:path";
import {
  DataSource,
  LessThan,
  MoreThan,
  QueryRunner,
  Repository,
} from "typeorm";
import { UserRole } from "../common/enums/domain.enums";
import { User } from "../users/entities/user.entity";
import { LoginAttempt } from "./login-attempt.entity";
import {
  getLoginLockDurationMs,
  LOGIN_FAILURE_WINDOW_MS,
} from "./login-lockout-policy";
import { getLoginAttemptKey } from "./login-attempt-key";
import { PasswordResetToken } from "./password-reset-token.entity";
import { MailService } from "./mail.service";

const GENERIC_RESET_MESSAGE =
  "Si un compte correspond \u00e0 cette adresse, un lien de r\u00e9initialisation sera envoy\u00e9.";
const RESET_TOKEN_TTL_MS = 15 * 60 * 1000;
const RESET_REQUEST_LIMIT = 3;
const LOGIN_ATTEMPT_RETENTION_MS = 24 * 60 * 60 * 1000;

type LoginAttemptKeys = {
  accountKey: string;
  keys: string[];
};

type LoginAttemptRow = {
  attempt_key: string;
  failure_count: number | string;
  locked_until: Date | string | null;
  last_attempt_at: Date | string;
};

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(PasswordResetToken)
    private readonly resetTokens: Repository<PasswordResetToken>,
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly mail: MailService,
  ) {}

  async getSetupStatus() {
    return { setupRequired: (await this.users.count()) === 0 };
  }

  async createInitialAdmin(data: {
    firstName: string;
    lastName: string;
    username: string;
    email: string;
    password: string;
  }) {
    const firstName = data.firstName.trim();
    const lastName = data.lastName.trim();
    if (!firstName || !lastName)
      throw new BadRequestException("Le prénom et le nom sont obligatoires.");

    const email = data.email.trim().toLowerCase();
    const username = data.username.trim().toLowerCase();
    const passwordHash = await bcrypt.hash(data.password, 12);
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    let lockAcquired = false;

    try {
      const lockResult = await queryRunner.query(
        "SELECT GET_LOCK(?, 10) AS acquired",
        ["carrental_admin_bootstrap"],
      );
      if (Number(lockResult?.[0]?.acquired) !== 1)
        throw new ServiceUnavailableException(
          "La création initiale est occupée. Veuillez réessayer.",
        );
      lockAcquired = true;

      const users = queryRunner.manager.getRepository(User);
      if ((await users.count()) > 0)
        throw new ConflictException(
          "Le compte administrateur initial a déjà été créé.",
        );
      if (await users.existsBy({ username }))
        throw new ConflictException("Ce nom d’utilisateur est déjà utilisé.");

      const user = await users.save(
        users.create({
          firstName,
          lastName,
          username,
          email,
          passwordHash,
          role: UserRole.ADMIN,
          isActive: true,
          mustChangePassword: false,
        }),
      );
      return { created: true, user: this.publicUser(user) };
    } finally {
      try {
        if (lockAcquired)
          await queryRunner.query("SELECT RELEASE_LOCK(?)", [
            "carrental_admin_bootstrap",
          ]);
      } finally {
        await queryRunner.release();
      }
    }
  }

  async login(identifier: string, password: string) {
    const normalizedIdentifier = identifier.trim().toLowerCase();
    const user = await this.users
      .createQueryBuilder("user")
      .addSelect("user.passwordHash")
      .where("(user.email = :identifier OR user.username = :identifier)", {
        identifier: normalizedIdentifier,
      })
      .getOne();
    const attemptKeys = this.loginAttemptKeys(normalizedIdentifier, user?.id);
    const retryAfterSeconds = await this.getLoginRetryAfterSeconds(
      attemptKeys.keys,
    );
    if (retryAfterSeconds > 0)
      throw this.loginLockedException(retryAfterSeconds);

    if (
      !user ||
      !user.isActive ||
      !(await bcrypt.compare(password, user.passwordHash))
    ) {
      const failedRetryAfterSeconds = await this.recordFailedLogin(
        attemptKeys.keys,
      );
      if (failedRetryAfterSeconds > 0)
        throw this.loginLockedException(failedRetryAfterSeconds);
      throw new UnauthorizedException("Identifiants invalides");
    }

    await this.resetLoginFailures(attemptKeys.accountKey);
    user.lastLoginAt = new Date();
    await this.users.save(user);
    const access_token = await this.jwt.signAsync({
      sub: user.id,
      role: user.role,
    });
    return { access_token, user: this.publicUser(user) };
  }

  private loginAttemptKeys(
    identifier: string,
    userId?: string,
  ): LoginAttemptKeys {
    const secret = this.config.getOrThrow<string>("JWT_SECRET");
    const accountKey = getLoginAttemptKey(secret, identifier, userId);
    return {
      accountKey,
      keys: [accountKey],
    };
  }

  private loginLockedException(retryAfterSeconds: number) {
    return new HttpException(
      {
        message: `Trop de tentatives. Réessayez dans ${retryAfterSeconds} seconde(s).`,
        retryAfterSeconds,
      },
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }

  private async getLoginRetryAfterSeconds(keys: string[]) {
    const now = new Date();
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    try {
      await queryRunner.startTransaction();
      const rows = await this.lockLoginAttemptRows(queryRunner, keys, now);
      const lockedUntil = rows
        .map((row) => this.dateValue(row.locked_until))
        .filter((timestamp) => timestamp > now.getTime());
      await queryRunner.commitTransaction();
      return lockedUntil.length
        ? Math.ceil((Math.max(...lockedUntil) - now.getTime()) / 1000)
        : 0;
    } catch (error) {
      if (queryRunner.isTransactionActive)
        await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  private async recordFailedLogin(keys: string[]) {
    const now = new Date();
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    try {
      await queryRunner.startTransaction();
      const rows = await this.lockLoginAttemptRows(queryRunner, keys, now);
      const activeLockUntil = rows
        .map((row) => this.dateValue(row.locked_until))
        .filter((timestamp) => timestamp > now.getTime());
      if (activeLockUntil.length) {
        await queryRunner.commitTransaction();
        return Math.ceil((Math.max(...activeLockUntil) - now.getTime()) / 1000);
      }

      let retryAfterSeconds = 0;
      for (const row of rows) {
        const lastAttemptAt = this.dateValue(row.last_attempt_at);
        const previousFailureCount =
          now.getTime() - lastAttemptAt >= LOGIN_FAILURE_WINDOW_MS
            ? 0
            : Number(row.failure_count);
        const failureCount = previousFailureCount + 1;
        const lockDuration = getLoginLockDurationMs(failureCount);
        const lockedUntil = lockDuration
          ? new Date(now.getTime() + lockDuration)
          : null;
        await queryRunner.query(
          "UPDATE login_attempts SET failure_count = ?, locked_until = ?, last_attempt_at = ? WHERE attempt_key = ?",
          [failureCount, lockedUntil, now, row.attempt_key],
        );
        if (lockedUntil)
          retryAfterSeconds = Math.max(
            retryAfterSeconds,
            Math.ceil((lockedUntil.getTime() - now.getTime()) / 1000),
          );
      }
      await queryRunner.commitTransaction();
      return retryAfterSeconds;
    } catch (error) {
      if (queryRunner.isTransactionActive)
        await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  private async lockLoginAttemptRows(
    queryRunner: QueryRunner,
    keys: string[],
    now: Date,
  ) {
    await queryRunner.query(
      "DELETE FROM login_attempts WHERE last_attempt_at < ?",
      [new Date(now.getTime() - LOGIN_ATTEMPT_RETENTION_MS)],
    );
    for (const key of keys) {
      await queryRunner.query(
        "INSERT IGNORE INTO login_attempts (attempt_key, failure_count, locked_until, last_attempt_at) VALUES (?, 0, NULL, ?)",
        [key, now],
      );
    }
    const placeholders = keys.map(() => "?").join(", ");
    return (await queryRunner.query(
      `SELECT attempt_key, failure_count, locked_until, last_attempt_at FROM login_attempts WHERE attempt_key IN (${placeholders}) ORDER BY attempt_key FOR UPDATE`,
      keys,
    )) as LoginAttemptRow[];
  }

  private async resetLoginFailures(attemptKey: string) {
    await this.dataSource.query(
      "DELETE FROM login_attempts WHERE attempt_key = ?",
      [attemptKey],
    );
  }

  private dateValue(value: Date | string | null) {
    if (value === null) return 0;
    return value instanceof Date ? value.getTime() : new Date(value).getTime();
  }

  async forgotPassword(email: string) {
    await this.resetTokens.delete({ expiresAt: LessThan(new Date()) });
    const normalizedEmail = email.trim().toLowerCase();
    const user = await this.users.findOneBy({ email: normalizedEmail });
    if (!user || !user.isActive) return { message: GENERIC_RESET_MESSAGE };
    if (!this.mail.isConfigured()) {
      this.logger.error(
        "Password reset email requested, but SMTP is not configured.",
      );
      return { message: GENERIC_RESET_MESSAGE };
    }

    const cutoff = new Date(Date.now() - RESET_TOKEN_TTL_MS);
    const recentRequests = await this.resetTokens.count({
      where: { userId: user.id, createdAt: MoreThan(cutoff) },
    });
    if (recentRequests >= RESET_REQUEST_LIMIT)
      return { message: GENERIC_RESET_MESSAGE };

    const rawToken = randomBytes(32).toString("hex");
    const resetToken = this.resetTokens.create({
      userId: user.id,
      tokenHash: createHash("sha256").update(rawToken).digest("hex"),
      expiresAt: new Date(Date.now() + RESET_TOKEN_TTL_MS),
      usedAt: null,
    });
    await this.resetTokens.save(resetToken);

    const frontendUrl = (
      this.config.get<string>("FRONTEND_URL") ?? "http://localhost:5173"
    ).replace(/\/$/, "");
    const resetUrl = `${frontendUrl}/reset-password?token=${encodeURIComponent(rawToken)}`;
    try {
      await this.mail.sendPasswordReset(user.email, user.firstName, resetUrl);
    } catch (error) {
      await this.resetTokens.delete({ id: resetToken.id });
      this.logger.error(
        "Unable to send password reset email.",
        error instanceof Error ? error.stack : undefined,
      );
    }
    return { message: GENERIC_RESET_MESSAGE };
  }

  async resetForgottenPassword(rawToken: string, newPassword: string) {
    const tokenHash = createHash("sha256").update(rawToken).digest("hex");
    return this.dataSource.transaction(async (manager) => {
      const token = await manager.getRepository(PasswordResetToken).findOne({
        where: { tokenHash },
        relations: { user: true },
        lock: { mode: "pessimistic_write" },
      });
      if (
        !token ||
        token.usedAt ||
        token.expiresAt <= new Date() ||
        !token.user?.isActive
      )
        throw new BadRequestException(
          "Ce lien de r\u00e9initialisation est invalide ou expir\u00e9.",
        );

      const user = await manager
        .getRepository(User)
        .findOneBy({ id: token.userId });
      if (!user || !user.isActive)
        throw new BadRequestException(
          "Ce lien de r\u00e9initialisation est invalide ou expir\u00e9.",
        );
      user.passwordHash = await bcrypt.hash(newPassword, 12);
      user.mustChangePassword = false;
      await manager.getRepository(User).save(user);
      token.usedAt = new Date();
      await manager.getRepository(PasswordResetToken).save(token);
      await manager
        .getRepository(PasswordResetToken)
        .createQueryBuilder()
        .delete()
        .where("user_id = :userId AND id != :id", {
          userId: user.id,
          id: token.id,
        })
        .execute();
      return { changed: true };
    });
  }

  async me(id: string) {
    const user = await this.users.findOne({ where: { id } });
    if (!user)
      throw new UnauthorizedException("Session invalide. Reconnectez-vous.");
    return this.publicUser(user);
  }

  async updateProfile(
    id: string,
    data: Partial<Pick<User, "firstName" | "lastName" | "username" | "phone">>,
  ) {
    if (data.username !== undefined) {
      const username = data.username.trim().toLowerCase();
      const existing = await this.users.findOneBy({ username });
      if (existing && existing.id !== id)
        throw new ConflictException("Ce nom d’utilisateur est déjà utilisé.");
      data.username = username;
    }
    await this.users.update(id, data);
    return this.me(id);
  }

  async updateProfilePhoto(
    id: string,
    image: { mimetype: string; buffer: Buffer },
  ) {
    const extensions: Record<string, string> = {
      "image/jpeg": ".jpg",
      "image/png": ".png",
      "image/webp": ".webp",
    };
    const extension = extensions[image.mimetype];
    if (!extension)
      throw new BadRequestException(
        "La photo de profil doit être au format JPG, PNG ou WebP.",
      );
    if (!image.buffer.length || image.buffer.length > 5 * 1024 * 1024)
      throw new BadRequestException(
        "La photo de profil ne doit pas dépasser 5 Mo.",
      );
    const validSignature =
      (image.mimetype === "image/jpeg" &&
        image.buffer[0] === 0xff &&
        image.buffer[1] === 0xd8 &&
        image.buffer[2] === 0xff) ||
      (image.mimetype === "image/png" &&
        image.buffer
          .subarray(0, 8)
          .equals(
            Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
          )) ||
      (image.mimetype === "image/webp" &&
        image.buffer.toString("ascii", 0, 4) === "RIFF" &&
        image.buffer.toString("ascii", 8, 12) === "WEBP");
    if (!validSignature)
      throw new BadRequestException(
        "Le contenu du fichier ne correspond pas à une image JPG, PNG ou WebP valide.",
      );
    const user = await this.users.findOneBy({ id });
    if (!user)
      throw new UnauthorizedException("Session invalide. Reconnectez-vous.");
    const directory = join(process.cwd(), "uploads", "profiles");
    const filename = `${randomUUID()}${extension}`;
    await mkdir(directory, { recursive: true });
    const filePath = join(directory, filename);
    await writeFile(filePath, image.buffer, { flag: "wx" });
    const previousImage = user.profileImageUrl;
    user.profileImageUrl = `/uploads/profiles/${filename}`;
    let saved: User;
    try {
      saved = await this.users.save(user);
    } catch (error) {
      await unlink(filePath).catch(() => undefined);
      throw error;
    }
    await this.removeProfilePhoto(previousImage);
    return this.publicUser(saved);
  }

  private async removeProfilePhoto(imageUrl?: string | null) {
    if (!imageUrl?.startsWith("/uploads/profiles/")) return;
    const filename = basename(imageUrl);
    await unlink(join(process.cwd(), "uploads", "profiles", filename)).catch(
      () => undefined,
    );
  }

  async changePassword(
    id: string,
    currentPassword: string,
    newPassword: string,
  ) {
    const user = await this.users
      .createQueryBuilder("user")
      .addSelect("user.passwordHash")
      .where("user.id = :id", { id })
      .getOne();
    if (!user || !(await bcrypt.compare(currentPassword, user.passwordHash)))
      throw new UnauthorizedException("Mot de passe actuel invalide");
    if (await bcrypt.compare(newPassword, user.passwordHash))
      throw new BadRequestException(
        "Le nouveau mot de passe doit être différent du mot de passe actuel.",
      );
    user.passwordHash = await bcrypt.hash(newPassword, 12);
    user.mustChangePassword = false;
    await this.users.save(user);
    return { changed: true };
  }

  private publicUser(user: User) {
    return {
      id: user.id,
      first_name: user.firstName,
      last_name: user.lastName,
      username: user.username,
      email: user.email,
      role: user.role,
      profileImageUrl: user.profileImageUrl,
      mustChangePassword: user.mustChangePassword,
    };
  }
}
