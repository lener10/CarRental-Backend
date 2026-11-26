import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common'
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard'
import { PaginationDto } from '../common/dto/pagination.dto'
import { ClientDto, UpdateClientDto } from './dto/client.dto'
import { ClientsService } from './clients.service'

@UseGuards(JwtAuthGuard)
@Controller('clients')
export class ClientsController {
  constructor(private readonly service: ClientsService) {}

  @Get()
  list(@Query() query: PaginationDto) {
    return this.service.list(query)
  }

  @Get(':id/rentals')
  rentalHistory(@Param('id') id: string, @Query() query: PaginationDto) {
    return this.service.rentalHistory(id, query)
  }

  @Get(':id')
  get(@Param('id') id: string) {
    return this.service.get(id)
  }

  @Post()
  create(@Body() dto: ClientDto) {
    return this.service.create(dto)
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateClientDto) {
    return this.service.update(id, dto)
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.service.remove(id)
  }
}

