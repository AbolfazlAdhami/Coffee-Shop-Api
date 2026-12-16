# Coffee Shop API

A GraphQL API for managing coffee-shop operations, built with NestJS, Apollo Server, PostgreSQL, and Prisma.

## Project status

| Phase                               | Status   | Notes                                                                                         |
| ----------------------------------- | -------- | --------------------------------------------------------------------------------------------- |
| 01 — Project Setup                  | Complete | NestJS, GraphQL/Apollo, environment configuration, Docker foundation                          |
| 02 — Database Architecture          | Complete | PostgreSQL, Prisma, initial `User`/`Role` schema and migration                                |
| 03 — Authentication & Authorization | Complete | GraphQL registration/login, JWT access tokens, password hashing, GraphQL auth and role guards |
| 04–11                               | Complete | User/catalog/inventory/orders/payments/reservations/reports, pagination, testing              |
| 11 — Testing & Optimization         | Complete | Bounded cursor pagination, input limits, GraphQL schema/auth E2E checks                       |
| 12 — Deployment & DevOps            | Planned  | Production deployment, backups, CI/CD, logging, monitoring                                    |

Phases 01–11 are implemented. Phase 12 — production deployment and operations — remains planned. Phase 03 established authentication; Phase 04 added employee/user administration and role management.

## Features

- JWT-authenticated GraphQL operations and role-based authorization (`CUSTOMER`, `EMPLOYEE`, `MANAGER`, `ADMIN`).
- User profiles and employee account administration.
- Product categories, products, availability, search, and filtering.
- Ingredient stock, product recipes, movements, and low-stock notifications.
- Orders with price snapshots, stock deduction, status transitions, cancellation, and history.
- Payment records and refunds. **Provider integration is not included yet**; payment status updates are internal records only.
- Cafe tables and reservations with overlap/capacity checks.
- Staff-only sales, order, and inventory reports.
- Bounded cursor pagination for product and order queries.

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

The GraphQL endpoint is `http://localhost:3000/graphql`. GraphQL introspection is enabled outside production; the GraphQL Playground UI is disabled. The code-first schema is generated to `src/schema.gql` when the application starts.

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

Use the token returned by registration/login as an `Authorization: Bearer <token>` HTTP header for protected operations. Public queries include `health`, `categories`, `products`, `productsPage`, and `cafeTables`; sensitive user, order, payment, reservation, inventory, and report queries require authentication (and some require staff roles).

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
    user {
      id
      email
      role
    }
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

Search the catalog using bounded cursor pagination:

```graphql
query Products($filter: ProductCursorFilterInput) {
  productsPage(filter: $filter) {
    id
    name
    price
    isAvailable
  }
}
```

```json
{ "filter": { "search": "latte", "take": 25 } }
```

For the next page, send `afterName` and `afterId` from the last product returned; both are needed to continue the stable name/ID ordering. Page size is limited to 100.

Create an order (the server reads prices and calculates totals; clients cannot submit prices):

```graphql
mutation CreateOrder($input: CreateOrderInput!) {
  createOrder(input: $input) {
    id
    status
    total
    items {
      productName
      quantity
      unitPrice
      lineTotal
    }
  }
}
```

```json
{
  "input": {
    "items": [
      { "productId": "00000000-0000-4000-8000-000000000001", "quantity": 2 }
    ]
  }
}
```

Sales, order, and inventory reports are restricted to employees, managers, and admins. Refunds and catalog/table administration are restricted to manager/admin roles.

## Project structure

Feature code follows NestJS module boundaries, with CLI-generated modules, services, resolvers, and guards:

```text
src/
  auth/          # registration, login, JWT, GraphQL guards/decorators
  catalog/       # categories and products
  inventory/     # ingredients, stock and alerts
  orders/        # orders and order history
  payments/      # payments and refunds (no provider integration yet)
  reservations/  # tables and customer bookings
  reports/       # sales and inventory analytics
  prisma/        # Prisma client service/module
  users/         # user persistence and GraphQL user types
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
npx prisma migrate status # inspect migration status
```

## Tests and checks

```bash
npm run build
npm test -- --runInBand
npm run test:e2e -- --runInBand
npm run lint
```

Service-level tests run without PostgreSQL. The current E2E suite boots Nest and checks GraphQL health, schema exposure, and unauthenticated access with the Prisma provider overridden; it does not yet test database-backed workflows. Use a dedicated test database for any future database integration tests, never a development or production database.

## Development roadmap

Each phase is a separate implementation checkpoint and should be committed after its relevant tests and validation pass.

### Phase 01 — Project Setup (Complete)

- Initialize NestJS project.
- Configure TypeScript and ESLint.
- Install GraphQL and Apollo.
- Configure environment variables.
- Prepare Docker Compose.
- Foundation.

### Phase 02 — Database Architecture (Complete)

- Configure PostgreSQL.
- Install Prisma.
- Design database schema.
- Create migrations.
- Establish model relationships.

### Phase 03 — Authentication & Authorization (Complete)

- User registration.
- Login.
- JWT access tokens.
- Password hashing.
- Role-based access control (RBAC).
- GraphQL authentication guards.

### Phase 04 — User Management (Complete)

- Create users.
- Update user profiles.
- Delete or deactivate users.
- Manage employee accounts.
- Assign roles and permissions.

### Phase 05 — Product & Category Management (Complete)

- Create coffee categories.
- Add products.
- Update product details.
- Manage prices.
- Manage product availability.
- Product search and filtering.

### Phase 06 — Inventory Management (Complete)

- Track ingredients.
- Manage stock.
- Record stock movements.
- Low-stock notifications.
- Connect products with ingredients.

### Phase 07 — Order Management (Complete)

- Create orders.
- Add products to orders.
- Calculate totals.
- Manage order status.
- Cancel orders.
- Order history.

### Phase 08 — Payment Management (Complete; provider integration later)

- Payment records.
- Payment methods.
- Payment status.
- Refund records.
- Payment provider integration (later).

### Phase 09 — Tables & Reservations (Complete)

- Manage coffee shop tables.
- Table availability.
- Customer reservations.
- Reservation status.

### Phase 10 — Reports & Analytics (Complete)

- Daily sales.
- Monthly revenue.
- Best-selling products.
- Order statistics.
- Inventory reports.

### Phase 11 — Testing & Optimization (Complete)

- Unit tests.
- Integration tests.
- E2E GraphQL tests.
- Aggregate queries and database-side low-stock filtering.
- Bounded cursor pagination and authorization checks.

Current automated coverage: 39 unit tests and 4 GraphQL E2E tests. Database-backed integration tests remain a future improvement; use a dedicated test database before adding them.

### Phase 12 — Deployment & DevOps (Planned)

- Dockerize application.
- Production configuration.
- Database backups.
- CI/CD pipeline.
- Logging and monitoring.
