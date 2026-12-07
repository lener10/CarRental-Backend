import { ConflictException, Injectable } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { DeepPartial, Repository } from 'typeorm'
import { CrudService } from '../common/crud.service'
import { ActivityLogsService } from '../activity-logs/activity-logs.service'
import { Supplier } from './entities/supplier.entity'

@Injectable()
export class SuppliersService extends CrudService<Supplier> {
  constructor(
    @InjectRepository(Supplier) private readonly suppliers: Repository<Supplier>,
    private readonly logs: ActivityLogsService,
  ) {
    super(suppliers, ['name', 'contactPerson', 'email', 'phone'])
  }

  async create(data: DeepPartial<Supplier>, actorId?: string, ip?: string) {
    const normalized = this.normalize(data)
    await this.ensureUnique(normalized)
    let supplier: Supplier
    try {
      supplier = await super.create(normalized)
    } catch (error) {
      this.rethrowDuplicate(error)
    }
    await this.logs.record({
      userId: actorId || null,
      action: 'CREATE',
      entityType: 'supplier',
      entityId: supplier.id,
      ipAddress: ip || null,
      details: this.auditDetails(supplier),
    })
    return supplier
  }

  async update(
    id: string,
    data: DeepPartial<Supplier>,
    actorId?: string,
    ip?: string,
  ) {
    const normalized = this.normalize(data)
    await this.ensureUnique(normalized, id)
    const before = await super.get(id)
    let supplier: Supplier
    try {
      supplier = await super.update(id, normalized)
    } catch (error) {
      this.rethrowDuplicate(error)
    }
    await this.logs.record({
      userId: actorId || null,
      action: 'UPDATE',
      entityType: 'supplier',
      entityId: supplier.id,
      ipAddress: ip || null,
      details: {
        before: this.auditDetails(before),
        after: this.auditDetails(supplier),
      },
    })
    return supplier
  }

  async remove(id: string, actorId?: string, ip?: string) {
    const supplier = await super.get(id)
    const result = await super.remove(id)
    await this.logs.record({
      userId: actorId || null,
      action: 'DELETE',
      entityType: 'supplier',
      entityId: id,
      ipAddress: ip || null,
      details: this.auditDetails(supplier),
    })
    return result
  }

  private normalize(data: DeepPartial<Supplier>): DeepPartial<Supplier> {
    return {
      ...data,
      phone: typeof data.phone === 'string' ? (data.phone.trim() || null) : data.phone,
      email: typeof data.email === 'string' ? (data.email.trim().toLowerCase() || null) : data.email,
    }
  }

  private async ensureUnique(data: DeepPartial<Supplier>, exceptId?: string) {
    if (typeof data.phone === 'string' && data.phone) {
      const match = await this.suppliers.findOne({ where: { phone: data.phone } })
      if (match && match.id !== exceptId) {
        throw new ConflictException('Ce numéro de téléphone est déjà utilisé par un autre fournisseur.')
      }
    }
    if (typeof data.email === 'string' && data.email) {
      const match = await this.suppliers.createQueryBuilder('supplier')
        .where('LOWER(supplier.email) = :email', { email: data.email })
        .getOne()
      if (match && match.id !== exceptId) {
        throw new ConflictException('Cette adresse e-mail est déjà utilisée par un autre fournisseur.')
      }
    }
  }

  private auditDetails(supplier: Supplier) {
    return {
      name: supplier.name,
      supplierType: supplier.supplierType,
      contactPerson: supplier.contactPerson,
      phone: supplier.phone,
      email: supplier.email,
    }
  }

  private rethrowDuplicate(error: unknown): never {
    if (error instanceof ConflictException && error.message.includes('ressource existe')) {
      throw new ConflictException('Ce numéro de téléphone ou cette adresse e-mail est déjà utilisé par un autre fournisseur.')
    }
    throw error
  }
}

