import { Injectable, NotFoundException } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import { CrudService } from '../common/crud.service'
import { Rental } from '../rentals/entities/rental.entity'
import { Client } from './entities/client.entity'

@Injectable()
export class ClientsService extends CrudService<Client> {
  constructor(
    @InjectRepository(Client) private readonly clients: Repository<Client>,
    @InjectRepository(Rental) private readonly rentals: Repository<Rental>,
  ) {
    super(clients, ['firstName', 'lastName', 'phone', 'email'])
  }

  async rentalHistory(clientId: string, query: { page?: number; limit?: number } = {}) {
    if (!(await this.clients.existsBy({ id: clientId }))) {
      throw new NotFoundException('Client introuvable.')
    }
    const page = Math.max(1, Number(query.page) || 1)
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 5))
    const [items, total] = await this.rentals.createQueryBuilder('rental')
      .leftJoinAndSelect('rental.vehicle', 'vehicle')
      .where('rental.client_id = :clientId', { clientId })
      .orderBy('rental.createdAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount()
    return { items, total, page, limit, pages: Math.ceil(total / limit) }
  }
}

