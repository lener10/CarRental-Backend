import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import { basename, join } from "node:path";
import { randomUUID } from "node:crypto";
import { Repository } from "typeorm";
import { CrudService } from "../common/crud.service";
import { Reservation } from "../reservations/entities/reservation.entity";
import {
  ReservationStatus,
  RentalStatus,
  RecordStatus,
  VehicleCondition,
} from "../common/enums/domain.enums";
import { Rental } from "../rentals/entities/rental.entity";
import { Vehicle } from "./entities/vehicle.entity";
import { Category } from "../categories/entities/category.entity";
import { VehicleDto, UpdateVehicleDto } from "./dto/vehicle.dto";

export interface VehicleImageFile {
  buffer: Buffer;
  mimetype: string;
}

const imageExtensions: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
};

@Injectable()
export class VehiclesService extends CrudService<Vehicle> {
  constructor(
    @InjectRepository(Vehicle) private readonly vehicles: Repository<Vehicle>,
    @InjectRepository(Reservation)
    private readonly reservations: Repository<Reservation>,
    @InjectRepository(Rental) private readonly rentals: Repository<Rental>,
    @InjectRepository(Category) private readonly categories: Repository<Category>,
  ) {
    super(vehicles, ["brand", "model", "registrationNumber"]);
  }

  async createVehicle(dto: VehicleDto, image?: VehicleImageFile) {
    await this.validateVehicle(dto);
    const imageUrl = image ? await this.storeImage(image) : null;
    try {
      return await this.vehicles.save(
        this.vehicles.create({
          ...dto,
          imageUrl,
          dailyPrice: dto.dailyPrice.toFixed(2),
        }),
      );
    } catch (error) {
      if (imageUrl) await this.removeImageFile(imageUrl);
      throw error;
    }
  }

  async updateVehicle(id: string, dto: UpdateVehicleDto, image?: VehicleImageFile) {
    const vehicle = await this.get(id);
    await this.validateVehicle(dto, vehicle);
    const nextImageUrl = image ? await this.storeImage(image) : vehicle.imageUrl;
    try {
      const saved = await this.vehicles.save(
        this.vehicles.merge(vehicle, {
          ...dto,
          imageUrl: nextImageUrl,
          dailyPrice:
            dto.dailyPrice === undefined ? undefined : dto.dailyPrice.toFixed(2),
        }),
      );
      if (image && vehicle.imageUrl) await this.removeImageFile(vehicle.imageUrl);
      return saved;
    } catch (error) {
      if (image && nextImageUrl) await this.removeImageFile(nextImageUrl);
      throw error;
    }
  }

  async remove(id: string) {
    const vehicle = await this.get(id);
    const result = await super.remove(id);
    if (vehicle.imageUrl) await this.removeImageFile(vehicle.imageUrl);
    return result;
  }

  async listAvailability(query: { page?: number; limit?: number; q?: string } = {}) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 10));
    const search = query.q?.trim();
    const builder = this.vehicles
      .createQueryBuilder("vehicle")
      .leftJoinAndSelect("vehicle.category", "category");

    if (search) {
      builder.where(
        "(vehicle.brand LIKE :search OR vehicle.model LIKE :search OR vehicle.registrationNumber LIKE :search OR category.name LIKE :search)",
        { search: `%${search}%` },
      );
    }

    const [vehicles, total] = await builder
      .orderBy("vehicle.id", "DESC")
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();
    const now = new Date();
    const day = now.toISOString().slice(0, 10);
    const items = await Promise.all(
      vehicles.map(async (vehicle) => {
        const reserved = await this.reservations
          .createQueryBuilder("reservation")
          .where(
            "reservation.vehicle_id = :id AND reservation.status = :status AND reservation.start_date <= :day AND reservation.end_date > :day",
            { id: vehicle.id, status: ReservationStatus.CONFIRMED, day },
          )
          .getCount();
        const rented = await this.rentals
          .createQueryBuilder("rental")
          .where(
            "rental.vehicle_id = :id AND rental.status = :status AND rental.start_at <= :now AND rental.expected_return_at > :now",
            { id: vehicle.id, status: RentalStatus.ONGOING, now },
          )
          .getCount();
        return {
          ...vehicle,
          available:
            vehicle.recordStatus === RecordStatus.ACTIVE &&
            vehicle.conditionStatus === VehicleCondition.GOOD &&
            !reserved &&
            !rented,
        };
      }),
    );

    return { items, total, page, limit, pages: Math.ceil(total / limit) };
  }

  private async validateVehicle(
    dto: VehicleDto | UpdateVehicleDto,
    current?: Vehicle,
  ) {
    if (dto.dailyPrice !== undefined && (!Number.isFinite(dto.dailyPrice) || dto.dailyPrice <= 0)) {
      throw new BadRequestException("Le tarif journalier doit être supérieur à zéro.");
    }
    if (dto.categoryId && !(await this.categories.existsBy({ id: dto.categoryId }))) {
      throw new NotFoundException("Catégorie introuvable.");
    }
    if (
      dto.registrationNumber &&
      dto.registrationNumber !== current?.registrationNumber &&
      (await this.vehicles.existsBy({ registrationNumber: dto.registrationNumber }))
    ) {
      throw new ConflictException("Cette immatriculation est déjà associée à un véhicule.");
    }
  }

  private async storeImage(image: VehicleImageFile) {
    const extension = imageExtensions[image.mimetype];
    if (!extension) {
      throw new BadRequestException("La photo doit être au format JPG, PNG ou WebP.");
    }
    const directory = join(process.cwd(), "uploads", "vehicles");
    const filename = `${randomUUID()}${extension}`;
    await mkdir(directory, { recursive: true });
    await writeFile(join(directory, filename), image.buffer, { flag: "wx" });
    return `/uploads/vehicles/${filename}`;
  }

  private async removeImageFile(imageUrl: string) {
    if (!imageUrl.startsWith("/uploads/vehicles/")) return;
    const filename = basename(imageUrl);
    try {
      await unlink(join(process.cwd(), "uploads", "vehicles", filename));
    } catch {
      // The database update should not fail if a stale image file is already missing.
    }
  }
}
