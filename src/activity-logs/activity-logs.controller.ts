import { Controller, Get, Query, UseGuards } from "@nestjs/common";
import { UserRole } from "../common/enums/domain.enums";
import { Roles } from "../common/decorators/roles.decorator";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { RolesGuard } from "../common/guards/roles.guard";
import { PaginationDto } from "../common/dto/pagination.dto";
import { ActivityLogsService } from "./activity-logs.service";
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller("activity-logs")
export class ActivityLogsController {
  constructor(private readonly service: ActivityLogsService) {}
  @Roles(UserRole.ADMIN, UserRole.MANAGER) @Get() list(
    @Query() query: PaginationDto,
  ) {
    return this.service.list(query);
  }
}
