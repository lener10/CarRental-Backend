import {
  BadGatewayException,
  BadRequestException,
  ConflictException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import * as bcrypt from "bcrypt";
import { randomInt } from "node:crypto";
import { Repository } from "typeorm";
import { ActivityLogsService } from "../activity-logs/activity-logs.service";
import { MailService } from "../auth/mail.service";
import { CrudService } from "../common/crud.service";
import { User } from "./entities/user.entity";
import { CreateUserDto, UpdateUserDto, UsersQueryDto } from "./dto/user.dto";

const temporaryPasswordCharacters = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";

@Injectable()
export class UsersService extends CrudService<User> {
  private readonly logger = new Logger(UsersService.name);

  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly logs: ActivityLogsService,
    private readonly mail: MailService,
  ) {
    super(users, ["firstName", "lastName", "username", "email", "phone"]);
  }

  async listUsers(query: UsersQueryDto) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
    const builder = this.users.createQueryBuilder("user");
    const search = query.q?.trim();
    let hasWhere = false;

    if (search) {
      builder.where(
        "(user.firstName LIKE :q OR user.lastName LIKE :q OR user.username LIKE :q OR user.email LIKE :q OR user.phone LIKE :q)",
        { q: `%${search}%` },
      );
      hasWhere = true;
    }
    if (query.role) {
      const params = { role: query.role };
      if (hasWhere) builder.andWhere("user.role = :role", params);
      else { builder.where("user.role = :role", params); hasWhere = true; }
    }
    if (query.isActive !== undefined) {
      const params = { isActive: query.isActive === "true" };
      if (hasWhere) builder.andWhere("user.isActive = :isActive", params);
      else builder.where("user.isActive = :isActive", params);
    }

    const [items, total] = await builder
      .orderBy("user.id", "DESC")
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();
    return { items, total, page, limit, pages: Math.ceil(total / limit) };
  }

  async createUser(dto: CreateUserDto, actorId: string, ip?: string) {
    const firstName = dto.firstName.trim();
    const lastName = dto.lastName.trim();
    if (!firstName || !lastName)
      throw new BadRequestException("Le prenom et le nom sont obligatoires.");
    const email = dto.email.trim().toLowerCase();
    const username = dto.username.trim().toLowerCase();
    if (await this.users.existsBy({ email }))
      throw new ConflictException("Cette adresse e-mail est deja utilisee.");
    if (await this.users.existsBy({ username }))
      throw new ConflictException("Ce nom d’utilisateur est déjà utilisé.");
    if (!this.mail.isConfigured())
      throw new ServiceUnavailableException(
        "L’envoi des e-mails n’est pas configure. L’utilisateur n’a pas ete cree.",
      );
    const temporaryPassword = Array.from(
      { length: 8 },
      () => temporaryPasswordCharacters[randomInt(temporaryPasswordCharacters.length)],
    ).join("");
    const user = this.users.create({
      firstName,
      lastName,
      username,
      email,
      phone: dto.phone?.trim() || null,
      role: dto.role,
      passwordHash: await bcrypt.hash(temporaryPassword, 12),
      mustChangePassword: true,
    });
    const saved = await this.users.save(user);
    try {
      await this.mail.sendTemporaryPassword(saved.email, saved.firstName, temporaryPassword);
    } catch (error) {
      try {
        await this.users.delete(saved.id);
      } catch (cleanupError) {
        this.logger.error(
          "Email delivery failed and the newly created user could not be removed.",
          cleanupError instanceof Error ? cleanupError.stack : undefined,
        );
        throw new InternalServerErrorException(
          "L’e-mail n’a pas été envoyé et le compte n’a pas pu être annulé. Contactez un administrateur.",
        );
      }
      this.logger.warn(
        `Temporary password email was rejected for user ${saved.id}.`,
        error instanceof Error ? error.message : undefined,
      );
      throw new BadGatewayException(
        "L’adresse e-mail a été refusée ou le message n’a pas pu être envoyé. L’utilisateur n’a pas été créé.",
      );
    }
    await this.logs.record({
      userId: actorId,
      action: "CREATE",
      entityType: "user",
      entityId: saved.id,
      ipAddress: ip,
      details: { email: saved.email, role: saved.role },
    });
    const { passwordHash, ...safe } = saved;
    return safe;
  }

  async updateUser(id: string, dto: UpdateUserDto, actorId: string, ip?: string) {
    const user = await this.get(id);
    if (id === actorId && ((dto.role !== undefined && dto.role !== user.role) || dto.isActive === false))
      throw new BadRequestException("Vous ne pouvez pas modifier vos propres droits d\u0027administrateur ou desactiver votre compte.");
    const before = {
      firstName: user.firstName,
      lastName: user.lastName,
      username: user.username,
      email: user.email,
      phone: user.phone,
      role: user.role,
      isActive: user.isActive,
    };
    const changes = Object.keys(dto);
    if (dto.firstName !== undefined) user.firstName = dto.firstName.trim();
    if (dto.lastName !== undefined) user.lastName = dto.lastName.trim();
    if ((dto.firstName !== undefined && !user.firstName) || (dto.lastName !== undefined && !user.lastName))
      throw new BadRequestException("Le prenom et le nom ne peuvent pas etre vides.");
    if (dto.phone !== undefined) user.phone = dto.phone.trim() || null;
    if (dto.username !== undefined) {
      const username = dto.username.trim().toLowerCase();
      const existing = await this.users.findOneBy({ username });
      if (existing && existing.id !== user.id)
        throw new ConflictException("Ce nom d’utilisateur est déjà utilisé.");
      user.username = username;
    }
    if (dto.role !== undefined) user.role = dto.role;
    if (dto.isActive !== undefined) user.isActive = dto.isActive;
    if (dto.email) {
      const email = dto.email.trim().toLowerCase();
      const existing = await this.users.findOneBy({ email });
      if (existing && existing.id !== user.id)
        throw new ConflictException("Cette adresse e-mail est deja utilisee.");
      user.email = email;
    }
    const saved = await this.users.save(user);
    await this.logs.record({
      userId: actorId,
      action: "UPDATE",
      entityType: "user",
      entityId: saved.id,
      ipAddress: ip,
      details: {
        before,
        after: {
          firstName: saved.firstName,
          lastName: saved.lastName,
          username: saved.username,
          email: saved.email,
          phone: saved.phone,
          role: saved.role,
          isActive: saved.isActive,
        },
      },
    });
    const { passwordHash, ...safe } = saved;
    return safe;
  }

  async resetPassword(id: string, actorId: string, ip?: string) {
    if (!this.mail.isConfigured())
      throw new ServiceUnavailableException(
        "L’envoi des e-mails n’est pas configuré. Le mot de passe n’a pas été modifié.",
      );
    const temporaryPassword = Array.from(
      { length: 8 },
      () => temporaryPasswordCharacters[randomInt(temporaryPasswordCharacters.length)],
    ).join("");

    return this.users.manager.transaction(async (manager) => {
      const users = manager.getRepository(User);
      const user = await users.findOne({
        where: { id },
        lock: { mode: "pessimistic_write" },
      });
      if (!user) throw new NotFoundException("Utilisateur introuvable.");

      user.passwordHash = await bcrypt.hash(temporaryPassword, 12);
      user.mustChangePassword = true;
      await users.save(user);
      try {
        await this.mail.sendTemporaryPassword(
          user.email,
          user.firstName,
          temporaryPassword,
        );
      } catch (error) {
        this.logger.warn(
          `Temporary password email was rejected for user ${id}.`,
          error instanceof Error ? error.message : undefined,
        );
        throw new BadGatewayException(
          "L’e-mail n’a pas pu être envoyé. Le mot de passe n’a pas été modifié.",
        );
      }
      await this.logs.recordInTransaction(manager, {
        userId: actorId,
        action: "RESET_PASSWORD",
        entityType: "user",
        entityId: user.id,
        ipAddress: ip,
        details: { email: user.email },
      });
      return { changed: true };
    });
  }

  async removeUser(id: string, actorId: string, ip?: string) {
    if (id === actorId)
      throw new BadRequestException("Vous ne pouvez pas supprimer votre propre compte.");
    const user = await this.get(id);
    const result = await this.remove(id);
    await this.logs.record({
      userId: actorId,
      action: "DELETE",
      entityType: "user",
      entityId: id,
      ipAddress: ip,
      details: { email: user.email },
    });
    return result;
  }
}


