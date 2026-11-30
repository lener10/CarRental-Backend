import { Injectable, NotFoundException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { CrudService } from "../common/crud.service";
import { Expense } from "./entities/expense.entity";
import { ExpenseDto, UpdateExpenseDto } from "./dto/expense.dto";
import { ActivityLogsService } from "../activity-logs/activity-logs.service";
import { Supplier } from "../suppliers/entities/supplier.entity";

@Injectable()
export class ExpensesService extends CrudService<Expense> {
  constructor(
    @InjectRepository(Expense) private readonly expenses: Repository<Expense>,
    @InjectRepository(Supplier)
    private readonly suppliers: Repository<Supplier>,
    private readonly logs: ActivityLogsService,
  ) {
    super(expenses, ["category", "description"]);
  }

  async createExpense(dto: ExpenseDto, userId: string, ip?: string) {
    await this.ensureSupplierExists(dto.supplierId);
    return this.expenses.manager.transaction(async (manager) => {
      const repository = manager.getRepository(Expense);
      const expense = await repository.save(
        repository.create({
          ...dto,
          supplierId: dto.supplierId || null,
          amount: dto.amount.toFixed(2),
          recordedById: userId,
        }),
      );
      await this.logs.recordInTransaction(manager, {
        userId,
        action: "CREATE",
        entityType: "expense",
        entityId: expense.id,
        ipAddress: ip,
        details: {
          amount: expense.amount,
          category: expense.category,
          supplierId: expense.supplierId,
        },
      });
      return expense;
    });
  }

  async updateExpense(
    id: string,
    dto: UpdateExpenseDto,
    userId: string,
    ip?: string,
  ) {
    if (dto.supplierId !== undefined)
      await this.ensureSupplierExists(dto.supplierId);
    return this.expenses.manager.transaction(async (manager) => {
      const repository = manager.getRepository(Expense);
      const existing = await repository.findOne({ where: { id } });
      if (!existing) throw new NotFoundException("Dépense introuvable");
      const before = {
        amount: existing.amount,
        category: existing.category,
        supplierId: existing.supplierId,
        expenseDate: existing.expenseDate,
      };
      const value = {
        ...dto,
        supplierId:
          dto.supplierId === undefined ? undefined : dto.supplierId || null,
        amount: dto.amount === undefined ? undefined : dto.amount.toFixed(2),
      };
      const expense = await repository.save(repository.merge(existing, value));
      await this.logs.recordInTransaction(manager, {
        userId,
        action: "UPDATE",
        entityType: "expense",
        entityId: expense.id,
        ipAddress: ip,
        details: {
          before,
          after: {
            amount: expense.amount,
            category: expense.category,
            supplierId: expense.supplierId,
            expenseDate: expense.expenseDate,
          },
        },
      });
      return expense;
    });
  }

  async removeExpense(id: string, userId: string, ip?: string) {
    return this.expenses.manager.transaction(async (manager) => {
      const repository = manager.getRepository(Expense);
      const expense = await repository.findOne({ where: { id } });
      if (!expense) throw new NotFoundException("Dépense introuvable");
      await repository.softRemove(expense);
      await this.logs.recordInTransaction(manager, {
        userId,
        action: "DELETE",
        entityType: "expense",
        entityId: id,
        ipAddress: ip,
        details: {
          amount: expense.amount,
          category: expense.category,
          archived: true,
        },
      });
      return { deleted: true };
    });
  }

  private async ensureSupplierExists(supplierId?: string | null) {
    if (supplierId && !(await this.suppliers.existsBy({ id: supplierId }))) {
      throw new NotFoundException("Fournisseur introuvable");
    }
  }
}
