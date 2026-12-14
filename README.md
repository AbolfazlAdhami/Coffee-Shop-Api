# Coffee Shop API

A GraphQL API for managing coffee-shop operations, built with NestJS, Apollo Server, PostgreSQL, and Prisma.

## Project status

| Phase | Status | Notes |
| --- | --- | --- |
| 01 — Project Setup | Complete | NestJS, GraphQL/Apollo, environment configuration, Docker foundation |
| 02 — Database Architecture | Complete | PostgreSQL, Prisma, initial `User`/`Role` schema and migration |
| 03 — Authentication & Authorization | Foundation complete | GraphQL registration/login, JWT access tokens, password hashing, GraphQL auth and role guards |
| 04–12 | Planned | See the roadmap below; each phase is intended to be implemented and committed separately |

Phase 03 provides the authentication foundation. Full employee/user administration, role assignment workflows, and authorization policies will be completed in Phase 04 and later feature phases.

## Requirements

- Node.js 24 or a compatible supported Node.js release
- npm
- Docker with Docker Compose (for local PostgreSQL)

## Getting started

```bash
npm install
cp .env.example .env
```

Before starting the API, replace `JWT_ACCESS_SECRET` in `.env` with a unique random value of at least 32 characters. The example value is intentionally rejected by application startup validation.

Start PostgreSQL and apply the Prisma migrations:

```bash
docker compose up -d postgres
npm run prisma:deploy
```

Start the API in watch mode:

```bash
npm run start:dev
```

The GraphQL endpoint is `http://localhost:3000/graphql`. GraphQL introspection is enabled outside production; the GraphQL Playground UI is disabled.

If local port `5432` is already in use, set `POSTGRES_PORT=5433` in `.env` and use this database URL:

```dotenv
DATABASE_URL=postgresql://coffee:coffee@localhost:5433/coffee_shop?schema=public
```

To run the API and PostgreSQL as Compose services, ensure `.env` contains a real `JWT_ACCESS_SECRET`, then run:

```bash
docker compose up --build
```

The container starts by applying checked-in migrations before launching the API.

## GraphQL examples

Register a customer account (new registrations cannot choose a privileged role):

```graphql
mutation Register($input: RegisterInput!) {
  register(input: $input) {
    accessToken
    user {
      id
      email
      firstName
      lastName
      role
    }
  }
}
```

```json
{
  "input": {
    "email": "customer@example.com",
    "password": "a-unique-password-of-12-chars",
    "firstName": "Coffee",
    "lastName": "Guest"
  }
}
```

Log in:

```graphql
mutation Login($input: LoginInput!) {
  login(input: $input) {
    accessToken
    user { id email role }
  }
}
```

Use the returned access token as `Authorization: Bearer <token>` to query the authenticated user:

```graphql
query {
  me {
    id
    email
    firstName
    lastName
    role
  }
}
```

## Project structure

Feature code follows NestJS module boundaries, with CLI-generated modules, services, resolvers, and guards:

```text
src/
  auth/       # registration, login, JWT, GraphQL guards/decorators
  prisma/     # Prisma client service/module
  users/      # user persistence and GraphQL user types
  app.module.ts
  main.ts
prisma/
  schema.prisma
  migrations/
```

## Database commands

```bash
npm run prisma:generate  # regenerate Prisma Client
npm run prisma:migrate   # create/apply a development migration
npm run prisma:deploy    # apply checked-in migrations (deployment)
```

## Tests and checks

```bash
npm run build
npm test -- --runInBand
npm run test:e2e -- --runInBand
npm run lint
```

## Development roadmap

Each phase is a separate implementation checkpoint and should be committed after its relevant tests and validation pass.

### Phase 01 — Project Setup: Complete

- Initialize NestJS project.
- Configure TypeScript and ESLint.
- Install GraphQL and Apollo.
- Configure environment variables.
- Prepare Docker Compose foundation.

### Phase 02 — Database Architecture: Complete

- Configure PostgreSQL.
- Install Prisma.
- Design the initial database schema.
- Create and apply the initial migration.
- Establish initial model relationships.

### Phase 03 — Authentication & Authorization: Foundation complete

- User registration and login.
- JWT access tokens.
- Password hashing.
- Role enum and role-based guard/decorator foundation.
- GraphQL authentication guard and authenticated-user query.

### Phase 04 — User Management

- Create users.
- Update user profiles.
- Delete or deactivate users.
- Manage employee accounts.
- Assign roles and permissions.

### Phase 05 — Product & Category Management

- Create coffee categories.
- Add products.
- Update product details.
- Manage prices.
- Manage product availability.
- Product search and filtering.

### Phase 06 — Inventory Management

- Track ingredients.
- Manage stock.
- Record stock movements.
- Low-stock notifications.
- Connect products with ingredients.

### Phase 07 — Order Management

- Create orders.
- Add products to orders.
- Calculate totals.
- Manage order status.
- Cancel orders.
- Order history.

### Phase 08 — Payment Management

- Payment records.
- Payment methods.
- Payment status.
- Refund records.
- Payment-provider integration (later).

### Phase 09 — Tables & Reservations

- Manage coffee-shop tables.
- Table availability.
- Customer reservations.
- Reservation status.

### Phase 10 — Reports & Analytics

- Daily sales.
- Monthly revenue.
- Best-selling products.
- Order statistics.
- Inventory reports.

### Phase 11 — Testing & Optimization

- Unit tests.
- Integration tests.
- E2E GraphQL tests.
- Query optimization.
- Pagination and security.

### Phase 12 — Deployment & DevOps

- Dockerize the application.
- Production configuration.
- Database backups.
- CI/CD pipeline.
- Logging and monitoring.