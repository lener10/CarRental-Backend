import { Controller, Get, UseGuards } from '@nestjs/common';
import { Roles } from '../common/decorators/roles.decorator';
import { UserRole } from '../common/enums/domain.enums';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { DashboardService } from './dashboard.service';
@UseGuards(JwtAuthGuard,RolesGuard) @Roles(UserRole.ADMIN,UserRole.MANAGER,UserRole.EMPLOYEE) @Controller('dashboard') export class DashboardController{constructor(private readonly service:DashboardService){} @Get() summary(){return this.service.summary()}}

