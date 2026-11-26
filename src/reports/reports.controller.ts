import { Controller, Get, Query, UseGuards } from '@nestjs/common'
import { IsDateString, IsOptional, Matches } from 'class-validator'
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard'
import { RolesGuard } from '../common/guards/roles.guard'
import { Roles } from '../common/decorators/roles.decorator'
import { UserRole } from '../common/enums/domain.enums'
import { ReportsService } from './reports.service'

class PeriodQuery {
  @IsOptional() @IsDateString() @Matches(/^\d{4}-\d{2}-\d{2}$/) from?: string
  @IsOptional() @IsDateString() @Matches(/^\d{4}-\d{2}-\d{2}$/) to?: string
}

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('reports')
export class ReportsController {
  constructor(private readonly service: ReportsService) {}

  @Roles(UserRole.ADMIN, UserRole.MANAGER, UserRole.EMPLOYEE)
  @Get()
  get(@Query() query: PeriodQuery) {
    return this.service.byPeriod(query.from, query.to)
  }
}

