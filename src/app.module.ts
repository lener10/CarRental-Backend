import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { ConfigModule } from "@nestjs/config";
import { User } from "./users/entities/user.entity";
import { PasswordResetToken } from "./auth/password-reset-token.entity";
import { LoginAttempt } from "./auth/login-attempt.entity";
import { Client } from "./clients/entities/client.entity";
import { Category } from "./categories/entities/category.entity";
import { Vehicle } from "./vehicles/entities/vehicle.entity";
import { Reservation } from "./reservations/entities/reservation.entity";
import { Rental } from "./rentals/entities/rental.entity";
import { Payment } from "./payments/entities/payment.entity";
import { Expense } from "./expenses/entities/expense.entity";
import { Supplier } from "./suppliers/entities/supplier.entity";
import { ActivityLog } from "./activity-logs/entities/activity-log.entity";
import { AuthModule } from "./auth/auth.module";
import { UsersModule } from "./users/users.module";
import { ClientsModule } from "./clients/clients.module";
import { CategoriesModule } from "./categories/categories.module";
import { VehiclesModule } from "./vehicles/vehicles.module";
import { ReservationsModule } from "./reservations/reservations.module";
import { RentalsModule } from "./rentals/rentals.module";
import { PaymentsModule } from "./payments/payments.module";
import { ExpensesModule } from "./expenses/expenses.module";
import { SuppliersModule } from "./suppliers/suppliers.module";
import { DashboardModule } from "./dashboard/dashboard.module";
import { ReportsModule } from "./reports/reports.module";
import { ActivityLogsModule } from "./activity-logs/activity-logs.module";

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRoot({
      type: "mysql",
      host: process.env.DB_HOST ?? "localhost",
      port: Number(process.env.DB_PORT ?? 3306),
      username: process.env.DB_USERNAME ?? "root",
      password: process.env.DB_PASSWORD ?? "",
      database: process.env.DB_DATABASE ?? "carrental_manager",
      entities: [
        User,
        PasswordResetToken,
        LoginAttempt,
        Client,
        Category,
        Vehicle,
        Reservation,
        Rental,
        Payment,
        Expense,
        Supplier,
        ActivityLog,
      ],
      synchronize: process.env.NODE_ENV !== "production",
    }),
    AuthModule,
    UsersModule,
    ClientsModule,
    CategoriesModule,
    VehiclesModule,
    ReservationsModule,
    RentalsModule,
    PaymentsModule,
    ExpensesModule,
    SuppliersModule,
    DashboardModule,
    ReportsModule,
    ActivityLogsModule,
  ],
})
export class AppModule {}

