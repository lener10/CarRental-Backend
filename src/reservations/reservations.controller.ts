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
import { IsEnum } from "class-validator";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { RolesGuard } from "../common/guards/roles.guard";
import { Roles } from "../common/decorators/roles.decorator";
import { UserRole, ReservationStatus } from "../common/enums/domain.enums";
import { PaginationDto } from "../common/dto/pagination.dto";
import { ReservationsService } from "./reservations.service";
import { ReservationDto, UpdateReservationDto } from "./dto/reservation.dto";

class StatusDto {
  @IsEnum(ReservationStatus) status!: ReservationStatus;
}

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller("reservations")
export class ReservationsController {
  constructor(private readonly service: ReservationsService) {}

  @Get()
  list(@Query() query: PaginationDto) {
    return this.service.list(query);
  }

  @Get(":id")
  get(@Param("id") id: string) {
    return this.service.get(id);
  }

  @Post()
  create(
    @Body() dto: ReservationDto,
    @Req() request: Request & { user: { id: string } },
  ) {
    return this.service.create(dto, request.user.id, request.ip);
  }

  @Roles(UserRole.ADMIN, UserRole.MANAGER)
  @Patch(":id")
  update(
    @Param("id") id: string,
    @Body() dto: UpdateReservationDto,
    @Req() request: Request & { user: { id: string } },
  ) {
    return this.service.update(id, dto, request.user.id, request.ip);
  }

  @Roles(UserRole.ADMIN, UserRole.MANAGER)
  @Patch(":id/status")
  status(
    @Param("id") id: string,
    @Body() dto: StatusDto,
    @Req() request: Request & { user: { id: string } },
  ) {
    return this.service.updateStatus(id, dto.status, request.user.id);
  }

  @Roles(UserRole.ADMIN)
  @Delete(":id")
  remove(
    @Param("id") id: string,
    @Req() request: Request & { user: { id: string } },
  ) {
    return this.service.remove(id, request.user.id, request.ip);
  }
}
