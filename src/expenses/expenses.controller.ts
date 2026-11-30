import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from "@nestjs/common";
import { Request } from "express";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { RolesGuard } from "../common/guards/roles.guard";
import { Roles } from "../common/decorators/roles.decorator";
import { UserRole } from "../common/enums/domain.enums";
import { PaginationDto } from "../common/dto/pagination.dto";
import { ExpenseDto, UpdateExpenseDto } from "./dto/expense.dto";
import { ExpensesService } from "./expenses.service";
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller("expenses")
export class ExpensesController {
  constructor(private readonly service: ExpensesService) {}
  @Roles(UserRole.ADMIN, UserRole.MANAGER, UserRole.EMPLOYEE) @Get() list(
    @Query() q: PaginationDto,
  ) {
    return this.service.list(q);
  }
  @Roles(UserRole.ADMIN, UserRole.MANAGER, UserRole.EMPLOYEE) @Get(":id") get(
    @Param("id") id: string,
  ) {
    return this.service.get(id);
  }
  @Roles(UserRole.ADMIN, UserRole.MANAGER) @Post() create(
    @Body() dto: ExpenseDto,
    @Req() req: Request & { user: { id: string } },
  ) {
    return this.service.createExpense(dto, req.user.id, req.ip);
  }
  @Roles(UserRole.ADMIN, UserRole.MANAGER) @Patch(":id") update(
    @Param("id") id: string,
    @Body() dto: UpdateExpenseDto,
    @Req() req: Request & { user: { id: string } },
  ) {
    return this.service.updateExpense(id, dto, req.user.id, req.ip);
  }
  @Roles(UserRole.ADMIN) @Delete(":id") remove(
    @Param("id") id: string,
    @Req() req: Request & { user: { id: string } },
  ) {
    return this.service.removeExpense(id, req.user.id, req.ip);
  }
}
