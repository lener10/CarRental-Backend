import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { Reservation } from "./entities/reservation.entity";
import { Vehicle } from "../vehicles/entities/vehicle.entity";
import { Rental } from "../rentals/entities/rental.entity";
import { ActivityLogsModule } from "../activity-logs/activity-logs.module";
import { ReservationsController } from "./reservations.controller";
import { ReservationsService } from "./reservations.service";
import { RolesGuard } from "../common/guards/roles.guard";
@Module({
  imports: [
    TypeOrmModule.forFeature([Reservation, Vehicle, Rental]),
    ActivityLogsModule,
  ],
  controllers: [ReservationsController],
  providers: [ReservationsService, RolesGuard],
})
export class ReservationsModule {}
