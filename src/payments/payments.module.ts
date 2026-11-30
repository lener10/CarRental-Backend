import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { Payment } from "./entities/payment.entity";
import { Rental } from "../rentals/entities/rental.entity";
import { PaymentsController } from "./payments.controller";
import { PaymentsService } from "./payments.service";
import { ActivityLogsModule } from "../activity-logs/activity-logs.module";
import { ThrottlerModule } from "@nestjs/throttler";
@Module({
  imports: [
    TypeOrmModule.forFeature([Payment, Rental]),
    ActivityLogsModule,
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 120 }]),
  ],
  controllers: [PaymentsController],
  providers: [PaymentsService],
})
export class PaymentsModule {}
