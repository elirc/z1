# Backend Services Notes

Even though this is a Next.js app, we still want Node-style backend structure that resembles a real application backend.

Expected backend concerns:

- request lifecycle services
- workflow orchestration services
- authorization checks
- audit logging
- comments and notes handling
- attachment handling
- reporting/export services
- admin workflow configuration services

Service design goals:

- keep route handlers thin
- keep persistence access out of React components
- keep orchestration readable and testable
- make side effects explicit

## Chosen direction

Backend-style modules in this Next.js app include:

- auth/session helpers
- authorization/policy helpers
- request service
- workflow orchestration service
- dashboard and reporting service
- audit and notification service helpers
- mock persistence store

Why this is the best fit here:

- It gives the codebase the shape of a backend even though deployment stays simple.
- It teaches where orchestration belongs in a full-stack React app.
- It makes later replacement of the mock store with a real database much cleaner.

## Implemented files

- auth/session boundary: [`session.ts`](../../src/lib/auth/session.ts)
- authorization policies: [`policy.ts`](../../src/lib/auth/policy.ts)
- persistence layer: [`store.ts`](../../src/lib/data/store.ts)
- request orchestration: [`request-service.ts`](../../src/lib/services/request-service.ts)
- workflow runtime logic: [`workflow-service.ts`](../../src/lib/services/workflow-service.ts)
- admin services: [`admin-service.ts`](../../src/lib/services/admin-service.ts)
- reporting service: [`reporting-service.ts`](../../src/lib/services/reporting-service.ts)
