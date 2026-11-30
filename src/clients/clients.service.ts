import { ConflictException, Injectable, NotFoundException } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { DeepPartial, Repository } from 'typeorm'
import { CrudService } from '../common/crud.service'
import { Rental } from '../rentals/entities/rental.entity'
import { Client } from './entities/client.entity'
import { ActivityLogsService } from '../activity-logs/activity-logs.service'

@Injectable()
export class ClientsService extends CrudService<Client> {
  constructor(
    @InjectRepository(Client) private readonly clients: Repository<Client>,
    @InjectRepository(Rental) private readonly rentals: Repository<Rental>,
    private readonly logs: ActivityLogsService,
  ) {
    super(clients, ['firstName', 'lastName', 'phone', 'email'])
  }

  async create(data: DeepPartial<Client>, userId?: string, ipAddress?: string) {
    if (data.phone) await this.assertPhoneAvailable(data.phone)
    const client = await super.create(data)
    await this.logs.record({
      userId: userId || null,
      action: 'CREATE',
      entityType: 'client',
      entityId: client.id,
      ipAddress: ipAddress || null,
      details: {
        firstName: client.firstName,
        lastName: client.lastName,
        phone: client.phone,
        email: client.email,
      },
    })
    return client
  }

  async update(id: string, data: DeepPartial<Client>, userId?: string, ipAddress?: string) {
    if (data.phone) await this.assertPhoneAvailable(data.phone, id)
    const before = await super.get(id)
    const client = await super.update(id, data)
    await this.logs.record({
      userId: userId || null,
      action: 'UPDATE',
      entityType: 'client',
      entityId: client.id,
      ipAddress: ipAddress || null,
      details: {
        before: {
          firstName: before.firstName,
          lastName: before.lastName,
          phone: before.phone,
          email: before.email,
        },
        after: {
          firstName: client.firstName,
          lastName: client.lastName,
          phone: client.phone,
          email: client.email,
        },
      },
    })
    return client
  }

  async remove(id: string, userId?: string, ipAddress?: string) {
    const client = await super.get(id)
    const result = await super.remove(id)
    await this.logs.record({
      userId: userId || null,
      action: 'DELETE',
      entityType: 'client',
      entityId: id,
      ipAddress: ipAddress || null,
      details: {
        firstName: client.firstName,
        lastName: client.lastName,
        phone: client.phone,
        email: client.email,
      },
    })
    return result
  }

  private async assertPhoneAvailable(phone: string, excludingClientId?: string) {
    const existing = await this.clients.findOneBy({ phone })
    if (existing && existing.id !== excludingClientId) {
      throw new ConflictException('Ce numéro de téléphone est déjà utilisé par un autre client.')
    }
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

