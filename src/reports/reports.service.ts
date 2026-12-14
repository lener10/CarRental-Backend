import { BadRequestException, Injectable } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import { Expense } from '../expenses/entities/expense.entity'
import { Payment } from '../payments/entities/payment.entity'
import { PaymentEntryType, RentalStatus, ReservationStatus } from '../common/enums/domain.enums'
import { Rental } from '../rentals/entities/rental.entity'
import { Reservation } from '../reservations/entities/reservation.entity'

type MoneyRow = { gross?: string | number; refunds?: string | number }
type MonthMoneyRow = { month: string; gross?: string | number; refunds?: string | number }
type MonthExpenseRow = { month: string; expenses?: string | number }
type ReservationStatusRow = { status: ReservationStatus; count: string | number }

function amount(value?: string | number) {
  const parsed = Number(value || 0)
  return Number.isFinite(parsed) ? parsed : 0
}
function money(value: number) {
  return value.toFixed(2)
}

@Injectable()
export class ReportsService {
  constructor(
    @InjectRepository(Payment) private readonly payments: Repository<Payment>,
    @InjectRepository(Expense) private readonly expenses: Repository<Expense>,
    @InjectRepository(Rental) private readonly rentals: Repository<Rental>,
    @InjectRepository(Reservation) private readonly reservations: Repository<Reservation>,
  ) {}

  async byPeriod(from?: string, to?: string) {
    const validDate = (value?: string) => {
      if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
      const date = new Date(`${value}T00:00:00.000Z`)
      return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
    }
    if ((from === undefined) !== (to === undefined)) {
      throw new BadRequestException('Fournissez les deux dates, « du » et « au ».')
    }
    if (from && to && (!validDate(from) || !validDate(to) || from > to)) {
      throw new BadRequestException('La période doit contenir deux dates valides au format YYYY-MM-DD, dans l’ordre chronologique.')
    }

    const today = new Date().toISOString().slice(0, 10)
    const start = from || `${today.slice(0, 7)}-01`
    const end = to || today
    const periodParams = { start, end }

    const [paymentSummary, expenseSummary, paymentMonths, expenseMonths, createdRentals, completedRentals, cancelledRentals, reservationStatusRows] = await Promise.all([
      this.payments.createQueryBuilder('payment')
        .select('COALESCE(SUM(CASE WHEN payment.entry_type = :refund THEN 0 ELSE payment.amount END), 0)', 'gross')
        .addSelect('COALESCE(SUM(CASE WHEN payment.entry_type = :refund THEN payment.amount ELSE 0 END), 0)', 'refunds')
        .where('payment.paid_at >= :start AND payment.paid_at < DATE_ADD(:end, INTERVAL 1 DAY)', periodParams)
        .setParameter('refund', PaymentEntryType.REFUND)
        .getRawOne<MoneyRow>(),
      this.expenses.createQueryBuilder('expense')
        .select('COALESCE(SUM(expense.amount), 0)', 'expenses')
        .where('expense.expense_date >= :start AND expense.expense_date <= :end', periodParams)
        .getRawOne<{ expenses?: string | number }>(),
      this.payments.createQueryBuilder('payment')
        .select("DATE_FORMAT(payment.paid_at, '%Y-%m')", 'month')
        .addSelect('COALESCE(SUM(CASE WHEN payment.entry_type = :refund THEN 0 ELSE payment.amount END), 0)', 'gross')
        .addSelect('COALESCE(SUM(CASE WHEN payment.entry_type = :refund THEN payment.amount ELSE 0 END), 0)', 'refunds')
        .where('payment.paid_at >= :start AND payment.paid_at < DATE_ADD(:end, INTERVAL 1 DAY)', periodParams)
        .setParameter('refund', PaymentEntryType.REFUND)
        .groupBy('month')
        .orderBy('month', 'ASC')
        .getRawMany<MonthMoneyRow>(),
      this.expenses.createQueryBuilder('expense')
        .select("DATE_FORMAT(expense.expense_date, '%Y-%m')", 'month')
        .addSelect('COALESCE(SUM(expense.amount), 0)', 'expenses')
        .where('expense.expense_date >= :start AND expense.expense_date <= :end', periodParams)
        .groupBy('month')
        .orderBy('month', 'ASC')
        .getRawMany<MonthExpenseRow>(),
      this.rentals.createQueryBuilder('rental')
        .where('rental.created_at >= :start AND rental.created_at < DATE_ADD(:end, INTERVAL 1 DAY)', periodParams)
        .getCount(),
      this.rentals.createQueryBuilder('rental')
        .where('rental.status = :status', { status: RentalStatus.COMPLETED })
        .andWhere('rental.actual_return_at >= :start AND rental.actual_return_at < DATE_ADD(:end, INTERVAL 1 DAY)', periodParams)
        .getCount(),
      this.rentals.createQueryBuilder('rental')
        .where('rental.status = :status', { status: RentalStatus.CANCELLED })
        .andWhere('rental.created_at >= :start AND rental.created_at < DATE_ADD(:end, INTERVAL 1 DAY)', periodParams)
        .getCount(),
      this.reservations.createQueryBuilder('reservation')
        .select('reservation.status', 'status')
        .addSelect('COUNT(*)', 'count')
        .where('reservation.created_at >= :start AND reservation.created_at < DATE_ADD(:end, INTERVAL 1 DAY)', periodParams)
        .groupBy('reservation.status')
        .getRawMany<ReservationStatusRow>(),
    ])

    const gross = amount(paymentSummary?.gross)
    const refunds = amount(paymentSummary?.refunds)
    const netRevenue = gross - refunds
    const expenses = amount(expenseSummary?.expenses)
    const reservationCounts = {
      pending: 0,
      confirmed: 0,
      cancelled: 0,
      completed: 0,
    }
    for (const row of reservationStatusRows) {
      switch (row.status) {
        case ReservationStatus.PENDING:
          reservationCounts.pending = Number(row.count)
          break
        case ReservationStatus.CONFIRMED:
          reservationCounts.confirmed = Number(row.count)
          break
        case ReservationStatus.CANCELLED:
          reservationCounts.cancelled = Number(row.count)
          break
        case ReservationStatus.COMPLETED:
          reservationCounts.completed = Number(row.count)
          break
      }
    }
    const byMonth = new Map<string, { gross: number; refunds: number; expenses: number }>()
    for (const row of paymentMonths) {
      byMonth.set(row.month, { gross: amount(row.gross), refunds: amount(row.refunds), expenses: 0 })
    }
    for (const row of expenseMonths) {
      const existing = byMonth.get(row.month) || { gross: 0, refunds: 0, expenses: 0 }
      existing.expenses = amount(row.expenses)
      byMonth.set(row.month, existing)
    }
    const monthly = [...byMonth.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([month, row]) => {
      const monthRevenue = row.gross - row.refunds
      return {
        month,
        grossReceived: money(row.gross),
        refunds: money(row.refunds),
        netRevenue: money(monthRevenue),
        expenses: money(row.expenses),
        netResult: money(monthRevenue - row.expenses),
      }
    })

    return {
      period: { from: start, to: end },
      financial: {
        grossReceived: money(gross),
        refunds: money(refunds),
        netRevenue: money(netRevenue),
        expenses: money(expenses),
        netResult: money(netRevenue - expenses),
      },
      rentals: {
        created: createdRentals,
        completed: completedRentals,
        cancelled: cancelledRentals,
      },
      reservations: {
        ...reservationCounts,
        total: Object.values(reservationCounts).reduce((total, count) => total + count, 0),
      },
      monthly,
    }
  }
}

