import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { Rental } from '../rentals/entities/rental.entity'
import { Client } from './entities/client.entity'
import { ClientsController } from './clients.controller'
import { ClientsService } from './clients.service'
import { ActivityLogsModule } from '../activity-logs/activity-logs.module'

@Module({
  imports: [TypeOrmModule.forFeature([Client, Rental]), ActivityLogsModule],
  controllers: [ClientsController],
  providers: [ClientsService],
  exports: [ClientsService],
})
export class ClientsModule {}

