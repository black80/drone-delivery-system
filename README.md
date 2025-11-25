# Drone Delivery Backend

NestJS service that manages end-user orders, drone operations, and admin tooling for a delivery fleet. Includes PostgreSQL persistence, WebSocket notifications, and Postman workflows.

## Quick Start

```bash
docker compose up --build
docker compose exec api npm run migration:run
```

API is available on `http://localhost:3000` and uses JWT auth. Default database credentials are defined in `docker-compose.yml`.

## Local (without Docker)

```bash
npm install
cp .env.example .env
npm run migration:run
npm run start:dev
```

Requires a running PostgreSQL instance that matches the `.env` settings.

## Postman Collection

Import `docs/drone-delivery.postman_collection.json`. Hit the three login requests first to seed environment tokens, then run the Orders, Drones, and Admin folders for the full workflow.
