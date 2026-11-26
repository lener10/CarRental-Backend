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
import { Roles } from "../common/decorators/roles.decorator";
import { UserRole } from "../common/enums/domain.enums";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { RolesGuard } from "../common/guards/roles.guard";
import {
  CreateUserDto,
  UpdateUserDto,
  UsersQueryDto,
} from "./dto/user.dto";
import { UsersService } from "./users.service";

type AuthenticatedRequest = Request & { user: { id: string }; ip: string };

@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
@Controller("users")
export class UsersController {
  constructor(private readonly service: UsersService) {}

  @Get()
  list(@Query() query: UsersQueryDto) {
    return this.service.listUsers(query);
  }

  @Get(":id")
  get(@Param("id") id: string) {
    return this.service.get(id);
  }

  @Post()
  create(@Body() dto: CreateUserDto, @Req() req: AuthenticatedRequest) {
    return this.service.createUser(dto, req.user.id, req.ip);
  }

  @Patch(":id")
  update(
    @Param("id") id: string,
    @Body() dto: UpdateUserDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.updateUser(id, dto, req.user.id, req.ip);
  }

  @Post(":id/reset-password")
  resetPassword(
    @Param("id") id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.resetPassword(id, req.user.id, req.ip);
  }

  @Delete(":id")
  remove(@Param("id") id: string, @Req() req: AuthenticatedRequest) {
    return this.service.removeUser(id, req.user.id, req.ip);
  }
}
