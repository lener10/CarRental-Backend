import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { Payment } from '../payments/entities/payment.entity'
import { Expense } from '../expenses/entities/expense.entity'
import { Rental } from '../rentals/entities/rental.entity'
import { Reservation } from '../reservations/entities/reservation.entity'
import { ReportsController } from './reports.controller'
import { ReportsService } from './reports.service'
import { RolesGuard } from '../common/guards/roles.guard'

@Module({
  imports: [TypeOrmModule.forFeature([Payment, Expense, Rental, Reservation])],
  controllers: [ReportsController],
  providers: [ReportsService, RolesGuard],
})
export class ReportsModule {}

