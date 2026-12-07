import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Client } from '../clients/entities/client.entity';
import { Expense } from '../expenses/entities/expense.entity';
import { Payment } from '../payments/entities/payment.entity';
import { Rental } from '../rentals/entities/rental.entity';
import {
  PaymentEntryType,
  RentalStatus,
  RecordStatus,
  ReservationStatus,
  UserRole,
  VehicleCondition,
} from '../common/enums/domain.enums';
import { Reservation } from '../reservations/entities/reservation.entity';
import { Vehicle } from '../vehicles/entities/vehicle.entity';

@Injectable()
export class DashboardService {
  constructor(
    @InjectRepository(Vehicle) private readonly vehicles: Repository<Vehicle>,
    @InjectRepository(Client) private readonly clients: Repository<Client>,
    @InjectRepository(Reservation) private readonly reservations: Repository<Reservation>,
    @InjectRepository(Rental) private readonly rentals: Repository<Rental>,
    @InjectRepository(Payment) private readonly payments: Repository<Payment>,
    @InjectRepository(Expense) private readonly expenses: Repository<Expense>,
  ) {}

  async summary(role: UserRole) {
    const canViewFinancials =
      role === UserRole.ADMIN || role === UserRole.MANAGER;
    const [
      vehicles,
      totalClients,
      totalReservations,
      totalRentals,
      totalExpenses,
      currentReservations,
      currentRentals,
      overdueRentals,
    ] =
      await Promise.all([
        this.vehicles.find(),
        this.clients.count(),
        this.reservations.count(),
        this.rentals.count(),
        canViewFinancials ? this.expenses.count() : Promise.resolve(undefined),
        this.reservations.createQueryBuilder('reservation')
          .where(
            'reservation.status = :status AND reservation.start_date <= :day AND reservation.end_date > :day',
            { status: ReservationStatus.CONFIRMED, day: new Date().toISOString().slice(0, 10) },
          )
          .getMany(),
        this.rentals.createQueryBuilder('rental')
          .where(
            'rental.status = :status AND rental.start_at <= :now AND rental.expected_return_at > :now',
            { status: RentalStatus.ONGOING, now: new Date() },
          )
          .getMany(),
        this.rentals.createQueryBuilder('rental')
          .where(
            'rental.status = :status AND rental.expected_return_at < :now AND rental.actual_return_at IS NULL',
            { status: RentalStatus.ONGOING, now: new Date() },
          )
          .getCount(),
      ]);

    const occupiedIds = new Set([
      ...currentReservations.map((reservation) => reservation.vehicleId),
      ...currentRentals.map((rental) => rental.vehicleId),
    ]);
    let availableVehicles = 0;
    let occupiedVehicles = 0;
    let maintenanceVehicles = 0;
    let otherUnavailableVehicles = 0;

    for (const vehicle of vehicles) {
      if (vehicle.conditionStatus === VehicleCondition.MAINTENANCE) {
        maintenanceVehicles += 1;
      } else if (occupiedIds.has(vehicle.id)) {
        occupiedVehicles += 1;
      } else if (
        vehicle.recordStatus === RecordStatus.ACTIVE &&
        vehicle.conditionStatus === VehicleCondition.GOOD
      ) {
        availableVehicles += 1;
      } else {
        otherUnavailableVehicles += 1;
      }
    }

    const [
      revenueRaw,
      expenseRaw,
      lastRentals,
      recentReservations,
      maintenance,
      monthlyRevenue,
      vehicleDistribution,
      completedRentals,
    ] = await Promise.all([
      canViewFinancials
        ? this.payments.createQueryBuilder('payment')
        .select(
          'COALESCE(SUM(CASE WHEN payment.entry_type = :refund THEN -payment.amount ELSE payment.amount END), 0)',
          'sum',
        )
        .setParameter('refund', PaymentEntryType.REFUND)
        .getRawOne()
        : Promise.resolve(null),
      canViewFinancials
        ? this.expenses.createQueryBuilder('expense')
        .select('COALESCE(SUM(expense.amount), 0)', 'sum')
        .getRawOne()
        : Promise.resolve(null),
      this.rentals.find({
        relations: { client: true, vehicle: true },
        order: { createdAt: 'DESC' },
        take: 5,
      }),
      this.reservations.find({
        relations: { client: true, vehicle: true },
        order: { createdAt: 'DESC' },
        take: 5,
      }),
      this.vehicles.find({ where: { conditionStatus: VehicleCondition.MAINTENANCE } }),
      canViewFinancials
        ? this.payments.createQueryBuilder('payment')
        .select("DATE_FORMAT(payment.paid_at, '%Y-%m')", 'month')
        .addSelect(
          'COALESCE(SUM(CASE WHEN payment.entry_type = :refund THEN -payment.amount ELSE payment.amount END), 0)',
          'revenue',
        )
        .where('payment.paid_at >= DATE_SUB(CURRENT_DATE, INTERVAL 11 MONTH)')
        .setParameter('refund', PaymentEntryType.REFUND)
        .groupBy('month')
        .orderBy('month', 'ASC')
        .getRawMany()
        : Promise.resolve([]),
      this.vehicles.createQueryBuilder('vehicle')
        .leftJoin('vehicle.category', 'category')
        .select('category.name', 'name')
        .addSelect('COUNT(vehicle.id)', 'total')
        .groupBy('category.id')
        .addGroupBy('category.name')
        .orderBy('category.name', 'ASC')
        .getRawMany(),
      this.rentals.find({ where: { status: RentalStatus.COMPLETED } }),
    ]);

    const revenue = Number(revenueRaw?.sum || 0);
    const expenses = Number(expenseRaw?.sum || 0);
    const returnedOnTime = completedRentals.filter(
      (rental) => rental.actualReturnAt && new Date(rental.actualReturnAt) <= new Date(rental.expectedReturnAt),
    ).length;
    const completedWithReturnDate = completedRentals.filter((rental) => rental.actualReturnAt).length;
    const averageDailyPrice = canViewFinancials && vehicles.length
      ? vehicles.reduce((sum, vehicle) => sum + Number(vehicle.dailyPrice || 0), 0) / vehicles.length
      : undefined;

    const safeLastRentals = canViewFinancials
      ? lastRentals
      : lastRentals.map(({ dailyPrice, totalAmount, ...rental }) => rental);
    const safeRecentReservations = canViewFinancials
      ? recentReservations
      : recentReservations.map(({ dailyPrice, estimatedTotal, ...reservation }) => reservation);

    return {
      totalVehicles: vehicles.length,
      availableVehicles,
      rentedVehicles: new Set(currentRentals.map((rental) => rental.vehicleId)).size,
      totalClients,
      totalReservations,
      totalRentals,
      ongoingRentals: currentRentals.length,
      overdueRentals,
      occupancyRate: vehicles.length ? Math.round((occupiedVehicles / vehicles.length) * 100) : 0,
      onTimeReturnRate: completedWithReturnDate
        ? Math.round((returnedOnTime / completedWithReturnDate) * 100)
        : 0,
      vehicleDistribution: vehicleDistribution.map((item) => ({
        name: item.name,
        total: Number(item.total),
      })),
      availabilityDistribution: [
        { name: 'Disponibles', value: availableVehicles },
        { name: 'Réservés / loués', value: occupiedVehicles },
        { name: 'En maintenance', value: maintenanceVehicles },
        { name: 'Autres indisponibles', value: otherUnavailableVehicles },
      ],
      lastRentals: safeLastRentals,
      recentReservations: safeRecentReservations,
      alerts: {
        maintenanceVehicles: maintenance,
        unavailableVehicles: vehicles
          .filter((vehicle) =>
            vehicle.conditionStatus !== VehicleCondition.GOOD ||
            vehicle.recordStatus !== RecordStatus.ACTIVE,
          )
          .map((vehicle) => ({
            id: vehicle.id,
            brand: vehicle.brand,
            model: vehicle.model,
            conditionStatus: vehicle.conditionStatus,
            recordStatus: vehicle.recordStatus,
          })),
      },
      ...(canViewFinancials
          ? {
              totalExpenses,
              revenue: revenue.toFixed(2),
              expenses: expenses.toFixed(2),
              estimatedProfit: (revenue - expenses).toFixed(2),
              averageDailyPrice: averageDailyPrice?.toFixed(2) ?? '0.00',
              monthlyRevenue,
            }
          : {}),
    };
  }
}




