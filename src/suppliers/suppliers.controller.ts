import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";
import { UserRole } from "../common/enums/domain.enums";
import { Roles } from "../common/decorators/roles.decorator";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { RolesGuard } from "../common/guards/roles.guard";
import { PaginationDto } from "../common/dto/pagination.dto";
import { SuppliersService } from "./suppliers.service";
import { SupplierDto, UpdateSupplierDto } from "./dto/supplier.dto";
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller("suppliers")
export class SuppliersController {
  constructor(private readonly service: SuppliersService) {}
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
    @Body() dto: SupplierDto,
  ) {
    return this.service.create(dto);
  }
  @Roles(UserRole.ADMIN, UserRole.MANAGER) @Patch(":id") update(
    @Param("id") id: string,
    @Body() dto: UpdateSupplierDto,
  ) {
    return this.service.update(id, dto);
  }
  @Roles(UserRole.ADMIN) @Delete(":id") remove(@Param("id") id: string) {
    return this.service.remove(id);
  }
}

