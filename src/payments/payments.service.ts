import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { DataSource, Repository } from "typeorm";
import { ActivityLogsService } from "../activity-logs/activity-logs.service";
import { PaymentEntryType, RentalStatus } from "../common/enums/domain.enums";
import { Rental } from "../rentals/entities/rental.entity";
import { Payment } from "./entities/payment.entity";
import { PaymentDto, RefundDto } from "./dto/payment.dto";

function cents(value: string | number): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed))
    throw new BadRequestException("Montant invalide.");
  const result = Math.round(parsed * 100);
  if (!Number.isSafeInteger(result))
    throw new BadRequestException("Montant hors limites.");
  return result;
}
function decimal(value: number): string {
  return (value / 100).toFixed(2);
}
function netPaidQuery(repository: Repository<Payment>) {
  return repository
    .createQueryBuilder("p")
    .select(
      "COALESCE(SUM(CASE WHEN p.entry_type = :refund THEN -p.amount ELSE p.amount END), 0)",
      "paid",
    )
    .setParameter("refund", PaymentEntryType.REFUND);
}

@Injectable()
export class PaymentsService {
  constructor(
    private readonly data: DataSource,
    @InjectRepository(Payment) private readonly payments: Repository<Payment>,
    private readonly logs: ActivityLogsService,
  ) {}

  async list(query: { page?: number; limit?: number; q?: string } = {}) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
    const builder = this.payments
      .createQueryBuilder("payment")
      .leftJoinAndSelect("payment.rental", "rental")
      .leftJoinAndSelect("rental.client", "client")
      .leftJoinAndSelect("rental.vehicle", "vehicle")
      .leftJoinAndSelect("payment.receivedBy", "receivedBy")
      .leftJoinAndSelect("payment.refunds", "refunds")
      .select([
        "payment.id",
        "payment.rentalId",
        "payment.amount",
        "payment.paymentMethod",
        "payment.entryType",
        "payment.reversalOfId",
        "payment.paidAt",
        "payment.reference",
        "payment.notes",
        "payment.receivedById",
        "rental.id",
        "rental.status",
        "rental.totalAmount",
        "client.id",
        "client.firstName",
        "client.lastName",
        "vehicle.id",
        "vehicle.brand",
        "vehicle.model",
        "vehicle.registrationNumber",
        "receivedBy.id",
        "receivedBy.firstName",
        "receivedBy.lastName",
        "refunds.id",
        "refunds.amount",
        "refunds.paidAt",
      ])
      .orderBy("payment.paidAt", "DESC")
      .skip((page - 1) * limit)
      .take(limit);
    if (query.q?.trim()) {
      builder.where(
        "(payment.reference LIKE :q OR payment.paymentMethod LIKE :q OR payment.entryType LIKE :q OR rental.id LIKE :q OR client.firstName LIKE :q OR client.lastName LIKE :q OR vehicle.registrationNumber LIKE :q)",
        { q: `%${query.q.trim()}%` },
      );
    }
    const [items, total] = await builder.getManyAndCount();
    if (items.length) {
      const rentalIds = [...new Set(items.map((item) => item.rentalId))];
      const summaries = await this.payments
        .createQueryBuilder("summary")
        .select("summary.rentalId", "rentalId")
        .addSelect(
          "COALESCE(SUM(CASE WHEN summary.entry_type = :refund THEN -summary.amount ELSE summary.amount END), 0)",
          "paid",
        )
        .addSelect(
          "MAX(CASE WHEN summary.entry_type = :refund THEN 1 ELSE 0 END)",
          "hasRefund",
        )
        .where("summary.rental_id IN (:...rentalIds)", { rentalIds })
        .setParameter("refund", PaymentEntryType.REFUND)
        .groupBy("summary.rentalId")
        .getRawMany();
      const byRental = new Map(
        summaries.map((row) => [
          String(row.rentalId),
          {
            paidCents: Math.max(0, cents(row.paid || 0)),
            hasRefund: Number(row.hasRefund) > 0,
          },
        ]),
      );
      for (const item of items) {
        const summary = byRental.get(String(item.rentalId)) || {
          paidCents: 0,
          hasRefund: false,
        };
        item["rentalRefundableAmount"] = decimal(summary.paidCents);
        item["rentalHasRefund"] = summary.hasRefund;
      }
    }
    return { items, total, page, limit, pages: Math.ceil(total / limit) };
  }

  async create(dto: PaymentDto, userId: string, ip?: string) {
    try {
      return await this.data.transaction(async (manager) => {
        const payments = manager.getRepository(Payment);
        const existing = await payments.findOneBy({
          idempotencyKey: dto.idempotencyKey,
        });
        if (existing) return this.assertSamePaymentRequest(existing, dto);
        const rental = await manager.getRepository(Rental).findOne({
          where: { id: dto.rentalId },
          lock: { mode: "pessimistic_write" },
        });
        if (!rental) throw new NotFoundException("Location introuvable.");
        if (rental.status === RentalStatus.CANCELLED)
          throw new BadRequestException(
            "Une location annulée ne peut pas recevoir de paiement.",
          );
        if (
          await payments.countBy({
            rentalId: rental.id,
            entryType: PaymentEntryType.REFUND,
          })
        )
          throw new BadRequestException(
            "Cette location a déjà été remboursée et clôturée. Aucun autre paiement n’est autorisé.",
          );
        const raw = await netPaidQuery(payments)
          .where("p.rental_id = :id", { id: rental.id })
          .getRawOne();
        const balanceCents = cents(rental.totalAmount) - cents(raw.paid || 0);
        const amountCents = cents(dto.amount);
        if (balanceCents <= 0)
          throw new BadRequestException(
            "Le solde de cette location est déjà à zéro. Aucun autre paiement n’est dû.",
          );
        if (amountCents <= 0 || amountCents > balanceCents)
          throw new BadRequestException(
            `Montant refusé. Solde restant : ${decimal(Math.max(0, balanceCents))}.`,
          );
        const payment = await payments.save(
          payments.create({
            rentalId: rental.id,
            amount: decimal(amountCents),
            paymentMethod: dto.paymentMethod,
            entryType: PaymentEntryType.PAYMENT,
            idempotencyKey: dto.idempotencyKey,
            reference: dto.reference?.trim() || null,
            notes: dto.notes?.trim() || null,
            receivedById: userId,
          }),
        );
        await this.logs.recordInTransaction(manager, {
          userId,
          action: "PAYMENT",
          entityType: "payment",
          entityId: payment.id,
          ipAddress: ip,
          details: { amount: payment.amount },
        });
        return payment;
      });
    } catch (error) {
      const existing = await this.payments.findOneBy({
        idempotencyKey: dto.idempotencyKey,
      });
      if (existing) return this.assertSamePaymentRequest(existing, dto);
      throw error;
    }
  }

  async refundRental(
    rentalId: string,
    dto: RefundDto,
    userId: string,
    ip?: string,
  ) {
    if (!dto.reason.trim())
      throw new BadRequestException(
        "Le motif du remboursement est obligatoire.",
      );
    try {
      return await this.data.transaction(async (manager) => {
        const payments = manager.getRepository(Payment);
        const duplicate = await payments.findOneBy({
          idempotencyKey: dto.idempotencyKey,
        });
        if (duplicate) {
          if (
            duplicate.entryType !== PaymentEntryType.REFUND ||
            duplicate.rentalId !== rentalId ||
            duplicate.notes !== dto.reason.trim()
          )
            throw new ConflictException(
              "Cette clé d’idempotence a déjà été utilisée pour une autre opération.",
            );
          return this.formatRefundResult(
            rentalId,
            await payments.findBy({
              rentalId,
              entryType: PaymentEntryType.REFUND,
            }),
          );
        }
        const rental = await manager.getRepository(Rental).findOne({
          where: { id: rentalId },
          lock: { mode: "pessimistic_write" },
        });
        if (!rental) throw new NotFoundException("Location introuvable.");
        const replay = await payments.findOneBy({
          idempotencyKey: dto.idempotencyKey,
        });
        if (replay) {
          if (
            replay.entryType === PaymentEntryType.REFUND &&
            replay.rentalId === rentalId &&
            replay.notes === dto.reason.trim()
          )
            return this.formatRefundResult(
              rentalId,
              await payments.findBy({
                rentalId,
                entryType: PaymentEntryType.REFUND,
              }),
            );
          throw new ConflictException(
            "Cette clé d’idempotence a déjà été utilisée pour une autre opération.",
          );
        }
        const priorRefundCount = await payments.countBy({
          rentalId,
          entryType: PaymentEntryType.REFUND,
        });
        if (priorRefundCount > 0)
          throw new BadRequestException(
            "Un remboursement a déjà été enregistré pour cette location.",
          );
        const raw = await netPaidQuery(payments)
          .where("p.rental_id = :id", { id: rentalId })
          .getRawOne();
        const totalRefundCents = cents(raw.paid || 0);
        if (totalRefundCents <= 0)
          throw new BadRequestException(
            "Cette location n’a aucun montant net à rembourser.",
          );
        if (totalRefundCents !== cents(rental.totalAmount))
          throw new BadRequestException(
            "La location doit être entièrement soldée avant son remboursement intégral.",
          );
        const originalPayments = await payments.find({
          where: { rentalId, entryType: PaymentEntryType.PAYMENT },
          order: { id: "ASC" },
          lock: { mode: "pessimistic_write" },
        });
        const priorRefunds = await payments
          .createQueryBuilder("refund")
          .select("refund.reversalOfId", "paymentId")
          .addSelect("COALESCE(SUM(refund.amount), 0)", "amount")
          .where(
            "refund.rental_id = :rentalId AND refund.entry_type = :entryType",
            {
              rentalId,
              entryType: PaymentEntryType.REFUND,
            },
          )
          .groupBy("refund.reversalOfId")
          .getRawMany();
        const refundedByPayment = new Map(
          priorRefunds.map((row) => [
            String(row.paymentId),
            cents(row.amount || 0),
          ]),
        );
        let remainingCents = totalRefundCents;
        const entries: Payment[] = [];
        for (const original of originalPayments) {
          const refundable =
            cents(original.amount) -
            (refundedByPayment.get(String(original.id)) || 0);
          if (refundable <= 0) continue;
          const amountCents = Math.min(refundable, remainingCents);
          if (amountCents <= 0) break;
          const refund = await payments.save(
            payments.create({
              rentalId,
              amount: decimal(amountCents),
              paymentMethod: original.paymentMethod,
              entryType: PaymentEntryType.REFUND,
              reversalOfId: original.id,
              idempotencyKey: entries.length === 0 ? dto.idempotencyKey : null,
              reference: original.reference,
              notes: dto.reason.trim(),
              receivedById: userId,
            }),
          );
          await this.logs.recordInTransaction(manager, {
            userId,
            action: "REFUND",
            entityType: "payment",
            entityId: refund.id,
            ipAddress: ip,
            details: {
              originalPaymentId: original.id,
              rentalId,
              amount: refund.amount,
            },
          });
          entries.push(refund);
          remainingCents -= amountCents;
        }
        if (remainingCents !== 0)
          throw new ConflictException(
            "Impossible de rapprocher le montant net de la location avec les encaissements.",
          );
        return this.formatRefundResult(rentalId, entries);
      });
    } catch (error) {
      const duplicate = await this.payments.findOneBy({
        idempotencyKey: dto.idempotencyKey,
      });
      if (duplicate) {
        if (
          duplicate.entryType === PaymentEntryType.REFUND &&
          duplicate.rentalId === rentalId &&
          duplicate.notes === dto.reason.trim()
        )
          return this.formatRefundResult(
            rentalId,
            await this.payments.findBy({
              rentalId,
              entryType: PaymentEntryType.REFUND,
            }),
          );
        throw new ConflictException(
          "Cette clé d’idempotence a déjà été utilisée pour une autre opération.",
        );
      }
      throw error;
    }
  }

  private assertSamePaymentRequest(existing: Payment, dto: PaymentDto) {
    const same =
      existing.entryType === PaymentEntryType.PAYMENT &&
      existing.rentalId === dto.rentalId &&
      cents(existing.amount) === cents(dto.amount) &&
      existing.paymentMethod === dto.paymentMethod &&
      existing.reference === (dto.reference?.trim() || null) &&
      existing.notes === (dto.notes?.trim() || null);
    if (!same)
      throw new ConflictException(
        "Cette clé d’idempotence a déjà été utilisée pour une autre opération.",
      );
    return existing;
  }

  private formatRefundResult(rentalId: string, entries: Payment[]) {
    const amount = entries.reduce((sum, entry) => sum + cents(entry.amount), 0);
    return { rentalId, amount: decimal(amount), entries };
  }

  async balance(rentalId: string) {
    const rental = await this.data
      .getRepository(Rental)
      .findOneBy({ id: rentalId });
    if (!rental) throw new NotFoundException("Location introuvable.");
    const raw = await netPaidQuery(this.payments)
      .addSelect(
        "COALESCE(SUM(CASE WHEN p.entry_type = :refund THEN p.amount ELSE 0 END), 0)",
        "refunded",
      )
      .where("p.rental_id = :id", { id: rentalId })
      .getRawOne();
    const totalCents = cents(rental.totalAmount);
    const paidCents = cents(raw.paid || 0);
    const refundedCents = cents(raw.refunded || 0);
    return {
      rentalId,
      total: decimal(totalCents),
      paid: decimal(paidCents),
      refunded: decimal(refundedCents),
      balance: decimal(
        refundedCents > 0 ? 0 : Math.max(0, totalCents - paidCents),
      ),
      closedByRefund: refundedCents > 0,
      overpaid: decimal(Math.max(0, paidCents - totalCents)),
    };
  }
}
