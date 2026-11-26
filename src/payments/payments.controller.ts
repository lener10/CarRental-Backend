import { Body, Controller, Get, Param, Post, Query, Req, UseGuards } from "@nestjs/common";
import { Request } from "express";
import { Throttle, ThrottlerGuard } from "@nestjs/throttler";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { RolesGuard } from "../common/guards/roles.guard";
import { Roles } from "../common/decorators/roles.decorator";
import { UserRole } from "../common/enums/domain.enums";
import { PaginationDto } from "../common/dto/pagination.dto";
import { PaymentDto, RefundDto } from "./dto/payment.dto";
import { PaymentsService } from "./payments.service";

@UseGuards(ThrottlerGuard, JwtAuthGuard, RolesGuard)
@Controller("payments")
export class PaymentsController {
  constructor(private readonly service: PaymentsService) {}

  @Roles(UserRole.ADMIN, UserRole.MANAGER, UserRole.EMPLOYEE)
  @Get()
  list(@Query() query: PaginationDto) {
    return this.service.list(query);
  }

  @Roles(UserRole.ADMIN, UserRole.MANAGER, UserRole.EMPLOYEE)
  @Get("balance/:rentalId")
  balance(@Param("rentalId") id: string) {
    return this.service.balance(id);
  }

  @Roles(UserRole.ADMIN, UserRole.MANAGER, UserRole.EMPLOYEE)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post()
  create(@Body() dto: PaymentDto, @Req() req: Request & { user: { id: string } }) {
    return this.service.create(dto, req.user.id, req.ip);
  }

  @Roles(UserRole.ADMIN, UserRole.MANAGER)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post("rental/:rentalId/refund")
  refundRental(@Param("rentalId") id: string, @Body() dto: RefundDto, @Req() req: Request & { user: { id: string } }) {
    return this.service.refundRental(id, dto, req.user.id, req.ip);
  }
}
