import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Rental } from './entities/rental.entity';
import { Reservation } from '../reservations/entities/reservation.entity';
import { Vehicle } from '../vehicles/entities/vehicle.entity';
import { RentalsController } from './rentals.controller';
import { RentalsService } from './rentals.service';
import { ActivityLogsModule } from '../activity-logs/activity-logs.module';
@Module({imports:[TypeOrmModule.forFeature([Rental,Reservation,Vehicle]),ActivityLogsModule],controllers:[RentalsController],providers:[RentalsService]}) export class RentalsModule{}
