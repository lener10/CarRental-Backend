import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Vehicle } from '../vehicles/entities/vehicle.entity';
import { Client } from '../clients/entities/client.entity';
import { Reservation } from '../reservations/entities/reservation.entity';
import { Rental } from '../rentals/entities/rental.entity';
import { Payment } from '../payments/entities/payment.entity';
import { Expense } from '../expenses/entities/expense.entity';
import { DashboardController } from './dashboard.controller';
import { DashboardService } from './dashboard.service';
import { RolesGuard } from '../common/guards/roles.guard';
@Module({imports:[TypeOrmModule.forFeature([Vehicle,Client,Reservation,Rental,Payment,Expense])],controllers:[DashboardController],providers:[DashboardService,RolesGuard]})export class DashboardModule{}
