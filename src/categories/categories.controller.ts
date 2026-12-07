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
import { CategoryDto, UpdateCategoryDto } from "./dto/category.dto";
import { CategoriesService } from "./categories.service";
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller("categories")
export class CategoriesController {
  constructor(private readonly service: CategoriesService) {}
  @Roles(UserRole.ADMIN, UserRole.MANAGER)
  @Get() list(@Query() q: PaginationDto) {
    return this.service.list(q);
  }
  @Roles(UserRole.ADMIN, UserRole.MANAGER)
  @Get(":id") get(@Param("id") id: string) {
    return this.service.get(id);
  }
  @Roles(UserRole.ADMIN, UserRole.MANAGER) @Post() create(
    @Body() dto: CategoryDto,
  ) {
    return this.service.create(dto);
  }
  @Roles(UserRole.ADMIN, UserRole.MANAGER) @Patch(":id") update(
    @Param("id") id: string,
    @Body() dto: UpdateCategoryDto,
  ) {
    return this.service.update(id, dto);
  }
  @Roles(UserRole.ADMIN) @Delete(":id") remove(@Param("id") id: string) {
    return this.service.remove(id);
  }
}
