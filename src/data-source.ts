import "dotenv/config";
import "reflect-metadata";
import { DataSource } from "typeorm";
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

export default new DataSource({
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
});
