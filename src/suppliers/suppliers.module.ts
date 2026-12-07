import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { Supplier } from "./entities/supplier.entity";
import { SuppliersController } from "./suppliers.controller";
import { SuppliersService } from "./suppliers.service";
import { RolesGuard } from "../common/guards/roles.guard";
import { ActivityLogsModule } from "../activity-logs/activity-logs.module";
@Module({
  imports: [TypeOrmModule.forFeature([Supplier]), ActivityLogsModule],
  controllers: [SuppliersController],
  providers: [SuppliersService, RolesGuard],
  exports: [SuppliersService],
})
export class SuppliersModule {}
