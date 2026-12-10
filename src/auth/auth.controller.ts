import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Header,
  Patch,
  Post,
  Req,
  UseGuards,
  UploadedFile,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { IsEmail, IsNotEmpty, IsOptional, IsString, Length, MaxLength, Matches, MinLength } from "class-validator";
import { Request } from "express";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { PHONE_NUMBER_REGEX } from "../common/validators/phone-number";
import { AuthService } from "./auth.service";
const allowedProfileImageTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
const profileImageUpload = FileInterceptor("image", {
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_request, file, callback) => {
    if (!allowedProfileImageTypes.has(file.mimetype)) {
      callback(new BadRequestException("La photo de profil doit être au format JPG, PNG ou WebP."), false);
      return;
    }
    callback(null, true);
  },
});
type ProfileImageFile = { mimetype: string; buffer: Buffer };

class ForgotPasswordDto {
  @IsEmail() @MaxLength(190) email!: string;
}
class ResetForgottenPasswordDto {
  @IsString() @Length(64, 64) @Matches(/^[a-f0-9]+$/i) token!: string;
  @IsString() @MinLength(8) @MaxLength(72) password!: string;
}
class LoginDto {
  @IsOptional() @IsString() @IsNotEmpty() @MaxLength(190) identifier?: string;
  @IsOptional() @IsString() @IsNotEmpty() @MaxLength(190) username?: string;
  @IsOptional() @IsString() @IsNotEmpty() @MaxLength(190) email?: string;
  @IsString() @MinLength(1) password!: string;
}
class RegisterAdminDto {
  @IsString() @IsNotEmpty() @MaxLength(100) firstName!: string;
  @IsString() @IsNotEmpty() @MaxLength(100) lastName!: string;
  @IsString() @MinLength(3) @MaxLength(50) @Matches(/^[a-zA-Z0-9._-]+$/) username!: string;
  @IsEmail() @MaxLength(190) email!: string;
  @IsString() @MinLength(8) @MaxLength(72) @Matches(/\S/) password!: string;
}
class ProfileDto {
  @IsOptional() @IsString() firstName?: string;
  @IsOptional() @IsString() lastName?: string;
  @IsOptional() @IsString() @MinLength(3) @MaxLength(50) @Matches(/^[a-zA-Z0-9._-]+$/) username?: string;
  @IsOptional() @IsString() @MaxLength(40) @Matches(PHONE_NUMBER_REGEX, { message: "Le format du téléphone est invalide." }) phone?: string;
}
class PasswordDto {
  @IsString() currentPassword!: string;
  @IsString() @MinLength(8) @MaxLength(72) newPassword!: string;
}
@Controller("auth")
export class AuthController {
  constructor(private readonly service: AuthService) {}
  @Header("Cache-Control", "no-store")
  @Get("setup-status") setupStatus() {
    return this.service.getSetupStatus();
  }
  @Post("register-admin") registerAdmin(@Body() dto: RegisterAdminDto) {
    return this.service.createInitialAdmin(dto);
  }
  @Post("forgot-password") forgotPassword(@Body() dto: ForgotPasswordDto) {
    return this.service.forgotPassword(dto.email);
  }
  @Post("reset-password") resetForgottenPassword(@Body() dto: ResetForgottenPasswordDto) {
    return this.service.resetForgottenPassword(dto.token, dto.password);
  }
  @Post("login") login(
    @Body() dto: LoginDto,
  ) {
    return this.service.login(
      dto.identifier ?? dto.username ?? dto.email ?? "",
      dto.password,
    );
  }
  @UseGuards(JwtAuthGuard) @Get("me") me(
    @Req() req: Request & { user: { id: string } },
  ) {
    return this.service.me(req.user.id);
  }
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(profileImageUpload)
  @Patch("profile/photo")
  profilePhoto(
    @Req() req: Request & { user: { id: string } },
    @UploadedFile() image?: ProfileImageFile,
  ) {
    if (!image) throw new BadRequestException("Choisissez une photo de profil.");
    return this.service.updateProfilePhoto(req.user.id, image);
  }

  @UseGuards(JwtAuthGuard) @Patch("profile") profile(
    @Req() req: Request & { user: { id: string } },
    @Body() dto: ProfileDto,
  ) {
    return this.service.updateProfile(req.user.id, dto);
  }
  @UseGuards(JwtAuthGuard) @Patch("password") password(
    @Req() req: Request & { user: { id: string } },
    @Body() dto: PasswordDto,
  ) {
    return this.service.changePassword(
      req.user.id,
      dto.currentPassword,
      dto.newPassword,
    );
  }
  @UseGuards(JwtAuthGuard) @Post("logout") logout() {
    return { logged_out: true };
  }
}

