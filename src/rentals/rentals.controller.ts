import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from "@nestjs/common";
import { IsDateString } from "class-validator";
import { Request } from "express";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { PaginationDto } from "../common/dto/pagination.dto";
import { RentalsService } from "./rentals.service";
import { RentalDto } from "./dto/rental.dto";
class ReturnDto {
  @IsDateString() actualReturnAt!: string;
}
@UseGuards(JwtAuthGuard)
@Controller("rentals")
export class RentalsController {
  constructor(private readonly service: RentalsService) {}
  @Get() list(@Query() query: PaginationDto) {
    return this.service.list(query);
  }
  @Get(":id") get(@Param("id") id: string) {
    return this.service.get(id);
  }
  @Post() create(
    @Body() dto: RentalDto,
    @Req() req: Request & { user: { id: string } },
  ) {
    return this.service.create(dto, req.user.id, req.ip);
  }
  @Patch(":id/return") complete(
    @Param("id") id: string,
    @Body() dto: ReturnDto,
    @Req() req: Request & { user: { id: string } },
  ) {
    return this.service.complete(id, dto.actualReturnAt, req.user.id);
  }
  @Patch(":id/cancel") cancel(
    @Param("id") id: string,
    @Req() req: Request & { user: { id: string } },
  ) {
    return this.service.cancel(id, req.user.id, req.ip);
  }
}
