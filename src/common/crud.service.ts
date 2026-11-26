import { BadRequestException, ConflictException, NotFoundException } from "@nestjs/common";
import {
  DeepPartial,
  FindOptionsWhere,
  Like,
  ObjectLiteral,
  QueryFailedError,
  Repository,
} from "typeorm";

export class CrudService<T extends ObjectLiteral> {
  constructor(
    protected readonly repository: Repository<T>,
    private readonly searchFields: (keyof T & string)[] = [],
  ) {}

  async list(query: { page?: number; limit?: number; q?: string } = {}) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
    const q = query.q?.trim();
    const where =
      q && this.searchFields.length
        ? this.searchFields.map(
            (field) => ({ [field]: Like(`%${q}%`) }) as FindOptionsWhere<T>,
          )
        : undefined;
    const [items, total] = await this.repository.findAndCount({
      where,
      skip: (page - 1) * limit,
      take: limit,
      order: { id: "DESC" } as never,
    });
    return { items, total, page, limit, pages: Math.ceil(total / limit) };
  }

  async get(id: string) {
    const item = await this.repository.findOne({
      where: { id } as unknown as FindOptionsWhere<T>,
    });
    if (!item) throw new NotFoundException("Enregistrement introuvable");
    return item;
  }

  async create(data: DeepPartial<T>) {
    try {
      return await this.repository.save(this.repository.create(data));
    } catch (error) {
      this.throwReadablePersistenceError(error);
    }
  }

  async update(id: string, data: DeepPartial<T>) {
    const item = await this.get(id);
    try {
      return await this.repository.save(this.repository.merge(item, data));
    } catch (error) {
      this.throwReadablePersistenceError(error);
    }
  }

  async remove(id: string) {
    const item = await this.get(id);
    try {
      await this.repository.remove(item);
    } catch (error) {
      this.throwReadablePersistenceError(error);
    }
    return { deleted: true };
  }

  private throwReadablePersistenceError(error: unknown): never {
    if (error instanceof QueryFailedError) {
      const code = (error as QueryFailedError & { driverError?: { code?: string } }).driverError?.code;
      if (code === "ER_DUP_ENTRY")
        throw new ConflictException("Une ressource existe deja avec ces informations uniques.");
      if (code === "ER_ROW_IS_REFERENCED_2")
        throw new ConflictException("Suppression impossible : cet enregistrement est utilise par des donnees historiques.");
      if (code === "ER_NO_REFERENCED_ROW_2")
        throw new BadRequestException("La ressource associee est introuvable.");
    }
    throw error;
  }
}
