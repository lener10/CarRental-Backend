import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { EntityManager, Repository } from "typeorm";
import { ActivityLog } from "./entities/activity-log.entity";
@Injectable()
export class ActivityLogsService {
  constructor(
    @InjectRepository(ActivityLog)
    private readonly logs: Repository<ActivityLog>,
  ) {}
  async list(query: { page?: number; limit?: number; q?: string } = {}) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
    const builder = this.logs
      .createQueryBuilder("log")
      .leftJoinAndSelect("log.user", "user")
      .orderBy("log.createdAt", "DESC")
      .skip((page - 1) * limit)
      .take(limit);
    if (query.q?.trim()) {
      builder.where("log.action LIKE :q OR log.entityType LIKE :q", {
        q: `%${query.q.trim()}%`,
      });
    }
    const [items, total] = await builder.getManyAndCount();
    return { items, total, page, limit, pages: Math.ceil(total / limit) };
  }
  record(input: Partial<ActivityLog>) {
    return this.logs.save(this.logs.create(input));
  }
  recordInTransaction(manager: EntityManager, input: Partial<ActivityLog>) {
    const repository = manager.getRepository(ActivityLog);
    return repository.save(repository.create(input));
  }
}
