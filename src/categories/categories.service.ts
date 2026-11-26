import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Like, Repository } from 'typeorm';
import { CrudService } from '../common/crud.service';
import { Category } from './entities/category.entity';

@Injectable()
export class CategoriesService extends CrudService<Category> {
  constructor(@InjectRepository(Category) repo: Repository<Category>) {
    super(repo, ['name']);
  }

  async list(query: { page?: number; limit?: number; q?: string } = {}) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
    const search = query.q?.trim();
    const [categories, total] = await this.repository.findAndCount({
      where: search ? { name: Like(`%${search}%`) } : undefined,
      skip: (page - 1) * limit,
      take: limit,
      order: { id: 'DESC' },
    });

    const counts = categories.length
      ? await this.repository.createQueryBuilder('category')
          .leftJoin('category.vehicles', 'vehicle')
          .select('category.id', 'categoryId')
          .addSelect('COUNT(vehicle.id)', 'vehicleCount')
          .where('category.id IN (:...ids)', { ids: categories.map((category) => category.id) })
          .groupBy('category.id')
          .getRawMany()
      : [];
    const countByCategory = new Map(
      counts.map((row) => [String(row.categoryId), Number(row.vehicleCount)]),
    );
    const items = categories.map((category) => ({
      ...category,
      vehicleCount: countByCategory.get(String(category.id)) || 0,
    }));

    return { items, total, page, limit, pages: Math.ceil(total / limit) };
  }
}
