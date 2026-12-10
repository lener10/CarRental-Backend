# CarRental Manager Backend

NestJS, TypeScript, MySQL and TypeORM REST API. API prefix: `/api`. Swagger: `/api/docs`.

## Prerequisites

Install Node.js, npm and MySQL. Create the database:

```sql
CREATE DATABASE carrental_manager CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

## Setup

Install the project dependencies, `.env`, and set the database values plus a random `JWT_SECRET`. The default CORS origin is `http://localhost:5173`.

```bash
npm install
npm run build
npm run start:dev
```



## First administrator

There is no public sign-up route. Set `ADMIN_EMAIL`, `ADMIN_USERNAME` (3-50 letters, numbers, `.`, `_` or `-`), `ADMIN_PASSWORD` (at least 12 characters), `ADMIN_FIRST_NAME` and `ADMIN_LAST_NAME`, then run `npm run seed:admin`. The script hashes the password with bcrypt and refuses duplicate email addresses or usernames. Do not commit these environment values.

## Authentication and routes

`POST /api/auth/login` accepts `{ "email": "...", "password": "..." }`, `{ "username": "...", "password": "..." }`, or `{ "identifier": "...", "password": "..." }`. The identifier can be an email address or username. It returns an `access_token` with a user object that excludes the password hash. Send the token as `Authorization: Bearer <token>`. Profile routes: `GET /api/auth/me`, `PATCH /api/auth/profile`, `PATCH /api/auth/password`. JWT logout is client-side: discard the token.

Login failures are rate-limited per identifier/IP pair and per IP address. Five failures trigger a 15-second lock, ten trigger 2 minutes, and fifteen trigger 1 hour. Failure counts expire after one hour without another failed login; a successful login clears the pair-specific count. Attempt keys are HMAC-hashed, and lockouts are shared across API instances through MySQL. In production, apply `scripts/2026-12-10-login-attempts.sql` before deploying this API version. Development creates the table through TypeORM synchronization.

Main modules: `/api/users`, `/api/clients`, `/api/categories`, `/api/vehicles`, `/api/reservations`, `/api/rentals`, `/api/payments`, `/api/expenses`, `/api/suppliers`, `/api/activity-logs`, `/api/dashboard` and `/api/reports`. Most lists accept `page`, `limit` and `q`; reports accept ISO `from` and `to` dates. Role checks protect management and financial routes. Historical records use restrictive foreign keys.

## Quality commands

```bash
npm run build
npm run test
npm run test:e2e
```

Required runtime packages include Nest TypeORM integration, the MySQL driver, JWT/Passport, bcrypt, class-validator, class-transformer, Nest config and Swagger.

## Password recovery

Configure `FRONTEND_URL` and the SMTP values `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD` and `SMTP_FROM`. Password recovery links expire after 15 minutes, are single-use, and are stored as SHA-256 hashes. Requests return the same message whether the account exists or not; each account is limited to three requests per 15 minutes.

Development creates the token table through TypeORM synchronization. In production, apply `scripts/create-password-reset-tokens.sql` before deploying the new API. The public endpoints are `POST /api/auth/forgot-password` (`{ "email": "..." }`) and `POST /api/auth/reset-password` (`{ "token": "...", "password": "..." }`).

## New user email setup

Creating a user requires the SMTP settings above. The API generates a random 8-character temporary password and emails it to the new address. The user must change it at first login; the API blocks other authenticated routes until that change is complete. If SMTP rejects the recipient or the send fails, the user record is removed and the API returns an error. Mail servers cannot reliably confirm that a mailbox exists beyond an explicit delivery rejection.

Development adds `must_change_password` through TypeORM synchronization. In production, apply `scripts/2026-11-17-user-password-setup.sql` once before deploying the new API.

## Usernames

Usernames are required, unique, and stored in lowercase. They may contain 3-50 letters, numbers, periods, underscores, or hyphens. The initial administrator registration (`POST /api/auth/register-admin`) and users created through `POST /api/users` must include a username; it can also be updated through the user or profile endpoint. Apply `scripts/2026-12-05-usernames.sql` once to any existing database before deploying this API version. Existing accounts receive a generated `user<ID>` username and can sign in with it or their email.

CREATE DATABASE carrental_manager
CHARACTER SET utf8mb4
COLLATE utf8mb4_unicode_ci;
