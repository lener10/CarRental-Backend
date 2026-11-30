import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { Expense } from "./entities/expense.entity";
import { Supplier } from "../suppliers/entities/supplier.entity";
import { ExpensesController } from "./expenses.controller";
import { ExpensesService } from "./expenses.service";
import { RolesGuard } from "../common/guards/roles.guard";
import { ActivityLogsModule } from "../activity-logs/activity-logs.module";

@Module({
  imports: [TypeOrmModule.forFeature([Expense, Supplier]), ActivityLogsModule],
  controllers: [ExpensesController],
  providers: [ExpensesService, RolesGuard],
  exports: [ExpensesService],
})
export class ExpensesModule {}
