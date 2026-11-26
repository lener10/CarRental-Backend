import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { Roles } from "../common/decorators/roles.decorator";
import { UserRole } from "../common/enums/domain.enums";
import { PaginationDto } from "../common/dto/pagination.dto";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { RolesGuard } from "../common/guards/roles.guard";
import { VehicleDto, UpdateVehicleDto } from "./dto/vehicle.dto";
import { VehiclesService, VehicleImageFile } from "./vehicles.service";

const allowedImageTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
const imageUpload = FileInterceptor("image", {
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_request, file, callback) => {
    if (!allowedImageTypes.has(file.mimetype)) {
      callback(new BadRequestException("La photo doit être au format JPG, PNG ou WebP."), false);
      return;
    }
    callback(null, true);
  },
});

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller("vehicles")
export class VehiclesController {
  constructor(private readonly service: VehiclesService) {}

  @Get()
  list(@Query() query: PaginationDto) {
    return this.service.list(query);
  }

  @Get("availability")
  availability(@Query() query: PaginationDto) {
    return this.service.listAvailability(query);
  }

  @Roles(UserRole.ADMIN, UserRole.MANAGER)
  @UseInterceptors(imageUpload)
  @Post()
  create(@Body() dto: VehicleDto, @UploadedFile() image?: VehicleImageFile) {
    return this.service.createVehicle(dto, image);
  }

  @Roles(UserRole.ADMIN, UserRole.MANAGER)
  @UseInterceptors(imageUpload)
  @Patch(":id")
  update(
    @Param("id") id: string,
    @Body() dto: UpdateVehicleDto,
    @UploadedFile() image?: VehicleImageFile,
  ) {
    return this.service.updateVehicle(id, dto, image);
  }

  @Get(":id")
  get(@Param("id") id: string) {
    return this.service.get(id);
  }

  @Roles(UserRole.ADMIN)
  @Delete(":id")
  remove(@Param("id") id: string) {
    return this.service.remove(id);
  }
}
