import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { DataSource, Repository } from "typeorm";
import { ActivityLogsService } from "../activity-logs/activity-logs.service";
import { Vehicle } from "../vehicles/entities/vehicle.entity";
import { Client } from "../clients/entities/client.entity";
import { Rental } from "../rentals/entities/rental.entity";
import { Reservation } from "./entities/reservation.entity";
import { ReservationDto, UpdateReservationDto } from "./dto/reservation.dto";
import {
  calculateRentalDays,
  calculateRentalTotal,
} from "../common/rental-calculations";
import {
  ReservationStatus,
  RentalStatus,
  RecordStatus,
  VehicleCondition,
} from "../common/enums/domain.enums";

@Injectable()
export class ReservationsService {
  constructor(
    private readonly data: DataSource,
    @InjectRepository(Reservation)
    private readonly reservations: Repository<Reservation>,
    private readonly logs: ActivityLogsService,
  ) {}

  async list(query: { page?: number; limit?: number; q?: string } = {}) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
    const builder = this.reservations
      .createQueryBuilder("reservation")
      .leftJoinAndSelect("reservation.client", "client")
      .leftJoinAndSelect("reservation.vehicle", "vehicle")
      .leftJoinAndSelect("reservation.createdBy", "createdBy")
      .orderBy("reservation.createdAt", "DESC")
      .skip((page - 1) * limit)
      .take(limit);
    if (query.q?.trim()) {
      builder.where(
        "client.firstName LIKE :q OR client.lastName LIKE :q OR vehicle.brand LIKE :q OR vehicle.model LIKE :q OR vehicle.registrationNumber LIKE :q",
        { q: `%${query.q.trim()}%` },
      );
    }
    const [items, total] = await builder.getManyAndCount();
    return { items, total, page, limit, pages: Math.ceil(total / limit) };
  }

  get(id: string) {
    return this.reservations
      .findOne({ where: { id }, relations: { client: true, vehicle: true } })
      .then((reservation) => {
        if (!reservation)
          throw new NotFoundException("Réservation introuvable.");
        return reservation;
      });
  }

  async create(dto: ReservationDto, userId: string, ip?: string) {
    this.validateDateRange(dto.startDate, dto.endDate);
    return this.data.transaction(async (manager) => {
      const vehicle = await manager.getRepository(Vehicle).findOne({
        where: { id: dto.vehicleId },
        lock: { mode: "pessimistic_write" },
      });
      if (!vehicle) throw new NotFoundException("Véhicule introuvable.");
      if (
        !(await manager.getRepository(Client).existsBy({ id: dto.clientId }))
      ) {
        throw new NotFoundException("Client introuvable.");
      }
      this.validateReservableVehicle(vehicle);

      await this.ensureNoScheduleConflict(
        manager,
        dto.vehicleId,
        dto.startDate,
        dto.endDate,
      );

      const days = calculateRentalDays(
        new Date(dto.startDate + "T00:00:00Z"),
        new Date(dto.endDate + "T00:00:00Z"),
      );
      const reservation = manager.getRepository(Reservation).create({
        clientId: dto.clientId,
        vehicleId: dto.vehicleId,
        createdById: userId,
        startDate: dto.startDate,
        endDate: dto.endDate,
        dailyPrice: vehicle.dailyPrice,
        estimatedTotal: calculateRentalTotal(days, vehicle.dailyPrice),
        status: ReservationStatus.PENDING,
        notes: dto.notes,
      });
      const saved = await manager.getRepository(Reservation).save(reservation);
      await this.logs.record({
        userId,
        action: "CREATE",
        entityType: "reservation",
        entityId: saved.id,
        ipAddress: ip,
      });
      return saved;
    });
  }

  async update(
    id: string,
    dto: UpdateReservationDto,
    userId: string,
    ip?: string,
  ) {
    const updated = await this.data.transaction(async (manager) => {
      const reservation = await manager.getRepository(Reservation).findOne({
        where: { id },
        lock: { mode: "pessimistic_write" },
      });
      if (!reservation) throw new NotFoundException("Réservation introuvable.");
      if (reservation.status !== ReservationStatus.PENDING) {
        throw new BadRequestException(
          "Seules les réservations en attente peuvent être modifiées.",
        );
      }
      if (await manager.getRepository(Rental).existsBy({ reservationId: id })) {
        throw new ConflictException(
          "Cette réservation est liée à une location et ne peut pas être modifiée.",
        );
      }

      const clientId = dto.clientId ?? reservation.clientId;
      const vehicleId = dto.vehicleId ?? reservation.vehicleId;
      const startDate = dto.startDate ?? reservation.startDate;
      const endDate = dto.endDate ?? reservation.endDate;
      this.validateDateRange(startDate, endDate);

      if (!(await manager.getRepository(Client).existsBy({ id: clientId }))) {
        throw new NotFoundException("Client introuvable.");
      }
      const vehicle = await manager.getRepository(Vehicle).findOne({
        where: { id: vehicleId },
        lock: { mode: "pessimistic_write" },
      });
      if (!vehicle) throw new NotFoundException("Véhicule introuvable.");
      this.validateReservableVehicle(vehicle);
      await this.ensureNoScheduleConflict(
        manager,
        vehicleId,
        startDate,
        endDate,
        id,
      );

      const dailyPrice =
        vehicleId === reservation.vehicleId
          ? reservation.dailyPrice
          : vehicle.dailyPrice;
      const days = calculateRentalDays(
        new Date(startDate + "T00:00:00Z"),
        new Date(endDate + "T00:00:00Z"),
      );
      reservation.clientId = clientId;
      reservation.vehicleId = vehicleId;
      reservation.startDate = startDate;
      reservation.endDate = endDate;
      reservation.dailyPrice = dailyPrice;
      reservation.estimatedTotal = calculateRentalTotal(days, dailyPrice);
      if (dto.notes !== undefined) reservation.notes = dto.notes;
      return manager.getRepository(Reservation).save(reservation);
    });

    await this.logs.record({
      userId,
      action: "UPDATE",
      entityType: "reservation",
      entityId: id,
      ipAddress: ip,
    });
    return updated;
  }

  async remove(id: string, userId: string, ip?: string) {
    await this.data.transaction(async (manager) => {
      const reservation = await manager.getRepository(Reservation).findOne({
        where: { id },
        lock: { mode: "pessimistic_write" },
      });
      if (!reservation) throw new NotFoundException("Réservation introuvable.");
      if (reservation.status !== ReservationStatus.PENDING) {
        throw new BadRequestException(
          "Seules les réservations en attente peuvent être supprimées. Annule les autres réservations.",
        );
      }
      if (await manager.getRepository(Rental).existsBy({ reservationId: id })) {
        throw new ConflictException(
          "Cette réservation est liée à une location et ne peut pas être supprimée.",
        );
      }
      await manager.getRepository(Reservation).remove(reservation);
    });

    await this.logs.record({
      userId,
      action: "DELETE",
      entityType: "reservation",
      entityId: id,
      ipAddress: ip,
    });
    return { deleted: true };
  }

  async updateStatus(id: string, status: ReservationStatus, userId: string) {
    const reservation = await this.get(id);
    if (
      ![ReservationStatus.PENDING, ReservationStatus.CONFIRMED].includes(
        reservation.status,
      ) ||
      ![ReservationStatus.CONFIRMED, ReservationStatus.CANCELLED].includes(
        status,
      )
    ) {
      throw new BadRequestException(
        "Transition impossible. Une réservation en attente ou confirmée peut seulement être confirmée ou annulée.",
      );
    }
    if (status === ReservationStatus.CONFIRMED) {
      await this.data.transaction(async (manager) => {
        const vehicle = await manager.getRepository(Vehicle).findOne({
          where: { id: reservation.vehicleId },
          lock: { mode: "pessimistic_write" },
        });
        if (!vehicle) {
          throw new NotFoundException("Véhicule introuvable.");
        }
        this.validateReservableVehicle(vehicle);
        await this.ensureNoScheduleConflict(
          manager,
          reservation.vehicleId,
          reservation.startDate,
          reservation.endDate,
          id,
          true,
        );
        reservation.status = status;
        await manager.getRepository(Reservation).save(reservation);
      });
    } else {
      reservation.status = status;
      await this.reservations.save(reservation);
    }
    await this.logs.record({
      userId,
      action: "STATUS",
      entityType: "reservation",
      entityId: id,
      details: { status },
    });
    return reservation;
  }

  private validateDateRange(startDate: string, endDate: string) {
    if (endDate <= startDate) {
      throw new BadRequestException(
        "La date de fin doit être postérieure à la date de début.",
      );
    }
  }

  private validateReservableVehicle(vehicle: Vehicle) {
    if (
      vehicle.recordStatus !== RecordStatus.ACTIVE ||
      vehicle.conditionStatus !== VehicleCondition.GOOD
    ) {
      throw new BadRequestException(
        vehicle.recordStatus !== RecordStatus.ACTIVE
          ? "Ce véhicule est archivé et ne peut pas être réservé."
          : "Ce véhicule doit être en bon état pour être réservé.",
      );
    }
  }

  private async ensureNoScheduleConflict(
    manager: import("typeorm").EntityManager,
    vehicleId: string,
    startDate: string,
    endDate: string,
    excludeReservationId?: string,
    confirmedOnly = false,
  ) {
    const statuses = confirmedOnly
      ? [ReservationStatus.CONFIRMED]
      : [ReservationStatus.PENDING, ReservationStatus.CONFIRMED];
    const reservationQuery = manager
      .getRepository(Reservation)
      .createQueryBuilder("reservation")
      .where(
        "reservation.vehicle_id = :vehicleId AND reservation.status IN (:...statuses) AND reservation.start_date < :endDate AND reservation.end_date > :startDate",
        { vehicleId, statuses, startDate, endDate },
      );
    if (excludeReservationId) {
      reservationQuery.andWhere("reservation.id <> :excludeReservationId", {
        excludeReservationId,
      });
    }
    const reservationConflicts = await reservationQuery.getCount();
    const rentalConflicts = await manager
      .getRepository(Rental)
      .createQueryBuilder("rental")
      .where(
        "rental.vehicle_id = :vehicleId AND rental.status = :status AND rental.start_at < :endDate AND rental.expected_return_at > :startDate",
        {
          vehicleId,
          status: RentalStatus.ONGOING,
          startDate: `${startDate} 00:00:00`,
          endDate: `${endDate} 00:00:00`,
        },
      )
      .getCount();
    if (reservationConflicts || rentalConflicts) {
      throw new ConflictException(
        "Ce véhicule est déjà réservé ou loué sur la période demandée.",
      );
    }
  }
}
