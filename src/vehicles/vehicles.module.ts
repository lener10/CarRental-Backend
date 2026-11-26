import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { Vehicle } from "./entities/vehicle.entity";
import { Category } from "../categories/entities/category.entity";
import { Reservation } from "../reservations/entities/reservation.entity";
import { Rental } from "../rentals/entities/rental.entity";
import { VehiclesController } from "./vehicles.controller";
import { VehiclesService } from "./vehicles.service";
import { RolesGuard } from "../common/guards/roles.guard";
@Module({
  imports: [TypeOrmModule.forFeature([Vehicle, Reservation, Rental, Category])],
  controllers: [VehiclesController],
  providers: [VehiclesService, RolesGuard],
  exports: [VehiclesService],
})
export class VehiclesModule {}
