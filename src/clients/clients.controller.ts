import { Body, Controller, Delete, Get, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common'
import { Request } from 'express'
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
  create(@Body() dto: ClientDto, @Req() req: Request & { user: { id: string } }) {
    return this.service.create(dto, req.user.id, req.ip)
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateClientDto, @Req() req: Request & { user: { id: string } }) {
    return this.service.update(id, dto, req.user.id, req.ip)
  }

  @Delete(':id')
  remove(@Param('id') id: string, @Req() req: Request & { user: { id: string } }) {
    return this.service.remove(id, req.user.id, req.ip)
  }
}

