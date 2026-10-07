# Feature Slices

The project was planned as slices that map to realistic features. Each slice below is now
implemented; the table shows where.

| Slice | Main files | Key lines |
| --- | --- | --- |
| Project setup and architecture foundation | `package.json`, `src/app/layout.tsx`, `src/app/(app)/layout.tsx` | scripts at `package.json:5-12` |
| Domain model and persistence | `src/lib/domain/types.ts`, `src/lib/data/store.ts`, `src/lib/data/seed-data.ts` | `MockDatabase` `types.ts:152-166`; `updateDatabase` `store.ts:38-55` |
| Auth and role scaffolding | `src/lib/auth/session.ts`, `src/lib/auth/policy.ts`, `src/app/api/auth/login/route.ts` | cookie identity `session.ts:10-20`; demo login `login/route.ts:7-29` |
| Request draft and submission | `src/lib/services/request-service.ts`, `src/components/request-form.tsx`, `src/app/api/requests/route.ts` | `saveRequest` `request-service.ts:273-386` |
| Approval workflow execution | `src/lib/services/workflow-service.ts`, `request-service.ts` | `actOnRequest` `request-service.ts:388-513`; assignments `workflow-service.ts:95-119` |
| Comments, notes, timeline | `request-service.ts`, `src/components/timeline.tsx` | `addComment` `request-service.ts:515-552`; timeline assembly `:231-257` |
| Workflow rule admin | `src/lib/services/admin-service.ts`, `src/components/workflow-rule-editor.tsx` | validation `admin-service.ts:25-52`; update `:63-92` |
| Delegation and reassignment | `admin-service.ts`, `workflow-service.ts`, `request-service.ts` | `createDelegation` `admin-service.ts:106-167`; resolution `workflow-service.ts:52-66`; reassign `request-service.ts:593-658` |
| SLA and overdue behaviour | `workflow-service.ts`, `src/lib/utils/format.ts`, `src/components/sla-badge.tsx` | `getRequestSlaDueAt` `workflow-service.ts:121-124` |
| Reporting and export | `src/lib/services/reporting-service.ts`, `src/app/api/reports/export/route.ts` | CSV quoting `reporting-service.ts:6-14` |
| Testing and documentation | `tests/service-layer.test.ts`, `docs/` | isolated store helper `tests/service-layer.test.ts:39-56` |

Each slice is small enough to review but meaningful enough to teach something.

Implementation emphasis for this learning build:

- Infrastructure that is hard to set up but not central to the lesson is mocked behind a boundary:
  the database is a JSON file behind `readDatabase`/`updateDatabase`, and identity is a demo login
  that stores the chosen user's id in a cookie. Prisma is listed in `package.json:15` and `:20` but
  nothing imports it.
- Architecture that teaches maintainability is implemented explicitly: policy functions in one
  file, services that own every mutation, routes that only parse and delegate.
- Each slice should still feel like a plausible internal-tool code review.

## Exercise

**Goal:** check a slice boundary.
**Check:** pick "Delegation and reassignment" and list which of its behaviours the test suite
covers (delegation applied on submit — `tests/service-layer.test.ts:159-178`) and which it does not
check end to end through HTTP (the reassign route's error handling).
